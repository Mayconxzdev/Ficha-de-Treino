import test from 'node:test';
import assert from 'node:assert/strict';
import {assessmentHandler,type AssessmentStore} from '../../supabase/functions/_shared/assessmentHandler';
import type {Profile} from '../../supabase/functions/_shared/assessmentProfile';
const origin='https://meutreino.cv', token='a'.repeat(64);
function setup(){
 let saved:Profile|null=null,calls=0;
 const store:AssessmentStore={read:async()=>{calls++;return saved?'submitted':'pending'},submit:async(_hash,_now,p)=>{calls++;if(saved)return false;saved=p;return true}};
 const handler=assessmentHandler(store,origin);
 return {request:(body:unknown,from=origin)=>handler(new Request(origin,{method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify(body)})),saved:()=>saved,calls:()=>calls};
}
test('one-time public capability does not return or replace sensitive responses',async()=>{
 const s=setup();const p={adult:'yes',screening:'review',goal:'muscle'};
 const r=await s.request({token,action:'submit',profile:p,consent:'assessment-v1'});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:'submitted'});
 const again=await s.request({token,action:'submit',profile:{...p,goal:'strength'},consent:'assessment-v1'});
 assert.equal(again.status,200);assert.deepEqual(s.saved(),p);
 assert.deepEqual(await (await s.request({token,action:'read'})).json(),{status:'submitted'});
});
test('malformed, unauthorized origin, oversized body, consent missing and invalid profiles rejected before database',async()=>{
 const s=setup();
 for(const body of [{token:'bad',action:'read'},{token,action:'submit',profile:{adult:'yes',screening:'none'}},{token,action:'submit',profile:{adult:'no',screening:'none'},consent:'assessment-v1'},{token,action:'submit',profile:{adult:'yes',screening:'none',diagnosis:'x'},consent:'assessment-v1'}])assert.equal((await s.request(body)).status,400);
 assert.equal((await s.request({token,action:'read'},'https://evil.test')).status,403);
 assert.equal((await s.request({token,action:'read',extra:'a'.repeat(2100)})).status,413);
 assert.equal(s.calls(),0);
});
test('revoked and expired tokens fail without leaking data',async()=>{
 const h=assessmentHandler({read:async()=>null,submit:async()=>false},origin);
 for(const action of ['read','submit']){const r=await h(new Request(origin,{method:'POST',body:JSON.stringify({token,action,profile:{adult:'yes',screening:'none'},consent:'assessment-v1'})}));assert.equal(r.status,404);assert.equal(r.headers.get('cache-control'),'no-store')}
});

test('new domain and legacy shared links remain authorized without wildcard CORS',async()=>{
 const s=setup();
 for(const origin of ['https://meutreino.cv','https://www.meutreino.cv','https://treinoficha.netlify.app']){
  const response=await s.request({token,action:'read'},origin);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('access-control-allow-origin'),origin);
 }
 const denied=await s.request({token,action:'read'},'https://evil.test');
 assert.equal(denied.status,403);
 assert.notEqual(denied.headers.get('access-control-allow-origin'),'https://evil.test');
});
