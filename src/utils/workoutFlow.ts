import type {WorkoutExercise,WorkoutSplit,ProgressMap,SetEntry} from '../types/workout';
import {getPrescription,restAfterSet} from './trainingPrescription';
import {resolveFields,resolveStages,type ResolvedField,type ResolvedStage} from './exerciseMetrics';
import type {EndCondition} from './trainingStructure';
import {getExerciseProgress} from './workoutLogic';
import {getSetEntries} from './setTracking';
import {stageEntry} from './stageProgress';
export interface FlowWork {kind:'work';id:string;exercise:WorkoutExercise;setIndex:number;stage?:ResolvedStage;fields:ResolvedField[];end:EndCondition;name:string;group?:string;}
export interface FlowRest {kind:'rest';id:string;seconds:number;name:string;}
export type FlowStep=FlowWork|FlowRest;
export function compileWorkoutFlow(split:WorkoutSplit):FlowStep[]{
 const result:FlowStep[]=[];
 const addRest=(seconds:number,id:string,name:string)=>{if(seconds>0)result.push({kind:'rest',id:id+':rest',seconds,name});};
 const addSet=(ex:WorkoutExercise,i:number,rest:number)=>{
  const p=getPrescription(ex),row=p.rows[i],stages=resolveStages(ex,i),id=ex.id+':'+i;
  if(!row)return;
  if(stages.length){
   stages.forEach(stage=>{
    const sid=id+':'+stage.id;
    result.push({kind:'work',id:sid,exercise:ex,setIndex:i,stage,fields:stage.resolvedFields,end:stage.endCondition,name:stage.name,group:p.group});
    addRest(stage.recoverySeconds??0,sid,'Pausa depois de '+stage.name);
   });
   if(ex.prescription?.targets?.[i]?.recordParent??ex.prescription?.recordParent)
    result.push({kind:'work',id:id+':summary',exercise:ex,setIndex:i,fields:resolveFields(ex,i),end:{type:'manual'},name:'Resultado geral · '+ex.name,group:p.group});
  }else result.push({kind:'work',id,exercise:ex,setIndex:i,fields:resolveFields(ex,i),end:row.endCondition,name:row.label||ex.name,group:p.group});
  addRest(rest,id,'Recuperação');
 };
 // Preserve visual ordering (warm-up then main). Group membership is explicit, consecutive and never inferred.
 const ordered=[...split.exercises.filter(e=>e.phase==='warmup'),...split.exercises.filter(e=>e.phase!=='warmup')];
 for(let i=0;i<ordered.length;){
  const ex=ordered[i],group=getPrescription(ex).group?.trim();
  let end=i+1;
  if(group)while(end<ordered.length&&(ordered[end].phase??'workout')===(ex.phase??'workout')&&getPrescription(ordered[end]).group?.trim()===group)end++;
  const members=ordered.slice(i,end);
  if(members.length===1){
   for(let j=0;j<ex.sets;j++)addSet(ex,j,restAfterSet(ex,j));
  }else{
   const max=Math.max(...members.map(m=>m.sets));
   for(let j=0;j<max;j++){
    const round=members.filter(m=>m.sets>j);
    round.forEach((m,k)=>addSet(m,j,k===round.length-1?restAfterSet(m,j):0));
   }
  }
  i=end;
 }
 // A generic trailing rest is not useful unless explicitly requested as a final recovery.
 const last=result.at(-1);
 if(last?.kind==='rest'){
  const work=result.slice(0,-1).reverse().find((s):s is FlowWork=>s.kind==='work');
  if(work&&!work.exercise.prescription?.includeFinalRecovery&&getPrescription(work.exercise).protocol!=='tabata'&&!work.stage?.recoverySeconds)result.pop();
 }
 return result;
}
export function stepEntry(step:FlowWork,progress:ProgressMap):SetEntry{
 return getSetEntries(getExerciseProgress(progress,step.exercise),step.exercise)[step.setIndex]??{completed:false,loadKg:'',actualReps:''};
}
export function stepDone(step:FlowWork,progress:ProgressMap):boolean{
 const entry=stepEntry(step,progress);
 if(step.stage)return Boolean(stageEntry(entry,step.stage).completed)||entry.completed;
 return entry.completed;
}
export function nextPendingStep(steps:FlowStep[],progress:ProgressMap,start=0,includeRest=false):number{
 for(let i=start;i<steps.length;i++){
  const s=steps[i];
  if(s.kind==='rest'){if(includeRest)return i;continue;}
  if(!stepDone(s,progress))return i;
 }
 return steps.length;
}
