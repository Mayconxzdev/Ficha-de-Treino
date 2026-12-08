import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import type { DiaryDocument } from '../types/diary';
import { createPrivateBackup, openPrivateBackup, restorePrivateBackup, sameBytes } from './privateBackup';

const uid='a0000000-0000-4000-8000-000000000001',nextUid='b0000000-0000-4000-8000-000000000002';
const m='measure-c0000000-0000-4000-8000-000000000003';
const photo1=`${uid}/${m}/d0000000-0000-4000-8000-000000000004.jpg`;
const photo2=`${uid}/${m}/e0000000-0000-4000-8000-000000000005.jpg`;
const jpeg=Uint8Array.from([255,216,255,224,1,2,3,255,217]); // Synthetic bytes, no private pictures.
const password='a unique backup test phrase';
function diary(paths:string[]=[]):DiaryDocument {
  return {schemaVersion:3,plan:structuredClone(DEFAULT_WORKOUT_PLAN),sessions:[],progress:{},
    measurements:[{id:m,date:'2026-12-08',weightKg:68,photoPaths:paths,notes:'private note'}],
    archivedPlans:[],sessionDates:{},activeSplitId:DEFAULT_WORKOUT_PLAN.splits[0]?.id??''};
}
const read=async()=>new Blob([jpeg],{type:'image/jpeg'});

test('encrypted backup round trip includes bytes and metadata; password and content stay private',async()=>{
 const encrypted=await createPrivateBackup(diary([photo1]),uid,password,read);
 assert.ok(!(await encrypted.text()).includes('private note'));
 assert.ok(!(await encrypted.text()).includes(uid));
 const opened=await openPrivateBackup(encrypted,password);
 assert.equal(opened.diary.measurements[0].weightKg,68);
 assert.equal(opened.photos[0].path,photo1);
 assert.ok(sameBytes(opened.photos[0].jpeg,jpeg));
 const second=await createPrivateBackup(diary([photo1]),uid,password,read);
 assert.ok(!sameBytes(new Uint8Array(await encrypted.arrayBuffer()),new Uint8Array(await second.arrayBuffer())));
});
test('wrong password and tampering fail closed before any photo restore',async()=>{
 const encrypted=await createPrivateBackup(diary([photo1]),uid,password,read);
 await assert.rejects(openPrivateBackup(encrypted,'a different long password'),/Senha incorreta/);
 const bytes=new Uint8Array(await encrypted.arrayBuffer());bytes[bytes.length-1]^=1;
 await assert.rejects(openPrivateBackup(new Blob([bytes]),password),/corrompido/);
});
test('missing or foreign photographs fail the entire export',async()=>{
 await assert.rejects(createPrivateBackup(diary([photo1]),uid,password,async()=>{throw Error('unavailable');}),/unavailable/);
 await assert.rejects(createPrivateBackup(diary([photo1.replace(uid,nextUid)]),uid,password,read),/não pertencentes/);
 await assert.rejects(createPrivateBackup(diary([photo1]),uid,password,async()=>new Blob(['not jpeg'])),/Fotografia inválida/);
});
test('restoration remaps references to the signed-in owner, preserves newer measurement metadata, and reuses immutable objects',async()=>{
 const archive=await openPrivateBackup(await createPrivateBackup(diary([photo1]),uid,password,read),password);
 const current=diary();current.measurements[0].weightKg=70;
 const writes:string[]=[];
 const store={put:async(path:string)=>{writes.push(path);return 'existing' as const;},remove:async()=>{throw Error('must not delete existing objects');}};
 const restored=await restorePrivateBackup(archive,current,nextUid,store);
 assert.equal(restored.measurements[0].weightKg,70);
 assert.deepEqual(restored.measurements[0].photoPaths,[photo1.replace(uid,nextUid)]);
 assert.deepEqual(writes,[photo1.replace(uid,nextUid)]);
});
test('failed upload rolls back newly created objects only; current diary remains unchanged',async()=>{
 const archive=await openPrivateBackup(await createPrivateBackup(diary([photo1,photo2]),uid,password,read),password);
 const current=diary(),before=JSON.stringify(current),removed:string[]=[];
 await assert.rejects(restorePrivateBackup(archive,current,nextUid,{
  put:async path=>{if(path.endsWith(photo2.split('/').at(-1)!))throw Error('upload failure');return 'created';},
  remove:async paths=>{removed.push(...paths);},
 }),/upload failure/);
 assert.deepEqual(removed,[photo1.replace(uid,nextUid)]);
 assert.equal(JSON.stringify(current),before);
});
test('if the current account changes during an upload, newly restored files are rolled back',async()=>{
 const archive=await openPrivateBackup(await createPrivateBackup(diary([photo1]),uid,password,read),password);
 let changed=false;const removed:string[]=[];
 await assert.rejects(restorePrivateBackup(archive,diary(),nextUid,{
  put:async()=>{changed=true;return 'created';},
  remove:async paths=>{removed.push(...paths);},
 },()=>{if(changed)throw Error('changed');}),/changed/);
 assert.deepEqual(removed,[photo1.replace(uid,nextUid)]);
});
test('backup without photos is supported without any storage read',async()=>{
 const archive=await openPrivateBackup(await createPrivateBackup(diary(),uid,password,async()=>{throw Error('unexpected storage read');}),password);
 assert.equal(archive.photos.length,0);
});
