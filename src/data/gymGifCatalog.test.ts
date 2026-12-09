import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGymGifCatalog, gymGifUrl, gymGifSourceId, CURATED_GYM_LINKS, GYM_GIF_BASE } from './gymGifCatalog';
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
