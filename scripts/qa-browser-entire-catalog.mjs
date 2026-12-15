// Browser-only visual QA: every template as actually rendered by ExerciseVisualStage.
// Uses a development-only React harness, with no user accounts or database calls.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
const base=process.env.TF_QA_BASE||'http://127.0.0.1:4179';
const limit=process.argv[2]?Number(process.argv[2]):2227;
const startAt=Number(process.env.TF_QA_START??0);
if(!Number.isInteger(startAt)||startAt<0||!Number.isInteger(limit)||limit<startAt||limit>2227)throw Error('Invalid QA catalog range');
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
const failures=[],pageErrors=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const page=await context.newPage();
 page.on('pageerror',err=>pageErrors.push(err.message));
 await page.route(/^https:\/\/(?:cdn\.jsdelivr\.net|raw\.githubusercontent\.com)\/.*\.(?:gif|jpg)(?:\?|$)/,route=>route.abort('internetdisconnected'));
 const response=await page.goto(base+'/qa-catalog.html',{waitUntil:'domcontentloaded',timeout:45000});
 assert.equal(response.status(),200);
 await page.waitForFunction(()=>window.__qaCatalog?.total===2227,{},{timeout:30000});
 const meta=await page.evaluate(()=>window.__qaCatalog?.rows??[]);
 await mkdir('artifacts/qa-entire-catalog',{recursive:true});
 let checked=0,photos=0,animated=0,groups={};
 for(let start=startAt;start<Math.min(meta.length,limit);start+=40){
  const finish=Math.min(start+40,limit,meta.length);
  const report=await page.evaluate(async ({start,finish})=>{
   const failures=[];let photos=0,animated=0;
   const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
   const timeout=(ms)=>new Promise((_,reject)=>setTimeout(()=>reject(Error('Image decode timeout')),ms));
   const rows=window.__qaCatalog.rows;
   for(let i=start;i<finish;i++){
    const row=rows[i];
    try{
     window.__qaCatalog.go(i);
     await frame();await frame();
     let root=document.getElementById('qa-current');
     if(root?.dataset.id!==row.id){await frame();root=document.getElementById('qa-current')}
     if(root?.dataset.id!==row.id)throw Error('Wrong active exercise: '+root?.dataset.id);
     const stage=root.querySelector('[data-testid="visual-stage"]');
     if(!stage)throw Error('Visual stage missing');
     let images=[];
     if(row.photos){
      const group=stage.querySelector('[role="group"][aria-label="Modo de demonstração"]');
      const buttons=group?.querySelectorAll('button');
      if(buttons?.length!==2)throw Error('Mode selector missing');
      buttons[1].click();
      await frame();await frame();
      images=[...root.querySelectorAll('[data-testid="photo-stage"] img')];
      if(stage.dataset.mode!=='photos')throw Error('Photos not selected: '+stage.dataset.mode);
      photos++;
     }else{
      await frame();
      images=[...root.querySelectorAll('[data-testid="video-stage"] img')];
      if(images.length===0)throw Error('Expected exact anatomical animation; mode='+stage.dataset.mode);
      animated++;
     }
     if(images.length<1)throw Error('Empty media: '+stage.dataset.mode);
     await Promise.race([Promise.all(images.map(image=>image.decode())),timeout(7000)]);
     if(images.some(img=>!img.complete||!img.naturalWidth))throw Error('Failed image decode');
     if(root.querySelector('[data-testid="no-visual-stage"]'))throw Error('Placeholder displayed despite available media');
     // Prevent a hidden, accidentally substituted image from silently passing.
     if(row.kind==='gym' && images.some(img=>!img.getAttribute('src')?.includes('/demonstracoes/')))
       throw Error('Gym stage resolved to external or untracked media');
    }catch(e){
      failures.push({i,id:row.id,kind:row.kind,error:String(e)});
    }
   }
   return {failures,photos,animated};
  },{start,finish});
  failures.push(...report.failures);photos+=report.photos;animated+=report.animated;checked+=finish-start;
  for(const item of meta.slice(start,finish))groups[item.kind]=(groups[item.kind]||0)+1;
  console.log('AUDIT',checked,'/',Math.min(meta.length,limit)-startAt,'good',checked-failures.length,'failed',failures.length,'photos',photos,'anatomical',animated);
 }
 const result={total:meta.length,rangeStart:startAt,rangeEnd:limit,checked,good:checked-failures.length,failures:failures.slice(0,250),photoStages:photos,anatomicalStages:animated,byCategory:groups,pageErrors:pageErrors.slice(0,30)};
 await writeFile('artifacts/qa-entire-catalog/report.json',JSON.stringify(result,null,2));
 console.log('BROWSER_CATALOG_SUMMARY',JSON.stringify(result));
 if(failures.length||pageErrors.length)process.exitCode=1;
 await context.close();
}finally{await browser.close()}
