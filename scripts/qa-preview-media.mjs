// One-shot operator QA: verify every generated public media object exists on a Deploy Preview.
// HEAD first; GET+SHA-256 when metadata cannot prove byte length. No accounts, cookies, mutations or secrets.
import {readdir,stat,mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join,relative,sep,extname} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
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
const counts={},failures=[];let cursor=0,done=0,bodyVerified=0;
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
function assertResponse(res,item){
 const type=res.headers.get('content-type')||'';
 assert.equal(res.status,200,'HTTP '+res.status);
 assert.equal(type.split(';')[0].toLowerCase(),mime[extname(item.file).toLowerCase()],'MIME '+type);
 if(isWorkers)assert.equal(res.headers.get('x-media-source'),'r2','Expected R2 origin');
}
async function check(item){
 const url=base+'/'+item.file.split('/').map(encodeURIComponent).join('/');
 for(let i=0;i<2;i++){
  try{
   const headers={'User-Agent':'MeuTreino-ExhaustivePreviewQA/1.1','Accept-Encoding':'identity'};
   const res=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(16000),redirect:'error',headers});
   assertResponse(res,item);
   const length=res.headers.get('content-length');
   // Cloudflare can omit Content-Length on HEAD for compressible SVG/JSON.
   // Never count missing/mismatched length as success: GET and hash the decoded body.
   if(length===null||Number(length)!==item.size||res.headers.has('content-encoding')){
     const body=await fetch(url,{method:'GET',signal:AbortSignal.timeout(16000),redirect:'error',headers});
     assertResponse(body,item);
     const actual=Buffer.from(await body.arrayBuffer());
     const expected=await readFile(join(root,item.file.slice('demonstracoes/'.length)));
     assert.equal(actual.byteLength,item.size,'Decoded body size');
     assert.equal(sha256(actual),sha256(expected),'Decoded body SHA-256');
     bodyVerified++;
   }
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
const report={base,total:tasks.length,passed:tasks.length-failures.length,failed:failures.length,bodyVerified,counts,failures};
await mkdir('artifacts/qa-entire-catalog',{recursive:true});
await writeFile('artifacts/qa-entire-catalog/preview-mirror.json',JSON.stringify(report,null,2));
console.log('PREVIEW_MEDIA_AUDIT',JSON.stringify({total:report.total,passed:report.passed,failed:report.failed,bodyVerified:report.bodyVerified,counts:report.counts,firstFailures:failures.slice(0,20)}));
if(failures.length)process.exitCode=1;
