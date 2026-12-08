import test from 'node:test';
import assert from 'node:assert/strict';
import {recentDeletionSession,validDeletionBody,DELETE_CONFIRMATION} from '../../supabase/functions/account-delete/policy';
import {clearDeletedAccountStorage,deletedAccountKey,userStorageKey} from './scopedStorage';
const A='00000000-0000-4000-8000-000000000001',B='00000000-0000-4000-8000-000000000002',S='00000000-0000-4000-8000-000000000003';
const now=100000;
const claims={sub:A,role:'authenticated',session_id:S,amr:[{method:'oauth',timestamp:now-60}]};
test('deletion requires exact explicit confirmation; arbitrary target rejected',()=>{
 assert.equal(validDeletionBody({confirmation:DELETE_CONFIRMATION}),true);
 for(const value of [null,[],{}, {confirmation:'yes'}, {confirmation:DELETE_CONFIRMATION,user_id:B}])assert.equal(validDeletionBody(value),false);
});
test('verified recent authentication must belong to account and valid session',()=>{
 assert.equal(recentDeletionSession(claims,A,now),S);
 for(const c of [{...claims,sub:B},{...claims,role:'anon'},{...claims,is_anonymous:true},{...claims,session_id:'bad'},{...claims,amr:[{method:'oauth',timestamp:now-601}]},{...claims,amr:[{method:'token_refresh',timestamp:now-1}]},{...claims,amr:[{method:'oauth',timestamp:now+31}]}])assert.equal(recentDeletionSession(c,A,now),null);
});
test('local removal purges account data and fingerprint without touching other accounts',()=>{
 const data=new Map<string,string>();
 const storage:Storage={get length(){return data.size},clear:()=>data.clear(),getItem:k=>data.get(k)??null,key:i=>[...data.keys()][i]??null,removeItem:k=>{data.delete(k)},setItem:(k,v)=>{data.set(k,v)}};
 storage.setItem(userStorageKey(A,'diary'),'a');storage.setItem(userStorageKey(A,'plan'),'a');storage.setItem('ficha_cloud_saved_fingerprint_'+A,'a');storage.setItem(userStorageKey(B,'diary'),'b');storage.setItem('theme','dark');
 clearDeletedAccountStorage(storage,A);
 assert.equal(storage.getItem(userStorageKey(A,'diary')),null);
 assert.equal(storage.getItem(userStorageKey(A,'plan')),null);
 assert.equal(storage.getItem('ficha_cloud_saved_fingerprint_'+A),null);
 assert.equal(storage.getItem(userStorageKey(B,'diary')),'b');
 assert.equal(storage.getItem('theme'),'dark');
 assert.equal(storage.getItem(deletedAccountKey(A)),'1');
});
