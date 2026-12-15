// One-shot operator QA: verify every generated public media object exists on a Deploy Preview.
// HEAD requests do not transfer body bytes. No accounts, cookies, mutations or secrets.
import {readdir,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join,relative,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
const base=(process.env.TF_MEDIA_PREVIEW_URL||'').replace(/\/$/,'');
const isWorkers=base==='https://meu-treino-v19-preview.meutreino-mayconxzdev.workers.dev';
if(!isWorkers&&!/^https:\/\/deploy-preview-\d+--treinoficha\.netlify\.app$/.test(base))
 throw Error('Use only the exact V19 Workers preview or a Netlify deploy-preview hostname; production is not allowed.');
const root=resolve('public/demonstracoes');
const folders=['gif-v1','stages-v1','photo-v1','anatomical-v1','manual-v1','animation-v1','secondary-v2'];
const mime={'.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp4':'video/mp4','.json':'application/json','.gif':'image/gif'};
const tasks=[];
for(const folder of folders){
 const queue=[join(root,folder)];
 while(queue.length){
  const dir=queue.pop();
  for(const item of await readdir(dir,{withFileTypes:true})){
   const file=join(dir,item.name);
   if(item.isDirectory())queue.push(file);
   else if(item.isFile()){
     const extension=extname(item.name).toLowerCase();
     if(!mime[extension])throw Error('Unsupported media extension: '+item.name);
     tasks.push({file:'demonstracoes/'+relative(root,file).split(sep).join('/'),size:(await stat(file)).size});
   }
  }
 }
}
tasks.sort((a,b)=>a.file.localeCompare(b.file));
assert.ok(tasks.length>=6178&&tasks.length<=7000,'Unexpected media count '+tasks.length);
const counts={},failures=[];let cursor=0,done=0;
async function check(item){
 const url=base+'/'+item.file.split('/').map(encodeURIComponent).join('/');
 for(let i=0;i<2;i++){
  try{
   const res=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(16000),redirect:'follow',headers:{'User-Agent':'MeuTreino-ExhaustivePreviewQA/1.0'}});
   const type=res.headers.get('content-type')||'';
   assert.equal(res.status,200,'HTTP '+res.status);
   assert.equal(type.split(';')[0].toLowerCase(),mime[extname(item.file).toLowerCase()],'MIME '+type);
   if(isWorkers)assert.equal(res.headers.get('x-media-source'),'r2','Expected R2 origin');
   const length=Number(res.headers.get('content-length')||0);
   if((isWorkers||length>0)&&length!==item.size)
     throw Error('Unexpected content-length '+length+' versus '+item.size);
   return;
  }catch(e){
   if(i===1)throw Error(String(e?.message||e));
  }
 }
}
async function worker(){
 while(cursor<tasks.length){
  const index=cursor++;const item=tasks[index];
  try { await check(item); }catch(e){failures.push({file:item.file,error:String(e.message||e)});}
  const category=item.file.split('/')[1];counts[category]=(counts[category]||0)+1;
  done++;
  if(done%300===0)console.log('PREVIEW',done,'/',tasks.length,'failures',failures.length);
 }
}
await Promise.all(Array.from({length:12},()=>worker()));
const report={base,total:tasks.length,passed:tasks.length-failures.length,failed:failures.length,counts,failures};
await mkdir('artifacts/qa-entire-catalog',{recursive:true});
await writeFile('artifacts/qa-entire-catalog/preview-mirror.json',JSON.stringify(report,null,2));
console.log('PREVIEW_MEDIA_AUDIT',JSON.stringify({total:report.total,passed:report.passed,failed:report.failed,counts:report.counts,firstFailures:failures.slice(0,20)}));
if(failures.length)process.exitCode=1;
