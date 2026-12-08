import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, RotateCcw, X } from 'lucide-react';
import type { LoggedExercise } from '../types/diary';
import type { ExerciseProgress, SetEntry, WorkoutExercise } from '../types/workout';
import { formatPreviousSet, previousLoadPatch, getSetEntries, inferTrainingMethod, normalizeCount, normalizeLoad, setTarget, TRAINING_METHODS } from '../utils/setTracking';
import { setInputMode } from '../utils/setInputMode';

interface Props {
  exercise: WorkoutExercise;
  progress: ExerciseProgress;
  previous?: LoggedExercise | null;
  onSetChange: (index:number, patch:Partial<SetEntry>)=>void;
  onToggleSet: (index:number)=>void;
}
const inputClass = 'w-full min-w-0 h-10 px-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 text-center text-sm font-mono tabular-nums focus:outline-2 focus:outline-teal-600';
export function SetTracker({exercise,progress,previous,onSetChange,onToggleSet}: Props) {
  const [expanded, setExpanded] = useState(false);
  const method = inferTrainingMethod(exercise);
  const inputMode = setInputMode(exercise);
  const isTime = inputMode === 'time';
  const noWeight = inputMode === 'reps-only';
  const entries=useMemo(()=>getSetEntries(progress,exercise),[progress,exercise]);
  const segmentsVisible = method==='cluster' || method==='dropset' || method==='rest_pause' || method==='myoreps' || method==='mechanical_dropset';
  const previousPatches = entries.map((row, i) => previousLoadPatch(row, previous, i, inputMode));
  const canReuse = previousPatches.some(Boolean);
  return <div className="space-y-2.5">
    <div className="flex flex-wrap gap-2 justify-between items-center">
      <span className="text-[11px] font-semibold text-teal-800 dark:text-teal-300">{exercise.phase === 'warmup' && method === 'straight' ? 'Aquecimento' : TRAINING_METHODS[method].label}</span>
      {canReuse && <button type="button" onClick={()=>{
        previousPatches.forEach((patch,i)=>{if(patch)onSetChange(i,patch);});
      }} className="inline-flex gap-1 items-center rounded-lg px-2 py-1 text-[11px] border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800"><RotateCcw size={12}/> {isTime?'Usar tempos anteriores':'Usar cargas anteriores'}</button>}
    </div>
    {method!=='straight' && <p className="text-xs text-stone-500 dark:text-zinc-400 leading-relaxed">{TRAINING_METHODS[method].help}</p>}
    {exercise.methodNotes && <p className="text-xs text-stone-600 dark:text-zinc-300 leading-relaxed">Orientação do método: {exercise.methodNotes}</p>}
    <div className={`grid gap-1.5 items-center ${isTime?'grid-cols-[minmax(54px,1fr)_minmax(80px,1fr)_minmax(64px,1fr)_44px]':'grid-cols-[minmax(50px,1fr)_minmax(70px,1fr)_minmax(64px,1fr)_44px]'}`}>
      <span className="text-[10px] text-stone-500">Série / alvo</span>
      <span className="text-[10px] text-stone-500 text-center">{isTime?'Tempo (s)':noWeight?'Carga':'Carga (kg)'}</span>
      <span className="text-[10px] text-stone-500 text-center">{isTime?'Reps/ciclos':'Reps feitas'}</span>
      <span className="text-[10px] text-stone-500 text-center">Feito</span>
      {entries.map((entry,i)=><div key={i} className="contents">
        <div className="min-w-0 text-xs font-mono text-stone-700 dark:text-zinc-300 leading-tight"><strong>{i+1}ª</strong> <span className="text-stone-500 dark:text-zinc-400">{setTarget(exercise,i)}</span>{previous && <span className="block mt-1 text-[10px] font-sans text-teal-800 dark:text-teal-300 break-words" aria-label={`${i+1}ª série anterior: ${formatPreviousSet(previous,i,inputMode)}`}>Últ.: {formatPreviousSet(previous,i,inputMode)}</span>}</div>
        {noWeight ? <span aria-label="Sem carga adicional" className="text-center text-[11px] text-stone-400 dark:text-zinc-500">—</span> :
          <input aria-label={`${exercise.name}, ${i+1}ª série, ${isTime?'tempo em segundos':'carga em kg'}`} inputMode="decimal" type="text" value={isTime ? entry.durationSeconds??'':entry.loadKg} onChange={e=>onSetChange(i,isTime?{durationSeconds:normalizeCount(e.target.value)}:{loadKg:normalizeLoad(e.target.value)})} placeholder={isTime?'seg':'kg'} className={inputClass}/>}

        <input aria-label={`${exercise.name}, ${i+1}ª série, repetições realizadas`} inputMode="numeric" type="text" value={entry.actualReps} onChange={e=>onSetChange(i,{actualReps:normalizeCount(e.target.value)})} placeholder="reps" className={inputClass}/>
        <button type="button" onClick={()=>onToggleSet(i)} aria-label={`${exercise.name}, ${i+1}ª série ${entry.completed?'concluída':'pendente'}`} aria-pressed={entry.completed} className={`h-11 w-11 rounded-xl flex justify-center items-center border ${entry.completed?'bg-teal-700 text-white border-teal-700':'border-stone-200 dark:border-zinc-700 bg-stone-100 dark:bg-zinc-900 text-stone-600'}`}>{entry.completed?<Check size={18}/>:<span className="text-xs">{i+1}</span>}</button>
      </div>)}
    </div>
    {!previous && <p className="text-[11px] text-stone-500 dark:text-zinc-400">Sem treino anterior deste exercício. Registre suas séries para comparar na próxima vez.</p>}
    {(segmentsVisible || method==='straight' || method==='pyramid_up' || method==='pyramid_down') && <>
      <button type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} className="text-[11px] text-teal-700 dark:text-teal-400 font-semibold inline-flex items-center gap-1">{expanded?<ChevronUp size={13}/>:<ChevronDown size={13}/>} {expanded?'Ocultar':'Detalhar'} séries (RPE, observações, etapas)</button>
      {expanded && <div className="space-y-2 border-t border-stone-200 dark:border-zinc-800 pt-3">
        {entries.map((entry,i)=><div key={i} className="rounded-xl border border-stone-200 dark:border-zinc-700 p-2.5 space-y-2">
          <span className="text-xs font-semibold">{i+1}ª série · {setTarget(exercise,i)} previsto</span>
          <div className="flex gap-2 items-end">
            <label className="text-[11px] text-stone-600 dark:text-zinc-400 w-20">RPE (0–10)<input className={inputClass} type="number" min="0" max="10" step="0.5" value={entry.rpe??''} onChange={e=>onSetChange(i,{rpe:e.target.value})} /></label>
            <label className="text-[11px] text-stone-600 dark:text-zinc-400 flex-1">Anotação<input className={inputClass+' text-left'} value={entry.notes??''} maxLength={160} onChange={e=>onSetChange(i,{notes:e.target.value})} placeholder="Ex.: execução boa" /></label>
          </div>
          {(segmentsVisible || (entry.segments?.length??0)>0) && <>
            <div className="space-y-1.5">{entry.segments?.map((seg,j)=><div key={j} className="grid grid-cols-[1fr_1fr_32px] gap-1.5 items-center"><input className={inputClass} aria-label={`Etapa ${j+1}, carga da ${i+1}ª série`} placeholder="kg" value={seg.loadKg} onChange={e=>onSetChange(i,{segments:entry.segments?.map((s,k)=>k===j?{...s,loadKg:normalizeLoad(e.target.value)}:s)})}/><input className={inputClass} aria-label={`Etapa ${j+1}, repetições da ${i+1}ª série`} placeholder="reps" value={seg.actualReps} onChange={e=>onSetChange(i,{segments:entry.segments?.map((s,k)=>k===j?{...s,actualReps:normalizeCount(e.target.value)}:s)})}/><button type="button" aria-label={`Remover etapa ${j+1}`} onClick={()=>onSetChange(i,{segments:entry.segments?.filter((_,k)=>j!==k)})} className="h-9 flex justify-center items-center text-stone-500"><X size={14}/></button></div>)}</div>
            <button type="button" onClick={()=>onSetChange(i,{segments:[...(entry.segments??[]),{loadKg:'',actualReps:''}]})} className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400"><Plus size={14}/> Adicionar etapa (redução, miniblocos)</button>
          </>}
        </div>)}
      </div>}
    </>}
  </div>;
}