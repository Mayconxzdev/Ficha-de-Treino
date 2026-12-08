import type { WorkoutExercise } from '../types/workout';
import { inferTrainingMethod } from './setTracking';
/** Distinguish bodyweight/mobility REPS from isometric/timed routines.
 * hideWeightInput says nothing about timing: mobility 3×15 is still 15 reps.
 */
export function setInputMode(exercise: WorkoutExercise): 'load' | 'time' | 'reps-only' {
  const method = inferTrainingMethod(exercise);
  if (method === 'interval' || method === 'isometric' || /(?:^|\s)\d+\s*(?:segundos?|seg\.?|s|minutos?|mins?|min)\b/i.test(exercise.reps)) return 'time';
  return exercise.hideWeightInput ? 'reps-only' : 'load';
}