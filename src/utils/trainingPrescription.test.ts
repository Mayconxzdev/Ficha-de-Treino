import test from 'node:test';
import assert from 'node:assert/strict';
import {getPrescription,restAfterSet,restForGroupedSet,validPrescription,parseSeconds} from './trainingPrescription';
import {intervalSchedule,intervalPosition} from './intervalSchedule';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import type {WorkoutExercise,WorkoutSplit,WorkoutPlan,ProgressMap} from '../types/workout';
import {getExerciseProgress,updateSetProgress,toggleSetCompletion} from './workoutLogic';
import {createWorkoutSession,nextWorkoutProgress} from './diary';
import {buildExerciseHistory} from './exerciseEvolution';
import {cloneForStudent,validateTrainerPlan} from '../trainer/planUtils';
import {encodeSharedPlan,decodeSharedPlan} from './shareLink';
import {parseWorkoutText} from './workoutParser';

const all=DEFAULT_WORKOUT_PLAN.splits.flatMap(s=>s.exercises);
const ex=(name:string)=>all.find(e=>e.name.includes(name))!;
const make=(partial:Partial<WorkoutExercise>):WorkoutExercise=>({id:'qa',name:'Exercício de teste',sets:3,reps:'12',restSeconds:60,...partial});
const splitOf=(...exercises:WorkoutExercise[]):WorkoutSplit=>({id:'split',code:'A',title:'QA',focus:'',exercises});
const planOf=(split:WorkoutSplit):WorkoutPlan=>({...DEFAULT_WORKOUT_PLAN,id:'qa-plan',source:'custom',studentName:'QA',splits:[split]});
test('ficha de referência: corrida 4 x 60s com 180s somente entre tiros',()=>{
 const exercise=ex('Corrida em HIIT'),p=getPrescription(exercise),phases=intervalSchedule(exercise);
 assert.equal(p.protocol,'hiit');assert.equal(p.metric,'cardio');assert.deepEqual(p.fields,['durationSeconds','speedKmh','distanceKm']);
 assert.deepEqual(p.rows.map(r=>r.workSeconds),[60,60,60,60]);assert.deepEqual(p.rows.map(r=>r.recoverySeconds),[180,180,180,0]);
 assert.equal(phases.reduce((sum,x)=>sum+x.seconds,0),780);assert.deepEqual(intervalPosition(phases,60),{index:1,remaining:180});
 assert.deepEqual(intervalPosition(phases,780),{index:7,remaining:0});
});
test('ficha de referência: abdominal remador Tabata, oito ciclos e quatro minutos',()=>{
 const exercise=ex('Abdominal remador'),p=getPrescription(exercise),phases=intervalSchedule(exercise);
 assert.equal(p.protocol,'tabata');assert.deepEqual(p.fields,['durationSeconds','actualReps']);assert.equal(p.rows.length,8);
 assert.ok(p.rows.every(r=>r.workSeconds===20&&r.recoverySeconds===10));assert.equal(phases.reduce((sum,x)=>sum+x.seconds,0),240);
});
test('ficha de referência: pirâmide crescente mantém 12, 10, 8 e carga individual sem preenchimento inventado',()=>{
 const exercise=ex('Desenvolvimento dos ombros na máq.'),p=getPrescription(exercise);
 assert.equal(p.method,'pyramid_up');assert.deepEqual(p.rows.map(r=>r.target),['12','10','8']);
 assert.deepEqual(p.fields,['loadKg','actualReps']);assert.equal(restAfterSet(exercise,0),120);
});
test('tipos de registro não confundem isometria, calistenia, cardio, assistência ou lastro',()=>{
 assert.equal(getPrescription(make({name:'Prancha',reps:'30s'})).metric,'duration');
 assert.equal(getPrescription(make({name:'Flexão de braços',equipment:'Peso corporal'})).metric,'reps');
 assert.equal(getPrescription(make({name:'Barra fixa com lastro',equipment:'Peso corporal'})).metric,'load-reps');
 assert.equal(getPrescription(make({name:'Barra fixa no Graviton'})).metric,'assisted-reps');
 assert.equal(getPrescription(make({name:'Bicicleta',reps:'15 min'})).metric,'cardio');
 assert.equal(getPrescription(make({name:'Prancha com peso',reps:'30s',prescribedLoad:'5 kg'})).metric,'load-duration');
 assert.equal(getPrescription(make({name:'Abdominal canoa (Tabata)',trainingMethod:'interval',reps:'20s'})).metric,'duration');
});
test('EMOM conta minutos, AMRAP conta voltas, e duração é independente do alvo de repetições',()=>{
 const emom=make({sets:10,reps:'12',trainingMethod:'emom',restSeconds:0,prescription:{metric:'reps'}});
 const p=getPrescription(emom);assert.equal(p.rows.length,10);assert.equal(p.rows[0].target,'12');assert.equal(intervalSchedule(emom).reduce((a,b)=>a+b.seconds,0),600);
 const amrap=make({sets:1,reps:'8 min',trainingMethod:'amrap',prescription:{metric:'duration-rounds',workSeconds:480}});
 assert.deepEqual(getPrescription(amrap).fields,['durationSeconds','actualRounds']);assert.equal(intervalSchedule(amrap)[0].seconds,480);
});
test('cronômetro não inventa protocolo incompleto e descanso explícito zero permanece zero',()=>{
 const x=make({trainingMethod:'interval',reps:'20s',prescription:{protocol:'tabata',needsReview:true}});
 assert.equal(getPrescription(x).canTimer,false);assert.equal(restAfterSet(x,0),0);
 assert.equal(restAfterSet(make({restSeconds:0}),0),0);assert.equal(parseSeconds("1'30\""),90);
});
test('treino agrupado não descansa até todos os exercícios da rodada concluírem',()=>{
 const a=make({id:'a',trainingMethod:'superset',restSeconds:0,prescription:{group:'A'}});
 const b=make({id:'b',trainingMethod:'superset',restSeconds:75,prescription:{group:'A'}});
 const split=splitOf(a,b),first=toggleSetCompletion({},a,0).nextProgress,second=toggleSetCompletion(first,b,0).nextProgress;
 assert.equal(restForGroupedSet(split,a,0,first),0);assert.equal(restForGroupedSet(split,b,0,second),75);
 assert.equal(restForGroupedSet(split,b,1,second),0);
});
test('personal: protocolo customizado, alvos individuais e etapas sobrevivem a cópia e compartilhamento',()=>{
 const exercise=make({trainingMethod:'cluster',prescription:{metric:'load-reps',microRestSeconds:15,targets:[{target:'3+3+3',load:'30 kg',recoverySeconds:120},{kind:'drop',target:'10',load:'20 kg'}],stageTargets:['3','3','3'],tempo:'3-1-1-0',sideMode:'per-side'}});
 const plan=planOf(splitOf(exercise));assert.ok(validateTrainerPlan(plan));
 const copied=cloneForStudent(plan);assert.deepEqual(copied.splits[0].exercises[0].prescription,exercise.prescription);assert.notEqual(copied.splits[0].exercises[0].id,exercise.id);
 const decoded=decodeSharedPlan(encodeSharedPlan(plan));assert.ok(decoded);assert.deepEqual(decoded.splits[0].exercises[0].prescription,exercise.prescription);
 assert.equal(restAfterSet(exercise,0),0);
});
test('prescrição não é resultado: cardio realizado entra no histórico e é limpo na próxima sessão',()=>{
 const exercise=make({name:'Corrida',sets:2,reps:'1 min',trainingMethod:'interval',prescription:{protocol:'hiit',workSeconds:60,recoverySeconds:30}});
 const split=splitOf(exercise),plan=planOf(split);
 let progress:ProgressMap=updateSetProgress({},exercise,0,{durationSeconds:'55',speedKmh:'9.5',distanceKm:'0.14'});
 progress=toggleSetCompletion(progress,exercise,0).nextProgress;
 progress=updateSetProgress(progress,exercise,1,{durationSeconds:'999',speedKmh:'99',distanceKm:'99'});
 const session=createWorkoutSession(split,plan,progress)!;
 assert.equal(session.exercises[0].metric,'cardio');
 const point=buildExerciseHistory([session])[0].points[0];assert.equal(point.totalSeconds,55);assert.equal(point.distanceKm,.14);assert.equal(point.speedKmh,9.5);
 const reset=nextWorkoutProgress(progress,split);const row=getExerciseProgress(reset,exercise).setEntries?.[0];
 assert.equal(row?.speedKmh,'');assert.equal(row?.distanceKm,'');assert.equal(row?.durationSeconds,'');
});
test('importador mantém prescrições e intervalos sem converter carga em realização',()=>{
 const plan=parseWorkoutText('Treino A\nSupino reto 3x12 60s 25kg\nCorrida HIIT 4 tiros de 1min 3 min entre tiros\nAbdominal remador (Tabata) 20s - 8x 10s').plan;
 const [strength,hiit,tabata]=plan.splits[0].exercises;
 assert.equal(strength.prescribedLoad,'25 kg');assert.equal(getExerciseProgress({},strength).weightKg,'');
 assert.equal(intervalSchedule(hiit).reduce((sum,x)=>sum+x.seconds,0),780);
 assert.equal(intervalSchedule(tabata).reduce((sum,x)=>sum+x.seconds,0),240);
});
test('prescrições inválidas não entram no plano',()=>{
 assert.equal(validPrescription({metric:'nonsense'}),false);assert.equal(validPrescription({workSeconds:-1}),false);
 assert.equal(validPrescription({targets:[{recoverySeconds:90000}]}),false);assert.equal(validPrescription({stageTargets:Array(31).fill('x')}),false);
});
test('ficha de referência: HIIT e Tabata habilitam execução guiada com etapas corretas',()=>{
 const hiit=ex('Corrida em HIIT');
 const hiitP=getPrescription(hiit);
 assert.equal(hiitP.canTimer,true);
 assert.equal(intervalSchedule(hiit).filter(s=>s.kind==='work').length,4);
 assert.equal(intervalSchedule(hiit).filter(s=>s.kind==='recovery').length,3);
 const tabata=ex('Abdominal remador');
 const tabataP=getPrescription(tabata);
 assert.equal(tabataP.canTimer,true);
 assert.equal(intervalSchedule(tabata).filter(s=>s.kind==='work').length,8);
 assert.equal(intervalSchedule(tabata).filter(s=>s.kind==='recovery').length,8);
});

test('catalog conditioning exercises do not get endurance inputs merely from their source category',()=>{
 assert.equal(getPrescription(make({name:'Burpee',templateId:'gymgif:cardio/burpee',equipment:'Peso corporal'})).metric,'reps');
 assert.equal(getPrescription(make({name:'Air Bike',templateId:'gymgif:abs/air-bike',equipment:'Peso corporal'})).metric,'reps');
});
