import type {DiaryDocument,WorkoutSession,PlanArchive} from '../types/diary';
import type {ProgressMap,WorkoutPlan} from '../types/workout';
import {isDiaryDocument} from './diary';
import {userStorageKey} from '../cloud/scopedStorage';

export type LegacyRecoverySource='diario-legado'|'progresso-legado'|'sessoes-legadas'|'fichas-legadas';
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
function safeSessions(raw:unknown):WorkoutSession[]{
 if(!Array.isArray(raw)||raw.length>20000)return [];
 return raw.flatMap(value=>{
  if(!value||typeof value!=='object'||Array.isArray(value))return [];
  const s=value as Record<string,unknown>;
  if(typeof s.id!=='string'||s.id.length>140||!/^(?:19|20)\d{2}-\d{2}-\d{2}$/.test(String(s.date))||
     typeof s.finishedAt!=='string'||s.finishedAt.length>60||!Array.isArray(s.exercises)||s.exercises.length>250)return [];
  const exercises=s.exercises.flatMap(value=>{
    if(!value||typeof value!=='object'||Array.isArray(value))return [];
    const e=value as Record<string,unknown>;
    if(typeof e.exerciseId!=='string'||typeof e.name!=='string'||e.name.length>180||
       !Number.isInteger(e.setsPlanned)||Number(e.setsPlanned)<1||Number(e.setsPlanned)>30)return [];
    const entries=Array.isArray(e.setEntries)?e.setEntries.slice(0,Number(e.setsPlanned)).map(v=>{
      const o=v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
      return {completed:o.completed===true,loadKg:typeof o.loadKg==='string'&&o.loadKg.length<24?o.loadKg:'',
        actualReps:typeof o.actualReps==='string'&&o.actualReps.length<24?o.actualReps:''};
    }):[];
    const completedSets=Array.from({length:Number(e.setsPlanned)},(_,i)=>Array.isArray(e.completedSets)&&e.completedSets[i]===true);
    return [{exerciseId:e.exerciseId,name:e.name,templateId:typeof e.templateId==='string'?e.templateId:undefined,
      equipment:typeof e.equipment==='string'?e.equipment:undefined,
      reps:typeof e.reps==='string'?e.reps:'',setsPlanned:Number(e.setsPlanned),
      setsCompleted:completedSets.filter(Boolean).length,completedSets,
      weightKg:typeof e.weightKg==='string'&&e.weightKg.length<24?e.weightKg:'',
      setEntries:entries}];
  });
  if(!exercises.length)return [];
  return [{id:s.id,date:s.date as string,finishedAt:s.finishedAt,splitId:typeof s.splitId==='string'?s.splitId:'',
    splitLabel:typeof s.splitLabel==='string'?s.splitLabel:'',planId:typeof s.planId==='string'?s.planId:'',
    exercises,completedSets:exercises.reduce((n,e)=>n+e.setsCompleted,0),
    totalSets:exercises.reduce((n,e)=>n+e.setsPlanned,0),
    status:s.status==='in_progress'?'in_progress':'completed'} satisfies WorkoutSession];
 });
}
function safeArchives(raw:unknown):PlanArchive[]{
 if(!Array.isArray(raw)||raw.length>500)return [];
 return raw.flatMap(v=>{
  if(!v||typeof v!=='object'||Array.isArray(v))return [];
  const a=v as Record<string,unknown>;
  if(typeof a.id!=='string'||a.id.length>140||typeof a.archivedAt!=='string'||
     a.archivedAt.length>60||!validPlan(a.plan))return [];
  return [{id:a.id,archivedAt:a.archivedAt,plan:a.plan,
    progress:safeProgress(a.progress,a.plan)} satisfies PlanArchive];
 });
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
 const historical=safeSessions(safeRead(storage,userStorageKey(userId,'ficha_sessions_v3')));
 if(historical.length)result.push({source:'sessoes-legadas',diary:{
  schemaVersion:3,plan:current.plan,progress:{},sessions:historical,measurements:[],
  archivedPlans:[],sessionDates:{},activeSplitId:current.activeSplitId
 }});
 const archives=safeArchives(safeRead(storage,userStorageKey(userId,'ficha_archives_v3')));
 if(archives.length)result.push({source:'fichas-legadas',diary:{
  schemaVersion:3,plan:current.plan,progress:{},sessions:[],measurements:[],
  archivedPlans:archives,sessionDates:{},activeSplitId:current.activeSplitId
 }});
 return result;
}
