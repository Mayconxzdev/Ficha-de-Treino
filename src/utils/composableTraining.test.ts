import test from 'node:test';
import assert from 'node:assert/strict';
import type {WorkoutExercise,WorkoutSplit,WorkoutPlan,SetEntry} from '../types/workout';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import {resolveFields,resolveStages,fieldPatch,previousFieldValue,snapshotFields} from './exerciseMetrics';
import {getPrescription,validPrescription} from './trainingPrescription';
import {validStages} from './trainingStructure';
import {compileWorkoutFlow,nextPendingStep} from './workoutFlow';
import {updateSetProgress,getExerciseProgress,toggleSetCompletion} from './workoutLogic';
import {createWorkoutSession,nextWorkoutProgress} from './diary';
import {summarizeExerciseMetrics} from './metricHistory';
import {cloneForStudent,validateTrainerPlan} from '../trainer/planUtils';
import {encodeSharedPlan,decodeSharedPlan} from './shareLink';
import {measurementGoals} from './measurementInference';
import {parseWorkoutText} from './workoutParser';
import {goalStatus} from './metricDefinitions';
import {stageCompletionPatch,allStagesDone} from './stageProgress';
const make=(partial:Partial<WorkoutExercise>={}):WorkoutExercise=>({id:'test',name:'Movimento novo',sets:2,reps:'',restSeconds:0,...partial});
const splitOf=(...exercises:WorkoutExercise[]):WorkoutSplit=>({id:'s',code:'A',title:'Teste',focus:'',exercises});
const planOf=(split:WorkoutSplit):WorkoutPlan=>({...DEFAULT_WORKOUT_PLAN,id:'composable-test',source:'custom',studentName:'QA',splits:[split]});
const custom={id:'custom-force',label:'Força de tração',unit:'N',kind:'decimal' as const,aggregate:'max' as const,direction:'higher' as const};
const exercise=make({prescription:{customFields:[custom],fields:[{id:'power',goal:{min:'180',max:'220'}},{id:custom.id}],targets:[{}, {fields:[{id:'distanceM'}]}]}});
const empty: SetEntry={completed:false,loadKg:'',actualReps:''};
test('arbitrary combinations and row overrides are independent of technique',()=>{
 assert.deepEqual(resolveFields(exercise,0).map(f=>f.id),['power',custom.id]);
 assert.deepEqual(resolveFields(exercise,1).map(f=>f.id),['distanceM']);
 assert.deepEqual(resolveFields(make({prescription:{fields:[]}}),0),[]);
});
test('custom numeric field retains unit and aggregation; goal comparison supports ranges',()=>{
 const field=resolveFields(exercise,0)[1];assert.equal(field.unit,'N');
 assert.deepEqual(fieldPatch(empty,field,'12,5'),{metrics:{[custom.id]:'12.5'}});
 assert.equal(goalStatus('200',{min:'180',max:'220'}),'within');
 assert.equal(goalStatus('179',{min:'180'}),'outside');
});
test('condition adds its own variable even when no other metrics are selected',()=>{
 const ex=make({prescription:{fields:[],endCondition:{type:'metric',fieldId:'distanceM',value:'400'}}});
 assert.equal(resolveFields(ex,0)[0].id,'distanceM');assert.deepEqual(resolveFields(ex,0)[0].goal,{min:'400'});
});
test('mixed termination conditions have a guided sequence, not a false interval timer',()=>{
 const ex=make({prescription:{fields:[{id:'heartRate'}],endCondition:{type:'time',seconds:30},targets:[{}, {endCondition:{type:'manual'}}]}});
 assert.equal(getPrescription(ex).canTimer,false);
 assert.deepEqual(compileWorkoutFlow(splitOf(ex)).filter(s=>s.kind==='work').map(s=>s.end.type),['time','manual']);
});
test('structured stages can inherit or replace metrics, recovery has no compulsory fields',()=>{
 const ex=make({prescription:{fields:[{id:'actualReps'}],stages:[{id:'a',name:'Ativação',purpose:'work',endCondition:{type:'manual'}},{id:'b',name:'Pausa',purpose:'recovery',endCondition:{type:'time',seconds:15}},{id:'c',name:'Isometria',purpose:'work',fields:[{id:'durationSeconds'}],endCondition:{type:'time',seconds:10}}]}});
 assert.deepEqual(resolveStages(ex,0).map(s=>s.resolvedFields.map(f=>f.id)),[['actualReps'],[],['durationSeconds']]);
 assert.deepEqual(snapshotFields(ex),[[],[]]);
 assert.equal(compileWorkoutFlow(splitOf(ex)).filter(s=>s.kind==='work').length,6);
});
test('explicit group compiles round robin with unequal numbers of sets',()=>{
 const a=make({id:'a',sets:2,prescription:{group:'X',fields:[]}}),b=make({id:'b',sets:3,restSeconds:30,prescription:{group:'X',fields:[]}});
 const flow=compileWorkoutFlow(splitOf(a,b));
 assert.deepEqual(flow.filter(s=>s.kind==='work').map(s=>s.id),['a:0','b:0','a:1','b:1','b:2']);
 assert.equal(flow.filter(s=>s.kind==='rest').length,2);
 assert.equal(nextPendingStep(flow,{}),0);
});
test('custom results survive session snapshots, compare only compatible units, reset next session',()=>{
 const f=resolveFields(exercise,0)[1],split=splitOf(exercise);
 let progress=updateSetProgress({},exercise,0,{metrics:{[custom.id]:'120',power:'200'}});
 progress=toggleSetCompletion(progress,exercise,0).nextProgress;
 const s=createWorkoutSession(split,planOf(split),progress)!,logged=s.exercises[0];
 assert.equal(previousFieldValue(logged,0,f),'120');
 assert.equal(previousFieldValue(logged,0,{...f,unit:'kg'}),'');
 assert.equal(summarizeExerciseMetrics(logged).find(m=>m.label===custom.label)?.value,'120');
 assert.equal(summarizeExerciseMetrics(logged).find(m=>m.label==='Potência')?.met,1);
 assert.equal(getExerciseProgress(nextWorkoutProgress(progress,split),exercise).setEntries?.[0]?.metrics,undefined);
});
test('partially completed stage survives history without marking entire set complete',()=>{
 const ex=make({prescription:{fields:[],stages:[{id:'a',name:'Tração',purpose:'work',fields:[{id:'power'}],endCondition:{type:'manual'}},{id:'b',name:'Pausa',purpose:'recovery',endCondition:{type:'time',seconds:15}}]}});
 const split=splitOf(ex),progress=updateSetProgress({},ex,0,{segments:[{stageId:'a',completed:true,loadKg:'',actualReps:'',metrics:{power:'220'}}]});
 const s=createWorkoutSession(split,planOf(split),progress)!;assert.ok(s);
 assert.equal(s.exercises[0].setsCompleted,0);
 assert.equal(summarizeExerciseMetrics(s.exercises[0]).find(m=>m.scope==='Tração')?.value,'220');
});
test('coach clone and share preserve custom definitions, stages, conditions and overrides',()=>{
 const ex=make({prescription:{...exercise.prescription,methodName:'Meu protocolo',stages:[{id:'a',name:'Etapa A',purpose:'work',fields:[{id:custom.id}],endCondition:{type:'metric',fieldId:custom.id,value:'120'}}]}});
 const plan=planOf(splitOf(ex));assert.ok(validateTrainerPlan(plan));assert.ok(validPrescription(ex.prescription));
 assert.deepEqual(cloneForStudent(plan).splits[0].exercises[0].prescription,ex.prescription);
 assert.deepEqual(decodeSharedPlan(encodeSharedPlan(plan))?.splits[0].exercises[0].prescription,ex.prescription);
});
test('invalid custom ids, duplicate metrics, duplicate stages and unknown conditions rejected',()=>{
 assert.equal(validPrescription({fields:[{id:'not-known'}]}),false);
 assert.equal(validPrescription({fields:[{id:'power'},{id:'power'}]}),false);
 assert.equal(validPrescription({customFields:[{...custom,id:'__proto__'}]}),false);
 assert.equal(validPrescription({endCondition:{type:'time',seconds:0}}),false);
 const stage={id:'a',name:'A',purpose:'work',endCondition:{type:'manual'}};
 assert.equal(validStages([stage,stage]),false);
});
test('explicit unit inference handles independent watt and heart rate ranges',()=>{
 const values=measurementGoals('180-220 W, 140 a 155 bpm, 80 rpm, RPE 6');
 assert.deepEqual(values.find(v=>v.id==='power')?.goal,{min:'180',max:'220'});
 assert.deepEqual(values.find(v=>v.id==='heartRate')?.goal,{min:'140',max:'155'});
 assert.equal(values.find(v=>v.id==='cadence')?.goal?.value,'80');
});
test('import distance intervals retain measurement fields rather than reps',()=>{
 const ex=parseWorkoutText('Treino A\nCorrida 5x400 m 60s').plan.splits[0].exercises[0];
 assert.ok(ex);assert.equal(ex.sets,5);assert.ok(resolveFields(ex,0).some(f=>f.id==='distanceM'));
 assert.ok(!resolveFields(ex,0).some(f=>f.id==='actualReps'));
});

test('structured set cannot complete before its final stage; reopening stage clears parent',()=>{
 const ex=make({prescription:{fields:[],stages:[{id:'a',name:'A',purpose:'work',endCondition:{type:'manual'}},{id:'b',name:'B',purpose:'recovery',endCondition:{type:'time',seconds:10}}]}});
 const stages=resolveStages(ex,0);const first={...empty,...stageCompletionPatch(empty,stages[0],stages)};
 assert.equal(first.completed,false);assert.equal(allStagesDone(first,stages),false);
 const second={...first,...stageCompletionPatch(first,stages[1],stages)};assert.equal(second.completed,true);
 assert.equal(stageCompletionPatch(second,stages[0],stages,false).completed,false);
 assert.equal(stageCompletionPatch(first,stages[1],stages,true,true).completed,false);
});
