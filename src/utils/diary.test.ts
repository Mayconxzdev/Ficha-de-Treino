import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import type { DiaryDocument } from '../types/diary';
import { archivePlan, createWorkoutSession, hasUserData, isDiaryDocument, localDate, mergeDiaries, nextWorkoutProgress, parseDiaryBackup, replaceExercisePreservingId, stableStringify, summarizeSessions, isRecoveredDraft } from './diary';
import { getExerciseProgress, toggleSetCompletion, updateExerciseWeight } from './workoutLogic';
import { findCatalogExerciseById } from '../data/exerciseCatalog';

const plan = DEFAULT_WORKOUT_PLAN;
const split = plan.splits[0];
const supino = split.exercises.find(ex => ex.templateId === 'supino-reto-barra' && ex.phase !== 'warmup')!;
const empty: DiaryDocument = { schemaVersion:3, plan, progress:{}, sessions:[], measurements:[], archivedPlans:[], sessionDates:{}, activeSplitId:split.id };

test('default includes the real supino and halter variation exists',()=>{
  assert.ok(supino);
  assert.ok(findCatalogExerciseById('supino-reto-halteres'));
});

test('changing barbell to dumbbell retains ID and old session snapshot',()=>{
  let progress = toggleSetCompletion({},supino,0).nextProgress;
  progress = updateExerciseWeight(progress,supino,'18');
  const session = createWorkoutSession(split,plan,progress,'2026-12-07','', '2026-12-07T21:00:00.000Z');
  assert.ok(session);
  const template = findCatalogExerciseById('supino-reto-halteres')!;
  const updated = replaceExercisePreservingId(supino,{...supino,name:template.name,templateId:template.id,equipment:template.equipment});
  assert.equal(updated.id,supino.id);
  assert.equal(updated.equipment,'Halteres');
  assert.equal(getExerciseProgress(progress,updated).weightKg,'18');
  assert.ok(session!.exercises.find(e=>e.exerciseId===supino.id)?.name.includes('Supino reto'));
  assert.equal(session!.exercises.find(e=>e.exerciseId===supino.id)?.templateId,'supino-reto-barra');
});

test('after finishing, reset only the checkboxes; last load is retained',()=>{
  const progress = updateExerciseWeight(toggleSetCompletion({},supino,0).nextProgress,supino,'22,5');
  const next = nextWorkoutProgress(progress,split);
  assert.equal(next[supino.id].weightKg,'22.5');
  assert.equal(next[supino.id].completedSets.filter(Boolean).length,0);
  assert.equal(progress[supino.id].completedSets.filter(Boolean).length,1);
});

test('no phantom session is created when no series have been checked',()=>{
  assert.equal(createWorkoutSession(split,plan,{}),null);
});

test('merge preserves both distinct sets of past sessions and measurements',()=>{
  const remote = {...empty,sessions:[{id:'s1',finishedAt:'2026-12-06',date:'2026-12-06'} as never],measurements:[{id:'m1',date:'2026-12-06',weightKg:69}],};
  const local = {...empty,sessions:[{id:'s2',finishedAt:'2026-12-07',date:'2026-12-07'} as never],measurements:[{id:'m2',date:'2026-12-07',weightKg:68}],};
  const merged = mergeDiaries(local,remote);
  assert.deepEqual(merged.sessions.map(v=>v.id),['s2','s1']);
  assert.equal(merged.measurements.length,2);
});

test('backup validation and plan snapshots',()=>{
  assert.ok(isDiaryDocument(empty));
  assert.equal(stableStringify(parseDiaryBackup(JSON.stringify(empty))),stableStringify(empty));
  assert.equal(hasUserData(empty),false);
  const archived=archivePlan(plan);
  assert.notEqual(archived.plan,plan);
  assert.throws(()=>parseDiaryBackup('{"invalid":true}'),/inválido/);
});

test('cloud serialization canonicalizes JSONB key order',()=>{
  assert.equal(stableStringify({a:1,b:{z:2,a:3}}),stableStringify({b:{a:3,z:2},a:1}));
});

test('localDate uses local day, not UTC',()=>{
  assert.equal(localDate(new Date(2026,11,7,23,55)), '2026-12-07');
});

test('merge keeps unfinished remote workout rather than counting it as completed',()=>{
  const progress=toggleSetCompletion({},supino,0).nextProgress;
  const merged=mergeDiaries(empty,{...empty, progress, sessionDates:{[split.id]:'2026-12-07'}});
  assert.equal(merged.sessions.length,0);
  assert.equal(merged.progress[supino.id].completedSets[0],true);
  assert.equal(merged.sessionDates[split.id],'2026-12-07');
});

test('when both devices have conflicting active series, remote is archived safely',()=>{
  const remote=toggleSetCompletion({},supino,0).nextProgress;
  const local=toggleSetCompletion({},supino,1).nextProgress;
  const merged=mergeDiaries({...empty,progress:local},{...empty,progress:remote});
  assert.equal(merged.progress[supino.id].completedSets[1],true);
  assert.equal(merged.progress[supino.id].completedSets[0],false);
  assert.equal(merged.sessions.length,1);
  assert.ok(merged.sessions[0].note?.includes('mesclagem'));
});
test('a recovered draft is not counted as a finalized workout in statistics', () => {
  const remote = toggleSetCompletion({}, supino, 0).nextProgress;
  const local = toggleSetCompletion({}, supino, 1).nextProgress;
  const merged = mergeDiaries({...empty,progress:local},{...empty,progress:remote});
  assert.equal(merged.sessions.length,1);
  assert.equal(isRecoveredDraft(merged.sessions[0]),true);
  const summary = summarizeSessions(merged.sessions);
  assert.equal(summary.completedSessions,0);
  assert.equal(summary.totalSets,0);
  assert.equal(summary.last7Sessions,0);
});
