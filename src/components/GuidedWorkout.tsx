import {useEffect,useMemo,useRef,useState} from 'react';
import {Play,Pause,X} from 'lucide-react';
import type {WorkoutSplit,WorkoutExercise,ProgressMap,SetEntry} from '../types/workout';
import type {LoggedExercise} from '../types/diary';
import {compileWorkoutFlow,nextPendingStep,stepEntry,type FlowWork} from '../utils/workoutFlow';
import {conditionLabel,STAGE_PURPOSE} from '../utils/trainingStructure';
import {readField,fieldPatch,segmentPatch,fieldCaption,goalText,previousFieldValue,resolveStages} from '../utils/exerciseMetrics';
import {stageEntry,updateStageEntry,stageCompletionPatch} from '../utils/stageProgress';
import {getPrescription} from '../utils/trainingPrescription';
import {formatRestTime,updateSetProgress} from '../utils/workoutLogic';
import {metricInputClass} from './metricStyles';
interface Props{split:WorkoutSplit;progress:ProgressMap;onChange:(ex:WorkoutExercise,i:number,patch:Partial<SetEntry>)=>void;previous:(ex:WorkoutExercise)=>LoggedExercise|null;onClose:()=>void;}
export function GuidedWorkout({split,progress,onChange,previous,onClose}:Props){
 const steps=useMemo(()=>compileWorkoutFlow(split),[split]);
 const [index,setIndex]=useState(()=>nextPendingStep(steps,progress)),[elapsed,setElapsed]=useState(0),[running,setRunning]=useState(false);
 const base=useRef(0),anchor=useRef(0);
 const step=steps[index],seconds=step?.kind==='rest'?step.seconds:step?.end.type==='time'?step.end.seconds:undefined;
 const stepId=step?.id;
 const advance=(start:number,next=progress,rest=true)=>{setIndex(nextPendingStep(steps,next,start,rest));};
 useEffect(()=>{setElapsed(0);base.current=0;anchor.current=Date.now();setRunning(step?.kind==='rest');},[stepId]); // step identity is the timer boundary
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[onClose]);
 useEffect(()=>{
  if(!running||seconds===undefined)return;
  const tick=()=>{const n=Math.min(seconds,base.current+Math.max(0,Math.floor((Date.now()-anchor.current)/1000)));setElapsed(n);
   if(n>=seconds){base.current=n;setRunning(false);if(step?.kind==='rest')setIndex(i=>nextPendingStep(steps,progress,i+1));}
  };
  const h=window.setInterval(tick,200);document.addEventListener('visibilitychange',tick);tick();
  return()=>{window.clearInterval(h);document.removeEventListener('visibilitychange',tick);};
 },[running,seconds,stepId,steps,progress,step?.kind]);
 const clock=()=>{if(running){base.current=Math.min(seconds??Infinity,base.current+Math.max(0,Math.floor((Date.now()-anchor.current)/1000)));setElapsed(base.current);setRunning(false);}else{if(seconds!==undefined&&elapsed>=seconds){base.current=0;setElapsed(0);}anchor.current=Date.now();setRunning(true);}};
 function record(work:FlowWork){
  const entry=stepEntry(work,progress),stages=resolveStages(work.exercise,work.setIndex);
  let patch:Partial<SetEntry>;
  if(work.stage){
   const recordParent=work.exercise.prescription?.targets?.[work.setIndex]?.recordParent??work.exercise.prescription?.recordParent;
   patch=stageCompletionPatch(entry,work.stage,stages,true,recordParent);
  }else patch={completed:true};
  onChange(work.exercise,work.setIndex,patch);
  advance(index+1,updateSetProgress(progress,work.exercise,work.setIndex,patch));
 }
 const entry=step?.kind==='work'?stepEntry(step,progress):undefined;
 return <div role="dialog" aria-modal="true" aria-label="Treino guiado" className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 sm:p-4">
  <section className="bg-white dark:bg-[#171719] w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
   <header className="p-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between"><div><h2 className="font-bold text-sm">Treino guiado</h2><p className="text-xs text-stone-500">{split.code} · {Math.min(index+1,steps.length)} de {steps.length} passos</p></div><button type="button" aria-label="Sair do treino guiado" className="h-11 w-11 grid place-items-center" onClick={onClose}><X size={20}/></button></header>
   <div className="overflow-y-auto p-4 space-y-4">
    {!step?<div className="space-y-2"><h3 className="text-xl font-bold">Sequência concluída</h3><p className="text-sm text-stone-500">Os registros foram mantidos na ficha. Volte e finalize o treino para guardar a sessão no histórico.</p></div>:<>
    <div><h3 className="text-xl font-bold">{step.name}</h3>{step.kind==='work'&&<><p className="text-xs text-stone-500">{step.exercise.name} · {getPrescription(step.exercise).rowName} {step.setIndex+1}{step.stage?' · '+STAGE_PURPOSE[step.stage.purpose]:''}{step.group?' · Grupo '+step.group:''}</p><p className="mt-2 text-sm">{conditionLabel(step.end,step.exercise.prescription?.customFields)}</p>{step.stage?.note&&<p className="text-sm text-stone-500">{step.stage.note}</p>}{step.exercise.notes&&<p className="text-xs text-stone-500">{step.exercise.notes}</p>}</>}</div>
    {seconds!==undefined&&<div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 text-center space-y-2"><p className="text-4xl font-mono tabular-nums" aria-label="Tempo restante guiado">{formatRestTime(Math.max(0,seconds-elapsed))}</p><button type="button" onClick={clock} className="min-h-11 rounded-lg border border-neutral-300 dark:border-[#303030] px-4 inline-flex items-center gap-2 text-sm">{running?<Pause size={16}/>:<Play size={16}/>} {running?'Pausar':elapsed>=seconds?'Reiniciar':elapsed?'Continuar':'Iniciar'}</button>{elapsed>=seconds&&step.kind==='work'&&<p className="text-xs font-medium text-neutral-900 dark:text-neutral-100">Tempo planejado concluído. Confirme o que foi realizado.</p>}</div>}
    {step.kind==='work'&&entry&&<div className="grid grid-cols-2 gap-2">{step.fields.map(f=>{const value=step.stage?readField(stageEntry(entry,step.stage),f):readField(entry,f),goal=goalText(f);const prior=step.stage?'':previousFieldValue(previous(step.exercise),step.setIndex,f);
     const change=(raw:string)=>onChange(step.exercise,step.setIndex,step.stage?{segments:updateStageEntry(entry,step.stage,segmentPatch(stageEntry(entry,step.stage),f,raw))}:fieldPatch(entry,f,raw));
     return <label key={f.id} className="min-w-0 text-xs text-neutral-500">{fieldCaption(f)}{f.optional?' · opcional':''}{goal&&<span className="block font-medium text-neutral-900 dark:text-neutral-100">Alvo: {goal}</span>}{prior&&<span className="block">Último: {prior} {f.unit}</span>}<input aria-label={'Guiado, '+fieldCaption(f)} className={metricInputClass} value={value} inputMode={f.kind==='text'?'text':f.kind==='integer'?'numeric':'decimal'} placeholder={f.unit||f.label} onChange={e=>change(e.target.value)}/>{f.id==='durationSeconds'&&seconds!==undefined&&elapsed>0&&<button type="button" className="text-xs font-medium text-neutral-900 dark:text-neutral-100 underline min-h-10" onClick={()=>change(String(elapsed))}>Usar tempo do relógio</button>}</label>;
    })}</div>}
    <p className="text-[11px] text-neutral-500">O relógio não comprova a execução. Confirme cada resultado. Mantenha a tela aberta para acompanhar.</p>
    </>}
   </div>
   <footer className="border-t border-neutral-200 dark:border-[#303030] p-3 flex gap-2"><button type="button" className="min-h-11 border border-neutral-300 dark:border-[#303030] rounded-xl px-4 text-xs" onClick={onClose}>Voltar à ficha</button>{step?.kind==='work'?<button type="button" className="flex-1 min-h-11 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-medium text-sm" onClick={()=>record(step)}>Confirmar execução</button>:step?.kind==='rest'?<button type="button" className="flex-1 min-h-11 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-medium text-sm" onClick={()=>advance(index+1,progress,false)}>Encerrar recuperação</button>:null}</footer>
  </section>
 </div>;
}
