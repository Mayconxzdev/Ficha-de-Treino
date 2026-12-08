import test from 'node:test';
import assert from 'node:assert/strict';
import {trainerAcceptanceBase} from './acceptanceBase';
import {acceptPlan,createTrainerDraft} from './planUtils';
import {diaryFingerprint} from '../utils/diaryFingerprint';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import type {DiaryDocument} from '../types/diary';
function doc():DiaryDocument{return {schemaVersion:3,plan:structuredClone(DEFAULT_WORKOUT_PLAN),progress:{},sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:'treino-a'};}
test('acceptance preserves work recorded offline even if cloud has never had a diary',()=>{
 const local=doc();local.measurements=[{id:'local',date:'2026-12-07',weightKg:70}];local.progress={'a-w1':{completedSets:[true],weightKg:'42'}};
 const next=acceptPlan(trainerAcceptanceBase(local,null,null),createTrainerDraft('Aluno QA'));
 assert.equal(next.measurements[0].id,'local');
 assert.equal(next.archivedPlans[0].progress?.['a-w1']?.weightKg,'42');
});
test('acceptance respects known synchronized baseline and merges divergent measurements',()=>{
 const baseline=doc();baseline.measurements=[{id:'base',date:'2026-12-01',weightKg:69}];
 const local=structuredClone(baseline);local.measurements.push({id:'local',date:'2026-12-02',weightKg:70});
 const remote=structuredClone(baseline);remote.measurements.push({id:'cloud',date:'2026-12-03',weightKg:71});
 const hash=diaryFingerprint(baseline);
 assert.equal(trainerAcceptanceBase(baseline,remote,hash),remote);
 assert.equal(trainerAcceptanceBase(local,baseline,hash),local);
 assert.deepEqual(new Set(trainerAcceptanceBase(local,remote,hash)?.measurements.map(m=>m.id)),new Set(['base','local','cloud']));
});
test('accepting a plan cannot silently discard archived plans',()=>{
 const old=doc();old.archivedPlans=Array.from({length:500},(_,i)=>({id:String(i),archivedAt:'2026-12-01',plan:old.plan}));old.measurements=[{id:'a',date:'2026-12-01'}];
 assert.throws(()=>acceptPlan(old,createTrainerDraft('QA')),/Limite de fichas/);
});
