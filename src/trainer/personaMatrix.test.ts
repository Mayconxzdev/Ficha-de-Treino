import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorkoutText,matchCatalogExercise} from '../utils/workoutParser';
import {buildPracticalGuide} from '../utils/exerciseInterpreter';
import {inferTrainingMethod,getSetEntries} from '../utils/setTracking';
import type {ExerciseProgress} from '../types/workout';

const samples:[string,string,string,number][]=[
 ['aluna iniciante','Treino A - Full body\nAgachamento goblet 3x12 60s\nSupino reto com halteres 3x10 90s\nRemada curvada com halter 3x10 90s','Treino A',3],
 ['atleta de força','Treino A - Força\nAgachamento no rack 5x5 180s\nSupino reto com barra 5x3 180s\nTerra sumô com barra 3x5 180s','Treino A',3],
 ['mobilidade','Treino A - Mobilidade\nMobilidade de ombro com bastão 3x15 15s\nAlongamento de psoas ajoelhado 2x30s 30s','Treino A',2],
 ['hiit','Treino A - Cardio\nCorrida HIIT 4 tiros de 1min 3min entre tiros\nPolichinelos 3x30s 45s','Treino A',2],
 ['cluster e pirâmide','Treino A - Upper\nBarra fixa (Cluster sets) 3x(5+5+5) 10s entre blocos\nDesenvolvimento dos ombros na máquina 3x12-10-8 120s','Treino A',2],
 ['rest pause e GVT','Treino A - Hipertrofia\nRosca direta barra 3x10 rest-pause 60s\nAgachamento no Smith 10x10 GVT 90s','Treino A',2],
 ['séries máximas','Treino A - Calistenia\nBarras paralelas 3x máx. 180s\nPrancha lateral 4x25s 60s','Treino A',2],
 ['sem catálogo confirmado','Treino A - Especial\nMovimento personalizado do professor 3x12 60s','Treino A',1],
];
for(const [persona,input,split,minimum] of samples){
 test(`perfil: ${persona}`,()=>{
  const result=parseWorkoutText(input);
  assert.equal(result.plan.splits[0]?.code,split);
  assert.ok(result.plan.splits[0]?.exercises.length>=minimum);
  for(const exercise of result.plan.splits[0].exercises){
   assert.ok(exercise.sets>=1&&exercise.sets<=30);
   assert.ok(buildPracticalGuide(exercise).whatToDo.length>20);
   const progress:ExerciseProgress={completedSets:[],weightKg:''};
   assert.equal(getSetEntries(progress,exercise).length,exercise.sets);
  }
 });
}
test('unknown unique technique without known media is never relabeled as bench press',()=>{
 assert.equal(matchCatalogExercise('Movimento personalizado do professor'),undefined);
});
test('first-class advanced methods',()=>{
 for(const [name,expected] of [['Supino EMOM 10 min','emom'],['Agachamento AMRAP 5 min','amrap'],['Leg Press Myo-reps','myoreps'],['Rosca FST-7','fst7']] as const){
  assert.equal(inferTrainingMethod({id:name,name,sets:4,reps:'10',restSeconds:60}),expected);
 }
});