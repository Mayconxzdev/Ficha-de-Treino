import type { EquipmentType, ExerciseTemplate, MuscleGroup, WorkoutExercise } from '../types/workout';
import { FREE_EXERCISE_DB_REVISION } from './exerciseCatalog';
/** Public-domain dataset: https://github.com/yuhonas/free-exercise-db (Unlicense).
 * On-demand, optional. Never required for starting a workout or saving it offline.
 * Source exercise IDs and photo pairs are stored in each user's plan; no account data is sent.
 */
export const EXTENDED_CATALOG_URL=`https://raw.githubusercontent.com/yuhonas/free-exercise-db/${FREE_EXERCISE_DB_REVISION}/dist/exercises.json`;
export const EXTENDED_PREFIX='open:';
interface OpenExercise {
  id:string;name:string;equipment?:string|null;primaryMuscles?:string[];secondaryMuscles?:string[];
  images?:string[];instructions?:string[];
}
const equipmentMap:Record<string,EquipmentType>={
  'barbell':'Barra','dumbbell':'Halteres','machine':'Máquina','cable':'Polia',
  'body only':'Peso corporal','kettlebells':'Kettlebell','bands':'Acessório',
  'medicine ball':'Acessório','exercise ball':'Acessório','other':'Acessório',
  'e-z curl bar':'Barra W','foam roll':'Acessório',
};
const allowedMuscles=new Set<MuscleGroup>([
  'chest','shoulders','triceps','lats','middle_back','lower_back','traps','biceps','forearms','quadriceps',
  'hamstrings','glutes','calves','abdominals','abductors','adductors',
]);
const asMuscles=(list?:string[]):MuscleGroup[]=>list?.map(m=>m.trim().toLowerCase().replace(/\s+/g,'_')).filter((m):m is MuscleGroup=>allowedMuscles.has(m as MuscleGroup)) ?? [];
export function convertOpenExercise(source:OpenExercise):ExerciseTemplate|null {
  if(!source || typeof source.id !== 'string' || !/^[A-Za-z0-9_-]{2,110}$/.test(source.id) || typeof source.name !== 'string' || !source.name.trim() || !Array.isArray(source.images) || !source.images.length)return null;
  const equipmentKey = typeof source.equipment === 'string' ? source.equipment.trim().toLowerCase() : '';
  // Unknown equipment is not a valid safe demonstration: avoid inventing a machine/rope/bodyweight match.
  if (!equipmentKey || !Object.prototype.hasOwnProperty.call(equipmentMap, equipmentKey)) return null;
  const paths=source.images.filter(p=>new RegExp('^[A-Za-z0-9_./-]+\\.(?:jpg|jpeg|png)$','i').test(p) && !p.includes('..'));
  if(!paths.length) return null;
  const steps=Array.isArray(source.instructions)?source.instructions.filter(x=>typeof x==='string').slice(0,3):[];
  return {
    id:`${EXTENDED_PREFIX}${source.id}`, name:source.name, englishName:source.name, aliases:[],
    equipment:equipmentMap[equipmentKey],primaryMuscles:asMuscles(source.primaryMuscles),
    secondaryMuscles:asMuscles(source.secondaryMuscles),imagePaths:[paths[0],paths[1]??paths[0]],
    steps:[steps[0]??'Confira a postura inicial na primeira foto.',steps[1]??'Compare a posição final com a segunda foto.',steps[2]??'Siga a prescrição do seu profissional.'],
    tip:'Fonte: free-exercise-db (Unlicense). Instruções originais em inglês; confirme execução e equipamento com seu treinador.',
  };
}
let cached:ExerciseTemplate[]=[];
let pending:Promise<ExerciseTemplate[]>|null=null;
export function cachedExtendedCatalog():ExerciseTemplate[]{return cached;}
export async function loadExtendedCatalog():Promise<ExerciseTemplate[]> {
  if(cached.length)return cached;
  if(pending)return pending;
  pending=(async()=>{
    const response=await fetch(EXTENDED_CATALOG_URL,{signal:AbortSignal.timeout(12000),cache:'force-cache'});
    if(!response.ok)throw new Error(`Catálogo ampliado indisponível (${response.status})`);
    const data:unknown=await response.json();
    if(!Array.isArray(data)) throw new Error('Formato de catálogo inválido');
    cached=data.slice(0,1500).map(x=>convertOpenExercise(x as OpenExercise)).filter((x):x is ExerciseTemplate=>Boolean(x));
    return cached;
  })().finally(()=>{pending=null;});
  return pending;
}
export function savedExtendedExercise(ex:Pick<WorkoutExercise,'templateId'|'visualEquipment'|'name'|'equipment'|'imagePaths'|'steps'|'primaryMuscles'|'secondaryMuscles'|'tip'>):ExerciseTemplate|null {
  if(!ex.templateId?.startsWith(EXTENDED_PREFIX) || !ex.imagePaths?.length || !ex.visualEquipment || ex.visualEquipment!==ex.equipment) return null;
  const id=ex.templateId.slice(EXTENDED_PREFIX.length);
  if(!/^[A-Za-z0-9_-]{2,110}$/.test(id))return null;
  if(ex.imagePaths.some(p=>!/^[A-Za-z0-9_./-]+\.(jpg|jpeg|png)$/i.test(p) || p.includes('..'))) return null;
  return {id:ex.templateId,name:ex.name,englishName:ex.name,aliases:[],equipment:ex.equipment??'Acessório',
    imagePaths:ex.imagePaths,primaryMuscles:ex.primaryMuscles??[],secondaryMuscles:ex.secondaryMuscles??[],
    steps:[ex.steps?.[0]??'Consulte as fotos.',ex.steps?.[1]??'Confira a execução.',ex.steps?.[2]??'Siga seu profissional.'],tip:ex.tip??''};
}