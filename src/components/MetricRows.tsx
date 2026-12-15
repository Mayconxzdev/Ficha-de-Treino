import {allStagesDone} from '../utils/stageProgress';
import {useMemo} from 'react';
import {StructuredStageLog} from './StructuredStageLog';
import {conditionLabel} from '../utils/trainingStructure';
import {Check} from 'lucide-react';
import type {SetEntry,WorkoutExercise} from '../types/workout';
import type {LoggedExercise} from '../types/diary';
import {getPrescription,durationLabel} from '../utils/trainingPrescription';
import {resolveFields,resolveStages,readField,fieldPatch,fieldAria,fieldCaption,previousSummary,previousFieldValue,goalText,type ResolvedField} from '../utils/exerciseMetrics';
import {goalStatus} from '../utils/metricDefinitions';
import {metricInputClass} from './metricStyles';
interface Props { exercise:WorkoutExercise; entries:SetEntry[]; previous?:LoggedExercise|null; showLoads?:boolean; onSetChange?:(i:number,patch:Partial<SetEntry>)=>void; onToggleSet?:(i:number)=>void; }
export function MetricRows({exercise,entries,previous,showLoads=true,onSetChange,onToggleSet}:Props){
 const p=useMemo(()=>getPrescription(exercise),[exercise]);
 const stages=useMemo(()=>Array.from({length:exercise.sets},(_,i)=>resolveStages(exercise,i)),[exercise]);
 const rowFields=useMemo(()=>Array.from({length:exercise.sets},(_,i)=>stages[i].length&&!(exercise.prescription?.targets?.[i]?.recordParent??exercise.prescription?.recordParent)?[]:resolveFields(exercise,i)),[exercise,stages]);
 const compact=stages.every(s=>!s.length)&&rowFields.every(f=>f.length<=2&&f.every((v,j)=>v.id===rowFields[0]?.[j]?.id)&&f.length===rowFields[0]?.length)&&rowFields.every(f=>f.every(v=>v.kind!=='text'));
 const rowLabel=(i:number)=>p.rowName==='Série'?(i+1)+'ª':p.rowName+' '+(i+1);
 const target=(i:number)=><div className="min-w-0 text-xs leading-tight text-neutral-700 dark:text-neutral-300">
  <strong>{p.rows[i]?.label||rowLabel(i)}</strong> <span className="text-neutral-500 dark:text-neutral-400">{p.rows[i]?.target}</span>
  {exercise.prescription?.endCondition||exercise.prescription?.targets?.[i]?.endCondition?<span className="block text-[10px] text-neutral-500 dark:text-neutral-400">{conditionLabel(p.rows[i]?.endCondition,exercise.prescription?.customFields)}</span>:null}
  {p.rows[i]?.kind!=='work'&&<span className="block text-[10px] font-semibold text-neutral-900 dark:text-neutral-100">{p.rows[i]?.kind==='warmup'?'Aquecimento':p.rows[i]?.kind==='failure'?'Até a falha':'Redução'}</span>}
  {p.rows[i]?.load&&!rowFields[i].some(f=>f.id==='loadKg'&&f.goal)&&<span className="block text-[10px] text-neutral-500 dark:text-neutral-400">Alvo: {p.rows[i].load}</span>}
  {p.timed&&p.rows[i]?.recoverySeconds>0&&<span className="block text-[10px] text-neutral-500 dark:text-neutral-400">Rec.: {durationLabel(p.rows[i].recoverySeconds)}</span>}
  {showLoads&&previous&&<span className="block mt-1 text-[10px] font-medium text-neutral-700 dark:text-neutral-300 break-words" aria-label={(i+1)+'ª série anterior: '+previousSummary(previous,i,exercise)}>Últ.: {previousSummary(previous,i,exercise)}</span>}
 </div>;
 const check=(entry:SetEntry,i:number)=>onToggleSet?<button type="button" onClick={()=>onToggleSet(i)} disabled={!entry.completed&&!allStagesDone(entry,stages[i])} title={!entry.completed&&!allStagesDone(entry,stages[i])?"Confirme as etapas da série primeiro":undefined} aria-label={exercise.name+', '+(i+1)+'ª série '+(entry.completed?'concluída':'pendente')} aria-pressed={entry.completed} className={'h-11 w-11 shrink-0 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed flex justify-center items-center border '+(entry.completed?'bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-950 dark:border-neutral-100':'border-neutral-200 dark:border-[#303030] bg-neutral-100 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300')}>{entry.completed?<Check size={18}/>:<span aria-hidden="true" className="text-xs">{i+1}ª</span>}</button>:<span className="text-center text-xs">{showLoads&&entry.completed?'✓':'—'}</span>;
 const cell=(entry:SetEntry,i:number,f:ResolvedField,label:boolean)=>{
  const value=readField(entry,f),goal=goalText(f),status=showLoads?goalStatus(value,f.goal):undefined;
  const priorHint=showLoads&&value===''&&['loadKg','assistanceKg','band','resistanceLevel','durationSeconds'].includes(f.id)?previousFieldValue(previous,i,f):'';
  return <div key={f.id} className="min-w-0 space-y-0.5">
   {label&&<span className="block text-[10px] text-neutral-500 dark:text-neutral-400 leading-tight">{fieldCaption(f)}{f.optional?' · opcional':''}</span>}
   {goal&&<span className="block text-[10px] font-medium text-neutral-700 dark:text-neutral-300 break-words">Alvo: {goal}</span>}
   {onSetChange?<input aria-label={exercise.name+', '+(i+1)+'ª série, '+fieldAria(f)} inputMode={f.kind==='text'?'text':f.kind==='integer'?'numeric':'decimal'} type="text" value={value} maxLength={f.kind==='text'?160:16} onChange={e=>onSetChange(i,fieldPatch(entry,f,e.target.value))} placeholder={priorHint?'Ant. '+priorHint.replace('.',','):(f.unit||f.label)} className={metricInputClass+(f.kind==='text'?' text-left':'')}/>:<div className="rounded-lg bg-neutral-100 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] text-center p-2 text-xs break-words">{showLoads&&value!==''?value.replace('.',',')+(f.unit?' '+f.unit:''):'—'}</div>}
   {status&&<span className="block text-[10px] text-neutral-500 dark:text-neutral-400">{status==='within'?'Dentro da meta':'Fora da meta prescrita'}</span>}
  </div>;
 };
 return <div className="space-y-2" role="group" aria-label={'Registro de '+exercise.name}>
 {compact?<div className="grid gap-1.5 items-center" style={{gridTemplateColumns:'minmax(64px,1fr) '+(rowFields[0]?.length?'repeat('+rowFields[0].length+',minmax(0,1fr)) ':'')+'44px'}}>
 <span className="text-[10px] text-neutral-500 dark:text-neutral-400">{p.rowName} / alvo</span>
 {rowFields[0]?.map(f=><span key={f.id} className="text-[10px] text-neutral-500 dark:text-neutral-400 text-center">{fieldCaption(f)}</span>)}<span className="text-[10px] text-neutral-500 dark:text-neutral-400 text-center">{onToggleSet?'Feito':'Status'}</span>
 {entries.map((e,i)=><div key={i} className="contents">{target(i)}{rowFields[i].map(f=>cell(e,i,f,false))}{check(e,i)}</div>)}
 </div>:entries.map((e,i)=><div key={i} className="rounded-xl border border-neutral-200 dark:border-[#303030] p-2.5 space-y-2">
 <div className="flex items-center justify-between gap-2">{target(i)}{check(e,i)}</div>
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{rowFields[i].map(f=>cell(e,i,f,true))}</div>
 {stages[i].length>0&&<StructuredStageLog exercise={exercise} stages={stages[i]} entry={e} recordParent={exercise.prescription?.targets?.[i]?.recordParent??exercise.prescription?.recordParent??false} showLoads={showLoads} onChange={onSetChange?patch=>onSetChange(i,patch):undefined}/>}
 </div>)}
 </div>;
}
