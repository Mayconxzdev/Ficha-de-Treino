// Safe public preview smoke: no user JWT, valid invite token, or write operation.
import assert from 'node:assert/strict';
const preview='https://meu-treino-v19-preview.meutreino-mayconxzdev.workers.dev';
const api='https://kdjfabewdldvcrharzzp.supabase.co/functions/v1/';
const fetchSafe=(url,options={})=>fetch(url,{...options,signal:AbortSignal.timeout(20000)});
async function assertStatus(url,options,expected,name){
 const res=await fetchSafe(url,options);
 const body=res.status===expected?'':(await res.text()).slice(0,200);
 assert.equal(res.status,expected,name+' got '+res.status+' '+body);
 console.log('V19_SMOKE_OK',name,'HTTP',res.status);
 return res;
}
await assertStatus(preview+'/__health',{},200,'Workers health');
const home=await assertStatus(preview+'/',{},200,'V19 HTML');
assert.match(home.headers.get('content-type')||'',/text\/html/i,'Preview did not serve HTML');
assert.ok((await home.clone().text()).includes('<meta name="meu-treino-release" content="v20-integridade-cargas" />'),'Expected the V20 data-integrity release on preview');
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
for(const fn of ['training-offer','training-share','training-assessment','account-delete']){
 const endpoint=api+fn;
 const pre=await assertStatus(endpoint,{method:'OPTIONS',headers:{Origin:preview,'Access-Control-Request-Method':'POST'}},204,fn+' preview CORS');
 assert.equal(pre.headers.get('access-control-allow-origin'),preview,fn+' preview origin blocked');
 await assertStatus(endpoint,{method:'GET',headers:{Origin:preview}},405,fn+' method guard');
}
for(const fn of ['training-offer','training-share','training-assessment']){
 await assertStatus(api+fn,{method:'POST',headers:{Origin:preview,'Content-Type':'application/json'},body:'{"action":"read","token":"invalid"}'},400,fn+' invalid invite token');
}
await assertStatus(api+'account-delete',{method:'POST',headers:{Origin:preview,'Content-Type':'application/json'},body:'{"confirmation":"EXCLUIR MINHA CONTA"}'},401,'account deletion requires JWT');
// CORS must not authorize an unrelated origin. No valid invite or account is used.
for(const fn of ['training-offer','training-share','training-assessment','account-delete']){
 const res=await fetchSafe(api+fn,{method:'OPTIONS',headers:{Origin:'https://not-authorized.invalid','Access-Control-Request-Method':'POST'}});
 assert.notEqual(res.headers.get('access-control-allow-origin'),'https://not-authorized.invalid',fn+' reflected foreign origin');
 assert.notEqual(res.headers.get('access-control-allow-origin'),'*',fn+' allowed all origins');
}
const head=await assertStatus(preview+'/demonstracoes/photo-v1/3_4_Sit-Up/0.webp',{method:'HEAD'},200,'Media HEAD');
assert.match(head.headers.get('content-type')||'',/image\/webp/i);
assert.ok(Number(head.headers.get('content-length'))>0);
await assertStatus(preview+'/demonstracoes/photo-v1/missing-qa-v19-absolute/0.webp',{},404,'Missing media not replaced with HTML');
await assertStatus(preview+'/_deploy/site/index.html',{method:'HEAD'},401,'Unauthenticated upload metadata denied');
assert.match(home.headers.get('content-security-policy')||'',/frame-ancestors 'none'/);
assert.equal(home.headers.get('x-content-type-options'),'nosniff');
assert.match(home.headers.get('cache-control')||'',/no-store/);
console.log('V19_PREVIEW_AND_ENDPOINTS_APPROVED — no personal account read or mutated.');
