import type {DiaryDocument} from '../types/diary';
import {isRecoveredDraft} from './sessionStatus';
import {getSetEntries} from './setTracking';
import {getExerciseProgress} from './workoutLogic';

export type LoadOrigin='sessao'|'progresso'|'arquivada'|'copia-local';
export interface StoredLoad {
  id:string;
  name:string;
  equipment:string;
  series:number;
  loadKg:string;
  date:string|null;
  origin:LoadOrigin;
  completed:boolean;
  archivedAt?:string;
  snapshotSavedAt?:number;
  sourceLabel?:string;
}

const validLoad=(v:unknown):v is string=>typeof v==='string'&&/^\d{1,5}(?:[.,]\d{1,2})?$/.test(v.trim());
const clean=(v:string)=>v.trim().replace(',','.');
const add=(list:StoredLoad[],row:StoredLoad)=>{if(validLoad(row.loadKg))list.push({...row,loadKg:clean(row.loadKg)});};

/**
 * Read-only discovery of values already in the diary document.
 * Never fabricates a completed set from an unmarked draft. Archive dates are
 * the date of storage, not a claim about when the exercise was performed.
 */
export function collectStoredLoads(diary:DiaryDocument):StoredLoad[] {
  const found:StoredLoad[]=[];
  const seen=new Set<string>();
  const addSet=(row:StoredLoad)=>{
    const key=JSON.stringify([row.origin,row.id,row.series,row.loadKg]);
    if(seen.has(key))return;
    seen.add(key);add(found,row);
  };
  for(const session of diary.sessions){
    for(const ex of session.exercises){
      const entries=ex.setEntries??[];
      for(let i=0;i<entries.length;i++){
        if(!validLoad(entries[i]?.loadKg))continue;
        addSet({id:session.id+'/'+ex.exerciseId,name:ex.name,equipment:ex.equipment??'',series:i+1,loadKg:entries[i].loadKg,date:session.date,origin:'sessao',completed:!isRecoveredDraft(session)&&Boolean(entries[i].completed||ex.completedSets?.[i])});
      }
      if(!entries.length&&validLoad(ex.weightKg)){
        addSet({id:session.id+'/'+ex.exerciseId,name:ex.name,equipment:ex.equipment??'',series:1,loadKg:ex.weightKg,date:session.date,origin:'sessao',completed:!isRecoveredDraft(session)&&ex.setsCompleted>0});
      }
    }
  }
  const takeProgress=(progress:DiaryDocument['progress'],plan:DiaryDocument['plan'],origin:LoadOrigin,date:string|null,archiveId='')=>{
    for(const split of plan.splits){
      for(const exercise of split.exercises){
        if(exercise.hideWeightInput)continue;
        const raw=progress[exercise.id];
        if(!raw)continue;
        const rows=raw.setEntries?.length
          ? getSetEntries(getExerciseProgress(progress,exercise),exercise)
          : [{completed:false,loadKg:raw.weightKg??'',actualReps:''}];
        for(let i=0;i<rows.length;i++){
          const row=rows[i];
          if(!validLoad(row.loadKg))continue;
          addSet({id:archiveId+'/'+split.id+'/'+exercise.id,name:exercise.name,equipment:exercise.equipment??'',series:i+1,loadKg:row.loadKg,date:origin==='progresso'?(diary.sessionDates[split.id]??null):date,origin,completed:origin==='progresso'?Boolean(row.completed):false,...(origin==='arquivada'&&date?{archivedAt:date}:{})});
        }
      }
    }
  };
  takeProgress(diary.progress,diary.plan,'progresso',null);
  for(const archive of diary.archivedPlans){
    if(archive.progress)takeProgress(archive.progress,archive.plan,'arquivada',archive.archivedAt.slice(0,10),archive.id);
  }
  const score=(r:StoredLoad)=>r.date??'';
  return found.sort((a,b)=>score(b).localeCompare(score(a))||a.name.localeCompare(b.name,'pt-BR')||a.series-b.series);
}

/** Restore only empty, unfinished load inputs from the SAME exercise ID,
 *  movement identity and apparatus in a local backup. Keep all completed
 *  records and all existing nonempty values; never create a fake session.
 */
export function restoreMissingLoads(current:DiaryDocument,backup:DiaryDocument):{document:DiaryDocument;count:number} {
  const source=new Map(backup.plan.splits.flatMap(split=>split.exercises.map(ex=>[ex.id,ex] as const)));
  let count=0;
  const progress={...current.progress};
  for(const split of current.plan.splits){
    for(const ex of split.exercises){
      const before=source.get(ex.id);
      if(!before||before.templateId!==ex.templateId||before.equipment!==ex.equipment||
         before.name!==ex.name||ex.hideWeightInput)continue;
      const saved=backup.progress[ex.id];
      if(!saved)continue;
      const active=getExerciseProgress(progress,ex);
      const target=getSetEntries(active,ex);
      const prior=getSetEntries(getExerciseProgress(backup.progress,before),before);
      let changed=false;
      for(let i=0;i<Math.min(target.length,prior.length);i++){
        if(target[i].completed||target[i].loadKg.trim()||!validLoad(prior[i].loadKg))continue;
        target[i]={...target[i],loadKg:clean(prior[i].loadKg)};
        changed=true;count++;
      }
      if(changed)progress[ex.id]={...active,setEntries:target};
    }
  }
  return {document:count?{...current,progress}:current,count};
}
