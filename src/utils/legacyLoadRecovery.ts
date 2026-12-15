import type {DiaryDocument} from '../types/diary';
import type {ProgressMap,WorkoutPlan,WorkoutExercise} from '../types/workout';
import {isDiaryDocument} from './diary';
import {userStorageKey} from '../cloud/scopedStorage';

export type LegacyRecoverySource='diario-legado'|'progresso-legado';
export interface LegacyRecoveryCopy {source:LegacyRecoverySource;diary:DiaryDocument}
type Reader=Pick<Storage,'getItem'>;

function safeRead(storage:Reader,key:string):unknown{
 try{const raw=storage.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}
}
function validPlan(input:unknown):input is WorkoutPlan {
 if(!input||typeof input!=='object')return false;
 const p=input as Partial<WorkoutPlan>;
 return typeof p.id==='string'&&p.id.length>0&&Array.isArray(p.splits)&&p.splits.length<=80&&
  p.splits.every(s=>s&&typeof s.id==='string'&&Array.isArray(s.exercises)&&s.exercises.length<=250&&
   s.exercises.every(ex=>ex&&typeof ex.id==='string'&&ex.id.length<=140&&
    typeof ex.name==='string'&&typeof ex.reps==='string'&&Number.isInteger(ex.sets)&&ex.sets>=1&&ex.sets<=30));
}
function safeProgress(raw:unknown,plan:WorkoutPlan):ProgressMap {
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 const source=raw as Record<string,unknown>,result:ProgressMap={};
 for(const ex of plan.splits.flatMap(s=>s.exercises)){
  const val=source[ex.id];
  if(!val||typeof val!=='object'||Array.isArray(val))continue;
  const p=val as Record<string,unknown>;
  const completedSets=Array.from({length:ex.sets},(_,i)=>Array.isArray(p.completedSets)&&p.completedSets[i]===true);
  const weightKg=typeof p.weightKg==='string'&&p.weightKg.length<24?p.weightKg:'';
  const rawEntries=Array.isArray(p.setEntries)?p.setEntries.slice(0,ex.sets):[];
  const setEntries=rawEntries.map(v=>{
   const o=v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
   return {completed:o.completed===true,loadKg:typeof o.loadKg==='string'&&o.loadKg.length<24?o.loadKg:'',
    actualReps:typeof o.actualReps==='string'&&o.actualReps.length<24?o.actualReps:''};
  });
  if(weightKg||setEntries.some(e=>e.loadKg||e.actualReps)||completedSets.some(Boolean)){
   result[ex.id]={weightKg,completedSets,...(setEntries.length?{setEntries}:{}),notes:''};
  }
 }
 return result;
}
/** Read known account-scoped V2/V3 browser keys without altering or migrating them.
 * Never access unscoped keys or enumerate other users' data. This is recovery,
 * not evidence that the user performed or finished a workout.
 */
export function readLegacyLoadRecovery(userId:string,current:DiaryDocument,storage:Reader):LegacyRecoveryCopy[] {
 const result:LegacyRecoveryCopy[]=[];
 const older=safeRead(storage,userStorageKey(userId,'ficha_diary_v3'));
 if(isDiaryDocument(older))result.push({source:'diario-legado',diary:older});
 const candidate=safeRead(storage,userStorageKey(userId,'ficha_plan_v2'));
 const plan=validPlan(candidate)?candidate:current.plan;
 const rawProgress=safeRead(storage,userStorageKey(userId,'ficha_progress_v2'));
 const progress=safeProgress(rawProgress,plan);
 if(Object.keys(progress).length){
  const empty:DiaryDocument={schemaVersion:3,plan,progress,sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:plan.splits[0]?.id??''};
  result.push({source:'progresso-legado',diary:empty});
 }
 return result;
}
