import {summarizeExerciseMetrics,hasCompletedStage,type MetricSummary} from './metricHistory';
import {previousFields,readField} from './exerciseMetrics';
import type {LoggedExercise,WorkoutSession} from '../types/diary';
import {isRecoveredDraft} from './sessionStatus';
import {previousCompletedSet} from './setTracking';

export function exerciseHistoryKey(x:LoggedExercise):string{
 return JSON.stringify(x.templateId?['catalog',x.templateId,x.equipment??'']:['custom',x.exerciseId,x.name,x.equipment??'']);
}
export interface ExerciseHistoryPoint {
 sessionId:string;date:string;finishedAt:string;splitId:string;splitLabel:string;
 sets:number;load:number|null;repsAtLoad:number|null;reps:number|null;seconds:number|null;
 distanceKm?:number;speedKmh?:number;totalSeconds?:number;rounds?:number;assistanceKg?:number;
 metrics:MetricSummary[];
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
   if(exercise.setsCompleted<=0&&!exercise.setEntries?.some(hasCompletedStage))continue;
   const key=exerciseHistoryKey(exercise);
   const group=groups.get(key)??{key,name:exercise.name,equipment:exercise.equipment,points:[]};
   let load:number|null=null,repsAtLoad:number|null=null,reps:number|null=null,seconds:number|null=null,sets=0;
   let distanceKm:number|undefined,speedKmh:number|undefined,totalSeconds:number|undefined,rounds:number|undefined,assistanceKg:number|undefined;
   for(let i=0;i<(exercise.setEntries?.length||exercise.completedSets?.length||0);i++){
    const row=previousCompletedSet(exercise,i);if(!row)continue;sets++;
    const fields=previousFields(exercise,i);const val=(id:string)=>{const f=fields.find(f=>f.id===id);return f?number(readField(row,f)):null;};
    const kg=val("loadKg"),r=val("actualReps"),sec=val("durationSeconds"),assist=val("assistanceKg");
    if(assist!==null)assistanceKg=Math.min(assistanceKg??assist,assist);
    if(exercise.metric==='cardio'){const dist=val("distanceKm"),speed=val("speedKmh");if(dist!==null)distanceKm=(distanceKm??0)+dist;if(speed!==null)speedKmh=Math.max(speedKmh??0,speed);}
    if(exercise.metric&&sec!==null)totalSeconds=(totalSeconds??0)+sec;
    if(exercise.metric==='duration-rounds'){const n=val("actualRounds");if(n!==null)rounds=(rounds??0)+n;}
    if(exercise.metric!=='assisted-reps'&&kg!==null&&(load===null||kg>load||(kg===load&&r!==null&&(repsAtLoad===null||r>repsAtLoad)))){load=kg;repsAtLoad=r;}
    if(r!==null&&(reps===null||r>reps))reps=r;
    if(sec!==null&&(seconds===null||sec>seconds))seconds=sec;
   }
   const metrics=summarizeExerciseMetrics(exercise);
   if(!sets&&!metrics.length)continue;
   group.points.push({sessionId:s.id,date:s.date,finishedAt:s.finishedAt,splitId:s.splitId,splitLabel:s.splitLabel,sets,load,repsAtLoad,reps,seconds,metrics,...(distanceKm===undefined?{}:{distanceKm}),...(speedKmh===undefined?{}:{speedKmh}),...(totalSeconds===undefined?{}:{totalSeconds}),...(rounds===undefined?{}:{rounds}),...(assistanceKg===undefined?{}:{assistanceKg})});
   groups.set(key,group);
  }
 }
 return [...groups.values()].map(g=>({...g,points:g.points.sort((a,b)=>b.date.localeCompare(a.date)||b.finishedAt.localeCompare(a.finishedAt))})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
