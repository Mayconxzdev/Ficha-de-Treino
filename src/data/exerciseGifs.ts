import type { WorkoutExercise } from '../types/workout';

// Historical diary/share fields remain readable, but only rights-cleared media may be rendered.
// No animated source is currently approved. Never accept arbitrary URLs from saved/imported plans.
export function getGifPathForTemplate(_templateId?: string): undefined { return undefined; }
export function resolveExerciseGifPath(_exercise: WorkoutExercise): null { return null; }
export function getExerciseGifUrl(_exercise: WorkoutExercise): string | null { return null; }
