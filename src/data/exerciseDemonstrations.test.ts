import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {loadGymGifCatalog} from './gymGifCatalog';
import {resolveDemonstration,optimizedAnimation,mediaUrlsForExercises} from './exerciseDemonstrations';
import {EXERCISE_CATALOG} from './exerciseCatalog';
import type {WorkoutExercise} from '../types/workout';
import optimized from './generated/optimizedAnimations.json';
function exercise(id:string):WorkoutExercise{const t=EXERCISE_CATALOG.find(x=>x.id===id)!;assert.ok(t,id);return {id:'qa',templateId:t.id,name:t.name,equipment:t.equipment,sets:3,reps:'10',restSeconds:60}}
test('exact primary animation is selected for treadmill and concentration curl',async()=>{await loadGymGifCatalog();const a=resolveDemonstration(exercise('corrida-hiit'));const b=resolveDemonstration(exercise('corrida-continua'));assert.equal(a.source,'primary');assert.equal(a.gif,b.gif);assert.match(a.gif!,/cardio\/run-equipment\.gif$/);assert.ok(a.local);assert.match(resolveDemonstration(exercise('rosca-concentrada')).gif!,/dumbbell-concentration-curl\.gif$/);assert.equal(resolveDemonstration({...exercise('corrida-hiit'),equipment:'Halteres'}).gif,null);});
test('secondary is exact, missing variants are not substituted and hold is one static photo',async()=>{await loadGymGifCatalog();const tr=resolveDemonstration(exercise('triceps-testa-w'));assert.equal(tr.source,'secondary');assert.match(tr.video!,/ez-bar-skullcrusher\.mp4$/);assert.equal(resolveDemonstration(exercise('rosca-scott-barra-h')).source,'manual');assert.equal(resolveDemonstration(exercise('mobilidade-ombro-bastao')).manualFrames.length,3);const hang=resolveDemonstration(exercise('pendurada-passiva'));assert.equal(hang.source,null);assert.equal(hang.photos.length,1);});
test('local animation manifest points to existing files, and plan caches only exact public assets',async()=>{assert.ok(optimized.length>=87);for(const id of optimized){const m=optimizedAnimation('https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/'+id+'.gif')!;assert.ok(m,id);assert.ok(existsSync('public'+m.url),m.url);assert.ok(existsSync('public'+m.still),m.still);}assert.equal(optimizedAnimation('https://evil.invalid/a.gif'),null);const urls=await mediaUrlsForExercises([exercise('corrida-hiit'),exercise('corrida-continua'),exercise('triceps-testa-w')]);assert.equal(urls.length,new Set(urls).size);assert.ok(urls.some(s=>s.endsWith('/run-equipment.webp')));assert.ok(urls.some(s=>s.endsWith('.jpg')));assert.ok(urls.some(s=>s.endsWith('/ez-bar-skullcrusher.mp4')));});

test('secondary video frames are distinct, local and included in offline plan; primary has precedence',async()=>{
 await loadGymGifCatalog();
 const ex=exercise('triceps-testa-w'), demo=resolveDemonstration(ex);
 assert.equal(demo.videoFrames.length,2);
 assert.equal(new Set(demo.videoFrames).size,2);
 for(const url of demo.videoFrames)assert.ok(existsSync('public'+url),url);
 const urls=await mediaUrlsForExercises([ex,exercise('corrida-hiit')]);
 for(const url of demo.videoFrames)assert.ok(urls.includes(url),url);
 assert.ok(urls.includes('/demonstracoes/gif-v1/cardio/run-equipment.webp'));
 const primary=resolveDemonstration(exercise('rosca-concentrada'));
 assert.equal(primary.source,'primary');assert.equal(primary.video,null);
 assert.equal(primary.videoFrames.length,0);
});
test('all primary identities keep their exact GIF, real photo count and unique local poster',async()=>{
 const catalog=await loadGymGifCatalog();let pairs=0;
 for(const t of catalog){
  const e:WorkoutExercise={id:'qa',name:t.name,templateId:t.id,equipment:t.equipment,sets:3,reps:'10',restSeconds:60};
  const m=resolveDemonstration(e);
  assert.equal(m.source,'primary',t.id);assert.ok(m.gif?.endsWith(t.id.slice('gymgif:'.length)+'.gif'),t.id);
  assert.ok(m.poster&&existsSync('public'+m.poster),t.id);
  assert.equal(m.videoFrames.length,0);assert.equal(m.photos.length,new Set(m.photos).size);
  if(m.photos.length>=2)pairs++;
  const changed=resolveDemonstration({...e,equipment:t.equipment==='Barra'?'Halteres':'Barra'});
  assert.equal(changed.source,null,t.id);assert.equal(changed.photos.length,0,t.id);
 }
 assert.equal(pairs,227); // The 228th original photo pair is pixel-identical; display one honest still and preserve the exact GIF.
});

test('critical §12 movements keep exact equipment match and reject mismatched surrogates', async () => {
 await loadGymGifCatalog();
 const bench = resolveDemonstration(exercise('supino-reto-barra'));
 assert.equal(bench.source, 'primary');
 assert.match(bench.gif!, /pectorals\/barbell-bench-press\.gif$/);
 assert.equal(resolveDemonstration({ ...exercise('supino-reto-barra'), equipment: 'Halteres' }).source, null);

 const curl = resolveDemonstration(exercise('rosca-direta-barra'));
 assert.equal(curl.source, 'primary');
 assert.equal(resolveDemonstration({ ...exercise('rosca-direta-barra'), equipment: 'Barra H' }).source, null);

 assert.ok(resolveDemonstration(exercise('puxada-triangulo')).photos.length >= 2);
 assert.ok(resolveDemonstration(exercise('remada-cavalinho')).gif);
 assert.equal(resolveDemonstration({ ...exercise('remada-cavalinho'), equipment: 'Halteres' }).source, null);
 assert.match(resolveDemonstration(exercise('rosca-concentrada')).gif!, /dumbbell-concentration-curl/);
});
