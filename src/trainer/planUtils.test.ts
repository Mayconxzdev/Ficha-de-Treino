import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTrainerDraft,
  addTrainerSplit,
  duplicateTrainerSplit,
  duplicateTrainerExercise,
  reorderTrainerSplits,
  clonePlanAsNewStudent,
  cloneForStudent,
  acceptPlan,
  validateTrainerPlan,
} from './planUtils';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import type {DiaryDocument} from '../types/diary';

test('trainer drafts are isolated from the default user plan, with new split names',()=>{
 const draft=createTrainerDraft('Cliente A');
 assert.equal(draft.studentName,'Cliente A');assert.equal(draft.splits[0].exercises.length,0);
 assert.equal(addTrainerSplit(draft).splits[1].code,'Treino B');
 assert.equal(validateTrainerPlan(draft),true);
});
test('trainer plans do not reuse exercises IDs across students',()=>{
 const a=cloneForStudent(DEFAULT_WORKOUT_PLAN),b=cloneForStudent(DEFAULT_WORKOUT_PLAN);
 assert.notEqual(a.id,b.id);assert.notEqual(a.splits[0].exercises[0].id,b.splits[0].exercises[0].id);
 assert.deepEqual(a.splits[0].exercises.map(x=>x.name),b.splits[0].exercises.map(x=>x.name));
});
test('student accepts coach plan preserving history but not old progress',()=>{
 const old:DiaryDocument={schemaVersion:3,plan:DEFAULT_WORKOUT_PLAN,progress:{'a-w1':{weightKg:'12',completedSets:[true]}},sessions:[],measurements:[{id:'m1',date:'2026-12-07',weightKg:68}],archivedPlans:[],sessionDates:{'treino-a':'2026-12-07'},activeSplitId:'treino-a'};
 const accepted=acceptPlan(old,createTrainerDraft('Clara'));
 assert.equal(accepted.measurements.length,1);assert.deepEqual(accepted.progress,{});
 assert.deepEqual(accepted.sessionDates,{});assert.equal(accepted.plan.studentName,'Clara');
 assert.ok(accepted.archivedPlans.length>0);
 assert.equal(accepted.archivedPlans[0].progress?.['a-w1']?.weightKg,'12');
 assert.equal(accepted.archivedPlans[0].sessionDates?.['treino-a'],'2026-12-07');
});
test('reject malformed trainer plans/duplicate IDs',()=>{
 const p=createTrainerDraft('Teste');p.splits[0].exercises.push({id:'dup',name:'Supino',sets:3,reps:'10',restSeconds:60});
 p.splits[0].exercises.push({id:'dup',name:'Remada',sets:3,reps:'10',restSeconds:60});
 assert.equal(validateTrainerPlan(p),false);
});
test('trainer can duplicate split, duplicate exercise, reorder splits, and clone for another student',()=>{
 const base=cloneForStudent(DEFAULT_WORKOUT_PLAN);
 const firstSplit=base.splits[0];
 const dupExPlan=duplicateTrainerExercise(base,firstSplit.id,firstSplit.exercises[0].id);
 assert.equal(dupExPlan.splits[0].exercises.length,firstSplit.exercises.length+1);
 assert.notEqual(dupExPlan.splits[0].exercises[0].id,dupExPlan.splits[0].exercises[1].id);
 assert.equal(dupExPlan.splits[0].exercises[0].name,dupExPlan.splits[0].exercises[1].name);

 const dupSplitPlan=duplicateTrainerSplit(base,firstSplit.id);
 assert.equal(dupSplitPlan.splits.length,base.splits.length+1);
 assert.notEqual(dupSplitPlan.splits[0].id,dupSplitPlan.splits[1].id);
 assert.equal(validateTrainerPlan(dupSplitPlan),true);

 const reordered=reorderTrainerSplits(base,0,1);
 assert.equal(reordered.splits[0].id,base.splits[1].id);
 assert.equal(reordered.splits[1].id,base.splits[0].id);

 const studentCopy=clonePlanAsNewStudent(base,'Aluno Modelo Novo');
 assert.equal(studentCopy.studentName,'Aluno Modelo Novo');
 assert.notEqual(studentCopy.id,base.id);
 assert.equal(validateTrainerPlan(studentCopy),true);
});