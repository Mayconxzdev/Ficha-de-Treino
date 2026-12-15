import test from 'node:test';
import assert from 'node:assert/strict';
import {requestBrowserStoragePersistence} from './storagePersistence';
test('already granted persistent storage does not request twice',async()=>{
 let count=0;
 assert.equal(await requestBrowserStoragePersistence({persisted:async()=>true,persist:async()=>{count++;return true}}),'granted');
 assert.equal(count,0);
});
test('browser refusal and unavailable API are handled without promising retention',async()=>{
 assert.equal(await requestBrowserStoragePersistence({persisted:async()=>false,persist:async()=>false}),'denied');
 assert.equal(await requestBrowserStoragePersistence({}),'unsupported');
 assert.equal(await requestBrowserStoragePersistence({persisted:async()=>{throw Error('blocked')},persist:async()=>true}),'unsupported');
});
