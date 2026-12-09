import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import type { DiaryDocument } from '../types/diary';
import { isRecoveredDraft, mergeDiaries, summarizeSessions } from './diary';
import { indexLastExerciseSets } from './setTracking';
import { getSplitSessionContext, trackingReducer, type WorkoutTrackingState } from './sessionLifecycle';

const plan = DEFAULT_WORKOUT_PLAN;
const split = plan.splits[0];
const ex1 = split.exercises[0];
const ex2 = split.exercises[1];

const emptyTracking = (): WorkoutTrackingState => ({
  progressMap: {},
  sessions: [],
  sessionDates: {},
  activeSessionIds: {},
});

test('automatic session lifecycle covers typing drafts, checking, updating without duplicates, unchecking, rechecking, same-day & next-day sessions', () => {
  const day1 = new Date(2026, 11, 7, 18, 0).getTime();

  // 1 & 2. Typing a load without checking saves draft to progressMap WITHOUT creating a session
  let state = trackingReducer(emptyTracking(), {
    type: 'UPDATE_WEIGHT',
    plan,
    split,
    exercise: ex1,
    weight: '24',
    nowMs: day1,
  });
  assert.equal(state.progressMap[ex1.id]?.weightKg, '24');
  assert.equal(state.sessions.length, 0);

  // 3 & 4 & 5. Entering set reps and marking complete automatically creates ONE live session
  state = trackingReducer(state, {
    type: 'UPDATE_SET',
    plan,
    split,
    exercise: ex1,
    index: 0,
    patch: { loadKg: '25', actualReps: '12' },
    nowMs: day1 + 1000,
  });
  assert.equal(state.sessions.length, 0);

  state = trackingReducer(state, {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex1,
    setIndex: 0,
    nowMs: day1 + 2000,
  });
  assert.equal(state.sessions.length, 1);
  const firstSessionId = state.sessions[0].id;
  assert.equal(state.activeSessionIds[split.id], firstSessionId);
  assert.equal(state.sessions[0].status, 'in_progress');
  assert.equal(state.sessions[0].completedSets, 1);
  assert.equal(state.sessions[0].date, '2026-12-07');

  // Active session is excluded from "Últ." while in progress
  const findPrevActive = indexLastExerciseSets(state.sessions, {
    excludeSessionIds: [state.activeSessionIds[split.id]],
  });
  assert.equal(findPrevActive(ex1), null);

  // 6 & 7. Correcting load after checking updates the SAME session in place (no duplicate)
  state = trackingReducer(state, {
    type: 'UPDATE_SET',
    plan,
    split,
    exercise: ex1,
    index: 0,
    patch: { loadKg: '27.5', actualReps: '11' },
    nowMs: day1 + 5000,
  });
  assert.equal(state.sessions.length, 1);
  assert.equal(state.sessions[0].id, firstSessionId);
  assert.equal(state.sessions[0].exercises[0].setEntries?.[0]?.loadKg, '27.5');

  // 8 & 9. Unchecking all sets removes the empty session cleanly while keeping typed draft values
  state = trackingReducer(state, {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex1,
    setIndex: 0,
    nowMs: day1 + 7000,
  });
  assert.equal(state.sessions.length, 0);
  assert.equal(state.activeSessionIds[split.id], undefined);
  assert.equal(state.progressMap[ex1.id]?.setEntries?.[0]?.loadKg, '27.5');

  // 10 & 11. Re-checking restores a valid session cleanly without duplicates
  state = trackingReducer(state, {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex1,
    setIndex: 0,
    nowMs: day1 + 9000,
  });
  assert.equal(state.sessions.length, 1);

  // 12 & 13. Completing every set marks session as 'completed' while keeping marks inspectable/editable
  for (const ex of split.exercises) {
    for (let i = 0; i < ex.sets; i++) {
      if (ex.id === ex1.id && i === 0) continue;
      state = trackingReducer(state, {
        type: 'TOGGLE_SET',
        plan,
        split,
        exercise: ex,
        setIndex: i,
        nowMs: day1 + 10_000,
      });
    }
  }
  assert.equal(state.sessions.length, 1);
  assert.equal(state.sessions[0].status, 'completed');
  assert.equal(summarizeSessions(state.sessions).completedSessions, 1);
  assert.equal(summarizeSessions(state.sessions).partialSessions, 0);

  // Reopening same day does NOT trigger stale prompt
  const sameDayCtx = getSplitSessionContext(split, state, day1 + 3600_000);
  assert.equal(sameDayCtx.isComplete, true);
  assert.equal(sameDayCtx.isStalePreviousSession, false);

  // Midnight crossing (< 8h after finish) keeps session active without stale prompt
  const afterMidnightSoon = new Date(2026, 11, 8, 0, 30).getTime();
  assert.equal(getSplitSessionContext(split, state, afterMidnightSoon).isStalePreviousSession, false);

  // 14, 15 & 16. Opening on another day (>= 8h later) detects stale session and lets user start fresh cleanly
  const nextEvening = new Date(2026, 11, 8, 18, 0).getTime();
  assert.equal(getSplitSessionContext(split, state, nextEvening).isStalePreviousSession, true);

  state = trackingReducer(state, {
    type: 'START_NEW_SESSION',
    plan,
    split,
    nowMs: nextEvening,
  });
  assert.equal(state.sessions.length, 1);
  assert.equal(state.activeSessionIds[split.id], undefined);
  assert.equal(state.progressMap[ex1.id]?.completedSets.some(Boolean), false);

  // Previous session is now surfaced as "Últ."!
  const findPrevNextDay = indexLastExerciseSets(state.sessions);
  assert.equal(findPrevNextDay(ex1)?.setEntries?.[0]?.loadKg, '27.5');

  // Checking set 1 on Day 2 creates a 2nd session while keeping Day 1 intact
  state = trackingReducer(state, {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex2,
    setIndex: 0,
    nowMs: nextEvening + 2000,
  });
  assert.equal(state.sessions.length, 2);
  assert.equal(state.sessions[0].date, '2026-12-08');
  assert.equal(state.sessions[0].status, 'in_progress');
  assert.equal(summarizeSessions(state.sessions).completedSessions, 1);
  assert.equal(summarizeSessions(state.sessions).partialSessions, 1);
});

test('mergeDiaries merges updated live sessions by finishedAt without duplicating activeSessionIds snapshots', () => {
  const t1 = new Date(2026, 11, 8, 10, 0).getTime();
  const s1 = trackingReducer(emptyTracking(), {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex1,
    setIndex: 0,
    nowMs: t1,
  });
  const docA: DiaryDocument = {
    schemaVersion: 3,
    plan,
    progress: s1.progressMap,
    sessions: s1.sessions,
    measurements: [],
    archivedPlans: [],
    sessionDates: s1.sessionDates,
    activeSessionIds: s1.activeSessionIds,
    activeSplitId: split.id,
  };
  const s2 = trackingReducer(s1, {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex1,
    setIndex: 1,
    nowMs: t1 + 60_000,
  });
  const docB: DiaryDocument = {
    ...docA,
    progress: s2.progressMap,
    sessions: s2.sessions,
    activeSessionIds: s2.activeSessionIds,
  };

  const merged = mergeDiaries(docA, docB);
  assert.equal(merged.sessions.length, 1);
  assert.equal(merged.sessions[0].completedSets, 2);
  assert.equal(isRecoveredDraft(merged.sessions[0]), false);
});

test('startNewSplitSession clears date, no-op sync preserves finishedAt, DELETE_SESSION clears active checks, and REMOVE_EXERCISE protects recorded session', () => {
  const day1 = new Date(2026, 11, 7, 19, 0).getTime();
  let state = trackingReducer(emptyTracking(), {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex1,
    setIndex: 0,
    nowMs: day1,
  });
  const firstId = state.sessions[0].id;
  const originalFinishedAt = state.sessions[0].finishedAt;

  // No-op SYNC_SPLIT must NOT bump finishedAt
  state = trackingReducer(state, {
    type: 'SYNC_SPLIT',
    plan,
    split,
    nowMs: day1 + 86_400_000,
  });
  assert.equal(state.sessions[0].finishedAt, originalFinishedAt);

  // Removing the checked exercise protects the recorded session & detaches split ID
  const nextPlan = {
    ...plan,
    splits: plan.splits.map((s) =>
      s.id === split.id ? { ...s, exercises: s.exercises.filter((e) => e.id !== ex1.id) } : s
    ),
  };
  state = trackingReducer(state, {
    type: 'REMOVE_EXERCISE',
    oldPlan: plan,
    newPlan: nextPlan,
    splitId: split.id,
    exerciseId: ex1.id,
    nowMs: day1 + 10_000,
  });
  assert.equal(state.sessions.length, 1);
  assert.equal(state.sessions[0].id, firstId);
  assert.equal(state.activeSessionIds[split.id], undefined);
  assert.equal(state.progressMap[ex1.id], undefined);

  // Starting a fresh session on Day 1 without checking until Day 4 stamps Day 4
  let fresh = trackingReducer(emptyTracking(), {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex1,
    setIndex: 0,
    nowMs: day1,
  });
  fresh = trackingReducer(fresh, {
    type: 'START_NEW_SESSION',
    plan,
    split,
    nowMs: day1 + 5000,
  });
  assert.equal(fresh.sessionDates[split.id], undefined);

  const day4 = new Date(2026, 11, 10, 9, 0).getTime();
  fresh = trackingReducer(fresh, {
    type: 'TOGGLE_SET',
    plan,
    split,
    exercise: ex1,
    setIndex: 0,
    nowMs: day4,
  });
  assert.equal(fresh.sessions[0].date, '2026-12-10');

  // Deleting an active session resets checkmarks on the live split without losing weights
  const deletedId = fresh.activeSessionIds[split.id];
  fresh = trackingReducer(fresh, { type: 'DELETE_SESSION', id: deletedId, plan });
  assert.equal(fresh.activeSessionIds[split.id], undefined);
  assert.equal(fresh.progressMap[ex1.id]?.completedSets.some(Boolean), false);
});