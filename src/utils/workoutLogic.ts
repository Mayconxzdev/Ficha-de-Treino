import type {
  ExerciseProgress,
  ProgressMap,
  WorkoutExercise,
  WorkoutSplit,
} from '../types/workout';
import { editSetEntry, getSetEntries, normalizeLoad } from './setTracking';

export function getExerciseProgress(
  progressMap: ProgressMap,
  exercise: WorkoutExercise
): ExerciseProgress {
  const existing = progressMap[exercise.id];
  const setsCount = Math.max(1, exercise.sets);

  if (!existing) {
    return {
      completedSets: Array.from({ length: setsCount }, () => false),
      weightKg: '',
      notes: exercise.notes ?? '',
      setEntries: undefined,
    };
  }

  const normalizedSets = Array.from({ length: setsCount }, (_, idx) =>
    Boolean(existing.completedSets[idx])
  );

  return {
    completedSets: normalizedSets,
    weightKg: existing.weightKg ?? '',
    notes: existing.notes ?? exercise.notes ?? '',
    setEntries: existing.setEntries ? getSetEntries(existing, exercise) : undefined,
  };
}

export function toggleSetCompletion(
  progressMap: ProgressMap,
  exercise: WorkoutExercise,
  setIndex: number
): { nextProgress: ProgressMap; completedNow: boolean } {
  const current = getExerciseProgress(progressMap, exercise);
  if (setIndex < 0 || setIndex >= current.completedSets.length) {
    return { nextProgress: progressMap, completedNow: false };
  }

  const nextSets = [...current.completedSets];
  const nextVal = !nextSets[setIndex];
  nextSets[setIndex] = nextVal;

  return {
    completedNow: nextVal,
    nextProgress: {
      ...progressMap,
      [exercise.id]: {
        ...current,
        completedSets: nextSets,
        setEntries: current.setEntries ? getSetEntries(current, exercise).map((entry, i) => i === setIndex ? {...entry,completed:nextVal} : entry) : undefined,
      },
    },
  };
}

export function updateExerciseWeight(
  progressMap: ProgressMap,
  exercise: WorkoutExercise,
  weightKg: string
): ProgressMap {
  const sanitized = normalizeLoad(weightKg);
  const current = getExerciseProgress(progressMap, exercise);
  return {
    ...progressMap,
    [exercise.id]: {
      ...current,
      weightKg: sanitized,
    },
  };
}

export function resetSplitProgress(
  progressMap: ProgressMap,
  split: WorkoutSplit
): ProgressMap {
  const next: ProgressMap = { ...progressMap };
  for (const ex of split.exercises) {
    const current = getExerciseProgress(progressMap, ex);
    next[ex.id] = {
      ...current,
      completedSets: Array.from({ length: Math.max(1, ex.sets) }, () => false),
      setEntries: getSetEntries(current,ex).map(entry=>({...entry,completed:false,metrics:undefined,actualReps:'',durationSeconds:'',speedKmh:'',distanceKm:'',actualRounds:'',rir:'',sideEntries:undefined,rpe:'',notes:'',segments:[]})),
    };
  }
  return next;
}

export interface SplitProgressSummary {
  completedSets: number;
  totalSets: number;
  completedExercises: number;
  totalExercises: number;
  percent: number;
}

export function calculateSplitProgress(
  split: WorkoutSplit,
  progressMap: ProgressMap
): SplitProgressSummary {
  let completedSets = 0;
  let totalSets = 0;
  let completedExercises = 0;

  for (const ex of split.exercises) {
    const prog = getExerciseProgress(progressMap, ex);
    const doneInEx = prog.completedSets.filter(Boolean).length;
    completedSets += doneInEx;
    totalSets += prog.completedSets.length;
    if (prog.completedSets.length > 0 && doneInEx === prog.completedSets.length) {
      completedExercises += 1;
    }
  }

  const percent = totalSets === 0 ? 0 : Math.round((completedSets / totalSets) * 100);
  return {
    completedSets,
    totalSets,
    completedExercises,
    totalExercises: split.exercises.length,
    percent,
  };
}

export function formatRestTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatRestLabel(restSeconds: number): string {
  if (restSeconds < 60) return `${restSeconds}s`;
  const mins = Math.floor(restSeconds / 60);
  const secs = restSeconds % 60;
  if (secs === 0) return `${mins} min`;
  return `${mins}m ${secs}s`;
}

/** Preserve untouched exercises and every per-series input on editing a single series. */
export function updateSetProgress(progressMap: ProgressMap, exercise: WorkoutExercise, index: number,
  patch: import('../types/workout').SetEntry | Partial<import('../types/workout').SetEntry>): ProgressMap {
  return {...progressMap, [exercise.id]: editSetEntry(getExerciseProgress(progressMap,exercise), exercise,index,patch)};
}