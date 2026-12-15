import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSplitProgress,
  formatRestLabel,
  formatRestTime,
  resetSplitProgress,
  toggleSetCompletion,
  updateExerciseWeight,
} from './workoutLogic';
import type { ProgressMap, WorkoutExercise, WorkoutSplit } from '../types/workout';

const sampleExercise: WorkoutExercise = {
  id: 'ex-1',
  name: 'Supino reto com barra',
  sets: 4,
  reps: '10',
  restSeconds: 90,
  weightKg: '20',
};

const sampleSplit: WorkoutSplit = {
  id: 'treino-a',
  code: 'Treino A',
  title: 'Peito e Tríceps',
  focus: 'Empurrar',
  exercises: [
    sampleExercise,
    {
      id: 'ex-2',
      name: 'Tríceps corda',
      sets: 3,
      reps: '12',
      restSeconds: 60,
    },
  ],
};

test('toggleSetCompletion flips individual sets and reports completion state', () => {
  let progress: ProgressMap = {};
  const first = toggleSetCompletion(progress, sampleExercise, 0);
  assert.equal(first.completedNow, true);
  assert.deepEqual(first.nextProgress['ex-1'].completedSets, [true, false, false, false]);

  const second = toggleSetCompletion(first.nextProgress, sampleExercise, 0);
  assert.equal(second.completedNow, false);
  assert.deepEqual(second.nextProgress['ex-1'].completedSets, [false, false, false, false]);
});

test('calculateSplitProgress computes sets, exercises, and percentage accurately', () => {
  let progress: ProgressMap = {};
  for (let i = 0; i < 4; i++) {
    progress = toggleSetCompletion(progress, sampleExercise, i).nextProgress;
  }
  const summary = calculateSplitProgress(sampleSplit, progress);
  assert.equal(summary.completedSets, 4);
  assert.equal(summary.totalSets, 7);
  assert.equal(summary.completedExercises, 1);
  assert.equal(summary.totalExercises, 2);
  assert.equal(summary.percent, 57);
});

test('updateExerciseWeight sanitizes input and preserves completed sets', () => {
  const toggled = toggleSetCompletion({}, sampleExercise, 1).nextProgress;
  const updated = updateExerciseWeight(toggled, sampleExercise, '22.5kg');
  assert.equal(updated['ex-1'].weightKg, '22.5');
  assert.deepEqual(updated['ex-1'].completedSets, [false, true, false, false]);
});

test('resetSplitProgress clears completed sets while keeping saved weights', () => {
  let progress = updateExerciseWeight({}, sampleExercise, '30');
  progress = toggleSetCompletion(progress, sampleExercise, 0).nextProgress;
  progress = toggleSetCompletion(progress, sampleExercise, 1).nextProgress;

  const reset = resetSplitProgress(progress, sampleSplit);
  assert.deepEqual(reset['ex-1'].completedSets, [false, false, false, false]);
  assert.equal(reset['ex-1'].weightKg, '30');
});

test('resetSplitProgress preserves stage segment loads and custom load metrics while clearing completion', () => {
  const dropEx: WorkoutExercise = { ...sampleExercise, id: 'ex-drop', sets: 1 };
  const dropSplit: WorkoutSplit = { ...sampleSplit, exercises: [dropEx] };
  const progress: ProgressMap = {
    'ex-drop': {
      completedSets: [true],
      weightKg: '40',
      notes: '',
      setEntries: [
        {
          completed: true,
          loadKg: '40',
          actualReps: '10',
          metrics: { assistanceKg: '15', noteOnly: 'discard' },
          segments: [{ stageId: 's1', completed: true, loadKg: '30', actualReps: '8' }],
        },
      ],
    },
  };
  const reset = resetSplitProgress(progress, dropSplit);
  const entry = reset['ex-drop'].setEntries?.[0];
  assert.equal(entry?.completed, false);
  assert.equal(entry?.loadKg, '40');
  assert.equal(entry?.actualReps, '');
  assert.deepEqual(entry?.metrics, { assistanceKg: '15' });
  assert.equal(entry?.segments?.[0]?.loadKg, '30');
  assert.equal(entry?.segments?.[0]?.completed, false);
});

test('formatRestTime and formatRestLabel format seconds cleanly', () => {
  assert.equal(formatRestTime(90), '01:30');
  assert.equal(formatRestTime(5), '00:05');
  assert.equal(formatRestTime(-3), '00:00');
  assert.equal(formatRestLabel(45), '45s');
  assert.equal(formatRestLabel(60), '1 min');
  assert.equal(formatRestLabel(90), '1m 30s');
});
