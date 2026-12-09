import {resolveCatalogVisual} from './exerciseCatalog';
import type {WorkoutExercise} from '../types/workout';

/** Exact variation, not an interchangeable straight/EZ bar or dumbbell. */
export function resolveOriginalDemonstration(exercise:Pick<WorkoutExercise,'name'>&Partial<WorkoutExercise>){
 if(resolveCatalogVisual(exercise)?.id!=='rosca-scott-barra-h'||exercise.equipment!=='Barra H')return null;
 return {id:'scott-h',frames:['/demonstracoes/scott-h-inicio.svg','/demonstracoes/scott-h-final.svg'],external:'https://www.muscleandstrength.com/exercises/hammer-bar-preacher-curl.html'} as const;
}
