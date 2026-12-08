import assert from 'node:assert/strict';
import test from 'node:test';
import type { DiaryDocument } from '../types/diary';
import type { WorkoutExercise } from '../types/workout';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import { createWorkoutSession, hasUserData, nextWorkoutProgress, parseDiaryBackup } from './diary';
import { findLastExerciseSets, getSetEntries, inferTrainingMethod, setTarget, formatLastSets } from './setTracking';
import { toggleSetCompletion, updateSetProgress } from './workoutLogic';
import { getExerciseGifUrl } from '../data/exerciseGifs';
import { resolveCatalogVisual } from '../data/exerciseCatalog';

const ex:WorkoutExercise={id:'pyramid-test',name:'Supino com halteres (pirâmide crescente)',templateId:'supino-reto-halteres',equipment:'Halteres',sets:3,reps:'12-10-8',restSeconds:120};

test('pyramid series targets are individualized rather than one generic weight',()=>{
 assert.equal(inferTrainingMethod(ex),'pyramid_up');
 assert.deepEqual([0,1,2].map(i=>setTarget(ex,i)),['12','10','8']);
 let progress={};
 progress=updateSetProgress(progress,ex,0,{loadKg:'12',actualReps:'12'});
 progress=updateSetProgress(progress,ex,1,{loadKg:'14',actualReps:'10'});
 progress=updateSetProgress(progress,ex,2,{loadKg:'16',actualReps:'8'});
 assert.deepEqual(getSetEntries((progress as Record<string,any>)[ex.id],ex).map(s=>s.loadKg),['12','14','16']);
 assert.deepEqual(getSetEntries((progress as Record<string,any>)[ex.id],ex).map(s=>s.actualReps),['12','10','8']);
});

test('session snapshot keeps each actual load/reps and never mutates when starting another session',()=>{
 const plan={...DEFAULT_WORKOUT_PLAN,splits:[{id:'s',code:'Teste',title:'Teste',focus:'',exercises:[ex]}]};
 let progress=updateSetProgress({},ex,0,{loadKg:'12',actualReps:'12'});
 progress=updateSetProgress(progress,ex,1,{loadKg:'14',actualReps:'10'});
 progress=updateSetProgress(progress,ex,2,{loadKg:'16',actualReps:'8'});
 for(let i=0;i<3;i++) progress=toggleSetCompletion(progress,ex,i).nextProgress;
 const session=createWorkoutSession(plan.splits[0],plan,progress,'2026-12-08','', '2026-12-08T11:00:00.000Z');
 assert.ok(session);
 assert.deepEqual(session.exercises[0].setEntries?.map(x=>x.loadKg),['12','14','16']);
 assert.deepEqual(session.exercises[0].setEntries?.map(x=>x.actualReps),['12','10','8']);
 const reset=nextWorkoutProgress(progress,plan.splits[0]);
 assert.deepEqual(getSetEntries(reset[ex.id],ex).map(v=>v.completed),[false,false,false]);
 assert.deepEqual(getSetEntries(reset[ex.id],ex).map(v=>v.actualReps),['','','']);
 assert.deepEqual(getSetEntries(reset[ex.id],ex).map(v=>v.loadKg),['12','14','16']);
 assert.equal(session.exercises[0].setEntries?.[0]?.completed,true);
 const last=findLastExerciseSets([session],ex);
 assert.equal(last?.exerciseId,ex.id);
 assert.ok(formatLastSets(last,ex).includes('16 kg'));
});

test('drop-set stages and cluster technique survive backup roundtrip',()=>{
 const drop:WorkoutExercise={...ex,trainingMethod:'dropset',sets:1,reps:'10'};
 let progress=updateSetProgress({},drop,0,{segments:[{loadKg:'30',actualReps:'8'},{loadKg:'24',actualReps:'5'}]});
 progress=toggleSetCompletion(progress,drop,0).nextProgress;
 const plan={...DEFAULT_WORKOUT_PLAN,splits:[{id:'s',code:'A',title:'A',focus:'',exercises:[drop]}]};
 const doc:DiaryDocument={schemaVersion:3,plan,progress,sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:'s'};
 assert.equal(hasUserData(doc),true);
 assert.equal(parseDiaryBackup(JSON.stringify(doc)).progress[drop.id].setEntries?.[0].segments?.[1].loadKg,'24');
 assert.equal(inferTrainingMethod({...drop,trainingMethod:'cluster'}),'cluster');
});

test('unverified movements never inherit a generic but wrong shoulder-press or bench animation',()=>{
 assert.equal(getExerciseGifUrl({id:'custom',name:'Outro tipo de supino',sets:3,reps:'12',restSeconds:60}),null);
 assert.equal(resolveCatalogVisual({...ex,equipment:'Barra'}),null);
 assert.ok(resolveCatalogVisual(ex));
 assert.equal(getExerciseGifUrl(ex)?.includes('dumbbell-bench-press'),true);
});

test('old v3 saved single weight remains readable per-set',()=>{
 const legacy={completedSets:[true,false,false],weightKg:'20'};
 assert.deepEqual(getSetEntries(legacy,ex).map(x=>x.loadKg),['20','20','20']);
});