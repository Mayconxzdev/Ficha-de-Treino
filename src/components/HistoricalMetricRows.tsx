import type {LoggedExercise} from '../types/diary';
import type {SetEntry,SetSegment} from '../types/workout';
import {previousFields,readField,fieldPatch,segmentPatch,fieldCaption,type ResolvedField} from '../utils/exerciseMetrics';
import {normalizeLoad} from '../utils/setTracking';
import {metricInputClass} from './metricStyles';
export function HistoricalMetricRows({exercise,onChange}:{exercise:LoggedExercise;onChange?:(next:LoggedExercise)=>void}){
 const update=(i:number,entry:SetEntry)=>onChange?.({...exercise,setEntries:exercise.setEntries?.map((old,j)=>j===i?entry:old)});
 const cell=(f:ResolvedField,entry:SetEntry|SetSegment,change?: (value:string)=>void)=> <label key={f.id} className="min-w-0 text-[10px] text-stone-500">{fieldCaption(f)}{change?<input className={metricInputClass} value={readField(entry,f)} aria-label={'Corrigir '+fieldCaption(f)} inputMode={f.kind==='text'?'text':f.kind==='integer'?'numeric':'decimal'} onChange={e=>change(e.target.value)}/>:<span className="block text-xs text-stone-700 dark:text-zinc-200 break-words">{readField(entry,f)||'—'} {f.unit}</span>}</label>;
 if(!exercise.setEntries?.length)return <label className="text-xs text-stone-500">Carga antiga (kg){onChange?<input className={metricInputClass} inputMode="decimal" value={exercise.weightKg||''} onChange={e=>onChange({...exercise,weightKg:normalizeLoad(e.target.value)})}/>:<span className="ml-2">{exercise.weightKg||'—'}</span>}</label>;
 return <div className="space-y-2">{exercise.setEntries.map((entry,i)=>{
  const fields=previousFields(exercise,i);
  return <div key={i} className="border border-stone-200 dark:border-zinc-800 rounded-lg p-2 space-y-2">
   <p className="text-xs font-medium">{i+1}ª série {entry.completed?'✓':'· não concluída'}</p>
   <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{fields.map(f=>cell(f,entry,onChange?v=>update(i,{...entry,...fieldPatch(entry,f,v)}):undefined))}</div>
   {entry.segments?.map((seg,j)=>{const stage=exercise.stageSnapshots?.[i]?.find(s=>s.id===seg.stageId);return <div key={seg.stageId??j} className="border-t pt-2"><p className="text-[11px] font-medium">{stage?.name??('Etapa '+(j+1))} {seg.completed?'✓':''}</p><div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{(stage?.resolvedFields??fields).map(f=>cell(f,seg,onChange?v=>update(i,{...entry,segments:entry.segments?.map((x,k)=>k===j?segmentPatch(x,f,v):x)}):undefined))}</div></div>;})}
   {(['left','right'] as const).map(side=>{const seg=entry.sideEntries?.[side];return seg?<div key={side} className="border-t pt-2"><p className="text-[11px] font-medium">{side==='left'?'Esquerdo':'Direito'}</p><div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{fields.map(f=>cell(f,seg,onChange?v=>update(i,{...entry,sideEntries:{...entry.sideEntries,[side]:segmentPatch(seg,f,v)}}):undefined))}</div></div>:null;})}
  </div>;
 })}</div>;
}
