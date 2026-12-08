import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeEditedExercise } from './exerciseMediaSafety';
import type { ExerciseTemplate, WorkoutExercise } from '../types/workout';
const tpl: ExerciseTemplate={id:'bar',name:'Supino reto com barra',englishName:'Bench Press',aliases:[],equipment:'Barra',primaryMuscles:['chest'],secondaryMuscles:[],imagePaths:['A/0.jpg','A/1.jpg'],steps:['Segure barra'],tip:'Cuidado'};
const previous:WorkoutExercise={id:'old',name:'Supino reto com barra',templateId:'bar',visualEquipment:'Barra',equipment:'Barra',sets:3,reps:'10',restSeconds:90,steps:['Segure barra'],tip:'Cuidado',imagePaths:tpl.imagePaths,notes:'Nota preservada'};
test('changing from barbell to dumbbells does not retain the barbell demonstration/instructions',()=>{
  const value=sanitizeEditedExercise(previous,{...previous,equipment:'Halteres'},tpl);
  assert.equal(value.templateId,undefined);
  assert.equal(value.imagePaths,undefined);
  assert.equal(value.steps,undefined);
  assert.equal(value.notes,previous.notes);
  assert.equal(value.id,previous.id);
});
test('verified exercise with unchanged equipment retains exact media',()=>{
  const value=sanitizeEditedExercise(previous,{...previous,sets:4},tpl);
  assert.equal(value.templateId,'bar');
  assert.deepEqual(value.steps,previous.steps);
});
test('manual rename discards media but keeps the training prescription',()=>{
  const value=sanitizeEditedExercise(previous,{...previous,name:'Flexão no solo'},tpl);
  assert.equal(value.templateId,undefined);
  assert.equal(value.reps,'10');
  assert.equal(value.notes,'Nota preservada');
});
test('editing exercise with compatible equipment preserves verified visual and instructions',()=>{
  const cableTpl: ExerciseTemplate={id:'puxada-triangulo',name:'Puxada fechada com triângulo',englishName:'Close-Grip Lat Pulldown',aliases:[],equipment:'Polia',compatibleEquipment:['Máquina'],primaryMuscles:['lats'],secondaryMuscles:['biceps'],imagePaths:['Close-Grip_Front_Lat_Pulldown/0.jpg','Close-Grip_Front_Lat_Pulldown/1.jpg'],steps:['Segure o triângulo'],tip:'Controle a descida'};
  const prevCable: WorkoutExercise={id:'b-1',name:'Puxada fechada com triângulo',templateId:'puxada-triangulo',visualEquipment:'Polia',equipment:'Máquina',sets:4,reps:'5',restSeconds:180,steps:['Segure o triângulo'],imagePaths:cableTpl.imagePaths};
  const edited=sanitizeEditedExercise(prevCable,{...prevCable,sets:5,notes:'Nova nota'},cableTpl);
  assert.equal(edited.templateId,'puxada-triangulo');
  assert.deepEqual(edited.imagePaths,cableTpl.imagePaths);
  assert.equal(edited.notes,'Nova nota');
});