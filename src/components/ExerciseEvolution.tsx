import {fieldNumber} from '../utils/metricDefinitions';
import {useMemo,useState} from 'react';
import {TrendingUp} from 'lucide-react';
import type {WorkoutSession} from '../types/diary';
import {MUSCLE_LABELS_PT} from '../types/workout';
import {buildExerciseHistory,summarizeExercisePerformance,summarizeWeeklyMuscleSets} from '../utils/exerciseEvolution';
const fmt=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
export function ExerciseEvolution({sessions}:{sessions:WorkoutSession[]}){
 const [opened,setOpened]=useState(false);
 const groups=useMemo(()=>opened?buildExerciseHistory(sessions):[],[opened,sessions]);
 const weeklyMuscles=useMemo(()=>opened?summarizeWeeklyMuscleSets(sessions):[],[opened,sessions]);
 const [key,setKey]=useState('');
 const [routine,setRoutine]=useState('');
 const [metricKey,setMetricKey]=useState('');
 const group=groups.find(g=>g.key===key)??groups[0];
 const options=group?[...new Map(group.points.map(p=>[p.splitId,p.splitLabel])).entries()]:[];
 const selectedRoutine=options.some(([id])=>id===routine)?routine:'';
 const points=group?.points.filter(p=>!selectedRoutine||p.splitId===selectedRoutine)??[];
 const performance=useMemo(()=>opened&&group?summarizeExercisePerformance(sessions,group.key,selectedRoutine||undefined):null,[opened,sessions,group,selectedRoutine]);
 const metricOptions=[...new Map(points.flatMap(p=>p.metrics.map(m=>[m.key,m] as const))).values()];
 const metric=metricOptions.find(m=>m.key===metricKey)??metricOptions[0];
 const metricPoints=metric?points.flatMap(p=>{const m=p.metrics.find(v=>v.key===metric.key);return m?[{point:p,metric:m}]:[];}):[];
 const numeric=metricPoints.flatMap(p=>{const n=fieldNumber(p.metric.value);return n===null?[]:[n];});
 const latest=metricPoints[0]?.metric;
 const minValue=numeric.length?Math.min(...numeric):0,maxValue=numeric.length?Math.max(...numeric):0;
 const stride=Math.max(1,Math.ceil(numeric.length/160)),chart=[...numeric].reverse().filter((_,i)=>i%stride===0||i===numeric.length-1);
 const [shown,setShown]=useState(60);
 const best=metric?.direction==='higher'&&numeric.length?maxValue:metric?.direction==='lower'&&numeric.length?minValue:null;
 const label=best!==null?(metric?.direction==='lower'?'Menor valor registrado':'Maior valor registrado'):'Último valor registrado';
 const display=(value:string,kind:string,unit:string)=>{const n=fieldNumber(value);return (kind!=='text'&&n!==null?fmt(n):value)+(unit?' '+unit:'');};
 const summary=metric?.aggregate==='sum'?'Soma na sessão':metric?.aggregate==='max'?'Máximo por sessão':metric?.aggregate==='min'?'Mínimo por sessão':'Último valor da sessão';
 return <details onToggle={e=>setOpened(e.currentTarget.open)} className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3">
  <summary className="cursor-pointer text-sm font-semibold inline-flex items-center gap-2"><TrendingUp size={16}/> Evolução por exercício</summary>
  {opened&&<div className="mt-3 space-y-3">
   {weeklyMuscles.length>0&&<div className="rounded-lg bg-stone-50 dark:bg-zinc-900 p-3 space-y-1.5">
    <p className="text-[11px] font-semibold text-stone-600 dark:text-zinc-300">Séries válidas nos últimos 7 dias (sem aquecimento)</p>
    <div className="flex flex-wrap gap-1.5">{weeklyMuscles.slice(0,8).map(item=><span key={item.muscle} className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-zinc-700 px-2 py-0.5 text-[11px]">{MUSCLE_LABELS_PT[item.muscle]}: <strong>{item.sets}</strong></span>)}</div>
   </div>}
   {!group?<p className="text-xs text-stone-500 dark:text-zinc-400">Marque séries realizadas nos treinos para acompanhar a evolução ao longo das sessões.</p>:<>
    <label className="block text-xs">Exercício<select value={group.key} onChange={e=>{setKey(e.target.value);setRoutine('');setMetricKey('');}} className="mt-1 w-full min-h-11 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#202020] px-2 text-sm">{groups.map(g=><option key={g.key} value={g.key}>{g.name}{g.equipment?' · '+g.equipment:''}</option>)}</select></label>
    {options.length>1&&<label className="block text-xs">Treino<select value={selectedRoutine} onChange={e=>setRoutine(e.target.value)} className="mt-1 w-full min-h-11 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#202020] px-2 text-sm"><option value="">Todos os treinos</option>{options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
    {metricOptions.length>0?<><label className="block text-xs">Variável de evolução<select value={metric?.key??''} onChange={e=>setMetricKey(e.target.value)} className="mt-1 w-full min-h-11 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-[#202020] px-2 text-sm">{metricOptions.map(m=><option key={m.key} value={m.key}>{m.label}{m.unit?' ('+m.unit+')':''} · {m.scope}</option>)}</select></label>
    <div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-stone-50 dark:bg-zinc-900 p-3"><p className="text-xs text-stone-500 dark:text-zinc-400">Sessões com dados</p><p className="text-lg font-bold">{metricPoints.length}</p></div><div className="rounded-lg bg-stone-50 dark:bg-zinc-900 p-3"><p className="text-xs text-stone-500 dark:text-zinc-400">{label}</p><p className="text-lg font-bold break-words">{best!==null&&metric?display(String(best),metric.kind,metric.unit):latest?display(latest.value,latest.kind,latest.unit):'—'}</p></div></div>
    {performance&&(performance.bestE1rm!==null||performance.latestTonnage!==null)&&<div className="grid grid-cols-2 gap-2">
     {performance.bestE1rm!==null&&<div className="rounded-lg bg-stone-50 dark:bg-zinc-900 p-2.5"><p className="text-[11px] text-stone-500 dark:text-zinc-400">1RM estimado (Epley)</p><p className="text-sm font-bold">{fmt(performance.bestE1rm)} kg</p></div>}
     {performance.latestTonnage!==null&&<div className="rounded-lg bg-stone-50 dark:bg-zinc-900 p-2.5"><p className="text-[11px] text-stone-500 dark:text-zinc-400">Volume último treino</p><p className="text-sm font-bold">{fmt(performance.latestTonnage)} kg</p></div>}
    </div>}
    <p className="text-[11px] text-stone-500 dark:text-zinc-400">{summary}. Compare protocolos e esforços equivalentes; somente valores registrados são usados. Totais podem ser parciais.</p>
    {numeric.length>1&&metric?.kind!=='text'&&<div className="rounded-lg border border-neutral-200 dark:border-[#303030] p-2" aria-label="Gráfico de evolução"><svg viewBox="0 0 300 100" role="img" aria-label="Linha dos valores registrados, do mais antigo ao mais recente" className="w-full h-24 text-neutral-900 dark:text-neutral-100"><polyline fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" points={chart.map((v,i)=>(10+i*280/Math.max(1,chart.length-1))+','+(90-(maxValue===minValue?.5:(v-minValue)/(maxValue-minValue))*80)).join(' ')}/></svg><div className="flex justify-between text-[10px] text-neutral-500 dark:text-neutral-400"><span>Mais antigo</span><span>Mais recente</span></div></div>}
    <div className="max-h-72 overflow-auto divide-y divide-neutral-100 dark:divide-[#262626]">{metricPoints.slice(0,shown).map(({point:p,metric:m},i)=><div key={p.sessionId+'-'+i} className="flex items-center justify-between gap-2 py-2.5 text-xs"><div><strong>{p.date.split('-').reverse().join('/')}</strong><p className="text-neutral-500 dark:text-neutral-400">{p.splitLabel} · {m.count}/{m.expected} registro(s){m.count<m.expected?' · parcial':''}</p>{m.evaluated>0&&<p className="text-neutral-500 dark:text-neutral-400">{m.met}/{m.evaluated} metas atendidas</p>}</div><strong className="text-right break-words">{display(m.value,m.kind,m.unit)}</strong></div>)}</div>{shown<metricPoints.length&&<button type="button" className="min-h-11 text-xs font-medium text-neutral-900 dark:text-neutral-100 underline" onClick={()=>setShown(n=>n+60)}>Mostrar mais sessões</button>}
    </>:<p className="text-xs text-stone-500 dark:text-zinc-400">Sessões sem valores medidos nesta seleção.</p>}
   </>}
  </div>}
 </details>;
}
