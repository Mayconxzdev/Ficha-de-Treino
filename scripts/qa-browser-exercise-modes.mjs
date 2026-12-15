// Exhaustive real-browser audit of BOTH modes for every published exercise.
// External GIF hosts are blocked intentionally to exercise local/offline fallback.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.TF_QA_BASE||'http://127.0.0.1:4179';
const limit=process.argv[2]?Number(process.argv[2]):2227;
const browser=await chromium.launch({headless:true,args:process.env.TF_QA_DISABLE_WEBGL==='1'?['--disable-webgl','--disable-3d-apis','--disable-gpu']:['--enable-webgl','--use-angle=swiftshader','--ignore-gpu-blocklist'],...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
const failures=[],pageErrors=[],disabledAnimationEntries=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const page=await context.newPage();
 page.on('pageerror',e=>pageErrors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!/net::ERR_INTERNET_DISCONNECTED|ERR_FAILED|ERR_ABORTED/.test(m.text())&&!(process.env.TF_QA_DISABLE_WEBGL==='1'&&/THREE\.WebGLRenderer:/.test(m.text())))pageErrors.push(m.text())});
 await page.route(/^https:\/\/(?:cdn\.jsdelivr\.net|raw\.githubusercontent\.com)\/.*\.(?:gif|jpg)(?:\?|$)/,r=>r.abort('internetdisconnected'));
 const response=await page.goto(base+'/qa-catalog.html',{waitUntil:'domcontentloaded',timeout:45000});
 assert.equal(response.status(),200);
 await page.waitForFunction(()=>window.__qaCatalog?.total===2227,{},{timeout:30000});
 const rows=await page.evaluate(()=>window.__qaCatalog.rows);
 await mkdir('artifacts/qa-entire-catalog',{recursive:true});
 let checked=0,animationChecked=0,photoChecked=0,animationFallbacks=0,dynamicAnimations=0,disabledAnimations=0;
 const startAt=Math.max(0,Number(process.env.TF_QA_START??0));
 for(let start=startAt;start<Math.min(rows.length,limit);start+=20){
  const end=Math.min(start+20,limit,rows.length);
  const report=await page.evaluate(async({start,end})=>{
   const failed=[],unavailable=[];let animations=0,photos=0,fallbacks=0,dynamic=0,disabled=0;
   const frame=()=>new Promise(r=>requestAnimationFrame(r));
   const wait=async()=>{await frame();await frame();};
   const decode=async images=>{
    if(!images.length)throw Error('Nenhuma imagem no estágio');
    await Promise.race([Promise.all(images.map(x=>x.decode())),new Promise((_,rej)=>setTimeout(()=>rej(Error('decode timeout')),7000))]);
    if(images.some(x=>!x.complete||x.naturalWidth<40||x.naturalHeight<40))throw Error('Imagem vazia/sem dimensões');
   };
   for(let i=start;i<end;i++){
    const row=window.__qaCatalog.rows[i];
    try{
     window.__qaCatalog.go(i);await wait();await new Promise(r=>setTimeout(r,80));
     let root=document.getElementById('qa-current');
     if(root?.dataset.id!==row.id)throw Error('Identidade errada: '+root?.dataset.id);
     let stage=root.querySelector('[data-testid="visual-stage"]');
     const group=stage?.querySelector('[role="group"][aria-label="Modo de demonstração"]');
     const buttons=group?[...group.querySelectorAll('button')]:[];
     if(buttons.length!==2)throw Error('Seletor de modo ausente');
     // Test animation mode and its exact local/offline fallback.
     const animationAvailable=!buttons[0].disabled;
     if(animationAvailable){
      if(!row.animation)dynamic++;
      buttons[0].click();await wait();
      root=document.getElementById('qa-current');stage=root?.querySelector('[data-testid="visual-stage"]');
      let visual=false;
      const gif=stage?.querySelector('[data-testid="gym-gif-stage"]');
      const secondary=stage?.querySelector('[data-testid="secondary-video-stage"] video');
      const video=stage?.querySelector('[data-testid="video-stage"]');
      if(gif){
       const poster=gif.querySelector('[data-testid="gif-local-poster"]');
       if(poster){await decode([poster]);visual=true;}
       if(stage.dataset.mode==='photos'){
        const imgs=[...root.querySelectorAll('[data-testid="photo-stage"] img')].filter(x=>x.getAttribute('src'));
        await decode(imgs);fallbacks++;
       }else if(stage.dataset.mode==='gif'){
        const imgs=[...gif.querySelectorAll('img')].filter(x=>x.getAttribute('src')&&!x.getAttribute('aria-hidden'));
        if(imgs.length){await decode(imgs);visual=true;}
       }
      }else if(secondary){
       if(!secondary.getAttribute('src'))throw Error('Vídeo secundário sem src');
       await Promise.race([new Promise((res,rej)=>{if(secondary.readyState>=2)res();else{secondary.addEventListener('loadeddata',res,{once:true});secondary.addEventListener('error',()=>rej(Error('Vídeo secundário não carregou')),{once:true});}}),new Promise((_,rej)=>setTimeout(()=>rej(Error('Vídeo secundário timeout')),8000))]);
       visual=true;
      }else if(video){
       const img=video.querySelector('img');
       const media=video.querySelector('video');
       if(img){await decode([img]);visual=true;}
       else if(media){await Promise.race([new Promise((res,rej)=>{if(media.readyState>=2)res();else{media.addEventListener('loadeddata',res,{once:true});media.addEventListener('error',()=>rej(Error('Vídeo anatômico falhou')),{once:true});}}),new Promise((_,rej)=>setTimeout(()=>rej(Error('Vídeo anatômico timeout')),8000))]);visual=true;}
      }else if(stage?.querySelector('[data-testid="photo-stage"]')){
       const imgs=[...stage.querySelectorAll('[data-testid="photo-stage"] img')].filter(x=>x.getAttribute('src'));
       await decode(imgs);fallbacks++;visual=true;
      }
      // Lazy-loaded 3D can initially be only a Suspense placeholder. Wait for either
      // a genuinely ready WebGL canvas or the component's bounded photo fallback.
      if(stage?.dataset.mode==='motion'){
       await Promise.race([new Promise(resolve=>{
        const check=()=>{
         const currentRoot=document.getElementById('qa-current');
         const currentStage=currentRoot?.querySelector('[data-testid="visual-stage"]');
         const currentMotion=currentStage?.querySelector('[data-testid="continuous-motion"]');
         if(!currentStage||currentStage.dataset.mode!=='motion'||currentMotion?.dataset.ready==='true'){
          observer.disconnect();resolve();
         }
        };
        const observer=new MutationObserver(check);
        observer.observe(root,{attributes:true,childList:true,subtree:true,attributeFilter:['data-mode','data-ready']});
        check();
        setTimeout(()=>{observer.disconnect();resolve();},12000);
       })]);
       root=document.getElementById('qa-current');stage=root?.querySelector('[data-testid="visual-stage"]');
       const motion=stage?.querySelector('[data-testid="continuous-motion"]');
       const canvas=motion?.querySelector('canvas');
       if(stage?.dataset.mode==='motion'&&motion?.dataset.ready==='true'&&canvas&&canvas.width>=100&&canvas.height>=100){
        const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
        if(!gl)throw Error('Canvas 3D pronto sem contexto WebGL');
        visual=true;
       }else if(stage?.dataset.mode==='photos'){
        const imgs=[...root.querySelectorAll('[data-testid="photo-stage"] img')].filter(x=>x.getAttribute('src'));
        await decode(imgs);fallbacks++;visual=true;
       }else{
        throw Error('3D não ficou pronto e não ativou fallback fotográfico');
       }
      }
      if(!visual||root.querySelector('[data-testid="no-visual-stage"]'))throw Error('Modo animação vazio/sem fallback; modo='+stage?.dataset.mode);
      animations++;
     }else{
      disabled++;unavailable.push({id:row.id,kind:row.kind,reason:'animation_disabled'});
      // Some valid static holds intentionally have no animation; their exact still/photo remains required.
     }
     // Test step-by-step/illustration/photo mode regardless of animation availability.
     if(row.photos){
      buttons[1].click();await wait();
      root=document.getElementById('qa-current');stage=root?.querySelector('[data-testid="visual-stage"]');
      if(!['photos','frames'].includes(stage?.dataset.mode))throw Error('Passo a passo não selecionado: '+stage?.dataset.mode);
      const photoStage=stage.querySelector('[data-testid="photo-stage"]');
      if(photoStage){
       const imgs=[...photoStage.querySelectorAll('img')].filter(x=>x.getAttribute('src'));
       await decode(imgs);
      }else{
       const gifStage=stage.querySelector('[data-testid="gym-gif-stage"]');
       if(!gifStage)throw Error('Passo a passo sem imagens');
       const imgs=[...gifStage.querySelectorAll('img')].filter(x=>x.getAttribute('src'));
       await decode(imgs);
      }
      if(root.querySelector('[data-testid="no-visual-stage"]'))throw Error('Placeholder apesar de passo a passo disponível');
      photos++;
     }else if(!buttons[1].disabled)throw Error('Passo a passo sem mídia marcado como disponível');
    }catch(e){failed.push({i,id:row.id,kind:row.kind,error:String(e)});}
   }
   return {failed,animations,photos,fallbacks,dynamic,disabled,unavailable};
  },{start,end});
  failures.push(...report.failed);animationChecked+=report.animations;photoChecked+=report.photos;animationFallbacks+=report.fallbacks;dynamicAnimations+=report.dynamic;disabledAnimations+=report.disabled;disabledAnimationEntries.push(...report.unavailable);checked+=end-start;
  console.log('DUAL_MODE',checked,'/',Math.max(0,Math.min(rows.length,limit)-startAt),'failed',failures.length,'animation',animationChecked,'photos',photoChecked,'offlineFallbacks',animationFallbacks);
 }
 const result={total:rows.length,rangeStart:startAt,rangeEnd:Math.min(rows.length,limit),checked,animationChecked,photoChecked,animationFallbacks,dynamicAnimations,disabledAnimations,disabledAnimationEntries,animationControlCoverageComplete:disabledAnimations===0&&animationChecked===checked,failures:failures.slice(0,500),pageErrors:pageErrors.slice(0,100),byCategory:rows.reduce((a,r)=>(a[r.kind]=(a[r.kind]||0)+1,a),{})};
 await writeFile(process.env.TF_QA_REPORT_PATH||'artifacts/qa-entire-catalog/dual-mode-report.json',JSON.stringify(result,null,2));
 console.log('DUAL_MODE_SUMMARY',JSON.stringify({...result,disabledAnimationEntries:undefined}));
 if(failures.length||pageErrors.length)process.exitCode=1;
 await context.close();
}finally{await browser.close()}
