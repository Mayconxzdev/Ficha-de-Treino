import type {WorkoutSession,LoggedExercise} from '../types/diary';
import type {WorkoutExercise} from '../types/workout';
import {inferTrainingMethod} from './setTracking';

const key=(id:string,template:string|undefined,name:string,equipment:string|undefined)=>JSON.stringify([template?'template:'+template:'custom:'+id+':'+name,equipment??'']);
function target(reps:string):number|null {
 const match=reps.trim().match(/^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/);
 if(!match)return null;
 const low=Number(match[1]),high=Number(match[2]??match[1]);return low>0&&high>=low?high:null;
}
function valid(log:LoggedExercise,ex:WorkoutExercise,high:number):boolean{
 if(log.trainingMethod!=='straight'||log.prescription?.protocol||log.prescription?.stages?.length||log.reps!==ex.reps||log.setsPlanned!==ex.sets||log.setsCompleted!==ex.sets||log.setEntries?.length!==ex.sets)return false;
 return log.setEntries.every(s=>s.completed&&!s.segments?.length&&!s.sideEntries&&/^\d+$/.test(s.actualReps)&&Number(s.actualReps)>=high&&/^(?:\d+)(?:[.,]\d+)?$/.test(s.loadKg)&&Number(s.loadKg.replace(',','.'))>0);
}
/** Feedback only: never changes prescription, load or recovery. */
export function indexProgressionAdvice(sessions:WorkoutSession[],exclude?:string){
 const history=new Map<string,{session:WorkoutSession;log:LoggedExercise}[]>();
 for(const session of [...sessions].sort((a,b)=>b.finishedAt.localeCompare(a.finishedAt))){
  if(session.status!=='completed'||session.id===exclude)continue;
  for(const log of session.exercises){
   const k=key(log.exerciseId,log.templateId,log.name,log.equipment),rows=history.get(k)??[];
   if(rows.length<2&&!rows.some(r=>r.session.id===session.id)){rows.push({session,log});history.set(k,rows)}
  }
 }
 return (ex:WorkoutExercise):string|null=>{
  if(ex.phase==='warmup'||ex.prescription?.protocol||ex.prescription?.stages?.length||ex.setLabels?.length||ex.hideWeightInput||inferTrainingMethod(ex)!=='straight')return null;
  const high=target(ex.reps);if(!high)return null;
  const rows=history.get(key(ex.id,ex.templateId,ex.name,ex.equipment));
  if(rows?.length!==2||!rows.every(r=>valid(r.log,ex,high)))return null;
  const notes=[ex.notes,...rows.flatMap(r=>[r.session.note,r.log.notes,...(r.log.setEntries??[]).map(s=>s.notes)])].filter(Boolean).join(' ');
  if(/\b(dor|dores|les[aã]o|machucad[oa]|pain|injury)\b/i.test(notes))return null;
  return 'Meta de repetições atingida nas duas últimas sessões comparáveis. Revise execução, esforço e recuperação com seu profissional antes de alterar a carga.';
 };
}
