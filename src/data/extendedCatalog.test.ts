import test from 'node:test';
import assert from 'node:assert/strict';
import { convertOpenExercise, savedExtendedExercise } from './extendedCatalog';
import { resolveCatalogVisual } from './exerciseCatalog';

test('public-domain external catalog is mapped with the EXACT source photo pair and equipment',()=>{
  const item=convertOpenExercise({id:'Dumbbell_Bench_Press',name:'Dumbbell Bench Press',equipment:'dumbbell',primaryMuscles:['chest'],secondaryMuscles:['middle back'],images:['Dumbbell_Bench_Press/0.jpg','Dumbbell_Bench_Press/1.jpg'],instructions:['Setup','Lower','Push']});
  assert.ok(item); assert.equal(item.id,'open:Dumbbell_Bench_Press');
  assert.equal(item.equipment,'Halteres');
  assert.deepEqual(item.secondaryMuscles,['middle_back']);
  assert.deepEqual(item.imagePaths,['Dumbbell_Bench_Press/0.jpg','Dumbbell_Bench_Press/1.jpg']);
  assert.ok(savedExtendedExercise({...item,templateId:item.id,visualEquipment:item.equipment}));
  assert.ok(resolveCatalogVisual({...item,templateId:item.id,visualEquipment:item.equipment}));
  assert.equal(resolveCatalogVisual({...item,templateId:item.id,visualEquipment:item.equipment,equipment:'Barra'}),null);
});

test('reject source data with path traversal or invalid ID and no images',()=>{
  assert.equal(convertOpenExercise({id:'../bad',name:'Bad',images:['x/0.jpg']}),null);
  assert.equal(convertOpenExercise({id:'Good',name:'Good',images:['../passwd']}),null);
});