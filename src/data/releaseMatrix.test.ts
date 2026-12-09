import test from 'node:test';
import assert from 'node:assert/strict';
import {loadExtendedCatalog} from './extendedCatalog';
import {EXERCISE_CATALOG,resolveCatalogVisual} from './exerciseCatalog';
import {mergeCatalogs,catalogIssues} from './catalogRegistry';
import {resolveOriginalDemonstration} from './originalDemonstrations';
import {getPrescription,validPrescription} from '../utils/trainingPrescription';
import {resolveFields} from '../utils/exerciseMetrics';
import {TRAINING_METHODS} from '../utils/setTracking';
import {updateSetProgress,toggleSetCompletion,getExerciseProgress} from '../utils/workoutLogic';
import type {TrainingMethod,WorkoutExercise} from '../types/workout';

test('full catalog x all training methods: no missing fields, invalid rows or lost completion',async()=>{
 const catalog=mergeCatalogs(EXERCISE_CATALOG,await loadExtendedCatalog());
 assert.ok(catalog.length>=1900);
 assert.deepEqual(catalogIssues(catalog),[]);
 const methods=Object.keys(TRAINING_METHODS) as TrainingMethod[];
 let cases=0;
 for(const item of catalog)for(const method of methods){
  const ex:WorkoutExercise={id:'qa',templateId:item.id,name:item.name,equipment:item.equipment,sets:3,reps:['isometric','interval','amrap'].includes(method)?'30s':'12',restSeconds:60,trainingMethod:method};
  assert.ok(validPrescription(ex.prescription));
  const p=getPrescription(ex);assert.equal(p.method,method);assert.equal(p.rows.length,3);
  for(let i=0;i<3;i++){const fields=resolveFields(ex,i);assert.ok(fields.length>0,item.id+' '+method);assert.equal(new Set(fields.map(f=>f.id)).size,fields.length);assert.ok(p.rows[i].recoverySeconds>=0);}
  const updated=updateSetProgress({},ex,0,{notes:'QA'});
  const done=toggleSetCompletion(updated,ex,0).nextProgress;
  assert.equal(getExerciseProgress(done,ex).setEntries?.[0].completed,true);
  cases++;
 }
 console.log('catalog prescription matrix:',cases,'cases',catalog.length,'exercises',methods.length,'methods');
});
test('Scott H only uses exact original demo, never another bar or unverified name',()=>{
 const e={name:'Rosca Scott HBH',templateId:'rosca-scott-barra-h',equipment:'Barra H' as const};
 const original=resolveOriginalDemonstration(e);
 assert.ok(original);assert.match(original.external,/hammer-bar-preacher-curl/);
 assert.equal(resolveOriginalDemonstration({...e,equipment:'Barra W'}),null);
 assert.equal(resolveOriginalDemonstration({name:e.name}),null);
 assert.equal(resolveCatalogVisual(e)?.id,'rosca-scott-barra-h');
});
