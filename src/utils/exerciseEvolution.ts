import {summarizeExerciseMetrics,hasCompletedStage,type MetricSummary} from './metricHistory';
import {previousFields,readField} from './exerciseMetrics';
import type {LoggedExercise,WorkoutSession} from '../types/diary';
import type {MuscleGroup} from '../types/workout';
import {resolveCatalogIdentity} from '../data/exerciseCatalog';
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

/** Epley e1RM observation for completed working sets (1..12 reps). Never a prescription. */
export function estimateE1RM(load:number|null,reps:number|null):number|null{
 if(load===null||load<=0||reps===null||reps<1||reps>12)return null;
 if(reps===1)return Math.round(load*10)/10;
 return Math.round(load*(1+reps/30)*10)/10;
}

export interface ExercisePerformanceSummary {
 bestE1rm:number|null;
 latestTonnage:number|null;
 workingSetsTotal:number;
}

/** Observational e1RM and tonnage per exercise, strictly excluding warmup sets. */
export function summarizeExercisePerformance(sessions:WorkoutSession[],targetKey:string,splitId?:string):ExercisePerformanceSummary{
 let bestE1rm:number|null=null;
 let latestTonnage:number|null=null;
 let workingSetsTotal=0;
 const sorted=[...sessions].sort((a,b)=>b.date.localeCompare(a.date)||b.finishedAt.localeCompare(a.finishedAt));
 for(const s of sorted){
  if(isRecoveredDraft(s)||(splitId&&s.splitId!==splitId))continue;
  for(const ex of s.exercises){
   if(exerciseHistoryKey(ex)!==targetKey)continue;
   if(ex.metric==='assisted-reps'||ex.metric==='cardio')continue;
   let sessionTonnage=0;
   let hasLoadReps=false;
   const len=ex.setEntries?.length||ex.completedSets?.length||0;
   for(let i=0;i<len;i++){
    const row=previousCompletedSet(ex,i);
    if(!row||ex.prescription?.targets?.[i]?.kind==='warmup')continue;
    workingSetsTotal++;
    const fields=previousFields(ex,i);
    const val=(id:string)=>{const f=fields.find(f=>f.id===id);return f?number(readField(row,f)):null;};
    const kg=val('loadKg'),r=val('actualReps');
    if(kg!==null&&kg>0&&r!==null&&r>0){
     hasLoadReps=true;
     sessionTonnage+=kg*r;
     const e1=estimateE1RM(kg,r);
     if(e1!==null&&(bestE1rm===null||e1>bestE1rm))bestE1rm=e1;
    }
   }
   if(hasLoadReps&&latestTonnage===null){
    latestTonnage=Math.round(sessionTonnage*10)/10;
   }
  }
 }
 return {bestE1rm,latestTonnage,workingSetsTotal};
}

export function summarizeWeeklyMuscleSets(sessions:WorkoutSession[],referenceDateIso?:string,days=7):Array<{muscle:MuscleGroup;sets:number}>{
 const refMs=referenceDateIso?Date.parse(referenceDateIso+'T23:59:59Z'):Date.now();
 const cutoffMs=refMs-days*86400000;
 const counts=new Map<MuscleGroup,number>();
 for(const s of sessions){
  if(isRecoveredDraft(s))continue;
  const sessionMs=Date.parse(s.date+'T12:00:00Z');
  if(!Number.isFinite(sessionMs)||sessionMs<cutoffMs||sessionMs>refMs)continue;
  for(const ex of s.exercises){
   const tpl=resolveCatalogIdentity({name:ex.name,templateId:ex.templateId,equipment:ex.equipment as never});
   if(!tpl?.primaryMuscles.length)continue;
   const len=ex.setEntries?.length||ex.completedSets?.length||0;
   let done=0;
   for(let i=0;i<len;i++){
    const row=previousCompletedSet(ex,i);
    if(!row||ex.prescription?.targets?.[i]?.kind==='warmup')continue;
    done++;
   }
   if(!done)continue;
   for(const m of tpl.primaryMuscles){
    counts.set(m,(counts.get(m)??0)+done);
   }
  }
 }
 return [...counts.entries()].map(([muscle,sets])=>({muscle,sets})).sort((a,b)=>b.sets-a.sets);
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
