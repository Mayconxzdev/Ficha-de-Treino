import {portugueseGymName} from './gymNamesPt';
import {mediaUrl} from './mediaBase';
import {normalizeText} from '../utils/textNormalization';
import type { EquipmentType, ExerciseTemplate, MuscleGroup } from '../types/workout';

export const GYM_GIF_BASE = 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0';
export const GYM_GIF_PREFIX = 'gymgif:';
export const GYM_GIF_SOURCE = 'https://github.com/JahelCuadrado/ExerciseGymGifsDB';
interface Row { id: string; n: string; s?: string; e: string; m: string; c: string; p?: string; f?: string[]; k?: string }
const pathPattern = /^[a-z0-9-]+\/[a-z0-9-]+$/;

// Explicit movement crosswalk. Never infer a similar-looking movement from the muscle group.
export const CURATED_GYM_LINKS: Readonly<Record<string,string>> = {
  'corrida-hiit':'cardio/run-equipment',
  'corrida-continua':'cardio/run-equipment',
  'crucifixo-inverso':'delts/dumbbell-rear-lateral-raise',
  'face-pull':'delts/cable-standing-rear-delt-row-with-rope',
  'rosca-alternada':'biceps/dumbbell-alternate-biceps-curl',
  'rosca-inclinada':'biceps/dumbbell-incline-curl',
  'banco-romano-lombar':'spine/hyperextension',
  'agachamento-bulgaro':'quads/dumbbell-single-leg-split-squat',
  'roda-abdominal':'abs/wheel-rollerout',
  'pular-corda':'cardio/jump-rope',
  'escada-simulador':'cardio/walking-on-stepmill',
  'supino-reto-barra':'pectorals/barbell-bench-press',
  'supino-inclinado-barra':'pectorals/barbell-incline-bench-press',
  'supino-reto-halteres':'pectorals/dumbbell-bench-press',
  'supino-inclinado-halteres':'pectorals/dumbbell-incline-bench-press',
  'paralelas-peito':'pectorals/chest-dip',
  'remada-baixa':'upper-back/cable-seated-row',
  'afundo-passada':'glutes/dumbbell-lunge',
  'pullover-banco':'pectorals/dumbbell-straight-arm-pullover',
  'manguito-externo':'delts/cable-standing-shoulder-external-rotation',
  'triceps-coice':'triceps/dumbbell-kickback',
  'abdominal-polia':'abs/cable-kneeling-crunch',
  'supino-declinado':'pectorals/barbell-decline-bench-press',
  'supino-maquina':'pectorals/lever-chest-press-0577',
  'crucifixo-maquina':'pectorals/lever-seated-fly',
  'crucifixo-halteres':'pectorals/dumbbell-fly',
  'flexao-bracos':'pectorals/push-up',
  'desenvolvimento-halteres':'delts/dumbbell-seated-shoulder-press',
  'desenvolvimento-maquina':'delts/lever-shoulder-press-v-2',
  'desenvolvimento-arnold':'delts/dumbbell-arnold-press',
  'elevacao-lateral':'delts/dumbbell-lateral-raise',
  'voador-inverso':'delts/lever-seated-reverse-fly',
  'puxada-triangulo':'lats/cable-lateral-pulldown-with-v-bar',
  'puxada-aberta':'lats/cable-bar-lateral-pulldown',
  'pulldown-bracos-estendidos':'lats/cable-straight-arm-pulldown',
  'barra-fixa':'lats/pull-up',
  'barra-fixa-supinada':'lats/chin-up',
  'remada-curvada':'upper-back/barbell-bent-over-row',
  'remada-serrote':'upper-back/dumbbell-one-arm-bent-over-row',
  'remada-cavalinho':'upper-back/lever-t-bar-row',
  'encolhimento-ombros':'traps/barbell-shrug',
  'remada-alta':'delts/barbell-upright-row',
  'triceps-corda':'triceps/cable-pushdown-with-rope-attachment',
  'triceps-pulley-barra':'triceps/cable-pushdown',
  'triceps-frances-polia':'triceps/cable-overhead-triceps-extension-rope-attachment',
  'rosca-direta-barra':'biceps/barbell-curl',
  'rosca-direta-w':'biceps/ez-barbell-curl',
  'rosca-martelo':'biceps/dumbbell-hammer-curl',
  'rosca-concentrada':'biceps/dumbbell-concentration-curl',
  'rosca-scott-maquina':'biceps/lever-preacher-curl',
  'rosca-inversa':'biceps/barbell-reverse-curl',
  'agachamento-livre':'glutes/barbell-full-squat',
  'agachamento-frontal':'glutes/barbell-front-squat',
  'agachamento-smith':'glutes/smith-squat',
  'agachamento-goblet':'glutes/kettlebell-goblet-squat',
  'leg-press-45':'glutes/sled-45-leg-press',
  'agachamento-hack':'glutes/sled-hack-squat',
  'cadeira-extensora':'quads/lever-leg-extension',
  'mesa-flexora':'hamstrings/lever-lying-leg-curl',
  'cadeira-flexora':'hamstrings/lever-seated-leg-curl',
  'stiff-barra':'glutes/barbell-romanian-deadlift',
  'levantamento-terra':'glutes/barbell-deadlift',
  'terra-sumo':'glutes/barbell-sumo-deadlift',
  'bom-dia':'hamstrings/barbell-good-morning',
  'cadeira-abdutora':'abductors/lever-seated-hip-abduction',
  'cadeira-adutora':'adductors/lever-seated-hip-adduction',
  'panturrilha-em-pe':'calves/lever-standing-calf-raise',
  'panturrilha-sentado':'calves/lever-seated-calf-raise',
  'panturrilha-leg-press':'calves/sled-calf-press-on-leg-press',
  'subida-banco':'glutes/dumbbell-step-up',
  'abdominal-supra':'abs/crunch-floor',
  'abdominal-infra':'abs/hanging-leg-raise',
  'abdominal-bicicleta':'abs/air-bike',
  'abdominal-giro-russo':'abs/russian-twist',
  'dead-bug':'abs/dead-bug',
  'burpee':'cardio/burpee',
  'kettlebell-swing':'glutes/kettlebell-swing',
  'polichinelo':'cardio/jack-jump-male',
  'escalador':'cardio/mountain-climber',
  'bike-ergometrica':'cardio/stationary-bike-run-v-3',
  'eliptico':'cardio/walk-elliptical-cross-trainer',
  'caminhada-inclinada':'cardio/walking-on-incline-treadmill',
};
let rows: Row[] = [];
let templates: ExerciseTemplate[] = [];
let byId = new Map<string, Row>();
let byTemplate = new Map<string, ExerciseTemplate>();
// The existing gym photo crosswalk is the identity evidence: two identical
// source paths, the same physical equipment, and one unique source GIF.
let byOpenPhotoIdentity = new Map<string, string | null>();
function openPhotoIdentity(template: ExerciseTemplate): string | null {
  const paths=template.imagePaths;
  if(!paths||paths.length<2||new Set(paths).size<2)return null;
  const directory=paths[0].split('/')[0];
  if(!/^[A-Za-z0-9_-]{2,110}$/.test(directory)||!paths.every(p=>p.startsWith(directory+'/')&&/^[A-Za-z0-9_-]+\/[0-9]+\.(?:jpg|jpeg|png)$/i.test(p)))return null;
  if(template.id.startsWith('open:')&&template.id!=='open:'+directory)return null;
  return JSON.stringify([template.equipment,...paths]);
}
let pending: Promise<ExerciseTemplate[]> | null = null;
const equipment = (r:Row) => r.e as EquipmentType;
const toTemplate = (r:Row,displayName?:string,reviewedPhotos?:string[]):ExerciseTemplate => {const localized=portugueseGymName(r.s,r.n);const photos=reviewedPhotos??r.f;return ({
  id: GYM_GIF_PREFIX+r.id, name:displayName || r.p || localized.display, englishName:r.n,
  aliases:[...new Set([r.n,r.s??'',localized.alias,r.id.split('/')[1].replace(/-/g,' ')].filter(Boolean))],
  equipment:equipment(r),primaryMuscles:r.m?[r.m as MuscleGroup]:[],secondaryMuscles:[],
  ...(photos && photos.length>=2?{imagePaths:photos as [string,string,...string[]]}:{}),
  steps:[],
  tip:'',
});};
export async function loadGymGifCatalog():Promise<ExerciseTemplate[]> {
  if(templates.length)return templates;
  if(pending)return pending;
  pending=Promise.all([import('./generated/gymGifCatalog.json'),import('./generated/gymNamesPt.json'),import('./generated/reviewedPhotoPairs.json')]).then(([{default:data},{default:names},{default:photoPairs}])=>{
    rows=data as Row[];
    byId=new Map(rows.map(r=>[r.id,r]));
    templates=rows.map(r=>toTemplate(r,(names as Record<string,string>)[r.id],(photoPairs as Record<string,string[]>)[r.id]));
    byTemplate=new Map(templates.map(x=>[x.id,x]));
    byOpenPhotoIdentity=new Map();
    for(const template of templates){
      const key=openPhotoIdentity(template);
      if(!key)continue;
      // Ambiguous shared pairs cannot select an arbitrary GIF.
      byOpenPhotoIdentity.set(key,byOpenPhotoIdentity.has(key)?null:template.id.slice(GYM_GIF_PREFIX.length));
    }
    return templates;
  }).finally(()=>{pending=null});
  return pending;
}
export function cachedGymGifCatalog():readonly ExerciseTemplate[]{return templates;}
export function cachedGymGifTemplate(id?:string):ExerciseTemplate|undefined {return id?byTemplate.get(id):undefined}
export function gymGifSourceId(template:ExerciseTemplate, actualEquipment?:EquipmentType):string|null {
  const eq=actualEquipment??template.equipment;
  if(eq!==template.equipment&&!template.compatibleEquipment?.includes(eq))return null;
  if(template.id=== 'agachamento-goblet'&&eq==='Halteres')return 'quads/dumbbell-goblet-squat';
  if(template.id.startsWith(GYM_GIF_PREFIX)){
    const id=template.id.slice(GYM_GIF_PREFIX.length);
    const r=byId.get(id);
    return r&&equipment(r)===eq&&pathPattern.test(id)?id:null;
  }
  const linked=CURATED_GYM_LINKS[template.id];
  if(linked)return linked;
  const exact=rows.filter(r=>equipment(r)===eq&&(r.k===template.id||normalizeText(r.n)===normalizeText(template.englishName)));
  if(exact.length===1)return exact[0].id;
  if(template.id.startsWith('open:')&&eq===template.equipment){
    const key=openPhotoIdentity(template);
    const source=key?byOpenPhotoIdentity.get(key):null;
    const row=source?byId.get(source):undefined;
    if(source&&row&&equipment(row)===eq&&pathPattern.test(source))return source;
  }
  return null;
}
export function gymGifUrl(template:ExerciseTemplate|null|undefined,actualEquipment?:EquipmentType):string|null{
  if(!template)return null;
  const id=gymGifSourceId(template,actualEquipment);
  return id&&pathPattern.test(id)?GYM_GIF_BASE+'/'+id+'.gif':null;
}

/** Same-origin lightweight static previews. No full GIF request in browse lists. */
export function gymGifPosterUrl(gif:string|null|undefined):string|null {
 if(!gif?.startsWith(GYM_GIF_BASE+'/')||!gif.endsWith('.gif'))return null;
 const path=gif.slice(GYM_GIF_BASE.length+1,-4);
 return pathPattern.test(path)?mediaUrl('/demonstracoes/gif-v1/'+path+'.webp'):null;
}
