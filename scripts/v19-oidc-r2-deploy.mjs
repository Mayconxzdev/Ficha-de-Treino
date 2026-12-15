// GitHub Actions -> private Cloudflare R2, no long-lived Cloudflare API secret.
// Cloudflare Worker verifies GitHub OIDC signature AND exact repository/ref/workflow.
import {createHash} from 'node:crypto';
import {readFile,readdir,stat} from 'node:fs/promises';
import {join,relative,sep} from 'node:path';
import {planPreviewUpload} from './preview-upload-plan.mjs';

const BASE='https://meu-treino-v19-preview.meutreino-mayconxzdev.workers.dev';
const AUDIENCE='meu-treino-v19-preview-upload';
const MAX_MEDIA=7000,MAX_TOTAL=180_000_000;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function walk(directory,prefix){
 const list=[];
 async function inner(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const file=join(dir,entry.name);
   if(entry.isSymbolicLink())throw Error('Symlink not accepted: '+file);
   if(entry.isDirectory())await inner(file);
   else if(entry.isFile()){
    const rel=relative(directory,file).split(sep).join('/');
    const st=await stat(file);
    if(!st.size||st.size>24_000_000)throw Error('File size out of bounds: '+rel);
    list.push({file,key:prefix+rel,size:st.size});
   }
  }
 }
 await inner(directory);return list;
}
let token=null,tokenExp=0,renewal=null;
async function getToken(){
 if(token&&Date.now()<tokenExp-90000)return token;
 if(renewal)return renewal;
 renewal=(async()=>{
  const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
  url.searchParams.set('audience',AUDIENCE);
  // GitHub's short-lived OIDC mint endpoint can transiently return 502/504.
  // Retry only the identity request, never print or persist its token.
  let data=null,reason='unavailable';
  for(let attempt=0;attempt<6;attempt++){
   try{
    const req=await fetch(url,{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,Accept:'application/json'},signal:AbortSignal.timeout(25000)});
    if(req.ok){data=await req.json();break;}
    reason='HTTP '+req.status;
    if(![429,500,502,503,504].includes(req.status))break;
   }catch(error){reason=String(error?.name||'network');}
   await sleep(Math.min(12000,1000*Math.pow(2,attempt)));
  }
  if(!data)throw Error('GitHub Actions OIDC unavailable after retries: '+reason);
  if(typeof data.value!=='string'||data.value.split('.').length!==3)throw Error('Missing valid OIDC token');
  const claim=JSON.parse(Buffer.from(data.value.split('.')[1],'base64url').toString('utf8'));
  token=data.value;tokenExp=claim.exp*1000;
  return token;
 })();
 try{return await renewal;}finally{renewal=null;}
}
async function requestAsset(method,key,sha,bytes){
 const url=BASE+'/_deploy/'+key.split('/').map(encodeURIComponent).join('/');
 for(let attempt=0;attempt<4;attempt++){
  const jwt=await getToken();
  const headers={Authorization:'Bearer '+jwt,...(method==='PUT'?{'Content-Length':String(bytes.length),'X-Content-SHA256':sha,'Content-Type':'application/octet-stream'}:{})};
  try{
   const res=await fetch(url,{method,headers,body:method==='PUT'?bytes:undefined,signal:AbortSignal.timeout(60000)});
   if(method==='HEAD'&&(res.status===204||res.status===404))return res;
   if(method==='PUT'&&res.status===204)return res;
   if([429,500,502,503,504].includes(res.status)){await sleep(700*Math.pow(2,attempt));continue;}
   throw Error(method+' '+key+' failed HTTP '+res.status+' '+(await res.text()).slice(0,100));
  }catch(error){if(attempt===3)throw error;await sleep(700*Math.pow(2,attempt));}
 }
 throw Error('Request retries exhausted');
}
const media=await walk('public/demonstracoes','media/demonstracoes/');
// Vite copies public/demonstracoes into dist; never upload that 138 MB a second time.
// The preview Worker serves /demonstracoes/* directly from the same private R2 bucket.
const site=(await walk('dist','site/')).filter(item=>!item.key.startsWith('site/demonstracoes/'));
if(media.length<6178||media.length>MAX_MEDIA||site.length<7)throw Error('Unexpected source files media='+media.length+' site='+site.length);
const files=[...media,...site];
const bytes=files.reduce((sum,item)=>sum+item.size,0);
if(bytes>MAX_TOTAL)throw Error('Preview exceeds 180MB safety budget '+bytes);
console.log('V19_SOURCE_INVENTORY',JSON.stringify({media:media.length,site:site.length,bytes}));
let uploaded=0,skipped=0;
async function publishPhase(batch){
 let next=0;
 async function runner(){
 while(next<batch.length){
  const item=batch[next++];
  const data=await readFile(item.file);
  if(data.byteLength!==item.size)throw Error('File changed during deploy '+item.key);
  const sha=createHash('sha256').update(data).digest('hex');
  const found=await requestAsset('HEAD',item.key);
  if(found.status===204&&found.headers.get('x-content-sha256')===sha){skipped++;}
  else{const written=await requestAsset('PUT',item.key,sha,data);if(written.headers.get('x-content-sha256')!==sha)throw Error('Upload digest acknowledgement mismatch '+item.key);uploaded++;}
  const total=uploaded+skipped;
  if(total%300===0)console.log('V19_UPLOAD_PROGRESS',total,'/',files.length,'uploaded',uploaded,'skipped',skipped);
 }
}
 // Concurrent independent files, with SHA checks and safe retries; 24 is bounded.
 await Promise.all(Array.from({length:Math.min(24,batch.length)},runner));
}
// Do not publish HTML referencing resources that have not been uploaded yet.
// Old hashed assets remain available; this is not a transactional R2 release.
for(const phase of planPreviewUpload(files)){
 await publishPhase(phase);
 console.log('V19_PHASE_COMPLETE',phase.length,phase.length===1?phase[0].key:'assets');
}
console.log('V19_R2_COMPLETE',JSON.stringify({media:media.length,site:site.length,uploaded,skipped,bytes}));
const probes=['/','/manifest.webmanifest','/sw.js','/demonstracoes/gif-v1/abductors/lever-seated-hip-abduction.webp','/demonstracoes/photo-v1/3_4_Sit-Up/0.webp','/demonstracoes/anatomical-v1/assets/ab-wheel/frame-1.svg'];
for(const path of probes){
 const response=await fetch(BASE+path,{signal:AbortSignal.timeout(20000)});
 if(response.status!==200||response.headers.get('x-media-source')!=='r2')throw Error('Preview failed '+path+' '+response.status);
 console.log('V19_PREVIEW_OK',path,response.status,response.headers.get('content-type'));
}
const health=await fetch(BASE+'/__health');
if(!health.ok||(await health.json()).preview!=='v19')throw Error('Preview health failed');
console.log('V19_PREVIEW_DEPLOY_OK',BASE);
