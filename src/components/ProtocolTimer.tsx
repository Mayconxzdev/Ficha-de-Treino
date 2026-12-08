import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,Pause,Play,RotateCcw,SkipForward,Timer} from 'lucide-react';
import type {WorkoutExercise} from '../types/workout';
import {getPrescription,durationLabel} from '../utils/trainingPrescription';
import {intervalPosition,intervalSchedule} from '../utils/intervalSchedule';
import {formatRestTime} from '../utils/workoutLogic';

interface ProtocolTimerProps {
  exercise: WorkoutExercise;
  completedRounds?: boolean[];
  onCompleteRound?: (roundIndex: number) => void;
}

export function ProtocolTimer({exercise,completedRounds,onCompleteRound}:ProtocolTimerProps){
  const p=getPrescription(exercise),phases=useMemo(()=>intervalSchedule(exercise),[exercise]);
  const total=phases.reduce((sum,x)=>sum+x.seconds,0);
  const [elapsed,setElapsed]=useState(0),[running,setRunning]=useState(false),[started,setStarted]=useState(false);
  const anchor=useRef(0),base=useRef(0),id=useRef(crypto.randomUUID());
  const signature=phases.map(s=>s.kind+':'+s.seconds).join('|');
  useEffect(()=>{setElapsed(0);setRunning(false);setStarted(false);base.current=0;},[exercise.id,signature]);
  useEffect(()=>{
    const stop=(event:Event)=>{if((event as CustomEvent<string>).detail!==id.current){setRunning(false);setStarted(false);base.current=0;setElapsed(0);}};
    window.addEventListener('tf-protocol-start',stop);window.addEventListener('tf-rest-start',stop);
    return()=>{window.removeEventListener('tf-protocol-start',stop);window.removeEventListener('tf-rest-start',stop);};
  },[]);
  useEffect(()=>{
    if(!running)return;
    const tick=()=>{
      const next=Math.min(total,base.current+Math.max(0,Math.floor((Date.now()-anchor.current)/1000)));
      setElapsed(next);
      if(next>=total){base.current=total;setRunning(false);}
    };
    const handle=window.setInterval(tick,250);
    document.addEventListener('visibilitychange',tick);tick();
    return()=>{clearInterval(handle);document.removeEventListener('visibilitychange',tick);};
  },[running,total]);

  if(!phases.length)return null;

  const pos=intervalPosition(phases,elapsed),phase=phases[pos.index],done=!phase;
  const phaseStart=phases.slice(0,pos.index).reduce((s,x)=>s+x.seconds,0);
  const phaseEnd=phase?phaseStart+phase.seconds:total;
  const protocolTitle=p.protocol==='tabata'?'Tabata':p.protocol==='hiit'?'HIIT':p.protocol==='emom'?'EMOM':p.protocol==='amrap'?'AMRAP':'Intervalado';

  const workTimes=[...new Set(p.rows.map(r=>r.workSeconds).filter((v):v is number=>v!==undefined))];
  const recTimes=[...new Set(p.rows.map(r=>r.recoverySeconds).filter(v=>v>0))];
  const summaryParts=[
    `${p.rows.length} ${p.rowName.toLowerCase()}${p.rows.length>1?'s':''}`,
    workTimes.length===1?`${durationLabel(workTimes[0])} esforço`:undefined,
    recTimes.length===1?`${durationLabel(recTimes[0])} rec.`:undefined,
  ].filter(Boolean).join(' · ');

  const start=()=>{
    window.dispatchEvent(new CustomEvent('tf-protocol-start',{detail:id.current}));
    base.current=done?0:elapsed;anchor.current=Date.now();setElapsed(base.current);setStarted(true);setRunning(true);
  };
  const pause=()=>{
    base.current=Math.min(total,base.current+Math.max(0,Math.floor((Date.now()-anchor.current)/1000)));
    setElapsed(base.current);setRunning(false);
  };
  const skipPhase=()=>{
    const nextElapsed=Math.min(total,phaseEnd);
    base.current=nextElapsed;anchor.current=Date.now();setElapsed(nextElapsed);
    if(nextElapsed>=total)setRunning(false);
  };
  const reset=()=>{setRunning(false);setStarted(false);setElapsed(0);base.current=0;};

  const isWork=phase?.kind==='work';
  const currentRoundDone=phase?Boolean(completedRounds?.[phase.round]):false;

  return <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-900/50 p-3.5 space-y-3" aria-label="Cronômetro de intervalos">
    <div className="flex flex-wrap justify-between items-center gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 px-2 py-0.5 text-[11px] font-semibold">
          <Timer size={13}/> {protocolTitle}
        </span>
        <span className="text-xs font-medium text-stone-700 dark:text-zinc-200 truncate">{summaryParts}</span>
      </div>
      <span className="text-[11px] text-stone-500 dark:text-zinc-400 tabular-nums">{durationLabel(total)} total</span>
    </div>

    {started?(
      <div className="space-y-3">
        <div className={`rounded-xl px-3.5 py-3 border ${done?'border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30':isWork?'border-teal-300 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/25':'border-amber-300/80 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/20'}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-xs font-semibold ${done||isWork?'text-teal-800 dark:text-teal-300':'text-amber-800 dark:text-amber-300'}`} role="status">
                {done?'Cronômetro concluído':`${p.rowName} ${phase.round+1} de ${p.rows.length} · ${isWork?'Esforço':'Recuperação'}`}
              </p>
              <p className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight text-stone-900 dark:text-zinc-100 mt-0.5" aria-label="Tempo restante">
                {formatRestTime(pos.remaining)}
              </p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button type="button" onClick={running?pause:start} className="min-h-11 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-stone-100 dark:hover:bg-zinc-800">
                {running?<Pause size={15}/>:<Play size={15}/>}
                <span>{running?'Pausar':done?'Repetir':'Continuar'}</span>
              </button>
              {!done&&<button type="button" onClick={skipPhase} aria-label="Pular etapa atual" title="Pular etapa" className="min-h-11 min-w-11 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 grid place-items-center hover:bg-stone-100 dark:hover:bg-zinc-800">
                <SkipForward size={15}/>
              </button>}
              <button type="button" onClick={reset} aria-label="Reiniciar cronômetro de intervalos" title="Reiniciar" className="min-h-11 min-w-11 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 grid place-items-center hover:bg-stone-100 dark:hover:bg-zinc-800">
                <RotateCcw size={15}/>
              </button>
            </div>
          </div>
          <div className="mt-2.5 grid gap-1" style={{gridTemplateColumns:`repeat(${phases.length}, minmax(0, 1fr))`}} aria-hidden="true">
            {phases.map((item,idx)=>{
              const filled=done||idx<pos.index?100:idx===pos.index?Math.min(100,Math.round(((item.seconds-pos.remaining)/Math.max(1,item.seconds))*100)):0;
              return <div key={idx} className="h-1.5 rounded-full bg-stone-200/90 dark:bg-zinc-800 overflow-hidden">
                <div className={`h-full transition-[width] duration-200 ${item.kind==='work'?'bg-teal-600 dark:bg-teal-400':'bg-amber-500 dark:bg-amber-400'}`} style={{width:`${filled}%`}}/>
              </div>;
            })}
          </div>
        </div>
        {!done&&onCompleteRound&&!currentRoundDone&&<button type="button" onClick={()=>onCompleteRound(phase.round)} className="w-full min-h-11 rounded-xl border border-teal-600/40 dark:border-teal-500/40 bg-white dark:bg-zinc-900 text-teal-800 dark:text-teal-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-teal-50 dark:hover:bg-teal-950/30">
          <Check size={15}/> Marcar {p.rowName.toLowerCase()} {phase.round+1} como feito
        </button>}
      </div>
    ):(
      <button type="button" onClick={start} className="w-full min-h-11 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors">
        <Play size={15}/> Iniciar {p.protocol==='tabata'?'Tabata':p.protocol==='hiit'?'HIIT':'cronômetro'}
      </button>
    )}
    <p className="text-[11px] text-stone-500 dark:text-zinc-400">O cronômetro guia o tempo; marque os blocos conforme concluir.</p>
  </div>;
}
