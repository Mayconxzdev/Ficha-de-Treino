import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import catalog from './generated/gymGifCatalog.json';
import photographic from './generated/reviewedPhotoPairs.json';
import stages from './generated/stageIllustrations.json';
import stills from './generated/stageStills.json';
import {illustratedStillForGif,illustratedFramesForGif} from './illustratedStagePairs';
import {loadGymGifCatalog} from './gymGifCatalog';
import type {WorkoutExercise} from '../types/workout';
import {resolveDemonstration} from './exerciseDemonstrations';

const pinned='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';
const pairSource=(r:typeof catalog[number])=>Boolean(photographic[r.id as keyof typeof photographic])||Boolean(r.f?.length&&r.f.length>=2);

test('full coverage includes real photographic pairs and exact local illustrations without inventing steps',()=>{
 const photoIDs=new Set(catalog.filter(pairSource).map(r=>r.id));
 const stageIDs=new Set(stages);
 const stillIDs=new Set(stills);
 assert.equal(catalog.length,1323);
 assert.equal(photoIDs.size,228);
 assert.ok(stageIDs.size>=1000,'most movements should have exact two-stage illustrations');
 assert.ok(stillIDs.size<=100,'limited single-frame cases require documented source constraints');
 assert.equal(photoIDs.size+stageIDs.size+stillIDs.size,catalog.length);
 assert.equal(new Set([...photoIDs,...stageIDs,...stillIDs]).size,catalog.length);
 for(const id of photoIDs)assert.ok(!stageIDs.has(id)&&!stillIDs.has(id),id);
 for(const id of stageIDs)assert.ok(!stillIDs.has(id),id);
});
test('low-motion motions never get a fabricated second illustrated frame',async()=>{
 const templates=await loadGymGifCatalog();
 const byId=new Map(templates.map(x=>[x.id,x]));
 for(const id of stills){
  const t=byId.get('gymgif:'+id)!;assert.ok(t,id);
  const e={id,templateId:t.id,name:t.name,equipment:t.equipment,sets:2,reps:'10',restSeconds:60};
  const m=resolveDemonstration(e);
  assert.equal(m.source,'primary',id);
  assert.equal(m.illustrations.length,0,id);
  assert.equal(m.singleIllustration,'/demonstracoes/stages-v1/'+id+'-still.webp',id);
  assert.deepEqual(illustratedFramesForGif(pinned+id+'.gif'),[],id);
  assert.equal(illustratedStillForGif(pinned+id+'.gif'),m.singleIllustration,id);
  const b=readFileSync('public'+m.singleIllustration!);
  assert.equal(b.toString('ascii',0,4),'RIFF');
  assert.ok(statSync('public'+m.singleIllustration!).size>100);
  const wrong:WorkoutExercise={...e,equipment:t.equipment==='Barra'?'Halteres':'Barra'};
  assert.equal(resolveDemonstration(wrong).singleIllustration,null,id);
 }
});
test('unapproved or arbitrary GIFs cannot fabricate a local still or pair',()=>{
 for(const url of [
  'https://somewhere.example/abs/front-lever.gif',
  pinned.replace('v1.1.0','main')+'abs/front-lever.gif',
  pinned+'abs/../admin.gif',
  pinned+'abs/front-lever.jpg',
  pinned+'abs/unknown-id.gif',
 ]){
  assert.equal(illustratedStillForGif(url),null,url);
  assert.deepEqual(illustratedFramesForGif(url),[],url);
 }
});
