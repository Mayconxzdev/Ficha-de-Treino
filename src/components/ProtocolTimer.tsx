import {useEffect,useMemo,useRef,useState} from 'react';
import {Play,Pause,RotateCcw,Timer} from 'lucide-react';
import type {WorkoutExercise} from '../types/workout';
import {getPrescription,durationLabel} from '../utils/trainingPrescription';
import {intervalPosition,intervalSchedule} from '../utils/intervalSchedule';
import {formatRestTime} from '../utils/workoutLogic';

export function ProtocolTimer({exercise}:{exercise:WorkoutExercise}){
 const p=getPrescription(exercise),phases=useMemo(()=>intervalSchedule(exercise),[exercise]);
 const total=phases.reduce((sum,x)=>sum+x.seconds,0);
 const [elapsed,setElapsed]=useState(0),[running,setRunning]=useState(false),[started,setStarted]=useState(false);
 const anchor=useRef(0),base=useRef(0),id=useRef(crypto.randomUUID());
 const signature=phases.map(s=>s.kind+':'+s.seconds).join('|');
 useEffect(()=>{setElapsed(0);setRunning(false);setStarted(false);base.current=0;},[exercise.id,signature]);
 useEffect(()=>{
  const stop=(event:Event)=>{if((event as CustomEvent<string>).detail!==id.current){setRunning(false);setStarted(false);base.current=0;setElapsed(0);}};
  window.addEventListener('tf-protocol-start',stop);window.addEventListener('tf-rest-start',stop);return()=>{window.removeEventListener('tf-protocol-start',stop);window.removeEventListener('tf-rest-start',stop);};
 },[]);
 useEffect(()=>{
  if(!running)return;
  const tick=()=>{const next=Math.min(total,base.current+Math.max(0,Math.floor((Date.now()-anchor.current)/1000)));setElapsed(next);if(next>=total){base.current=total;setRunning(false);}};
  const handle=window.setInterval(tick,250);
  document.addEventListener('visibilitychange',tick);tick();
  return()=>{clearInterval(handle);document.removeEventListener('visibilitychange',tick);};
 },[running,total]);
 if(!phases.length)return null;
 const pos=intervalPosition(phases,elapsed),phase=phases[pos.index],done=!phase;
 const start=()=>{window.dispatchEvent(new CustomEvent('tf-protocol-start',{detail:id.current}));base.current=done?0:elapsed;anchor.current=Date.now();setElapsed(base.current);setStarted(true);setRunning(true);};
 const pause=()=>{base.current=Math.min(total,base.current+Math.max(0,Math.floor((Date.now()-anchor.current)/1000)));setElapsed(base.current);setRunning(false);};
 const reset=()=>{setRunning(false);setStarted(false);setElapsed(0);base.current=0;};
 return <div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3 space-y-2" aria-label="Cronômetro de intervalos">
  <div className="flex justify-between items-center gap-2"><span className="text-xs font-semibold inline-flex items-center gap-1"><Timer size={14}/> {p.protocol==='tabata'?'Tabata':p.protocol==='hiit'?'HIIT':p.protocol==='emom'?'EMOM':p.protocol==='amrap'?'AMRAP':'Intervalos'}</span><span className="text-[11px] text-stone-500">{durationLabel(total)} planejados</span></div>
  {started?<div className="flex justify-between items-center"><div><p className="text-xs font-medium" role="status">{done?'Cronômetro concluído':p.rowName+' '+(phase.round+1)+' de '+p.rows.length+' · '+(phase.kind==='work'?'Execução':'Recuperação')}</p><p className="font-mono text-3xl font-semibold tabular-nums" aria-label="Tempo restante">{formatRestTime(pos.remaining)}</p></div><div className="flex gap-2"><button type="button" onClick={running?pause:start} className="h-11 px-3 rounded-lg border text-xs inline-flex items-center gap-1">{running?<Pause size={15}/>:<Play size={15}/>} {running?'Pausar':done?'Repetir':'Continuar'}</button><button type="button" onClick={reset} aria-label="Reiniciar cronômetro de intervalos" className="h-11 w-11 rounded-lg border grid place-items-center"><RotateCcw size={16}/></button></div></div>:<button type="button" onClick={start} className="w-full min-h-11 rounded-lg bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 text-sm font-semibold inline-flex items-center justify-center gap-2"><Play size={15}/> Iniciar {p.protocol==='tabata'?'Tabata':p.protocol==='hiit'?'HIIT':'cronômetro'}</button>}
  <p className="text-[11px] text-stone-500 dark:text-zinc-400">O relógio alterna os blocos; marque apenas as rodadas que realmente realizou. Mantenha esta tela aberta para acompanhar as fases.</p>
 </div>;
}
