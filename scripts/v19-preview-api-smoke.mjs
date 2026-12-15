// Safe public preview smoke: no user JWT, valid invite token, or write operation.
import assert from 'node:assert/strict';
const preview='https://meu-treino-v19-preview.meutreino-mayconxzdev.workers.dev';
const api='https://kdjfabewdldvcrharzzp.supabase.co/functions/v1/';
const fetchSafe=(url,options={})=>fetch(url,{...options,signal:AbortSignal.timeout(20000)});
async function assertStatus(url,options,expected,name){
 const res=await fetchSafe(url,options);
 const body=(await res.text()).slice(0,200);
 assert.equal(res.status,expected,name+' got '+res.status+' '+body);
 console.log('V19_SMOKE_OK',name,'HTTP',res.status);
 return res;
}
await assertStatus(preview+'/__health',{},200,'Workers health');
const home=await assertStatus(preview+'/',{},200,'V19 HTML');
assert.match(await home.text().catch(()=>''),/./); // response body may already have been read: status is authoritative.
for(const file of [
 '/manifest.webmanifest',
 '/sw.js',
 '/demonstracoes/gif-v1/abductors/lever-seated-hip-abduction.webp',
 '/demonstracoes/photo-v1/3_4_Sit-Up/0.webp',
 '/demonstracoes/anatomical-v1/assets/ab-wheel/frame-1.svg'
]){
 const r=await assertStatus(preview+file,{},200,'R2 '+file);
 assert.equal(r.headers.get('X-Media-Source'),'r2','Should be served from private R2: '+file);
}
await assertStatus(preview+'/_deploy/site/forbidden.txt',{method:'PUT',body:'unsafe'},401,'Untrusted upload denied');
for(const fn of ['training-offer','training-share','account-delete']){
 const endpoint=api+fn;
 const pre=await assertStatus(endpoint,{method:'OPTIONS',headers:{Origin:preview,'Access-Control-Request-Method':'POST'}},204,fn+' preview CORS');
 assert.equal(pre.headers.get('access-control-allow-origin'),preview,fn+' preview origin blocked');
 await assertStatus(endpoint,{method:'GET',headers:{Origin:preview}},405,fn+' method guard');
}
for(const fn of ['training-offer','training-share']){
 await assertStatus(api+fn,{method:'POST',headers:{Origin:preview,'Content-Type':'application/json'},body:'{"action":"read","token":"invalid"}'},400,fn+' invalid invite token');
}
await assertStatus(api+'account-delete',{method:'POST',headers:{Origin:preview,'Content-Type':'application/json'},body:'{"confirmation":"EXCLUIR MINHA CONTA"}'},401,'account deletion requires JWT');
console.log('V19_PREVIEW_AND_ENDPOINTS_APPROVED — no personal account read or mutated.');
