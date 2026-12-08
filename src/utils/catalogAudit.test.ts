import test from 'node:test';
import assert from 'node:assert/strict';
import {EXERCISE_CATALOG,findCatalogExerciseById,resolveCatalogVisual} from '../data/exerciseCatalog';
import {VERIFIED_EXERCISE_VIDEOS,resolveExerciseVideo} from '../data/exerciseMedia';
import {matchCatalogExercise} from './workoutParser';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import {encodeSharedPlan,decodeSharedPlan} from './shareLink';
import {inferTrainingMethod, TRAINING_METHODS} from './setTracking';

test('catalog entries have unique identities, coherent visual paths, and step-by-step texts',()=>{
 const ids=new Set<string>();
 for(const tpl of EXERCISE_CATALOG){
  assert.ok(!ids.has(tpl.id),`Duplicate exercise ID: ${tpl.id}`);ids.add(tpl.id);
  assert.ok(tpl.name&&tpl.englishName);
  assert.ok(tpl.steps.length===3&&tpl.steps.every(Boolean),`${tpl.id} has incomplete guidance`);
  if(tpl.imagePaths){assert.ok(tpl.imagePaths.every(path=>!path.includes('..')&&/\.jpg$/i.test(path)),`Unsafe media path: ${tpl.id}`);}
 }
 assert.ok(ids.size>=60, 'Expected useful broad core catalog');
});
test('explicit dumbbells cannot show barbell or machine demonstrations',()=>{
 assert.equal(matchCatalogExercise('Supino reto com halteres')?.id,'supino-reto-halteres');
 assert.equal(matchCatalogExercise('Supino reto com barra')?.id,'supino-reto-barra');
 assert.equal(matchCatalogExercise('Supino reto na máquina')?.id,'supino-maquina');
 assert.equal(matchCatalogExercise('Agachamento Smith')?.id,'agachamento-smith');
 assert.equal(resolveCatalogVisual({name:'Supino reto barra',templateId:'supino-reto-barra',equipment:'Halteres'}),null);
});
test('short generic terms cannot choose arbitrary exercise',()=>{
 for(const query of ['Polia','Halteres','Máquina','Um exercício não cadastrado']) assert.equal(matchCatalogExercise(query),undefined);
});
test('changing a default plan note or equipment never serializes it as pristine preset',()=>{
 const modified=structuredClone(DEFAULT_WORKOUT_PLAN);
 modified.splits[0].exercises[0].notes='Personalizado pelo aluno';
 assert.equal(decodeSharedPlan(encodeSharedPlan(modified))?.splits[0].exercises[0].notes,'Personalizado pelo aluno');
 modified.splits[0].exercises[0].equipment='Máquina';
 const decoded=decodeSharedPlan(encodeSharedPlan(modified));
 assert.equal(decoded?.splits[0].exercises[0].equipment,'Máquina');
 assert.equal(decoded?.splits[0].exercises[0].templateId,'mobilidade-ombro-bastao');
 assert.equal(resolveCatalogVisual(decoded!.splits[0].exercises[0]),null);
});
test('default plan Treino B close-grip pulldown resolves demonstration and legacy Máquina compatibility holds',()=>{
 const treinoB=DEFAULT_WORKOUT_PLAN.splits.find(s=>s.id==='treino-b')!;
 const warmup=treinoB.exercises.find(e=>e.id==='b-w2')!;
 const main=treinoB.exercises.find(e=>e.id==='b-1')!;
 assert.equal(resolveCatalogVisual(warmup)?.id,'puxada-triangulo');
 assert.equal(resolveCatalogVisual(warmup)?.imagePaths?.length,2);
 assert.equal(resolveCatalogVisual(main)?.id,'puxada-triangulo');
 assert.equal(resolveCatalogVisual(main)?.imagePaths?.length,2);
 // Legacy saved plans with equipment:'Máquina' on cable-stack pulldown still resolve
 assert.equal(resolveCatalogVisual({name:'Puxada fechada na máq.',templateId:'puxada-triangulo',equipment:'Máquina'})?.id,'puxada-triangulo');
 // Strictly incompatible equipment must remain rejected
 for(const bad of ['Halteres','Barra','Peso corporal'] as const){
  assert.equal(resolveCatalogVisual({name:'Puxada fechada',templateId:'puxada-triangulo',equipment:bad}),null);
 }
 // Abbreviations and compatible equipment labels resolve accurately
 assert.equal(matchCatalogExercise('Puxada fechada na máq.')?.id,'puxada-triangulo');
 assert.equal(matchCatalogExercise('Puxada fechada na máquina')?.id,'puxada-triangulo');
});
test('verified CC-BY-SA 4.0 videos map strictly to existing catalog templates and compatible equipment',()=>{
 const ids=Object.keys(VERIFIED_EXERCISE_VIDEOS);
 assert.ok(ids.length>=40,'Expected verified CC video coverage');
 for(const id of ids){
  const asset=VERIFIED_EXERCISE_VIDEOS[id];
  const tpl=findCatalogExerciseById(id);
  assert.ok(tpl,`Video maps to missing template: ${id}`);
  assert.equal(asset.equipment,tpl.equipment,`Equipment mismatch on video ${id}`);
  assert.match(asset.url,/^https:\/\/wger\.de\/media\/exercise-video\//);
  assert.ok(asset.author && asset.license && asset.licenseUrl);
  assert.equal(resolveExerciseVideo({name:tpl.name,templateId:tpl.id,equipment:tpl.equipment})?.url,asset.url);
  assert.equal(resolveExerciseVideo({name:tpl.name,templateId:tpl.id,equipment:'Kettlebell'}),null);
 }
});
test('wide training techniques produce explicit instructions and correct selection',()=>{
 for(const method of ['straight','pyramid_up','pyramid_down','dropset','rest_pause','cluster','superset','giant_set','isometric','interval','failure','tempo','emom','amrap','myoreps','mechanical_dropset','gvt','fst7'] as const){
  assert.ok(TRAINING_METHODS[method].help.length>30);
 }
 for(const [name,method] of [['Remada EMOM 12 min','emom'],['Rosca 21 Myo-reps','myoreps'],['Supino 10x10 GVT','gvt'],['Rosca FST-7','fst7']] as const){
  assert.equal(inferTrainingMethod({id:name,name,sets:4,reps:'10',restSeconds:60}),method);
 }
});