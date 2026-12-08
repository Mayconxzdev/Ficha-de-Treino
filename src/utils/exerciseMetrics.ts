import {measurementGoals,mergeSelections} from './measurementInference';
import {type PrescribedStage,type EndCondition} from './trainingStructure';
import type {WorkoutExercise,SetEntry,SetSegment} from '../types/workout';
import type {LoggedExercise} from '../types/diary';
import {getPrescription,type Prescription} from './trainingPrescription';
import {previousCompletedSet,formatPreviousSet,normalizeLoad,normalizeCount} from './setTracking';
import {definition,formatGoal,normalizeFieldValue,type FieldDefinition,type FieldSelection,type FieldGoal} from './metricDefinitions';
export interface ResolvedField extends FieldDefinition { goal?:FieldGoal; optional?:boolean; legacyAssistance?:boolean; }
const directKeys=['loadKg','actualReps','durationSeconds','speedKmh','distanceKm','actualRounds','rpe','rir','notes'] as const;
type DirectKey=typeof directKeys[number];
const direct=(id:string):id is DirectKey=>(directKeys as readonly string[]).includes(id);
const aria:Record<string,string>={loadKg:'carga em kg',actualReps:'repetições realizadas',durationSeconds:'tempo em segundos',speedKmh:'velocidade em km/h',distanceKm:'distância em km',actualRounds:'voltas realizadas',assistanceKg:'assistência em kg'};
export const fieldAria=(f:FieldDefinition)=>aria[f.id]??f.label+(f.unit?' ('+f.unit+')':'');
export const fieldCaption=(f:FieldDefinition)=>f.label+(f.unit?' ('+f.unit+')':'');
const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function defaultSelections(ex:WorkoutExercise,index=0):FieldSelection[]{
 const p=getPrescription(ex),row=p.rows[index];
 const base:FieldSelection[]=p.fields.map(id=>({id:p.metric==='assisted-reps'&&id==='loadKg'?'assistanceKg':id,optional:p.metric==='cardio'&&id!=='durationSeconds'||p.protocol==='tabata'&&id==='actualReps'}));
 // Explicit measurement units in the prescription—not a list of sport names—are additional evidence.
 // The explicit schema or legacy metric override always wins over suggestions.
 if(ex.prescription?.metric)return base;
 const text=normalized([ex.reps,ex.prescribedLoad,ex.methodNotes,ex.notes].filter(Boolean).join(' '));
 const distance=normalized(ex.reps).match(/^\s*(\d+(?:[.,]\d+)?)\s*(km|metros?|m)\s*$/);
 if(distance&&(distance[2]!=='m'||Number(distance[1].replace(',','.'))>=20||/distancia|corrida|caminhada|metros|natacao|carry|transporte/.test(normalized(ex.name)))){
  const id=distance[2]==='km'?'distanceKm':'distanceM';
  const selections=base.filter(x=>!['actualReps','distanceKm','distanceM','speedKmh'].includes(x.id));
  if(!selections.some(f=>f.id==='durationSeconds'))selections.push({id:'durationSeconds',optional:true});
  if(!ex.equipment||['Cardio','Esteira','Peso corporal','Bastão'].includes(ex.equipment))selections.splice(0,selections.length,...selections.filter(f=>f.id!=='loadKg'));
  selections.unshift({id,goal:{value:distance[1]}});
  return mergeSelections(selections,measurementGoals(text));
 }
 const merged=mergeSelections(base,measurementGoals(text));
 // Do not convert ranges, estimated effort or legacy display labels into fabricated measurements.
 if(row?.workSeconds&&merged.some(f=>f.id==='durationSeconds'))merged.find(f=>f.id==='durationSeconds')!.goal={value:String(row.workSeconds)};
 return merged;
}
function includeConditionField(fields:FieldSelection[],condition:EndCondition|undefined):FieldSelection[]{
 if(condition?.type!=='metric')return fields;
 const goal=condition.operator==='atMost'?{max:condition.value}:condition.operator==='equals'?{value:condition.value}:{min:condition.value};
 return fields.some(f=>f.id===condition.fieldId)?fields.map(f=>f.id===condition.fieldId&&!f.goal?{...f,goal}:f):[...fields,{id:condition.fieldId,goal}];
}
export interface ResolvedStage extends PrescribedStage { resolvedFields:ResolvedField[]; }
export function resolveStages(ex:WorkoutExercise,index:number):ResolvedStage[]{
 const p=getPrescription(ex),row=p.rows[index];
 const stages=row?.stages;
 if(stages===undefined)return [];
 return stages.map(s=>({...s,resolvedFields:includeConditionField(s.fields??(s.purpose==='recovery'||s.purpose==='transition'?[]:selectionsForSet(ex,index)),s.endCondition).flatMap(v=>{const f=definition(v.id,ex.prescription?.customFields);return f?[{...f,...v}]:[];})}));
}
export function selectionsForSet(ex:WorkoutExercise,index:number):FieldSelection[]{
 return includeConditionField(ex.prescription?.targets?.[index]?.fields??ex.prescription?.fields??defaultSelections(ex,index),ex.prescription?.targets?.[index]?.endCondition??ex.prescription?.endCondition);
}
export function resolveFields(ex:WorkoutExercise,index:number):ResolvedField[]{
 const p=getPrescription(ex),explicit=ex.prescription?.targets?.[index]?.fields!==undefined||ex.prescription?.fields!==undefined;
 return selectionsForSet(ex,index).flatMap(s=>{const f=definition(s.id,ex.prescription?.customFields);return f?[{...f,goal:s.goal,optional:s.optional,legacyAssistance:!explicit&&p.metric==='assisted-reps'&&s.id==='assistanceKg'}]:[];});
}
export function readField(entry:SetEntry|SetSegment|undefined|null,f:ResolvedField):string{
 if(!entry)return '';
 const value=f.legacyAssistance?entry.metrics?.assistanceKg??entry.loadKg:direct(f.id)&&f.id in entry?(entry as SetEntry)[f.id]:Object.hasOwn(entry.metrics??{},f.id)?entry.metrics![f.id]:undefined;
 return typeof value==='string'?value:'';
}
export function fieldPatch(entry:SetEntry,f:ResolvedField,raw:string):Partial<SetEntry>{
 const value=f.id==='loadKg'||f.id==='speedKmh'||f.id==='distanceKm'?normalizeLoad(raw):f.id==='actualReps'||f.id==='durationSeconds'||f.id==='actualRounds'?normalizeCount(raw):normalizeFieldValue(raw,f);
 if(f.legacyAssistance)return {loadKg:value};
 if(direct(f.id))return {[f.id]:value};
 return {metrics:{...entry.metrics,[f.id]:value}};
}
export function segmentPatch(entry:SetSegment,f:ResolvedField,raw:string):SetSegment{
 const value=normalizeFieldValue(raw,f);
 if(f.legacyAssistance||f.id==='loadKg')return {...entry,loadKg:value};
 if(f.id==='actualReps'||f.id==='durationSeconds')return {...entry,[f.id]:value};
 return {...entry,metrics:{...entry.metrics,[f.id]:value}};
}
export function sameField(a:ResolvedField,b:ResolvedField):boolean{
 return a.id===b.id&&a.unit===b.unit&&a.kind===b.kind&&a.label===b.label;
}
export function previousFields(last:LoggedExercise,index:number):ResolvedField[]{
 const snapshot=last.fieldSnapshots?.[index];
 if(Array.isArray(snapshot))return snapshot.filter(f=>f&&typeof f.id==='string'&&typeof f.label==='string'&&typeof f.unit==='string'&&['decimal','integer','text'].includes(f.kind));
 const raw=last.prescription?.targets?.[index]?.fields??last.prescription?.fields;
 if(raw)return raw.flatMap(s=>{const f=definition(s.id,last.prescription?.customFields);return f?[{...f,...s}]:[];});
 const ids:Record<string,string[]>={'load-reps':['loadKg','actualReps'],reps:['actualReps'],duration:['durationSeconds'],'duration-reps':['durationSeconds','actualReps'],cardio:['durationSeconds','speedKmh','distanceKm'],'load-duration':['loadKg','durationSeconds'],'assisted-reps':['assistanceKg','actualReps'],'duration-rounds':['durationSeconds','actualRounds'],'load-duration-reps':['loadKg','durationSeconds','actualReps']};
 const observed=last.setEntries?.[index];
 const keys=last.metric?(ids[last.metric]??[]):[...new Set(['loadKg','actualReps',...directKeys.filter(k=>typeof observed?.[k]==='string'&&Boolean(observed[k]))])];
 return keys.flatMap(id=>{const f=definition(id);return f?[{...f,legacyAssistance:id==='assistanceKg'}]:[];});
}
export function previousFieldValue(last:LoggedExercise|null|undefined,index:number,f:ResolvedField):string{
 const row=previousCompletedSet(last,index);
 if(!last||!row)return '';
 const old=previousFields(last,index).find(v=>sameField(v,f));
 return old?readField(row,old):'';
}
export function previousSummary(last:LoggedExercise|null|undefined,index:number,ex:WorkoutExercise):string{
 if(!last)return '—';
 const f=resolveFields(ex,index);
 if(!last.fieldSnapshots&&!ex.prescription?.fields&&!ex.prescription?.targets?.[index]?.fields&&getPrescription(ex).metric==='load-reps'&&(!last.metric||last.metric==='load-reps'))return formatPreviousSet(last,index,'load');
 return f.flatMap(v=>{const value=previousFieldValue(last,index,v);return value!==''?[value.replace('.',',')+(v.unit?' '+v.unit:'')]:[];}).join(' · ')||'—';
}
export function snapshotStages(ex:WorkoutExercise):ResolvedStage[][]{return Array.from({length:ex.sets},(_,i)=>structuredClone(resolveStages(ex,i)));}
export function snapshotFields(ex:WorkoutExercise):ResolvedField[][]{
 return Array.from({length:ex.sets},(_,i)=>(resolveStages(ex,i).length&&!(ex.prescription?.targets?.[i]?.recordParent??ex.prescription?.recordParent)?[]:resolveFields(ex,i)).map(f=>structuredClone(f)));
}
export function goalText(f:ResolvedField):string{return formatGoal(f.goal,f.unit);}
export function withFields(p:Prescription,fields:FieldSelection[]):Prescription{return {...p,fields};}
