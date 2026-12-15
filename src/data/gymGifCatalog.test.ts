import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGymGifCatalog, gymGifUrl, gymGifSourceId, CURATED_GYM_LINKS, GYM_GIF_BASE, GYM_GIF_PREFIX } from './gymGifCatalog';
import { EXERCISE_CATALOG,resolveCatalogVisual } from './exerciseCatalog';
import type { WorkoutExercise } from '../types/workout';
import { mergeCatalogs } from './catalogRegistry';
import { searchExerciseCatalog } from '../utils/catalogSearch';

test('all 1323 source identities resolve their own exact animation and reject changed equipment',async()=>{
  const catalog=await loadGymGifCatalog();
  assert.equal(catalog.length,1323);
  assert.equal(new Set(catalog.map(t=>t.id)).size,1323);
  const urls=new Set<string>();
  for(const t of catalog){
    const path=t.id.slice('gymgif:'.length);
    const url=gymGifUrl(t,t.equipment);
    assert.equal(url,GYM_GIF_BASE+'/'+path+'.gif',t.id);
    urls.add(url!);
    assert.equal(gymGifUrl(t,t.equipment==='Barra'?'Halteres':'Barra'),null,t.id);
    assert.equal(resolveCatalogVisual({id:'qa',name:t.name,templateId:t.id,equipment:t.equipment,sets:3,reps:'10',restSeconds:60})?.id,t.id);
    assert.equal(resolveCatalogVisual({id:'qa',name:t.name,templateId:t.id,equipment:t.equipment==='Barra'?'Halteres':'Barra',sets:3,reps:'10',restSeconds:60}),null);
  }
  assert.equal(urls.size,1323);
  assert.equal(searchExerciseCatalog(catalog,'',{},catalog.length).length,1323);
  const merged=mergeCatalogs(EXERCISE_CATALOG,catalog);
  const represented=new Set(merged.map(t=>gymGifSourceId(t)).filter(Boolean));
  assert.equal(represented.size,1323,'No source exercise may disappear when merging catalogs');
});
test('curated crosswalk only links to existing source identities; exact close-grip pulldown and equipment preserved',async()=>{
  const catalog=await loadGymGifCatalog();
  const ids=new Set(catalog.map(t=>t.id.slice('gymgif:'.length)));
  const curated=new Map(EXERCISE_CATALOG.map(t=>[t.id,t]));
  for(const [id,source] of Object.entries(CURATED_GYM_LINKS)){
    assert.ok(ids.has(source),source);
    assert.ok(curated.has(id),id);
    const template=curated.get(id)!;
    assert.equal(gymGifSourceId(template,template.equipment),source);
  }
  const triangle=curated.get('puxada-triangulo')!;
  assert.equal(gymGifSourceId(triangle,'Polia'),'lats/cable-lateral-pulldown-with-v-bar');
  assert.equal(gymGifSourceId(triangle,'Máquina'),'lats/cable-lateral-pulldown-with-v-bar');
  assert.equal(gymGifSourceId(triangle,'Halteres'),null);
  const custom={id:'qa',name:'Exercício particular',sets:3,reps:'12',restSeconds:60,gifPath:'https://untrusted.example/wrong.gif'} satisfies WorkoutExercise;
  assert.equal(gymGifUrl(resolveCatalogVisual(custom)),null);
  assert.equal(gymGifUrl(resolveCatalogVisual({...custom,templateId:'gymgif:abs/../../fake',equipment:'Peso corporal'})),null);
});

test('machine shoulder press uses seated machine and dumbbell goblet never shows kettlebell photos',async()=>{
 await loadGymGifCatalog();
 const base={id:'qa',name:'QA',sets:3,reps:'10',restSeconds:60};
 const shoulder=resolveCatalogVisual({...base,templateId:'desenvolvimento-maquina',equipment:'Máquina'});
 assert.match(gymGifUrl(shoulder,'Máquina')!,/lever-shoulder-press-v-2\.gif$/);
 const goblet=resolveCatalogVisual({...base,templateId:'agachamento-goblet',equipment:'Halteres'});
 assert.equal(goblet?.imagePaths,undefined);
 assert.match(gymGifUrl(goblet,'Halteres')!,/dumbbell-goblet-squat\.gif$/);
});

test('localization and extra photograph crosswalk cover stable identities without changing equipment',async()=>{
 const {default:names}=await import('./generated/gymNamesPt.json');
 const {default:pairs}=await import('./generated/reviewedPhotoPairs.json');
 const catalog=await loadGymGifCatalog();
 assert.equal(Object.keys(names).length,catalog.length);
 assert.equal(Object.keys(pairs).length,88);
 for(const t of catalog){const id=t.id.slice('gymgif:'.length);assert.ok((names as Record<string,string>)[id]?.trim());assert.equal(t.name,(names as Record<string,string>)[id]);const p=(pairs as Record<string,string[]>)[id];if(p)assert.deepEqual(t.imagePaths,p);}
 assert.equal(catalog.filter(t=>t.imagePaths?.length).length,228);
});

test('local poster paths are constrained to the known GIF host and source paths',async()=>{
 const {gymGifPosterUrl}=await import('./gymGifCatalog');
 const all=await loadGymGifCatalog();
 for(const t of all)assert.equal(gymGifPosterUrl(gymGifUrl(t)), '/demonstracoes/gif-v1/'+t.id.slice('gymgif:'.length)+'.webp');
 assert.equal(gymGifPosterUrl('https://example.org/a.gif'),null);
 assert.equal(gymGifPosterUrl(GYM_GIF_BASE+'/abs/../bad.gif'),null);
});

test('PT-BR source names distinguish exact equipment and neutral-grip variants',async()=>{
 const {default:names}=await import('./generated/gymNamesPt.json');
 const dictionary=names as Record<string,string>;
 const normalize=(name:string)=>name.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 assert.equal(new Set(Object.values(dictionary).map(normalize)).size,Object.keys(dictionary).length,'No two exercise variants should have identical PT-BR search names, ignoring case and accents');
 const incline='pectorals/dumbbell-incline-one-arm-press-on-exercise-ball';
 const neutral='triceps/dumbbell-incline-one-arm-hammer-press-on-exercise-ball';
 assert.notEqual(dictionary[incline],dictionary[neutral]);
 assert.match(dictionary[neutral],/pegada neutra/i);
 assert.match(dictionary[incline],/na bola suíça/i);
 assert.match(dictionary['delts/dumbbell-upright-row-back-pov'],/vista posterior/i);
});


test('open photo catalog reuses only unambiguous existing exact photo-pair and equipment identities',async()=>{
 const gym=await loadGymGifCatalog();
 const {loadExtendedCatalog}=await import('./extendedCatalog');
 const {normalizeText}=await import('../utils/textNormalization');
 const open=(await loadExtendedCatalog()).filter(t=>t.id.startsWith('open:'));
 let added=0;
 for(const t of open){
  const exact=gym.filter(g=>g.equipment===t.equipment&&normalizeText(g.englishName)===normalizeText(t.englishName));
  if(exact.length===1||!t.imagePaths||t.imagePaths.length<2||new Set(t.imagePaths).size<2)continue;
  const matches=gym.filter(g=>g.equipment===t.equipment&&JSON.stringify(g.imagePaths)===JSON.stringify(t.imagePaths));
  if(matches.length!==1)continue;
  const g=matches[0];
  assert.equal(gymGifSourceId(t,t.equipment),g.id.slice(GYM_GIF_PREFIX.length),t.id);
  assert.equal(gymGifSourceId(t,t.equipment==='Barra'?'Halteres':'Barra'),null,t.id);
  added++;
 }
 assert.equal(added,134);
 const t=open.find(t=>t.id==='open:Advanced_Kettlebell_Windmill')!;
 assert.equal(gymGifSourceId(t,t.equipment),'abs/kettlebell-advanced-windmill');
 assert.equal(gymGifSourceId({...t,id:'open:Other_Movement'},t.equipment),null);
 assert.equal(gymGifSourceId({...t,imagePaths:['Other_Movement/0.jpg','Other_Movement/1.jpg']},t.equipment),null);
 const {resolveDemonstration}=await import('./exerciseDemonstrations');
 const demo=resolveDemonstration({id:'qa-open',templateId:t.id,name:t.name,equipment:t.equipment});
 assert.equal(demo.source,'primary');
 assert.ok(demo.gif?.endsWith('/abs/kettlebell-advanced-windmill.gif'));
 assert.ok(demo.photos.length>=2);
});
