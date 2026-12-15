import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDiaryDelta, isDeltaEmpty } from './deltaSync';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import type { DiaryDocument, WorkoutSession } from '../types/diary';

function makeSession(id: string, reps = '10'): WorkoutSession {
  return {
    id,
    date: '2026-12-15',
    finishedAt: '2026-12-15T10:00:00.000Z',
    splitId: 'treino-a',
    splitLabel: 'Treino A',
    planId: 'plan-1',
    status: 'completed',
    completedSets: 3,
    totalSets: 3,
    exercises: [{ exerciseId: 'ex-1', name: 'Supino', setsPlanned: 3, setsCompleted: 3, completedSets: [true, true, true], reps, weightKg: '60' }],
  };
}

function makeDoc(sessions: WorkoutSession[]): DiaryDocument {
  return {
    schemaVersion: 3,
    plan: DEFAULT_WORKOUT_PLAN,
    progress: {},
    sessions,
    measurements: [],
    archivedPlans: [],
    sessionDates: {},
    activeSplitId: DEFAULT_WORKOUT_PLAN.splits[0].id,
  };
}

test('computeDiaryDelta emits only the single changed session instead of historical sessions', () => {
  const historical = Array.from({ length: 50 }, (_, i) => makeSession(`s-${i}`));
  const prev = makeDoc(historical);
  const updated = makeSession('s-50', '12');
  const next = makeDoc([...historical, updated]);

  const delta = computeDiaryDelta(prev, next);
  assert.equal(isDeltaEmpty(delta), false);
  assert.equal(delta.activeStateChanged, false);
  assert.equal(delta.upsertSessions.length, 1);
  assert.equal(delta.upsertSessions[0].id, 's-50');
  assert.equal(delta.upsertMeasurements.length, 0);
  assert.equal(delta.upsertArchives.length, 0);
  assert.ok(delta.estimatedBytes < 2000, `Expected compact delta < 2KB, got ${delta.estimatedBytes}`);
});

test('computeDiaryDelta returns empty delta for identical snapshots', () => {
  const doc = makeDoc([makeSession('s-1')]);
  const delta = computeDiaryDelta(doc, structuredClone(doc));
  assert.equal(isDeltaEmpty(delta), true);
  assert.equal(delta.estimatedBytes, 0);
});
