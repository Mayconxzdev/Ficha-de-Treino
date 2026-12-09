import test from 'node:test';
import assert from 'node:assert/strict';
import {EXERCISE_CATALOG,findCatalogExerciseById,resolveCatalogIdentity,resolveCatalogVisual} from '../data/exerciseCatalog';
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
test('anatomical animation registry uses verified rights-cleared SVG sequences with equipment safety',()=>{
 const entries=Object.entries(VERIFIED_EXERCISE_VIDEOS);
 assert.ok(entries.length>=80,`Expected broad anatomical animation coverage, got ${entries.length}`);
 for(const [id,asset] of entries){
  const tpl=findCatalogExerciseById(id);
  assert.ok(tpl,`Animation maps to missing template: ${id}`);
  assert.equal(asset.kind,'anatomical');
  assert.equal(asset.format,'svg-sequence');
  assert.equal(asset.frameUrls.length,3);
  assert.ok(asset.author && asset.license==='CC-BY-SA 4.0' && asset.licenseUrl);
 }
 assert.equal(resolveExerciseVideo({name:'Supino reto com barra',templateId:'supino-reto-barra',equipment:'Barra'})?.slug,'bench-press');
 assert.equal(resolveExerciseVideo({name:'Abdominal canoa',templateId:'abdominal-canoa',equipment:'Peso corporal'})?.slug,'hollow-body-hold');
 assert.equal(resolveExerciseVideo({name:'Kettlebell Swing',templateId:'kettlebell-swing',equipment:'Kettlebell'})?.slug,'kettlebell-swing');
 assert.equal(resolveExerciseVideo({name:'Burpee',templateId:'burpee',equipment:'Peso corporal'})?.slug,'burpee');
 assert.equal(resolveExerciseVideo({name:'Polichinelo',templateId:'polichinelo',equipment:'Peso corporal'})?.slug,'jumping-jack');
 assert.equal(resolveExerciseVideo({name:'Agachamento sumô',templateId:'agachamento-sumo',equipment:'Halteres'})?.slug,'dumbbell-sumo-squat');
 // Intentional omissions and mismatched equipment remain null
 assert.equal(resolveExerciseVideo({name:'Rosca Scott HBH',templateId:'rosca-scott-barra-h',equipment:'Barra H'}),null);
 assert.equal(resolveExerciseVideo({name:'Agachamento livre',templateId:'agachamento-livre',equipment:'Kettlebell'}),null);
});
test('semantic catalog audit: no cross-movement reused photos and corrected T-Bar/Arnold/EZ/Machine mappings hold',()=>{
 const seenImages=new Map<string,string>();
 for(const tpl of EXERCISE_CATALOG){
  if(!tpl.imagePaths)continue;
  const key=tpl.imagePaths.join('|');
  const prev=seenImages.get(key);
  assert.equal(prev,undefined,`Duplicate photo pair ${key} between ${prev} and ${tpl.id}`);
  seenImages.set(key,tpl.id);
 }
 assert.equal(findCatalogExerciseById('remada-cavalinho')?.imagePaths?.[0],'T-Bar_Row_with_Handle/0.jpg');
 assert.equal(findCatalogExerciseById('remada-cavalinho')?.equipment,'Barra T');
 assert.equal(findCatalogExerciseById('desenvolvimento-arnold')?.imagePaths?.[0],'Arnold_Dumbbell_Press/0.jpg');
 assert.equal(findCatalogExerciseById('rosca-direta-w')?.imagePaths?.[0],'EZ-Bar_Curl/0.jpg');
 assert.equal(findCatalogExerciseById('voador-inverso')?.imagePaths?.[0],'Reverse_Machine_Flyes/0.jpg');
 assert.equal(findCatalogExerciseById('agachamento-goblet')?.imagePaths?.[0],'Goblet_Squat/0.jpg');
 assert.equal(findCatalogExerciseById('roda-abdominal')?.imagePaths?.[0],'Ab_Roller/0.jpg');
 assert.equal(findCatalogExerciseById('agachamento-sumo')?.imagePaths,undefined);
 assert.equal(findCatalogExerciseById('abdominal-canoa')?.imagePaths,undefined);
 assert.equal(findCatalogExerciseById('kettlebell-swing')?.imagePaths,undefined);
 assert.equal(findCatalogExerciseById('rosca-scott-barra-h')?.equipment,'Barra H');
 assert.equal(findCatalogExerciseById('rosca-scott-barra-h')?.imagePaths,undefined);
 // Rosca Scott HBH resolves its anatomical muscles (biceps/forearms) even without verified photos, including legacy b-6 templates
 const b6=DEFAULT_WORKOUT_PLAN.splits.find(s=>s.id==='treino-b')!.exercises.find(e=>e.id==='b-6')!;
 assert.equal(b6.templateId,'rosca-scott-barra-h');
 assert.deepEqual(resolveCatalogIdentity(b6)?.primaryMuscles,['biceps']);
 assert.deepEqual(resolveCatalogIdentity({name:'Rosca Scott HBH',templateId:'rosca-scott',equipment:'Barra H'})?.primaryMuscles,['biceps']);
 assert.equal(resolveCatalogVisual(b6)?.id,'rosca-scott-barra-h');
 assert.equal(resolveCatalogVisual(b6)?.imagePaths,undefined);
 // Compatible Barra label still resolves T-Bar Row on legacy prescriptions, whereas dumbbells never do
 assert.equal(resolveCatalogVisual({name:'Remada cavalinho',templateId:'remada-cavalinho',equipment:'Barra'})?.id,'remada-cavalinho');
 assert.equal(resolveCatalogVisual({name:'Remada cavalinho',templateId:'remada-cavalinho',equipment:'Halteres'}),null);
});
test('wide training techniques produce explicit instructions and correct selection',()=>{
 for(const method of ['straight','pyramid_up','pyramid_down','dropset','rest_pause','cluster','superset','giant_set','isometric','interval','failure','tempo','emom','amrap','myoreps','mechanical_dropset','gvt','fst7'] as const){
  assert.ok(TRAINING_METHODS[method].help.length>30);
 }
 for(const [name,method] of [['Remada EMOM 12 min','emom'],['Rosca 21 Myo-reps','myoreps'],['Supino 10x10 GVT','gvt'],['Rosca FST-7','fst7']] as const){
  assert.equal(inferTrainingMethod({id:name,name,sets:4,reps:'10',restSeconds:60}),method);
 }
});