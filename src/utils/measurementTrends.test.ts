import test from 'node:test';
import assert from 'node:assert/strict';
import {measurementTrends} from './measurementTrends';
import type {BodyMeasurement} from '../types/diary';
const rows:BodyMeasurement[]=[
 {id:'recent',date:'2026-12-09',weightKg:70,waistCm:81,armCm:34},
 {id:'old',date:'2026-11-08',weightKg:72,waistCm:84,armCm:33,photoPaths:['u/photo1']},
 {id:'middle',date:'2026-11-20',weightKg:71,waistCm:83,hipsCm:94},
 {id:'same-day',date:'2026-12-09',weightKg:69,waistCm:80}
];
test('measurement comparison uses chronological real values and separated units',()=>{
 const trends=measurementTrends(rows);
 assert.equal(trends.length,3);
 assert.deepEqual(trends.find(x=>x.key==='waistCm'),{key:'waistCm',label:'Cintura',unit:'cm',from:84,to:80,delta:-4,fromDate:'2026-11-08',toDate:'2026-12-09'});
 assert.deepEqual(trends.find(x=>x.key==='armCm')?.delta,1);
 assert.equal(trends.some(x=>x.key==='hipsCm'),false);
});
test('no trend for a single date, invalid data, or only one valid measurement',()=>{
 assert.deepEqual(measurementTrends([{id:'a',date:'2026-12-09',weightKg:70},{id:'b',date:'2026-12-09',weightKg:72}]),[]);
 assert.deepEqual(measurementTrends([{id:'a',date:'2026-12-01',weightKg:70},{id:'b',date:'2026-12-04',weightKg:NaN}]),[]);
 assert.deepEqual(measurementTrends([{id:'a',date:'bad',weightKg:60},{id:'b',date:'2026-12-09',weightKg:62}]),[]);
});
test('trend never mutates original measurements or photos',()=>{
 const before=structuredClone(rows);measurementTrends(rows);
 assert.deepEqual(rows,before);
});
