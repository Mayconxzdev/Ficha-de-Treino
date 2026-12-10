import {resolveCatalogVisual} from './exerciseCatalog';
import type {WorkoutExercise} from '../types/workout';

/** Exact variation, not an interchangeable straight/EZ bar or dumbbell. */
export function resolveOriginalDemonstration(exercise:Pick<WorkoutExercise,'name'>&Partial<WorkoutExercise>){
 const id=resolveCatalogVisual(exercise)?.id;
 if(id==='rosca-scott-barra-h'&&exercise.equipment==='Barra H')
  return {id:'scott-h',external:'https://www.muscleandstrength.com/exercises/hammer-bar-preacher-curl.html'} as const;
 if(id==='mobilidade-ombro-bastao'&&exercise.equipment==='Bastão')
  return {id:'dowel',external:'https://kysero.io/exercise-library/dowel-pass-through/'} as const;
 return null;
}
