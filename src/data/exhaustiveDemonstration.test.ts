import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {EXERCISE_CATALOG,getExerciseImageUrls,remoteFallbackForLocalPhoto,SINGLE_CAPTURE_PHOTO_DIRS} from './exerciseCatalog';
import {loadExtendedCatalog} from './extendedCatalog';
import {loadGymGifCatalog,gymGifUrl} from './gymGifCatalog';
import {resolveDemonstration,mediaUrlsForExercises} from './exerciseDemonstrations';
import {resolveExerciseAnimation} from './exerciseMedia';
import {resolveContinuousMotion} from './exerciseMotion';
import {manualSchematicFrames} from './manualIllustrations';
import type {ExerciseTemplate,WorkoutExercise} from '../types/workout';
import photos from './generated/photoSourcePaths.json';

function exercise(t:ExerciseTemplate):WorkoutExercise{
 return {id:'exhaustive-test',templateId:t.id,name:t.name,equipment:t.equipment,
  sets:2,reps:'12',restSeconds:60};
}
const photographed=()=>new Set(photos);

test('all 2,227 published catalog entries resolve to actual, equipment-exact visual media',async()=>{
 const gym=await loadGymGifCatalog();
 const merged=await loadExtendedCatalog();
 const open=merged.filter(t=>t.id.startsWith('open:'));
 assert.equal(EXERCISE_CATALOG.length,108);
 assert.equal(gym.length,1323);
 assert.equal(open.length,796);
 const counts={curated:0,gym:0,open:0,manual:0,anatomicalFallback:0};
 for(const [category,items] of [['curated',EXERCISE_CATALOG],['gym',gym],['open',open]] as const){
  for(const t of items){
   const e=exercise(t);
   const m=resolveDemonstration(e);
   const manual=m.manualFrames;
   const anatomical=resolveExerciseAnimation(e);
   const motion=resolveContinuousMotion(e);
   const anyMedia=Boolean(m.gif||m.video||m.photos.length||m.illustrations.length||m.singleIllustration||manual.length||anatomical||motion);
   assert.ok(anyMedia,category+':'+t.id+' has no demonstration');
   assert.equal(m.match?.id,t.id,'Wrong template substituted for '+t.id);
   for(const url of [m.poster,m.singleIllustration,m.local?.url,m.local?.still,...m.illustrations,...m.manualFrames,...m.photos,...m.videoFrames].filter((x):x is string=>Boolean(x))){
    if(url.startsWith('/'))assert.ok(existsSync('public'+url),'Missing exact local asset '+url);
   }
   if(category==='gym'){
    assert.equal(m.source,'primary',t.id);
    assert.equal(m.gif,gymGifUrl(t,t.equipment),t.id);
    assert.ok(m.poster?.startsWith('/demonstracoes/gif-v1/'));
    assert.equal(m.photos.length>=1||m.illustrations.length>=2||Boolean(m.singleIllustration),true,t.id); // One source photo pair is identical; its true GIF remains available.
   }
   if(category==='open'){
    assert.ok(m.photos.length>=1,t.id);
    assert.ok(m.photos.every(url=>url.startsWith('/demonstracoes/photo-v1/')),t.id);
   }
   if(manual.length)counts.manual++;
   if(!m.gif&&!m.video&&!m.photos.length&&!manual.length&&anatomical)counts.anatomicalFallback++;
   counts[category]++;
   // Never transfer a source to a different physical apparatus.
   const incompatible=(['Barra','Halteres','Máquina','Polia','Peso corporal','Smith','Barra H'] as const)
     .find(equipment=>equipment!==t.equipment&&!t.compatibleEquipment?.includes(equipment));
   assert.ok(incompatible,'No disjoint equipment for '+t.id);
   const wrong={...e,equipment:incompatible} as WorkoutExercise;
   assert.equal(resolveDemonstration(wrong).match,null,'Equipment substitution '+t.id);
  }
 }
 assert.deepEqual(counts,{curated:108,gym:1323,open:796,manual:2,anatomicalFallback:2});
});
test('photographic catalog mirrors every pinned source to same-exercise WebP, local first',()=>{
 const unique=photographed();
 assert.equal(unique.size,1596);
 for(const path of unique){
  const source=getExerciseImageUrls([path]);
  assert.deepEqual(source,['/demonstracoes/photo-v1/'+path.replace('.jpg','.webp')],path);
  const f='public'+source![0];
  assert.ok(existsSync(f),path);
  const bytes=readFileSync(f);
  assert.equal(bytes.subarray(0,4).toString('ascii'),'RIFF',path);
  assert.equal(bytes.subarray(8,12).toString('ascii'),'WEBP',path);
  assert.ok(remoteFallbackForLocalPhoto(source![0])?.endsWith(path),path);
 }
 assert.equal(remoteFallbackForLocalPhoto('/demonstracoes/photo-v1/unknown/0.webp'),null);
 assert.equal(remoteFallbackForLocalPhoto('/private/0.webp'),null);
 assert.equal(remoteFallbackForLocalPhoto('/demonstracoes/photo-v1/../bad/0.webp'),null);
});
test('three identical captured stills are never presented as fake two-step movements',()=>{
 for(const dir of SINGLE_CAPTURE_PHOTO_DIRS){
  const paths=[dir+'/0.jpg',dir+'/1.jpg'];
  const urls=getExerciseImageUrls(paths);
  assert.equal(urls?.length,1,dir);
  assert.equal(urls?.[0],'/demonstracoes/photo-v1/'+dir+'/0.webp');
 }
});
test('manual schematics preserve exact apparatus, original external links and offline caching',async()=>{
 const cases=[
  ['mobilidade-ombro-bastao','Bastão',3],
  ['rosca-scott-barra-h','Barra H',2],
 ] as const;
 for(const [id,equipment,frames] of cases){
  const t=EXERCISE_CATALOG.find(x=>x.id===id)!;
  const ex=exercise(t);
  const demo=resolveDemonstration(ex);
  assert.equal(demo.source,'manual');
  assert.equal(demo.manualFrames.length,frames);
  assert.deepEqual(demo.manualFrames,manualSchematicFrames(id,equipment));
  for(const url of demo.manualFrames)assert.ok(existsSync('public'+url),url);
  assert.deepEqual(manualSchematicFrames(id,'Barra'),[],'Cannot show wrong equipment');
  const cache=await mediaUrlsForExercises([ex]);
  assert.ok(demo.manualFrames.every(url=>cache.includes(url)));
 }
});
test('anatomical illustrations are locally available, not externally required, for curated hollow hold and dumbbell sumo squat',()=>{
 for(const [id,slug] of [['abdominal-canoa','hollow-body-hold'],['agachamento-sumo','dumbbell-sumo-squat']]){
  const t=EXERCISE_CATALOG.find(x=>x.id===id)!;
  const media=resolveExerciseAnimation(exercise(t));
  assert.ok(media,id);
  assert.equal(media.slug,slug);
  assert.deepEqual(media.frameUrls,Array.from({length:3},(_,i)=>'/demonstracoes/anatomical-v1/assets/'+slug+'/frame-'+(i+1)+'.svg'));
  for(const url of media.frameUrls)assert.ok(existsSync('public'+url),url);
 }
});
