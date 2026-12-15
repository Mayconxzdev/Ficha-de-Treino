import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import type {DiaryDocument,WorkoutSession,LoggedExercise,PlanArchive} from '../types/diary';
import type {WorkoutPlan} from '../types/workout';
import {archiveCategory,archiveCycle,archiveSummary,removeArchiveFromDiary,shouldArchiveOnSwitch,summarizeTrainingCycle} from './planLifecycle';
import {compareTrainingCycles} from './planContinuation';
import {mergeDiaries,parseDiaryBackup} from './diary';
import {generateDraft} from '../features/guidedCreation/engine';

function diary():DiaryDocument {
 return {schemaVersion:3,plan:structuredClone(DEFAULT_WORKOUT_PLAN),progress:{},sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:DEFAULT_WORKOUT_PLAN.splits[0].id};
}
const first=DEFAULT_WORKOUT_PLAN.splits[0].exercises.find(e=>e.templateId&&e.phase!=='warmup')!;
function logged(over:Partial<LoggedExercise>={}):LoggedExercise{
 return {exerciseId:first.id,templateId:first.templateId,name:first.name,equipment:first.equipment,setsPlanned:3,setsCompleted:2,completedSets:[true,true,false],reps:'8–12',weightKg:'40',setEntries:[{completed:true,loadKg:'40',actualReps:'10'},{completed:true,loadKg:'42',actualReps:'8'}],...over};
}
function session(id:string,date:string,planId:string,exercise=logged()):WorkoutSession{
 return {id,date,finishedAt:date+'T21:00:00Z',planId,splitId:'treino-a',splitLabel:'Treino A',exercises:[exercise],completedSets:2,totalSets:3};
}
function archive(id:string,plan:WorkoutPlan):PlanArchive{return {id,archivedAt:'2026-12-01T12:00:00Z',plan:structuredClone(plan)}}
test('old auto-archives from editing are NOT misrepresented as completed training cycles',()=>{
 const d=diary(); d.archivedPlans=Array.from({length:6},(_,i)=>archive('old-'+i,d.plan));
 for(const a of d.archivedPlans)assert.equal(archiveCategory(a,d.plan,d.archivedPlans),'revision');
 const previous={...d.plan,id:'real-cycle',planTitle:'Treino de outubro'};
 d.archivedPlans.push(archive('cycle',previous));
 assert.equal(archiveCategory(d.archivedPlans[6],d.plan,d.archivedPlans),'revision');
 d.sessions=[session('old-recorded','2026-11-05',previous.id)];
 assert.equal(archiveCategory(d.archivedPlans[6],d.plan,d.archivedPlans,d.sessions),'cycle');
 assert.equal(archiveSummary(d.archivedPlans[6],d).workouts,1);
});
test('switching never archives template or empty draft, archives real authored routines',()=>{
 const d=diary();
 assert.equal(shouldArchiveOnSwitch(d),false);
 d.plan={...d.plan,id:'user-authored',source:'custom',splits:[{id:'a',code:'A',title:'Vazia',focus:'',exercises:[]}]};
 assert.equal(shouldArchiveOnSwitch(d),false);
 d.plan.splits[0].exercises=[first];
 assert.equal(shouldArchiveOnSwitch(d),true);
 const previous=archiveCycle(d,d.plan,()=> 'snapshot');
 assert.equal(previous.kind,'cycle');
 assert.deepEqual(previous.plan.splits[0].exercises,[first]);
 assert.notStrictEqual(previous.plan,d.plan);
});
test('delete archive uses a tombstone and does not delete historical workouts or photos',()=>{
 const d=diary();d.archivedPlans=[archive('legacy-1',{...d.plan,id:'old-plan'})];
 d.sessions=[session('worked','2026-12-01','old-plan')];
 d.measurements=[{id:'measure',date:'2026-12-02',weightKg:62,photoPaths:['user/private-photo.jpg']}];
 const erased=removeArchiveFromDiary(d,'legacy-1');
 assert.deepEqual(erased.deletedArchiveIds,['legacy-1']);
 assert.equal(erased.archivedPlans.length,0);
 assert.deepEqual(erased.sessions,d.sessions);assert.deepEqual(erased.measurements,d.measurements);
 assert.equal(parseDiaryBackup(JSON.stringify(erased)).sessions.length,1);
 assert.equal(mergeDiaries(erased,d).archivedPlans.length,0,'remote stale snapshot must not resurrect archive');
 assert.equal(mergeDiaries(d,erased).archivedPlans.length,0,'remote tombstone must win');
 assert.deepEqual(mergeDiaries(erased,d).deletedArchiveIds,['legacy-1']);
});
test('different device deletions union tombstones without erasing unrelated archives',()=>{
 const base=diary();
 base.archivedPlans=[archive('a',{...base.plan,id:'a-plan'}),archive('b',{...base.plan,id:'b-plan'}),archive('c',{...base.plan,id:'c-plan'})];
 const first=removeArchiveFromDiary(base,'a');
 const second=removeArchiveFromDiary(base,'b');
 const merged=mergeDiaries(first,second);
 assert.deepEqual(merged.archivedPlans.map(a=>a.id),['c']);
 assert.deepEqual(new Set(merged.deletedArchiveIds),new Set(['a','b']));
 assert.equal(mergeDiaries(merged,base).archivedPlans.length,1);
});
test('cycle counts only recorded workouts and gives conservative non-calendar guidance',()=>{
 const d=diary();d.plan={...d.plan,id:'cycle-now',source:'custom'};
 assert.equal(summarizeTrainingCycle(d,'2026-12-09').recordedWorkouts,0);
 d.sessions=[session('one','2026-12-03','cycle-now'),session('old','2026-11-03','other')];
 const s=summarizeTrainingCycle(d,'2026-12-09');
 assert.equal(s.recordedWorkouts,1);assert.equal(s.daysSinceFirst,6);
 assert.match(s.advice,/manter movimentos/);
});
test('continuity only uses exact movement AND equipment; loads not prescribed',()=>{
 const old={...structuredClone(DEFAULT_WORKOUT_PLAN),id:'plan-old'};
 const catalogId=first.templateId!;
 old.splits=[{id:'a',code:'A',title:'A',focus:'',exercises:[first]}];
 const changed={...structuredClone(old),id:'plan-new',
  splits:[{id:'b',code:'B',title:'B',focus:'',exercises:[{...first,id:'new',weightKg:'',prescribedLoad:undefined}]}]};
 const matching=session('s1','2026-12-01',old.id);
 const wrong=session('s2','2026-12-08',old.id,logged({equipment:'Halteres',weightKg:'150',setEntries:[{completed:true,loadKg:'150',actualReps:'1'}]}));
 const r=compareTrainingCycles(old,changed,[wrong,matching]);
 assert.equal(r.retained,1);assert.equal(r.newMovements,0);
 assert.equal(r.lastLoads[0].loadKg,'42');assert.equal(r.lastLoads[0].date,'2026-12-01');
 assert.equal(changed.splits[0].exercises[0].weightKg,'');
 changed.splits[0].exercises[0].equipment='Halteres';
 const changedR=compareTrainingCycles(old,changed,[wrong,matching]);
 assert.equal(changedR.retained,0);
 assert.equal(changedR.lastLoads.length,1); // observed on that exact apparatus, but NOT copied into the new plan.
 assert.ok(catalogId);
});
test('guided second cycle reports retained/new movement count without mutating old diary',async()=>{
 const old=diary();
 old.plan={...old.plan,source:'custom',id:'old-cycle'};
 old.sessions=[session('s','2026-12-01',old.plan.id)];
 const snapshot=JSON.stringify(old);
 const result=await generateDraft({adult:'yes',screening:'none',experience:'regular',days:5,minutes:90,place:'gym',goal:'muscle'},'Aluno QA',old);
 assert.ok(result.continuity);
 assert.equal(result.continuity!.retained+result.continuity!.newMovements,
 new Set(result.plan.splits.flatMap(s=>s.exercises).map(e=>e.templateId+'|'+e.equipment)).size);
 assert.ok(result.notes.some(n=>n.includes('não é obrigatório')));
 assert.equal(JSON.stringify(old),snapshot);
 assert.equal(result.plan.splits.every(s=>s.exercises.every(e=>!e.weightKg)),true);
});

test('uncompleted loads are user data: switching a template preserves draft weights in archived cycle',()=>{
 const d=diary(),ex=d.plan.splits[0].exercises[0];
 d.progress[ex.id]={completedSets:[false,false],weightKg:'',setEntries:[{completed:false,loadKg:'42.5',actualReps:''}]};
 assert.equal(shouldArchiveOnSwitch(d),true,'unmarked weight is not an empty sample');
 const archived=archiveCycle(d,d.plan,()=> 'saved-draft');
 assert.equal(archived.progress?.[ex.id]?.setEntries?.[0].loadKg,'42.5');
 assert.equal(archived.kind,'cycle');
 const withReps=diary();
 withReps.progress[ex.id]={completedSets:[false,false],weightKg:'',setEntries:[{completed:false,loadKg:'',actualReps:'10'}]};
 assert.equal(shouldArchiveOnSwitch(withReps),true,'unmarked repetitions must not be discarded');
});
