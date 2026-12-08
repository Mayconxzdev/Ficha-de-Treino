import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, RotateCcw, X } from 'lucide-react';
import type { LoggedExercise } from '../types/diary';
import type { ExerciseProgress, SetEntry, WorkoutExercise } from '../types/workout';
import { previousLoadPatch, getSetEntries, inferTrainingMethod, normalizeCount, normalizeLoad, TRAINING_METHODS } from '../utils/setTracking';
import {getPrescription, METRIC_FIELDS, fieldLabel, durationLabel, formatPreviousPrescription} from '../utils/trainingPrescription';
import {ProtocolTimer} from './ProtocolTimer';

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
  const prescription=getPrescription(exercise);
  const isTime=prescription.fields.includes('durationSeconds')&&!prescription.fields.includes('loadKg');
  const noWeight=!prescription.fields.includes('loadKg');
  const entries=useMemo(()=>getSetEntries(progress,exercise),[progress,exercise]);
  const segmentsVisible = method==='cluster' || method==='dropset' || method==='rest_pause' || method==='myoreps' || method==='mechanical_dropset' || method==='method21' || method==='custom';
  const previousPatches = entries.map((row, i) => (previous?.metric&&previous.metric!==prescription.metric)||(prescription.metric==='assisted-reps'&&!previous?.metric)?null:previousLoadPatch(row, previous, i, isTime?'time':noWeight?'reps-only':'load'));
  const canReuse = previousPatches.some(Boolean);
  return <div className="space-y-2.5">
    <div className="flex flex-wrap gap-2 justify-between items-center">
      <span className="text-[11px] font-semibold text-teal-800 dark:text-teal-300">{exercise.phase === 'warmup' && method === 'straight' ? 'Aquecimento' : prescription.protocol==='hiit'?'HIIT':prescription.protocol==='tabata'?'Tabata':TRAINING_METHODS[method].label}</span>
      {canReuse && <button type="button" onClick={()=>{
        previousPatches.forEach((patch,i)=>{if(patch)onSetChange(i,patch);});
      }} className="inline-flex gap-1 items-center rounded-lg px-2 py-1 text-[11px] border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800"><RotateCcw size={12}/> {isTime?'Usar tempos anteriores':prescription.metric==='assisted-reps'?'Usar assistências anteriores':'Usar cargas anteriores'}</button>}
    </div>
    {method!=='straight' && <p className="text-xs text-stone-500 dark:text-zinc-400 leading-relaxed">{prescription.protocol==='hiit'?(prescription.metric==='cardio'?'Registre o tempo de cada tiro. Velocidade e distância são opcionais.':'Registre o tempo de execução de cada tiro.'):prescription.protocol==='tabata'?'Registre a duração e, se desejar, as repetições de cada rodada.':TRAINING_METHODS[method].help}</p>}
    {prescription.tempo&&<p className="text-xs text-stone-500">Cadência prescrita: {prescription.tempo}</p>}
    {prescription.group&&<p className="text-xs font-medium text-teal-700 dark:text-teal-300">Grupo: {prescription.group} · siga a ordem indicada pelo personal.</p>}
    {prescription.microRestSeconds!==undefined&&segmentsVisible&&<p className="text-xs text-stone-500">Micropausa prescrita: {durationLabel(prescription.microRestSeconds)}</p>}
    {prescription.needsReview&&<p role="alert" className="text-xs text-amber-700 dark:text-amber-300">Confirme os intervalos no editor antes de iniciar o cronômetro.</p>}
    {prescription.sideMode==='per-side'&&<p className="text-xs text-stone-500">Registre cada lado nos detalhes da série.</p>}
    {prescription.stageTargets.length>0&&<p className="text-xs text-stone-500">Etapas: {prescription.stageTargets.join(' → ')}</p>}
    {prescription.canTimer&&<ProtocolTimer exercise={exercise}/>}
    {exercise.methodNotes && <p className="text-xs text-stone-600 dark:text-zinc-300 leading-relaxed">Orientação do método: {exercise.methodNotes}</p>}
    <div className="space-y-1.5" role="group" aria-label={'Registro de '+exercise.name}>
    {prescription.fields.length>=3?entries.map((entry,i)=><div key={i} className="rounded-xl border border-stone-200 dark:border-zinc-800 p-2.5 space-y-2"><div className="flex justify-between items-center gap-2"><div className="min-w-0 text-xs font-mono text-stone-700 dark:text-zinc-300 leading-tight"><strong>{prescription.rowName==='Série'?(i+1)+'ª':prescription.rowName+' '+(i+1)}</strong> <span className="text-stone-500 dark:text-zinc-400">{prescription.rows[i]?.target}</span>{prescription.rows[i]?.kind!=='work'&&<span className="block text-[10px] text-teal-700 dark:text-teal-300">{prescription.rows[i]?.kind==='warmup'?'Aquecimento':prescription.rows[i]?.kind==='failure'?'Até a falha':'Redução'}</span>}
            {prescription.rows[i]?.load&&<span className="block text-[10px] text-stone-500">Alvo: {prescription.rows[i].load}</span>}
            {prescription.timed&&prescription.rows[i]?.recoverySeconds>0&&<span className="block text-[10px] text-stone-500">Rec.: {durationLabel(prescription.rows[i].recoverySeconds)}</span>}
            {previous&&<span className="block mt-1 text-[10px] font-sans text-teal-800 dark:text-teal-300 break-words" aria-label={(i+1)+'ª série anterior: '+formatPreviousPrescription(previous,i,exercise)}>Últ.: {formatPreviousPrescription(previous,i,exercise)}</span>}
          </div><button type="button" onClick={()=>onToggleSet(i)} aria-label={exercise.name+', '+(i+1)+'ª série '+(entry.completed?'concluída':'pendente')} aria-pressed={entry.completed} className={'h-11 w-11 rounded-xl flex justify-center items-center border '+(entry.completed?'bg-teal-700 text-white border-teal-700':'border-stone-200 dark:border-zinc-700 bg-stone-100 dark:bg-zinc-900 text-stone-600')}>{entry.completed?<Check size={18}/>:<span className="text-xs">{i+1}</span>}</button></div><div className="grid grid-cols-3 gap-1.5">{prescription.fields.map(f=><label key={f} className="min-w-0 text-[10px] text-stone-500 dark:text-zinc-400"><span className="block leading-tight min-h-6">{fieldLabel(prescription.metric,f)}</span><input key={f} aria-label={exercise.name+', '+(i+1)+'ª série, '+(f==='loadKg'?'carga em kg':f==='actualReps'?'repetições realizadas':f==='durationSeconds'?'tempo em segundos':f==='speedKmh'?'velocidade em km/h':f==='actualRounds'?'voltas realizadas':'distância em km')} inputMode={METRIC_FIELDS[f].decimal?'decimal':'numeric'} type="text" value={entry[f]??''} onChange={e=>onSetChange(i,{[f]:METRIC_FIELDS[f].decimal?normalizeLoad(e.target.value):normalizeCount(e.target.value)})} placeholder={METRIC_FIELDS[f].placeholder} className={inputClass+' px-0.5'}/></label>)}</div></div>):<>
      <div className="grid gap-1.5 items-center" style={{gridTemplateColumns:'minmax(64px,1fr) repeat('+prescription.fields.length+',minmax(0,1fr)) 44px'}}>
        <span className="text-[10px] text-stone-500">{prescription.rowName} / alvo</span>
        {prescription.fields.map(f=><span key={f} className="text-[10px] text-stone-500 text-center leading-tight">{fieldLabel(prescription.metric,f)}</span>)}
        <span className="text-[10px] text-stone-500 text-center">Feito</span>
        {entries.map((entry,i)=><div key={i} className="contents">
          <div className="min-w-0 text-xs font-mono text-stone-700 dark:text-zinc-300 leading-tight"><strong>{prescription.rowName==='Série'?(i+1)+'ª':prescription.rowName+' '+(i+1)}</strong> <span className="text-stone-500 dark:text-zinc-400">{prescription.rows[i]?.target}</span>{prescription.rows[i]?.kind!=='work'&&<span className="block text-[10px] text-teal-700 dark:text-teal-300">{prescription.rows[i]?.kind==='warmup'?'Aquecimento':prescription.rows[i]?.kind==='failure'?'Até a falha':'Redução'}</span>}
            {prescription.rows[i]?.load&&<span className="block text-[10px] text-stone-500">Alvo: {prescription.rows[i].load}</span>}
            {prescription.timed&&prescription.rows[i]?.recoverySeconds>0&&<span className="block text-[10px] text-stone-500">Rec.: {durationLabel(prescription.rows[i].recoverySeconds)}</span>}
            {previous&&<span className="block mt-1 text-[10px] font-sans text-teal-800 dark:text-teal-300 break-words" aria-label={(i+1)+'ª série anterior: '+formatPreviousPrescription(previous,i,exercise)}>Últ.: {formatPreviousPrescription(previous,i,exercise)}</span>}
          </div>
          {prescription.fields.map(f=><input key={f} aria-label={exercise.name+', '+(i+1)+'ª série, '+(f==='loadKg'?'carga em kg':f==='actualReps'?'repetições realizadas':f==='durationSeconds'?'tempo em segundos':f==='speedKmh'?'velocidade em km/h':f==='actualRounds'?'voltas realizadas':'distância em km')} inputMode={METRIC_FIELDS[f].decimal?'decimal':'numeric'} type="text" value={entry[f]??''} onChange={e=>onSetChange(i,{[f]:METRIC_FIELDS[f].decimal?normalizeLoad(e.target.value):normalizeCount(e.target.value)})} placeholder={METRIC_FIELDS[f].placeholder} className={inputClass+' px-0.5'}/>)}
          <button type="button" onClick={()=>onToggleSet(i)} aria-label={exercise.name+', '+(i+1)+'ª série '+(entry.completed?'concluída':'pendente')} aria-pressed={entry.completed} className={'h-11 w-11 rounded-xl flex justify-center items-center border '+(entry.completed?'bg-teal-700 text-white border-teal-700':'border-stone-200 dark:border-zinc-700 bg-stone-100 dark:bg-zinc-900 text-stone-600')}>{entry.completed?<Check size={18}/>:<span className="text-xs">{i+1}</span>}</button>
        </div>)}
      </div>
    </>}
    </div>
    {!previous && <p className="text-[11px] text-stone-500 dark:text-zinc-400">Sem treino anterior deste exercício. Registre suas séries para comparar na próxima vez.</p>}
    {<>
      <button type="button" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} className="text-[11px] text-teal-700 dark:text-teal-400 font-semibold inline-flex items-center gap-1">{expanded?<ChevronUp size={13}/>:<ChevronDown size={13}/>} {expanded?'Ocultar':'Detalhar'} {prescription.rowName.toLowerCase()}s (RPE, observações{segmentsVisible?', etapas':''})</button>
      {expanded && <div className="space-y-2 border-t border-stone-200 dark:border-zinc-800 pt-3">
        {entries.map((entry,i)=><div key={i} className="rounded-xl border border-stone-200 dark:border-zinc-700 p-2.5 space-y-2">
          <span className="text-xs font-semibold">{i+1}ª série · {prescription.rows[i]?.target} previsto</span>
          <div className="flex gap-2 items-end">
            <label className="text-[11px] text-stone-600 dark:text-zinc-400 w-20">RPE (0–10)<input className={inputClass} type="number" min="0" max="10" step="0.5" value={entry.rpe??''} onChange={e=>onSetChange(i,{rpe:e.target.value})} /></label>
            <label className="text-[11px] text-stone-600 dark:text-zinc-400 flex-1">Anotação<input className={inputClass+' text-left'} value={entry.notes??''} maxLength={160} onChange={e=>onSetChange(i,{notes:e.target.value})} placeholder="Ex.: execução boa" /></label>
          </div>
          <label className="text-[11px] text-stone-600 dark:text-zinc-400 block">RIR (repetições em reserva)<input className={inputClass} inputMode="numeric" value={entry.rir??""} onChange={e=>onSetChange(i,{rir:normalizeCount(e.target.value)})}/></label>
          {prescription.sideMode==="per-side"&&<div className="space-y-2">{(["left","right"] as const).map(side=><div key={side}><p className="text-xs font-medium">{side==="left"?"Esquerdo":"Direito"}</p><div className="grid grid-cols-3 gap-1.5">{(["loadKg","actualReps","durationSeconds"] as const).filter(f=>prescription.fields.includes(f)).map(f=><input key={f} aria-label={(side==="left"?"Esquerdo":"Direito")+" "+fieldLabel(prescription.metric,f)+" série "+(i+1)} className={inputClass} placeholder={METRIC_FIELDS[f].placeholder} inputMode={METRIC_FIELDS[f].decimal?"decimal":"numeric"} value={entry.sideEntries?.[side]?.[f]??""} onChange={e=>onSetChange(i,{sideEntries:{...entry.sideEntries,[side]:{loadKg:"",actualReps:"",...entry.sideEntries?.[side],[f]:METRIC_FIELDS[f].decimal?normalizeLoad(e.target.value):normalizeCount(e.target.value)}}})}/>)}</div></div>)}</div>}
          {(segmentsVisible || (entry.segments?.length??0)>0) && <>
            <div className="space-y-1.5">{entry.segments?.map((seg,j)=><div key={j} className="grid grid-cols-[1fr_1fr_32px] gap-1.5 items-center"><span className="col-span-3 text-[11px] text-stone-500">Etapa {j+1}{prescription.stageTargets[j]?" · "+prescription.stageTargets[j]:""}</span><input className={inputClass} aria-label={`Etapa ${j+1}, carga da ${i+1}ª série`} placeholder="kg" value={seg.loadKg} onChange={e=>onSetChange(i,{segments:entry.segments?.map((s,k)=>k===j?{...s,loadKg:normalizeLoad(e.target.value)}:s)})}/><input className={inputClass} aria-label={`Etapa ${j+1}, repetições da ${i+1}ª série`} placeholder="reps" value={seg.actualReps} onChange={e=>onSetChange(i,{segments:entry.segments?.map((s,k)=>k===j?{...s,actualReps:normalizeCount(e.target.value)}:s)})}/><button type="button" aria-label={`Remover etapa ${j+1}`} onClick={()=>onSetChange(i,{segments:entry.segments?.filter((_,k)=>j!==k)})} className="h-9 flex justify-center items-center text-stone-500"><X size={14}/></button><input className={inputClass} aria-label={"Tempo da etapa "+(j+1)} placeholder="tempo (s)" inputMode="numeric" value={seg.durationSeconds??""} onChange={e=>onSetChange(i,{segments:entry.segments?.map((s,k)=>k===j?{...s,durationSeconds:normalizeCount(e.target.value)}:s)})}/><input className={inputClass} aria-label={"Micropausa da etapa "+(j+1)} placeholder="pausa (s)" inputMode="numeric" value={seg.restSeconds??""} onChange={e=>onSetChange(i,{segments:entry.segments?.map((s,k)=>k===j?{...s,restSeconds:normalizeCount(e.target.value)}:s)})}/></div>)}</div>
            {prescription.stageTargets.length>0&&!entry.segments?.length&&<button type="button" className="text-xs font-medium text-teal-700 dark:text-teal-300" onClick={()=>onSetChange(i,{segments:prescription.stageTargets.map(()=>({loadKg:"",actualReps:""}))})}>Preparar {prescription.stageTargets.length} etapas prescritas</button>}
            <button type="button" disabled={(entry.segments?.length??0)>=30} onClick={()=>onSetChange(i,{segments:[...(entry.segments??[]),{loadKg:'',actualReps:''}]})} className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400"><Plus size={14}/> Adicionar etapa (redução, miniblocos)</button>
          </>}
        </div>)}
      </div>}
    </>}
  </div>;
}