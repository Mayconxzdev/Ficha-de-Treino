import type {LoggedExercise} from '../types/diary';
import type {SetEntry,SetSegment} from '../types/workout';
import {previousFields,readField,type ResolvedField} from './exerciseMetrics';
import {previousCompletedSet} from './setTracking';
import {fieldNumber,goalStatus} from './metricDefinitions';
export interface MetricSummary{
 key:string;label:string;unit:string;kind:ResolvedField['kind'];aggregate:ResolvedField['aggregate'];direction:ResolvedField['direction'];
 scope:string;value:string;count:number;expected:number;met:number;evaluated:number;
}
interface Accumulator {field:ResolvedField;scope:string;values:string[];expected:number;met:number;evaluated:number;}
export const hasCompletedStage=(entry:SetEntry|undefined)=>Boolean(entry?.segments?.some(s=>s.completed));
export function metricHistoryKey(f:ResolvedField,scopeId:string):string{
 return JSON.stringify([scopeId,f.id,f.label,f.unit,f.kind,f.aggregate??'none',f.direction??'neutral']);
}
export function summarizeExerciseMetrics(ex:LoggedExercise):MetricSummary[]{
 const acc=new Map<string,Accumulator>();
 const record=(fields:ResolvedField[],row:SetEntry|SetSegment|undefined,scopeId:string,scope:string)=>{
  for(const f of fields){
   const key=metricHistoryKey(f,scopeId);
   const a=acc.get(key)??{field:f,scope,values:[],expected:0,met:0,evaluated:0};
   a.expected++;
   const v=readField(row,f);
   if(v.trim()&&(f.kind==='text'||fieldNumber(v)!==null)){
    a.values.push(v);
    const status=goalStatus(v,f.goal);
    if(status){a.evaluated++;if(status==='within')a.met++;}
   }
   acc.set(key,a);
  }
 };
 for(let i=0;i<(ex.setEntries?.length||ex.completedSets?.length||0);i++){
  const row=previousCompletedSet(ex,i),raw=ex.setEntries?.[i];
  const fields=previousFields(ex,i);
  if(row){
   record(fields,row,'set','Série');
   for(const side of ['left','right'] as const){
    const entry=row.sideEntries?.[side];
    if(entry)record(fields,entry,'side-'+side,side==='left'?'Esquerdo':'Direito');
   }
   // Preserve pre-existing segments, which were only confirmed by the parent set.
   row.segments?.forEach((seg,j)=>{if(!seg.stageId)record(fields,seg,'legacy-'+j,'Etapa '+(j+1));});
  }
  const stages=ex.stageSnapshots?.[i];
  if(!Array.isArray(stages))continue;
  for(const stage of stages){
   const seg=raw?.segments?.find(s=>s.stageId===stage.id);
   if(seg?.completed)record(stage.resolvedFields,seg,'stage-'+stage.id,stage.name);
  }
 }
 return [...acc.entries()].flatMap(([key,a])=>{
  if(!a.values.length)return [];
  const f=a.field,nums=a.values.map(fieldNumber).filter((v):v is number=>v!==null);
  let value=a.values.at(-1)!;
  if(f.kind!=='text'&&nums.length){
   if(f.aggregate==='sum')value=String(Math.round(nums.reduce((s,v)=>s+v,0)*1e6)/1e6);
   if(f.aggregate==='max')value=String(Math.max(...nums));
   if(f.aggregate==='min')value=String(Math.min(...nums));
  }
  return [{key,label:f.label,unit:f.unit,kind:f.kind,aggregate:f.aggregate,direction:f.direction,scope:a.scope,value,count:a.values.length,expected:a.expected,met:a.met,evaluated:a.evaluated}];
 });
}
