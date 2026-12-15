import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import {readLegacyLoadRecovery} from './legacyLoadRecovery';
import {collectStoredLoads,restoreMissingLoads} from './storedLoadRecovery';
import type {DiaryDocument} from '../types/diary';
import {userStorageKey} from '../cloud/scopedStorage';
const uid='00000000-0000-4000-8000-000000000099',other='00000000-0000-4000-8000-000000000088';
const current=():DiaryDocument=>({schemaVersion:3,plan:structuredClone(DEFAULT_WORKOUT_PLAN),progress:{},sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:DEFAULT_WORKOUT_PLAN.splits[0].id});
test('legacy scoped progress recovers a previously typed load without exposing other accounts or fabricating completed sessions',()=>{
 const d=current(),ex=d.plan.splits[0].exercises.find(x=>!x.hideWeightInput)!;
 const map=new Map([
  [userStorageKey(uid,'ficha_plan_v2'),JSON.stringify(d.plan)],
  [userStorageKey(uid,'ficha_progress_v2'),JSON.stringify({[ex.id]:{completedSets:[false,false],weightKg:'',setEntries:[{completed:false,loadKg:'48.5',actualReps:'11'}]}})],
  [userStorageKey(other,'ficha_progress_v2'),JSON.stringify({[ex.id]:{completedSets:[true],weightKg:'900'}})]
 ]);
 const storage={getItem:(k:string)=>map.get(k)??null};
 const recovered=readLegacyLoadRecovery(uid,d,storage);
 assert.equal(recovered.length,1);
 const values=collectStoredLoads(recovered[0].diary);
 assert.equal(values.some(x=>x.loadKg==='48.5'&&!x.completed),true);
 assert.equal(values.some(x=>x.loadKg==='900'),false);
 assert.equal(recovered[0].diary.sessions.length,0);
 const output=restoreMissingLoads(d,recovered[0].diary);
 assert.equal(output.count,1);
 assert.equal(output.document.progress[ex.id].setEntries?.[0].loadKg,'48.5');
 assert.equal(d.progress[ex.id],undefined);
});
test('invalid or incomplete legacy browser data is ignored safely',()=>{
 const d=current(),store=new Map([[userStorageKey(uid,'ficha_diary_v3'),'{invalid'],
   [userStorageKey(uid,'ficha_plan_v2'),JSON.stringify({splits:[{exercises:[{sets:999}]}]})],
   [userStorageKey(uid,'ficha_progress_v2'),JSON.stringify({foo:{setEntries:'invalid'}})]]);
 const results=readLegacyLoadRecovery(uid,d,{getItem:(k:string)=>store.get(k)??null});
 assert.deepEqual(results,[]);
});

test('recovers old standalone session and archive keys without changing the active diary',()=>{
 const d=current(),ex=d.plan.splits[0].exercises.find(x=>!x.hideWeightInput)!;
 const s={id:'old-session',date:'2026-12-08',finishedAt:'2026-12-08T13:00:00Z',splitId:'A',splitLabel:'Treino A',planId:d.plan.id,
  exercises:[{exerciseId:ex.id,name:ex.name,equipment:ex.equipment,setsPlanned:ex.sets,setsCompleted:0,completedSets:[false],
    reps:'12',weightKg:'',setEntries:[{completed:false,loadKg:'53',actualReps:'10'}]}],completedSets:0,totalSets:ex.sets};
 const a={id:'old-cycle',archivedAt:'2026-12-09T17:00:00Z',plan:d.plan,
  progress:{[ex.id]:{completedSets:[false],weightKg:'',setEntries:[{completed:false,loadKg:'58',actualReps:'8'}]}}};
 const map=new Map([[userStorageKey(uid,'ficha_sessions_v3'),JSON.stringify([s])],[userStorageKey(uid,'ficha_archives_v3'),JSON.stringify([a])]]);
 const recovered=readLegacyLoadRecovery(uid,d,{getItem:(k:string)=>map.get(k)??null});
 assert.deepEqual(recovered.map(x=>x.source),['sessoes-legadas','fichas-legadas']);
 assert.equal(collectStoredLoads(recovered[0].diary).some(x=>x.loadKg==='53'&&!x.completed),true);
 assert.equal(collectStoredLoads(recovered[1].diary).some(x=>x.loadKg==='58'&&!x.completed),true);
 assert.equal(d.sessions.length,0);
});
