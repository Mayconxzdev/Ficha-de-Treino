import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {DEFAULT_WORKOUT_PLAN} from './defaultPlan';
import {resolveDemonstration} from './exerciseDemonstrations';
import {resolveExerciseAnimation} from './exerciseMedia';
import {resolveContinuousMotion} from './exerciseMotion';

test('every default workout, warm-up, mobility and prescribed variation has a real matching demonstration',()=>{
 const splits=DEFAULT_WORKOUT_PLAN.splits;
 assert.ok(splits.length>=3,'Default plan should include multiple training days');
 let checked=0;
 const phases={warmup:0,workout:0,cooldown:0};
 for(const split of splits){
  assert.ok(split.exercises.length>0,split.code+' is empty');
  for(const exercise of split.exercises){
   checked++;
   if(exercise.phase)phases[exercise.phase]=(phases[exercise.phase]??0)+1;
   const demo=resolveDemonstration(exercise);
   const animation=resolveExerciseAnimation(exercise);
   const motion=resolveContinuousMotion(exercise);
   const urls=[demo.poster,demo.singleIllustration,demo.local?.url,demo.local?.still,
    ...demo.illustrations,...demo.manualFrames,...demo.photos,...demo.videoFrames,
    ...(animation?.frameUrls??[])].filter((x):x is string=>Boolean(x));
   const hasVisual=Boolean(demo.gif||demo.video||urls.length||animation||motion);
   assert.ok(hasVisual,split.code+' / '+exercise.name+' ('+exercise.templateId+') has no visual demonstration');
   if(demo.match)assert.equal(demo.match.id,exercise.templateId,'Wrong exercise resolved for '+exercise.name);
   for(const url of urls)if(url.startsWith('/'))assert.ok(existsSync('public'+url),split.code+' / '+exercise.name+' missing '+url);
   if(exercise.equipment&&demo.match){
    const exact=demo.match.equipment===exercise.equipment||demo.match.compatibleEquipment?.includes(exercise.equipment);
    assert.ok(exact,'Equipment mismatch for '+split.code+' / '+exercise.name+': '+exercise.equipment+' vs '+demo.match.equipment);
   }
  }
 }
 assert.ok(checked>30,'Expected full multi-day training coverage');
 assert.ok(phases.warmup>0,'Warm-ups must be covered');
 console.log('DEFAULT_PLAN_DEMONSTRATION_AUDIT',JSON.stringify({splits:splits.length,exercises:checked,phases}));
});
