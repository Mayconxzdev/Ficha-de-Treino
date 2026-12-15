import {MetricRows} from './MetricRows';
import {metricInputClass} from './metricStyles';
import {resolveFields,resolveStages,readField,fieldPatch,segmentPatch,fieldCaption,previousFieldValue} from '../utils/exerciseMetrics';
import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, RotateCcw, X } from 'lucide-react';
import type { LoggedExercise } from '../types/diary';
import type { ExerciseProgress, SetEntry, WorkoutExercise } from '../types/workout';
import { getSetEntries, inferTrainingMethod, normalizeCount, TRAINING_METHODS } from '../utils/setTracking';
import {getPrescription, durationLabel} from '../utils/trainingPrescription';
import {ProtocolTimer} from './ProtocolTimer';

interface Props {
  exercise: WorkoutExercise;
  progress: ExerciseProgress;
  previous?: LoggedExercise | null;
  onSetChange: (index:number, patch:Partial<SetEntry>)=>void;
  onToggleSet: (index:number)=>void;
}
const inputClass = metricInputClass;
export function SetTracker({exercise,progress,previous,onSetChange,onToggleSet}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [showOptionalMetrics, setShowOptionalMetrics] = useState<boolean|null>(null);
  const method = inferTrainingMethod(exercise);
  const prescription=getPrescription(exercise);
  const entries=useMemo(()=>getSetEntries(progress,exercise),[progress,exercise]);
  const segmentsVisible = method==='cluster' || method==='dropset' || method==='rest_pause' || method==='myoreps' || method==='mechanical_dropset' || method==='method21' || method==='custom';
  const isIntervalFirst = prescription.canTimer && !exercise.prescription?.fields && !exercise.prescription?.stages?.length;
  const hasEnteredOptionalMetrics = useMemo(()=>entries.some(e=>Boolean(e.durationSeconds||e.speedKmh||e.distanceKm||e.actualReps||e.actualRounds||e.loadKg||(e.metrics&&Object.values(e.metrics).some(Boolean)))),[entries]);
  const previousPatches = entries.map((entry,i)=>{
    if(entry.completed)return null;
    let patch:Partial<SetEntry>={};
    for(const f of resolveFields(exercise,i).filter(f=>['loadKg','assistanceKg','band','resistanceLevel','durationSeconds'].includes(f.id))){
      const prior=previousFieldValue(previous,i,f);
      if(prior&&!readField(entry,f))patch={...patch,...fieldPatch({...entry,...patch},f,prior)};
    }
    return Object.keys(patch).length?patch:null;
  });
  const canReuse = previousPatches.some(Boolean);
  const headerBadge = exercise.phase === 'warmup' && method === 'straight'
    ? 'Aquecimento'
    : prescription.protocol==='hiit'
      ? 'HIIT'
      : prescription.protocol==='tabata'
        ? 'Tabata'
        : exercise.prescription?.methodName || TRAINING_METHODS[method].label;

  return <div className="space-y-2.5">
    {!isIntervalFirst && (
      <div className="flex flex-wrap gap-2 justify-between items-center">
        <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">{headerBadge}</span>
        {canReuse && <button type="button" onClick={()=>{
          previousPatches.forEach((patch,i)=>{if(patch)onSetChange(i,patch);});
        }} className="inline-flex gap-1 items-center rounded-lg px-2.5 py-1.5 text-[11px] border border-neutral-200 dark:border-[#303030] hover:bg-neutral-100 dark:hover:bg-[#262626]"><RotateCcw size={12}/> {prescription.metric==='load-reps'&&!exercise.prescription?.fields?'Usar cargas anteriores':'Usar referências anteriores'}</button>}
      </div>
    )}
    {!isIntervalFirst && method!=='straight' && !exercise.prescription?.fields && <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">{TRAINING_METHODS[method].help}</p>}
    {prescription.tempo&&<p className="text-xs text-neutral-500 dark:text-neutral-400">Cadência prescrita: {prescription.tempo}</p>}
    {prescription.group&&<p className="text-xs font-medium text-neutral-900 dark:text-neutral-100">Grupo: {prescription.group} · siga a ordem indicada pelo personal.</p>}
    {prescription.microRestSeconds!==undefined&&segmentsVisible&&<p className="text-xs text-neutral-500 dark:text-neutral-400">Micropausa prescrita: {durationLabel(prescription.microRestSeconds)}</p>}
    {prescription.needsReview&&<p role="alert" className="text-xs text-amber-700 dark:text-amber-300">Confirme os intervalos no editor antes de iniciar o cronômetro.</p>}
    {prescription.sideMode==='per-side'&&<p className="text-xs text-neutral-500 dark:text-neutral-400">Registre cada lado nos detalhes da série.</p>}
    {prescription.stageTargets.length>0&&<p className="text-xs text-neutral-500 dark:text-neutral-400">Etapas: {prescription.stageTargets.join(' → ')}</p>}
    {prescription.canTimer&&<ProtocolTimer exercise={exercise} completedRounds={entries.map(e=>e.completed)} onCompleteRound={i=>{if(!entries[i]?.completed)onToggleSet(i);}}/>}
    {exercise.methodNotes && <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">Orientação do método: {exercise.methodNotes}</p>}

    {isIntervalFirst ? (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-2 items-center" role="group" aria-label={`Conclusão de ${prescription.rowName.toLowerCase()}s de ${exercise.name}`}>
          {entries.map((entry,i)=>{
            const label = prescription.rows[i]?.label || `${prescription.rowName.charAt(0)}${i+1}`;
            const target = prescription.rows[i]?.target;
            return (
              <button
                key={i}
                type="button"
                onClick={()=>onToggleSet(i)}
                aria-label={`${label}${target ? ` ${target}` : ''} — ${exercise.name}, ${prescription.rowName.toLowerCase()} ${i+1} ${entry.completed?'concluído':'pendente'}`}
                aria-pressed={entry.completed}
                className={`min-h-11 px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  entry.completed
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-900 dark:border-neutral-100'
                    : 'bg-white dark:bg-[#171717] border-neutral-200 dark:border-[#303030] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#262626]'
                }`}
              >
                {entry.completed && <Check size={14}/>}
                <span className="font-semibold">{label}</span>
                {target && <span className={entry.completed?'opacity-85':'text-neutral-500 dark:text-neutral-400'}>· {target}</span>}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={()=>setShowOptionalMetrics(v=>!(v ?? hasEnteredOptionalMetrics))}
          aria-expanded={(showOptionalMetrics ?? hasEnteredOptionalMetrics)}
          className="inline-flex items-center gap-1 text-xs font-medium text-neutral-800 dark:text-neutral-200 min-h-9"
        >
          {((showOptionalMetrics ?? hasEnteredOptionalMetrics))?<ChevronUp size={14}/>:<ChevronDown size={14}/>}
          {((showOptionalMetrics ?? hasEnteredOptionalMetrics))
            ? 'Ocultar métricas opcionais'
            : `Registrar métricas opcionais (${resolveFields(exercise,0).map(f=>f.label.toLowerCase()).join(', ')})`}
        </button>
        {((showOptionalMetrics ?? hasEnteredOptionalMetrics)) && (
          <MetricRows exercise={exercise} entries={entries} previous={previous} onSetChange={onSetChange} onToggleSet={onToggleSet}/>
        )}
      </div>
    ) : (
      <MetricRows exercise={exercise} entries={entries} previous={previous} onSetChange={onSetChange} onToggleSet={onToggleSet}/>
    )}

    {!previous && !isIntervalFirst && <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Sem treino anterior deste exercício. Registre suas séries para comparar na próxima vez.</p>}
    {<>
      <button type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} className="text-[11px] text-neutral-700 dark:text-neutral-300 font-semibold inline-flex items-center gap-1">{expanded?<ChevronUp size={13}/>:<ChevronDown size={13}/>} {expanded?'Ocultar':'Detalhar'} {prescription.rowName.toLowerCase()}s (observações{segmentsVisible?', etapas':''})</button>
      {expanded && <div className="space-y-2 border-t border-neutral-200 dark:border-[#303030] pt-3">
        {entries.map((entry,i)=><div key={i} className="rounded-xl border border-neutral-200 dark:border-[#303030] p-2.5 space-y-2">
          <span className="text-xs font-semibold">{i+1}ª série · {prescription.rows[i]?.target} previsto</span>
          <div className="flex gap-2 items-end">
            {!resolveFields(exercise,i).some(f=>f.id==="rpe")&&<label className="text-[11px] text-neutral-600 dark:text-neutral-400 w-20">RPE (0–10)<input className={inputClass} type="number" min="0" max="10" step="0.5" value={entry.rpe??''} onChange={e=>onSetChange(i,{rpe:e.target.value})} /></label>}
            {!resolveFields(exercise,i).some(f=>f.id==="notes")&&<label className="text-[11px] text-neutral-600 dark:text-neutral-400 flex-1">Anotação<input className={inputClass+' text-left'} value={entry.notes??''} maxLength={160} onChange={e=>onSetChange(i,{notes:e.target.value})} placeholder="Ex.: execução boa" /></label>}
          </div>
          {resolveFields(exercise,i).some(f=>f.id==="actualReps"||f.id==="loadKg")&&!resolveFields(exercise,i).some(f=>f.id==="rir")&&<label className="text-[11px] text-neutral-600 dark:text-neutral-400 block">RIR (repetições em reserva)<input className={inputClass} inputMode="numeric" value={entry.rir??""} onChange={e=>onSetChange(i,{rir:normalizeCount(e.target.value)})}/></label>}
          {prescription.sideMode==="per-side"&&<div className="space-y-2">{(["left","right"] as const).map(side=><div key={side}><p className="text-xs font-medium">{side==="left"?"Esquerdo":"Direito"}</p><div className="grid grid-cols-2 gap-1.5">{resolveFields(exercise,i).filter(f=>f.id!=='side').map(f=><label key={f.id} className="text-[10px]">{fieldCaption(f)}<input aria-label={(side==="left"?"Esquerdo":"Direito")+" "+fieldCaption(f)+" série "+(i+1)} className={inputClass} placeholder={f.unit} inputMode={f.kind==='text'?'text':f.kind==='integer'?'numeric':'decimal'} value={readField(entry.sideEntries?.[side],f)} onChange={e=>onSetChange(i,{sideEntries:{...entry.sideEntries,[side]:segmentPatch(entry.sideEntries?.[side]??{loadKg:'',actualReps:''},f,e.target.value)}})}/></label>)}</div></div>)}</div>}
          {(!resolveStages(exercise,i).length&&(segmentsVisible || (entry.segments?.length??0)>0)) && <>
            <div className="space-y-1.5">{entry.segments?.map((seg,j)=><div key={j} className="rounded-lg border border-neutral-200 dark:border-[#303030] p-2 space-y-2"><div className="flex justify-between items-center"><span className="text-xs">Etapa {j+1}{prescription.stageTargets[j]?" · "+prescription.stageTargets[j]:""}</span><button type="button" aria-label={'Remover etapa '+(j+1)} onClick={()=>onSetChange(i,{segments:entry.segments?.filter((_,k)=>j!==k)})}><X size={14}/></button></div><div className="grid grid-cols-2 gap-2">{resolveFields(exercise,i).map(f=><label key={f.id} className="text-[10px]">{fieldCaption(f)}<input className={inputClass} aria-label={'Etapa '+(j+1)+', '+fieldCaption(f)+' da '+(i+1)+'ª série'} placeholder={f.unit} value={readField(seg,f)} inputMode={f.kind==='text'?'text':f.kind==='integer'?'numeric':'decimal'} onChange={e=>onSetChange(i,{segments:entry.segments?.map((s,k)=>k===j?segmentPatch(s,f,e.target.value):s)})}/></label>)}<label className="text-[10px]">Micropausa (s)<input className={inputClass} inputMode="numeric" value={seg.restSeconds??''} onChange={e=>onSetChange(i,{segments:entry.segments?.map((s,k)=>k===j?{...s,restSeconds:normalizeCount(e.target.value)}:s)})}/></label></div></div>)}</div>
            {prescription.stageTargets.length>0&&!entry.segments?.length&&<button type="button" className="text-xs font-medium text-neutral-900 dark:text-neutral-100 underline" onClick={()=>onSetChange(i,{segments:prescription.stageTargets.map(()=>({loadKg:"",actualReps:""}))})}>Preparar {prescription.stageTargets.length} etapas prescritas</button>}
            <button type="button" disabled={(entry.segments?.length??0)>=30} onClick={()=>onSetChange(i,{segments:[...(entry.segments??[]),{loadKg:'',actualReps:''}]})} className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-800 dark:text-neutral-200"><Plus size={14}/> Adicionar etapa (redução, miniblocos)</button>
          </>}
        </div>)}
      </div>}
    </>}
  </div>;
}
