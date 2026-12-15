import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTrainerDraft,
  addTrainerSplit,
  duplicateTrainerSplit,
  duplicateTrainerExercise,
  patchTrainerExerciseInline,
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

test('inline trainer edits preserve advanced prescription structure, custom fields, tempo, and group',()=>{
 const ex={
  id:'ex-adv',
  name:'Agachamento complexo',
  sets:4,
  reps:'30 s',
  restSeconds:45,
  prescription:{
   protocol:'tabata' as const,
   workSeconds:30,
   recoverySeconds:45,
   tempo:'3010',
   group:'Bi-set A',
   sideMode:'per-side' as const,
   customFields:[{id:'watts',label:'Potência',unit:'W',kind:'decimal' as const}],
   fields:[{id:'watts',goal:{value:'200'}}],
   stages:[{id:'s1',name:'Base',purpose:'work' as const,fields:[{id:'watts'}],endCondition:{type:'manual' as const}}],
   targets:[
    {target:'10',durationSeconds:30},
    {target:'10',durationSeconds:30},
    {target:'12',durationSeconds:35},
    {target:'12',durationSeconds:35},
   ],
  },
 };
 const updated=patchTrainerExerciseInline(ex,{sets:2,reps:'20 s',restSeconds:15});
 assert.equal(updated.sets,2);
 assert.equal(updated.restSeconds,15);
 assert.equal(updated.prescription?.tempo,'3010');
 assert.equal(updated.prescription?.group,'Bi-set A');
 assert.equal(updated.prescription?.sideMode,'per-side');
 assert.equal(updated.prescription?.customFields?.[0]?.label,'Potência');
 assert.equal(updated.prescription?.stages?.length,1);
 assert.equal(updated.prescription?.targets?.length,2);
 assert.equal(updated.prescription?.workSeconds,20);
 assert.equal(updated.prescription?.recoverySeconds,15);

 const midTyping=patchTrainerExerciseInline(updated,{reps:''});
 assert.equal(midTyping.prescription?.workSeconds,20);
 const retyped=patchTrainerExerciseInline(midTyping,{reps:'35 s'});
 assert.equal(retyped.prescription?.workSeconds,35);
});

test('validateTrainerPlan rejects oversized optional strings and imagePaths arrays',()=>{
 const badNotes=createTrainerDraft('Aluno');
 badNotes.splits[0].exercises.push({id:'e1',name:'Supino',sets:3,reps:'10',restSeconds:60,notes:'x'.repeat(1200)});
 assert.equal(validateTrainerPlan(badNotes),false);

 const badImg=createTrainerDraft('Aluno');
 badImg.splits[0].exercises.push({id:'e1',name:'Supino',sets:3,reps:'10',restSeconds:60,imagePaths:Array.from({length:12},()=>'a.webp') as unknown as [string,string,...string[]]});
 assert.equal(validateTrainerPlan(badImg),false);
});