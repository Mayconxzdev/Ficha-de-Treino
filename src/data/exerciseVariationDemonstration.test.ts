import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {EXERCISE_CATALOG} from './exerciseCatalog';
import {resolveDemonstration} from './exerciseDemonstrations';
import {resolveContinuousMotion} from './exerciseMotion';
import {resolveExerciseAnimation} from './exerciseMedia';
import {MOTIONS} from 'pixelwizards-gym-motion';

test('every curated exercise and every declared compatible-equipment variation resolves to the same movement and a real visual',()=>{
 let variants=0,animated=0,photoOnly=0;
 for(const template of EXERCISE_CATALOG){
  const equipmentOptions=[...new Set([template.equipment,...(template.compatibleEquipment??[])])];
  for(const equipment of equipmentOptions){
   variants++;
   const exercise={id:template.id+':'+equipment,templateId:template.id,name:template.name,equipment,sets:3,reps:'12',restSeconds:60};
   const demo=resolveDemonstration(exercise);
   const expectedId=template.id==='rosca-scott'&&equipment==='Barra H'?'rosca-scott-barra-h':template.id;
   assert.ok(demo.match,template.id+' has no exact match with '+equipment);
   assert.equal(demo.match.id,expectedId,template.id+' changed movement for '+equipment);
   assert.ok(demo.match.equipment===equipment||demo.match.compatibleEquipment?.includes(equipment),
    template.id+' equipment mismatch: '+equipment+' vs '+demo.match.equipment);
   const urls=[demo.poster,demo.local?.url,demo.local?.still,...demo.photos,...demo.illustrations,...demo.manualFrames,...demo.videoFrames].filter((x):x is string=>Boolean(x));
   const motion=resolveContinuousMotion(exercise);
   const anatomy=resolveExerciseAnimation(exercise);
   const hasVisual=Boolean(demo.gif||demo.video||urls.length||motion||anatomy?.frameUrls?.length);
   for(const url of anatomy?.frameUrls??[])if(url.startsWith('/'))assert.ok(existsSync('public'+url),template.id+' / '+equipment+' missing anatomical '+url);
   assert.ok(hasVisual,template.id+' / '+equipment+' has no visual');
   for(const url of urls)if(url.startsWith('/'))assert.ok(existsSync('public'+url),template.id+' / '+equipment+' missing '+url);
   if(motion){assert.ok(MOTIONS[motion],template.id+' / '+equipment+' has invalid 3D motion '+motion);animated++;}
   else photoOnly++;
  }
 }
 assert.ok(variants>=100,'Expected the full curated catalog and its equipment variations');
 console.log('EXERCISE_VARIATION_AUDIT',JSON.stringify({templates:EXERCISE_CATALOG.length,variants,animated,photoOnly}));
});
