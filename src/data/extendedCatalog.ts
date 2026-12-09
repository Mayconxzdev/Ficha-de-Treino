import type { EquipmentType, ExerciseTemplate, MuscleGroup, WorkoutExercise } from '../types/workout';
import { EXTENDED_CATALOG_URL, PTBR_CATALOG_URL } from './catalogSources';
import { loadGymGifCatalog } from './gymGifCatalog';
import { mergeCatalogs } from './catalogRegistry';
export { EXTENDED_CATALOG_URL, PTBR_CATALOG_URL } from './catalogSources';
/** Public-domain dataset: https://github.com/yuhonas/free-exercise-db (Unlicense)
 * paired with PT-BR translations from https://github.com/gugeldev/exercicios-bd-ptbr (CC0-1.0).
 * On-demand, optional. Never required for starting a workout or saving it offline.
 * Source exercise IDs and photo pairs are stored in each user's plan; no account data is sent.
 */
export const EXTENDED_PREFIX='open:';
interface OpenExercise {
  id:string;name:string;equipment?:string|null;primaryMuscles?:string[];secondaryMuscles?:string[];
  images?:string[];instructions?:string[];
}
export interface PtBrExerciseEntry {
  id:string;name?:string;instructions?:string[];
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
export function convertOpenExercise(source:OpenExercise, ptbr?:PtBrExerciseEntry):ExerciseTemplate|null {
  if(!source || typeof source.id !== 'string' || !/^[A-Za-z0-9_-]{2,110}$/.test(source.id) || typeof source.name !== 'string' || !source.name.trim() || !Array.isArray(source.images) || !source.images.length)return null;
  const equipmentKey = typeof source.equipment === 'string' ? source.equipment.trim().toLowerCase() : '';
  // Unknown equipment is not a valid safe demonstration: avoid inventing a machine/rope/bodyweight match.
  if (!equipmentKey || !Object.prototype.hasOwnProperty.call(equipmentMap, equipmentKey)) return null;
  const paths=source.images.filter(p=>new RegExp('^[A-Za-z0-9_./-]+\\.(?:jpg|jpeg|png)$','i').test(p) && !p.includes('..'));
  if(!paths.length) return null;
  const ptName = typeof ptbr?.name === 'string' && ptbr.name.trim() ? ptbr.name.trim() : '';
  const ptSteps = Array.isArray(ptbr?.instructions) ? ptbr.instructions.filter((x):x is string => typeof x === 'string' && x.trim().length > 0).slice(0,12) : [];
  const enSteps = Array.isArray(source.instructions) ? source.instructions.filter((x):x is string => typeof x === 'string' && x.trim().length > 0).slice(0,12) : [];
  const steps = ptSteps.length > 0 ? ptSteps : enSteps;
  const aliases = ptName && ptName.toLowerCase() !== source.name.trim().toLowerCase() ? [source.name] : [];
  return {
    id:`${EXTENDED_PREFIX}${source.id}`,
    name: ptName || source.name,
    englishName:source.name,
    aliases,
    equipment:equipmentMap[equipmentKey],primaryMuscles:asMuscles(source.primaryMuscles),
    secondaryMuscles:asMuscles(source.secondaryMuscles),imagePaths:[paths[0],paths[1]??paths[0],...paths.slice(2,12)],
    steps:steps.length>0?steps:['Confira as imagens por etapa e siga as instruções do seu profissional.'],
    tip: ptName || ptSteps.length > 0
      ? 'Fonte: free-exercise-db (Unlicense) · Tradução PT-BR: exercicios-bd-ptbr (CC0-1.0).'
      : 'Fonte: free-exercise-db (Unlicense). Instruções originais em inglês; confirme execução e equipamento com seu treinador.',
  };
}
let cached:ExerciseTemplate[]=[];
let pending:Promise<ExerciseTemplate[]>|null=null;
export function cachedExtendedCatalog():ExerciseTemplate[]{return cached;}
export async function loadExtendedCatalog():Promise<ExerciseTemplate[]> {
  if(cached.length)return cached;
  if(pending)return pending;
  pending=(async()=>{
    const gifCatalog = await loadGymGifCatalog();
    const [baseResult, ptbrResult] = await Promise.allSettled([
      fetch(EXTENDED_CATALOG_URL,{signal:AbortSignal.timeout(12000),cache:'force-cache'}),
      fetch(PTBR_CATALOG_URL,{signal:AbortSignal.timeout(12000),cache:'force-cache'}),
    ]);
    if(baseResult.status !== 'fulfilled' || !baseResult.value.ok) {
      const status = baseResult.status === 'fulfilled' ? baseResult.value.status : 'rede';
      console.warn(`Catálogo fotográfico complementar indisponível (${status})`);
      return gifCatalog;
    }
    const data:unknown=await baseResult.value.json();
    if(!Array.isArray(data)) return gifCatalog;
    const ptbrMap = new Map<string, PtBrExerciseEntry>();
    if(ptbrResult.status === 'fulfilled' && ptbrResult.value.ok) {
      try {
        const ptData:unknown = await ptbrResult.value.json();
        if(Array.isArray(ptData)) {
          for(const entry of ptData as PtBrExerciseEntry[]) {
            if(entry && typeof entry.id === 'string') ptbrMap.set(entry.id, entry);
          }
        }
      } catch {
        // Fallback silently to English names if translation JSON fails to parse
      }
    }
    const photoCatalog=data.map(x=>{
      const item=x as OpenExercise;
      return convertOpenExercise(item, typeof item?.id === 'string' ? ptbrMap.get(item.id) : undefined);
    }).filter((x):x is ExerciseTemplate=>Boolean(x));
    const gifIdentities=new Set(gifCatalog.map(t=>t.equipment+'|'+t.englishName.toLowerCase().trim()));
    cached=[...gifCatalog,...mergeCatalogs([],photoCatalog).filter(t=>!gifIdentities.has(t.equipment+'|'+t.englishName.toLowerCase().trim()))];
    return cached;
  })().finally(()=>{pending=null;});
  return pending;
}
export function savedExtendedExercise(ex:Pick<WorkoutExercise,'templateId'|'visualEquipment'|'name'|'equipment'|'imagePaths'|'steps'|'primaryMuscles'|'secondaryMuscles'|'tip'>):ExerciseTemplate|null {
  if(!ex.templateId?.startsWith(EXTENDED_PREFIX) || !ex.imagePaths?.length || !ex.visualEquipment || ex.visualEquipment!==ex.equipment) return null;
  const id=ex.templateId.slice(EXTENDED_PREFIX.length);
  if(!/^[A-Za-z0-9_-]{2,110}$/.test(id))return null;
  if(ex.imagePaths.length>12 || ex.imagePaths.some(p=>!/^[A-Za-z0-9_./-]+\.(jpg|jpeg|png)$/i.test(p) || p.includes('..'))) return null;
  return {id:ex.templateId,name:ex.name,englishName:ex.name,aliases:[],equipment:ex.equipment??'Acessório',
    imagePaths:ex.imagePaths,primaryMuscles:ex.primaryMuscles??[],secondaryMuscles:ex.secondaryMuscles??[],
    steps:ex.steps?.length?ex.steps.slice(0,12):['Confira as fotos e confirme a execução com o profissional.'],tip:ex.tip??''};
}