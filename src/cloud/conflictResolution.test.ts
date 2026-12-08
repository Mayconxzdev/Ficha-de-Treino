import assert from 'node:assert/strict';
import test from 'node:test';
import { decideConflictResolution } from './conflictResolution';
import type { DiaryDocument } from '../types/diary';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import { stableStringify } from '../utils/diary';

function snapshot(): DiaryDocument {
  return {schemaVersion:3, plan:structuredClone(DEFAULT_WORKOUT_PLAN), progress:{},
    sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:DEFAULT_WORKOUT_PLAN.splits[0]?.id??''};
}
test('merging a remote and local diary remains DIRTY until upload is acknowledged',()=>{
 const cloud=snapshot(), local=snapshot();
 const id=local.plan.splits[0].exercises[0].id;
 local.progress[id]={completedSets:[true,false,false],weightKg:'12',notes:'',setEntries:undefined};
 const outcome=decideConflictResolution('mesclar',local,cloud);
 assert.equal(outcome.requiresUpload,true);
 assert.equal(stableStringify(outcome.remoteBaseline),stableStringify(cloud));
 assert.notEqual(stableStringify(outcome.document),stableStringify(outcome.remoteBaseline));
 assert.equal(outcome.document.progress[id]?.completedSets[0],true);
});
test('using cloud snapshot is clean and does not upload data',()=>{
 const cloud=snapshot(),local=snapshot();
 local.plan.planTitle='X';
 const choice=decideConflictResolution('nuvem',local,cloud);
 assert.equal(choice.requiresUpload,false);
 assert.equal(choice.document,cloud);
 assert.equal(choice.remoteBaseline,cloud);
});
test('local overrides must retain remote CAS baseline for next write',()=>{
 const cloud=snapshot(),local=snapshot();
 local.plan.planTitle='Custom';
 const choice=decideConflictResolution('local',local,cloud);
 assert.equal(choice.requiresUpload,true);
 assert.equal(choice.document,local);
 assert.equal(choice.remoteBaseline,cloud);
});
