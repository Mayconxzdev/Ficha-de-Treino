import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorkoutText} from './workoutParser';
import {setInputMode} from './setTracking';
// All examples are invented, no trainer/student data.
const examples:[string,number,string?][]=[
 ['Supino reto barra 4x10 90s',4,'10'],
 ['Supino reto barra 4 × 10 90s',4,'10'],
 ['Supino reto barra 4 x 10 90s',4,'10'],
 ['Supino reto barra 4 séries de 10 90s',4,'10'],
 ['Supino reto barra 4 series de 10 90s',4,'10'],
 ['Supino reto barra | 4x10 | 90s | 25kg',4,'10'],
 ['1. Supino reto barra 4x10 90s',4,'10'],
 ['• Supino reto barra 4x10 90s',4,'10'],
 ['- Supino reto barra 4x10 90s',4,'10'],
 ['Supino reto barra 3x8-12 60s',3,'8-12'],
 ['Supino reto barra 3x10-8-6 60s',3],
 ['Flexão de braços 3x máx. 60s',3],
 ['Flexão de braços 3x falha 60s',3],
 ['Barra fixa (Cluster sets) 3x(5+5+5) 10" entre reps e 3\'',3],
 ['Abdominal canoa (Tabata) 20s - 8x 10"',8],
 ['Corrida HIIT 4 tiros de 1min 1\' leve',4],
 ['Bike ergométrica 30 min',1],
 ['Prancha 3x30" 60s',3],
 ['Prancha 3x30s 60s',3],
 ['Prancha 3x30seg 60s',3],
];
for(const [raw,sets,reps] of examples)test('importação fictícia: '+raw,()=>{
 const result=parseWorkoutText('TREINO A - Teste\n'+raw,{source:'pdf'});
 assert.equal(result.totalExercises,1);const exercise=result.plan.splits[0].exercises[0];
 assert.equal(exercise.sets,sets);if(reps!==undefined)assert.equal(exercise.reps,reps);
 assert.equal(result.warnings.length,0);
});
test('quoted seconds remain duration, not repetitions or rest',()=>{
 const ex=parseWorkoutText('Prancha 3x30" 60s').plan.splits[0].exercises[0];
 assert.equal(ex.reps,'30"');assert.equal(ex.restSeconds,60);assert.equal(setInputMode(ex),'time');
});
test('catalog-only line reports its provisional prescription instead of claiming it came from the source',()=>{
 const result=parseWorkoutText('Supino reto barra');
 assert.equal(result.totalExercises,1);assert.equal(result.warnings.length,1);
 assert.match(result.warnings[0],/provisório/);
});
