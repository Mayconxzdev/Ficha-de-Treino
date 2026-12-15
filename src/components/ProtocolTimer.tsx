import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,Pause,Play,RotateCcw,SkipForward,Timer} from 'lucide-react';
import type {WorkoutExercise} from '../types/workout';
import {getPrescription,durationLabel} from '../utils/trainingPrescription';
import {intervalPosition,intervalSchedule} from '../utils/intervalSchedule';
import {formatRestTime} from '../utils/workoutLogic';
import {playTimerTone,triggerHaptic,unlockAudio} from '../pwa/gymRuntime';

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
  const prevPhaseIdx=useRef<number|null>(null);
  const prevRemain=useRef<number|null>(null);
  useEffect(()=>{
    if(!running){prevPhaseIdx.current=pos.index;prevRemain.current=pos.remaining;return;}
    if(prevPhaseIdx.current!==null&&prevPhaseIdx.current!==pos.index){
      if(done){playTimerTone('rest_end');triggerHaptic('done');}
      else if(phase?.kind==='work'){playTimerTone('work_start');triggerHaptic('phase');}
      else{playTimerTone('recovery_start');triggerHaptic('phase');}
    }else if(prevRemain.current!==pos.remaining&&pos.remaining>=1&&pos.remaining<=3){
      playTimerTone('tick');
    }
    prevPhaseIdx.current=pos.index;prevRemain.current=pos.remaining;
  },[running,pos.index,pos.remaining,done,phase?.kind]);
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
    unlockAudio();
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

  return <div className="rounded-xl border border-neutral-200 dark:border-[#303030] bg-neutral-50 dark:bg-[#202020] p-3.5 space-y-3" aria-label="Cronômetro de intervalos">
    <div className="flex flex-wrap justify-between items-center gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950 px-2 py-0.5 text-[11px] font-semibold">
          <Timer size={13}/> {protocolTitle}
        </span>
        <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200 truncate">{summaryParts}</span>
      </div>
      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">{durationLabel(total)} total</span>
    </div>

    {started?(
      <div className="space-y-3">
        <div className={`rounded-xl px-3.5 py-3 border ${done?'border-neutral-900 dark:border-neutral-100 bg-white dark:bg-[#171717]':isWork?'border-neutral-900 dark:border-neutral-200 bg-white dark:bg-[#171717]':'border-neutral-300 dark:border-[#303030] bg-neutral-100 dark:bg-[#1A1A1A]'}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-xs font-semibold ${done||isWork?'text-neutral-900 dark:text-neutral-100':'text-neutral-600 dark:text-neutral-300'}`} role="status">
                {done?'Cronômetro concluído':`${p.rowName} ${phase.round+1} de ${p.rows.length} · ${isWork?'Esforço':'Recuperação'}`}
              </p>
              <p className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight text-neutral-900 dark:text-neutral-50 mt-0.5" aria-label="Tempo restante">
                {formatRestTime(pos.remaining)}
              </p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button type="button" onClick={running?pause:start} className="min-h-11 px-3 rounded-xl border border-neutral-300 dark:border-[#303030] bg-white dark:bg-[#202020] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-[#2A2A2A]">
                {running?<Pause size={15}/>:<Play size={15}/>}
                <span>{running?'Pausar':done?'Repetir':'Continuar'}</span>
              </button>
              {!done&&<button type="button" onClick={skipPhase} aria-label="Pular etapa atual" title="Pular etapa" className="min-h-11 min-w-11 rounded-xl border border-neutral-300 dark:border-[#303030] bg-white dark:bg-[#202020] grid place-items-center hover:bg-neutral-100 dark:hover:bg-[#2A2A2A]">
                <SkipForward size={15}/>
              </button>}
              <button type="button" onClick={reset} aria-label="Reiniciar cronômetro de intervalos" title="Reiniciar" className="min-h-11 min-w-11 rounded-xl border border-neutral-300 dark:border-[#303030] bg-white dark:bg-[#202020] grid place-items-center hover:bg-neutral-100 dark:hover:bg-[#2A2A2A]">
                <RotateCcw size={15}/>
              </button>
            </div>
          </div>
          <div className="mt-2.5 grid gap-1" style={{gridTemplateColumns:`repeat(${phases.length}, minmax(0, 1fr))`}} aria-hidden="true">
            {phases.map((item,idx)=>{
              const filled=done||idx<pos.index?100:idx===pos.index?Math.min(100,Math.round(((item.seconds-pos.remaining)/Math.max(1,item.seconds))*100)):0;
              return <div key={idx} className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                <div className={`h-full transition-[width] duration-200 ${item.kind==='work'?'bg-neutral-900 dark:bg-neutral-100':'bg-neutral-400 dark:bg-neutral-500'}`} style={{width:`${filled}%`}}/>
              </div>;
            })}
          </div>
        </div>
        {!done&&onCompleteRound&&!currentRoundDone&&<button type="button" onClick={()=>onCompleteRound(phase.round)} className="w-full min-h-11 rounded-xl border border-neutral-900 dark:border-neutral-200 bg-white dark:bg-[#171717] text-neutral-900 dark:text-neutral-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-[#262626]">
          <Check size={15}/> Marcar {p.rowName.toLowerCase()} {phase.round+1} como feito
        </button>}
      </div>
    ):(
      <button type="button" onClick={start} className="w-full min-h-11 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors">
        <Play size={15}/> Iniciar {p.protocol==='tabata'?'Tabata':p.protocol==='hiit'?'HIIT':'cronômetro'}
      </button>
    )}
    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">O cronômetro guia o tempo; marque os blocos conforme concluir.</p>
  </div>;
}
