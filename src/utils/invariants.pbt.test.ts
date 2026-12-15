import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import type { BodyMeasurement, DiaryDocument, PlanArchive, WorkoutSession } from '../types/diary';
import { mergeDiaries } from './diary';
import { trackingReducer, type WorkoutTrackingState } from './sessionLifecycle';
import { parseWorkoutText } from './workoutParser';
import { decodeSharedPlan, encodeSharedPlan } from './shareLink';

function baseDoc(overrides: Partial<DiaryDocument> = {}): DiaryDocument {
  return {
    schemaVersion: 3,
    plan: DEFAULT_WORKOUT_PLAN,
    progress: {},
    sessions: [],
    measurements: [],
    archivedPlans: [],
    sessionDates: {},
    activeSplitId: DEFAULT_WORKOUT_PLAN.splits[0].id,
    ...overrides,
  };
}

const arbSession = (prefix: string): fc.Arbitrary<WorkoutSession> =>
  fc.record({
    id: fc.uuid().map((u) => `${prefix}-${u}`),
    date: fc.constant('2026-12-10'),
    finishedAt: fc.constant('2026-12-10T10:00:00.000Z'),
    splitId: fc.constant(DEFAULT_WORKOUT_PLAN.splits[0].id),
    splitLabel: fc.constant('Treino A'),
    planId: fc.constant(DEFAULT_WORKOUT_PLAN.id),
    status: fc.constant<'completed'>('completed'),
    completedSets: fc.integer({ min: 1, max: 5 }),
    totalSets: fc.constant(5),
    exercises: fc.constant([]),
  });

const arbMeasurement = (prefix: string): fc.Arbitrary<BodyMeasurement> =>
  fc.record({
    id: fc.uuid().map((u) => `${prefix}-${u}`),
    date: fc.constant('2026-12-10'),
    weightKg: fc.integer({ min: 45, max: 140 }),
  });

const arbArchive = (prefix: string): fc.Arbitrary<PlanArchive> =>
  fc.record({
    id: fc.uuid().map((u) => `${prefix}-${u}`),
    archivedAt: fc.constant('2026-12-10T10:00:00.000Z'),
    kind: fc.constant<'cycle'>('cycle'),
    plan: fc.constant(DEFAULT_WORKOUT_PLAN),
  });

test('PBT: mergeDiaries never loses completed sessions, measurements, or archive tombstones', () => {
  fc.assert(
    fc.property(
      fc.array(arbSession('l'), { maxLength: 6 }),
      fc.array(arbSession('r'), { maxLength: 6 }),
      fc.array(arbMeasurement('ml'), { maxLength: 4 }),
      fc.array(arbMeasurement('mr'), { maxLength: 4 }),
      fc.array(arbArchive('al'), { maxLength: 3 }),
      fc.array(arbArchive('ar'), { maxLength: 3 }),
      fc.array(fc.uuid(), { maxLength: 4 }),
      (ls, rs, lm, rm, la, ra, deletedIds) => {
        const local = baseDoc({ sessions: ls, measurements: lm, archivedPlans: la, deletedArchiveIds: deletedIds });
        const remote = baseDoc({ sessions: rs, measurements: rm, archivedPlans: ra });
        const merged = mergeDiaries(local, remote);

        for (const s of [...ls, ...rs]) {
          assert.ok(merged.sessions.some((x) => x.id === s.id), `Missing session ${s.id}`);
        }
        for (const m of [...lm, ...rm]) {
          assert.ok(merged.measurements.some((x) => x.id === m.id), `Missing measurement ${m.id}`);
        }
        for (const d of deletedIds) {
          assert.ok(merged.deletedArchiveIds?.includes(d), `Missing tombstone ${d}`);
          assert.ok(!merged.archivedPlans.some((a) => a.id === d), `Resurrected deleted archive ${d}`);
        }
      }
    ),
    { numRuns: 100 }
  );
});

test('PBT: trackingReducer preserves single idempotent active session per split across arbitrary toggles', () => {
  const split = DEFAULT_WORKOUT_PLAN.splits[0];
  fc.assert(
    fc.property(
      fc.array(
        fc.record({
          exIdx: fc.integer({ min: 0, max: split.exercises.length - 1 }),
          setIdx: fc.integer({ min: 0, max: 5 }),
        }),
        { minLength: 1, maxLength: 20 }
      ),
      (ops) => {
        let state: WorkoutTrackingState = {
          progressMap: {},
          sessions: [],
          sessionDates: {},
          activeSessionIds: {},
        };
        for (const op of ops) {
          const exercise = split.exercises[op.exIdx];
          state = trackingReducer(state, {
            type: 'TOGGLE_SET',
            plan: DEFAULT_WORKOUT_PLAN,
            split,
            exercise,
            setIndex: op.setIdx % exercise.sets,
            nowMs: Date.parse('2026-12-15T10:00:00.000Z'),
          });
        }
        const activeId = state.activeSessionIds[split.id];
        if (activeId) {
          const matches = state.sessions.filter((s) => s.id === activeId);
          assert.equal(matches.length, 1);
          assert.ok(matches[0].completedSets <= matches[0].totalSets);
        }
      }
    ),
    { numRuns: 100 }
  );
});

test('PBT: parseWorkoutText never crashes and always produces bounded exercises', () => {
  fc.assert(
    fc.property(fc.string({ maxLength: 400 }), (raw) => {
      const { plan } = parseWorkoutText(raw, { source: 'text' });
      assert.ok(Array.isArray(plan.splits));
      for (const s of plan.splits) {
        for (const e of s.exercises) {
          assert.ok(Number.isInteger(e.sets) && e.sets >= 1 && e.sets <= 30);
          assert.ok(Number.isFinite(e.restSeconds) && e.restSeconds >= 0 && e.restSeconds <= 36000);
        }
      }
    }),
    { numRuns: 150 }
  );
});

test('PBT: decodeSharedPlan never throws or exceeds bounds on arbitrary tokens', () => {
  fc.assert(
    fc.property(fc.string({ maxLength: 300 }), (token) => {
      const result = decodeSharedPlan(token);
      if (result) {
        assert.ok(result.splits.length > 0 && result.splits.length <= 80);
        for (const s of result.splits) {
          for (const e of s.exercises) {
            assert.ok(e.sets >= 1 && e.sets <= 30);
            assert.ok(e.restSeconds >= 0 && e.restSeconds <= 36000);
          }
        }
      }
    }),
    { numRuns: 150 }
  );

  const encoded = encodeSharedPlan(DEFAULT_WORKOUT_PLAN);
  const decoded = decodeSharedPlan(encoded);
  assert.ok(decoded);
  assert.equal(decoded.splits.length, DEFAULT_WORKOUT_PLAN.splits.length);
});
