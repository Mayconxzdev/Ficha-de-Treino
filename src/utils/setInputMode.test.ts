import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkoutExercise } from '../types/workout';
import { setInputMode } from './setInputMode';
const exercise = (fields: Partial<WorkoutExercise>): WorkoutExercise => ({id:'1',name:'Teste',sets:3,reps:'15',restSeconds:30,...fields});
test('mobility 3x15 without load remains REP logging, never seconds', () => {
 assert.equal(setInputMode(exercise({name:'Mobilidade de ombro com bastão',hideWeightInput:true,reps:'15'})), 'reps-only');
});
test('seconds and minutes are recorded as duration, not kg', () => {
 assert.equal(setInputMode(exercise({name:'Prancha',reps:'30s',hideWeightInput:true})), 'time');
 assert.equal(setInputMode(exercise({name:'Corrida',reps:'1 min',hideWeightInput:true})), 'time');
});
test('standard 12 repetitions with equipment supports load tracking', () => {
 assert.equal(setInputMode(exercise({name:'Supino reto',reps:'12',equipment:'Barra'})), 'load');
});