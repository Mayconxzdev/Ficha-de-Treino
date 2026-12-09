import test from 'node:test';
import assert from 'node:assert/strict';
import {planRelease,reserveBudget,LIMITS} from '../../scripts/media-release.mjs';
const asset=(role:string,n:number)=>({role,exerciseId:'biceps/curl',captureId:'capture-one',file:'curl/'+n+(role==='animation'?'.mp4':'.jpg'),sha256:String(n).repeat(64),bytes:100,atMs:n*500});
const sequence=()=>({exerciseId:'biceps/curl',captureId:'capture-one',kind:'motion',rights:{status:'approved',evidence:'fixture evidence',license:'fixture CC0'},review:{status:'approved',evidence:'fixture reviewer'},assets:[asset('animation',1),asset('frame',2),asset('frame',3)]});
test('release rejects mixed captures, duplicate identities, unreviewed rights, unordered frames and false static animation',()=>{
 const m=()=>({schema:1,sequences:[sequence()]});
 for(const mutate of [(s:any)=>s.assets[1].captureId='other',(s:any)=>s.rights.status='pending',(s:any)=>s.review.evidence='',(s:any)=>s.assets[2].atMs=0,(s:any)=>s.kind='static',(s:any)=>s.assets[2].sha256=s.assets[1].sha256,(s:any)=>s.assets[2].file='../other.jpg']){
 const x=m();mutate(x.sequences[0]);assert.throws(()=>planRelease(x))}
 assert.equal(planRelease(m()).bytes,300);
});
test('lifetime budget reserves before upload and refuses unknown or exceeded counts',()=>{
 const plan=planRelease({schema:1,sequences:[sequence()]});
 assert.deepEqual(reserveBudget({schema:1,bytes:0,classA:0,classB:0},plan),{schema:1,bytes:300,classA:3,classB:3});
 assert.throws(()=>reserveBudget(null,plan));
 assert.throws(()=>reserveBudget({schema:1,bytes:LIMITS.bytes-299,classA:0,classB:0},plan));
 assert.throws(()=>reserveBudget({schema:1,bytes:0,classA:LIMITS.classA-2,classB:0},plan));
 assert.throws(()=>reserveBudget({schema:1,bytes:0,classA:0,classB:LIMITS.classB-2},plan));
});
