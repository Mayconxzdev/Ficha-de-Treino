import assert from 'node:assert/strict';
import test from 'node:test';
import type { LoggedExercise, WorkoutSession } from '../types/diary';
import type { SetEntry, WorkoutExercise } from '../types/workout';
import { findLastExerciseSets, formatPreviousSet, previousLoadPatch, formatLastSets } from './setTracking';

const ex: WorkoutExercise = { id:'ex', name:'Supino', templateId:'bench', equipment:'Barra', sets:3, reps:'12-10-8', restSeconds:60 };
const entry = (loadKg:string, actualReps:string, completed=true, durationSeconds=''):SetEntry => ({loadKg, actualReps, completed, durationSeconds});
const log: LoggedExercise = { exerciseId:'ex', name:'Supino', templateId:'bench', equipment:'Barra', setsPlanned:3, setsCompleted:2, completedSets:[true,false,true], reps:'12-10-8', weightKg:'99', setEntries:[entry('20','11'),entry('99','9',false),entry('0','')] };
const session = (id:string, finishedAt:string, exercises:LoggedExercise[], note?:string):WorkoutSession => ({id,date:finishedAt.slice(0,10),finishedAt,splitId:'a',splitLabel:'A',planId:'p',exercises,completedSets:2,totalSets:3,note});

test('history uses only completed sets and never substitutes target reps',()=>{
 assert.equal(formatPreviousSet(log,0,'load'),'20 kg × 11 reps');
 assert.equal(formatPreviousSet(log,1,'load'),'—');
 assert.equal(formatPreviousSet(log,2,'load'),'0 kg');
 assert.equal(formatPreviousSet(log,3,'load'),'—');
 assert.equal(formatLastSets(log,ex),'1ª: 20 kg × 11 reps · 3ª: 0 kg');
});
test('legacy history is clearly weight-only and limited to completed series',()=>{
 const legacy={...log,setEntries:undefined};
 assert.equal(formatPreviousSet(legacy,0,'load'),'99 kg');
 assert.equal(formatPreviousSet(legacy,1,'load'),'—');
});
test('copy preserves completed sets, explicit zero, reps and notes; no fabricated new sets',()=>{
 assert.deepEqual(previousLoadPatch(entry('','7',false),log,0,'load'),{loadKg:'20'});
 assert.equal(previousLoadPatch(entry('0','',false),log,0,'load'),null);
 assert.equal(previousLoadPatch(entry('','',true),log,0,'load'),null);
 assert.equal(previousLoadPatch(entry('','',false),log,1,'load'),null);
 assert.equal(previousLoadPatch(entry('','',false),log,5,'load'),null);
 assert.equal(previousLoadPatch(entry('','',false),log,0,'reps-only'),null);
});
test('timed and bodyweight exercises display only relevant recorded values',()=>{
 const timed={...log,setEntries:[entry('30','4',true,'45')]};
 assert.equal(formatPreviousSet(timed,0,'time'),'45 s × 4 reps');
 assert.equal(formatPreviousSet(timed,0,'reps-only'),'4 reps');
 assert.deepEqual(previousLoadPatch(entry('','',false),timed,0,'time'),{durationSeconds:'45'});
 assert.equal(previousLoadPatch(entry('','',false,'20'),timed,0,'time'),null);
});
test('recovered conflict snapshots and mismatched equipment are not previous training',()=>{
 const older=session('real','2026-12-01T10:00:00Z',[log]);
 const recovered=session('recovered','2026-12-08T11:00:00Z',[{...log,weightKg:'500'}],'Recuperado durante a mesclagem de dispositivos');
 const different=session('different','2026-12-07T11:00:00Z',[{...log,equipment:'Halteres'}]);
 assert.equal(findLastExerciseSets([recovered,different,older],ex),log);
 assert.equal(findLastExerciseSets([recovered,different],ex),null);
});
