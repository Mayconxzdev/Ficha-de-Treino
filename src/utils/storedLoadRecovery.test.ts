import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import {collectStoredLoads,restoreMissingLoads} from './storedLoadRecovery';
import type {DiaryDocument} from '../types/diary';
const plan=structuredClone(DEFAULT_WORKOUT_PLAN);
const exercise=plan.splits[0].exercises.find(e=>!e.hideWeightInput)!;
const base=():DiaryDocument=>({schemaVersion:3,plan,progress:{},sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:plan.splits[0].id});
test('recovers typed but unmarked weights from current progress, archive and session without inventing completed sets',()=>{
 const d=base(),unmarked={completed:false,loadKg:'37.5',actualReps:''};
 d.progress[exercise.id]={completedSets:Array(exercise.sets).fill(false),weightKg:'37.5',setEntries:[unmarked]};
 d.archivedPlans=[{id:'old',archivedAt:'2026-12-11T12:00:00Z',kind:'cycle',plan,progress:{[exercise.id]:{completedSets:[false],weightKg:'42',setEntries:[{...unmarked,loadKg:'42'}]}}}];
 d.sessions=[{id:'session-1',date:'2026-12-08',finishedAt:'2026-12-08T18:00:00Z',splitId:plan.splits[0].id,splitLabel:'A',planId:plan.id,completedSets:1,totalSets:3,exercises:[{exerciseId:exercise.id,name:exercise.name,equipment:exercise.equipment,templateId:exercise.templateId,setsPlanned:3,setsCompleted:1,completedSets:[true,false,false],reps:'12',weightKg:'35',setEntries:[{completed:true,loadKg:'35',actualReps:'10'},{...unmarked,loadKg:'38'}]}]}];
 const records=collectStoredLoads(d);
 assert.equal(records.filter(r=>r.origin==='sessao').length,2);
 assert.ok(records.some(r=>r.origin==='sessao'&&r.loadKg==='35'&&r.completed));
 assert.ok(records.some(r=>r.origin==='sessao'&&r.loadKg==='38'&&!r.completed));
 assert.ok(records.some(r=>r.origin==='progresso'&&r.loadKg==='37.5'&&!r.completed));
 assert.ok(records.some(r=>r.origin==='arquivada'&&r.loadKg==='42'&&!r.completed&&r.archivedAt==='2026-12-11'));
 assert.equal(d.archivedPlans[0].progress?.[exercise.id]?.setEntries?.[0].loadKg,'42','read-only');
});
test('recovery ignores invalid loads and does not misidentify archived date as workout date',()=>{
 const d=base();d.progress[exercise.id]={completedSets:[false],weightKg:'',setEntries:[{completed:false,loadKg:'abc',actualReps:''}]};
 assert.deepEqual(collectStoredLoads(d),[]);
 d.archivedPlans=[{id:'old',archivedAt:'2026-12-05T12:00:00Z',plan,progress:{[exercise.id]:{completedSets:[false],weightKg:'20',setEntries:[{completed:false,loadKg:'20',actualReps:''}]}}}];
 const ref=collectStoredLoads(d)[0];
 assert.equal(ref.origin,'arquivada');assert.equal(ref.archivedAt,'2026-12-05');assert.equal(ref.completed,false);
});

test('restores only blank noncompleted loads from exact exercise identity without changing history',()=>{
 const current=base(),backup=base();
 const e=plan.splits[0].exercises.find(x=>x.sets>=3&&!x.hideWeightInput)!;
 current.progress[e.id]={completedSets:[false,true,false],weightKg:'',setEntries:[{completed:false,loadKg:'',actualReps:''},{completed:true,loadKg:'60',actualReps:'8'}]};
 backup.progress[e.id]={completedSets:[true,true,false],weightKg:'',setEntries:[{completed:true,loadKg:'42.5',actualReps:'10'},{completed:true,loadKg:'70',actualReps:'8'},{completed:false,loadKg:'39',actualReps:''}]};
 const result=restoreMissingLoads(current,backup);
 assert.equal(result.count,2);
 assert.equal(result.document.progress[e.id].setEntries?.[0].loadKg,'42.5');
 assert.equal(result.document.progress[e.id].setEntries?.[1].loadKg,'60');
 assert.equal(result.document.progress[e.id].setEntries?.[1].completed,true);
 assert.equal(result.document.progress[e.id].setEntries?.[2].loadKg,'39');
 assert.equal(result.document.sessions.length,0);
 assert.equal(current.progress[e.id].setEntries?.[0].loadKg,'','no mutation');
 const mismatched={...backup,plan:{...backup.plan,splits:backup.plan.splits.map(s=>({...s,exercises:s.exercises.map(x=>x.id===e.id?{...x,equipment:'Máquina' as const}:x)}))}};
 assert.equal(restoreMissingLoads(current,mismatched).count,0);
 assert.equal(restoreMissingLoads(result.document,backup).count,0);
});
