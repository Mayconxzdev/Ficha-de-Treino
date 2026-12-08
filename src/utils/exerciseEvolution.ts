import type {LoggedExercise,WorkoutSession} from '../types/diary';
import {isRecoveredDraft} from './sessionStatus';
import {previousCompletedSet} from './setTracking';

export function exerciseHistoryKey(x:LoggedExercise):string{
 return JSON.stringify(x.templateId?['catalog',x.templateId,x.equipment??'']:['custom',x.exerciseId,x.name,x.equipment??'']);
}
export interface ExerciseHistoryPoint {
 sessionId:string;date:string;finishedAt:string;splitId:string;splitLabel:string;
 sets:number;load:number|null;repsAtLoad:number|null;reps:number|null;seconds:number|null;
}
export interface ExerciseHistoryGroup {key:string;name:string;equipment?:string;points:ExerciseHistoryPoint[]}
function number(raw:string|undefined):number|null{
 if(!raw?.trim())return null;
 const parsed=Number(raw.replace(',','.'));
 return Number.isFinite(parsed)&&parsed>=0?parsed:null;
}
/** Aggregate completed, recorded series only. Keep reps paired with the load
 * that produced them; never use prescription targets or recovered drafts. */
export function buildExerciseHistory(sessions:WorkoutSession[]):ExerciseHistoryGroup[]{
 const groups=new Map<string,ExerciseHistoryGroup>();
 for(const s of sessions){
  if(isRecoveredDraft(s))continue;
  for(const exercise of s.exercises){
   if(exercise.setsCompleted<=0)continue;
   const key=exerciseHistoryKey(exercise);
   const group=groups.get(key)??{key,name:exercise.name,equipment:exercise.equipment,points:[]};
   let load:number|null=null,repsAtLoad:number|null=null,reps:number|null=null,seconds:number|null=null,sets=0;
   for(let i=0;i<(exercise.setEntries?.length||exercise.completedSets?.length||0);i++){
    const row=previousCompletedSet(exercise,i);if(!row)continue;sets++;
    const kg=number(row.loadKg),r=number(row.actualReps),sec=number(row.durationSeconds);
    if(kg!==null&&(load===null||kg>load||(kg===load&&r!==null&&(repsAtLoad===null||r>repsAtLoad)))){load=kg;repsAtLoad=r;}
    if(r!==null&&(reps===null||r>reps))reps=r;
    if(sec!==null&&(seconds===null||sec>seconds))seconds=sec;
   }
   if(!sets)continue;
   group.points.push({sessionId:s.id,date:s.date,finishedAt:s.finishedAt,splitId:s.splitId,splitLabel:s.splitLabel,sets,load,repsAtLoad,reps,seconds});
   groups.set(key,group);
  }
 }
 return [...groups.values()].map(g=>({...g,points:g.points.sort((a,b)=>b.date.localeCompare(a.date)||b.finishedAt.localeCompare(a.finishedAt))})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
