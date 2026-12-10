import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync,existsSync} from 'node:fs';
import stages from './generated/stageIllustrations.json';
import catalog from './generated/gymGifCatalog.json';
import reviewed from './generated/reviewedPhotoPairs.json';
import {illustratedFramesForGif,illustratedStageCount} from './illustratedStagePairs';
import {loadGymGifCatalog} from './gymGifCatalog';
import {resolveDemonstration,mediaUrlsForExercises} from './exerciseDemonstrations';
import type {WorkoutExercise} from '../types/workout';

const SRC = 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';
const byId=new Map(catalog.map(x=>[x.id,x]));
const pairCount=catalog.filter(x=>Boolean(reviewed[x.id as keyof typeof reviewed])||Boolean(x.f?.length && x.f.length>=2)).length;

test('illustrated stage manifest never overrides a true photographic set',()=>{
 assert.equal(illustratedStageCount,stages.length,'unique stage identities');
 assert.ok(stages.length>=1000,'expected broad local stage coverage');
 assert.equal(pairCount,228,'true photo pair count must remain independently measurable');
 for(const id of stages){
  const ex=byId.get(id);assert.ok(ex,'missing catalog ID '+id);
  assert.ok(!reviewed[id as keyof typeof reviewed]&&!ex.f?.length,'must preserve photo identity '+id);
  assert.match(id,/^[a-z0-9-]+\/[a-z0-9-]+$/);
 }
 assert.equal(stages.length+pairCount<=catalog.length,true);
});
test('every illustrated pair consists of two local distinct, bounded-size WebP files',()=>{
 let totalBytes=0;
 for(const id of stages){
  const urls=illustratedFramesForGif(SRC+id+'.gif');
  assert.equal(urls.length,2,id);
  assert.notEqual(urls[0],urls[1],id);
  const bytes=urls.map(url=>{
   assert.match(url,/^\/demonstracoes\/stages-v1\/[a-z0-9-]+\/[a-z0-9-]+-[01]\.webp$/);
   const file='public'+url;
   assert.ok(existsSync(file),file);
   const stat=statSync(file);
   assert.ok(stat.size>650 && stat.size<150_000,'stage dimensions/size '+file);
   totalBytes+=stat.size;
   const b=readFileSync(file);
   assert.equal(b.toString('ascii',0,4),'RIFF',file);
   assert.equal(b.toString('ascii',8,12),'WEBP',file);
   return b;
  });
  assert.notDeepEqual(bytes[0],bytes[1],'duplicate visual bytes '+id);
 }
 assert.ok(totalBytes<90_000_000,'media budget exceeded '+totalBytes);
});
test('never accept unpinned GIF URL, wrong suffix, unknown path or path traversal',()=>{
 for(const url of [
 'https://attacker.example/biceps/cable-curl.gif',
 SRC.replace('v1.1.0','main')+'biceps/cable-curl.gif',
 SRC+'biceps/../admin.gif',
 SRC+'biceps/cable-curl.jpg',
 SRC+'other/non-existing-gif-id.gif'
 ])assert.deepEqual(illustratedFramesForGif(url),[],url);
});
test('each new illustration comes from exact equipment and is isolated on edit',async()=>{
 const templates=await loadGymGifCatalog();
 const lookup=new Map(templates.map(t=>[t.id,t]));
 for(const id of stages){
  const t=lookup.get('gymgif:'+id)!;
  assert.ok(t,'unknown item '+id);
  const ex:WorkoutExercise={id:'qa',templateId:t.id,name:t.name,equipment:t.equipment,sets:3,reps:'10',restSeconds:60};
  const exact=resolveDemonstration(ex);
  assert.equal(exact.source,'primary',id);
  assert.equal(exact.photos.length,0,id);
  assert.equal(exact.illustrations.length,2,id);
  assert.deepEqual(exact.illustrations,illustratedFramesForGif(SRC+id+'.gif'));
  const changed:WorkoutExercise={...ex,equipment:t.equipment==='Barra'?'Halteres':'Barra'};
  const wrong=resolveDemonstration(changed);
  assert.equal(wrong.source,null,id);
  assert.equal(wrong.illustrations.length,0,id);
 }
});
test('the real photographed movements keep their photos, and offline plans cache local stage pairs',async()=>{
 const templates=await loadGymGifCatalog();
 const pair=templates.find(t=>t.id==='gymgif:abs/crunch-floor')!;
 const original=resolveDemonstration({id:'one',name:pair.name,templateId:pair.id,equipment:pair.equipment});
 assert.ok(original.photos.length>=2);
 assert.equal(original.illustrations.length,0);
 const stageId=stages.find(id=>!id.startsWith('abs/'))??stages[0];
 const t=templates.find(x=>x.id==='gymgif:'+stageId)!;
 const ex:WorkoutExercise={id:'two',name:t.name,templateId:t.id,equipment:t.equipment,sets:2,reps:'12',restSeconds:60};
 const urls=await mediaUrlsForExercises([ex]);
 const demo=resolveDemonstration(ex);
 for(const frame of demo.illustrations)assert.ok(urls.includes(frame),frame);
 assert.equal(urls.length,new Set(urls).size,'no duplicate media');
});
