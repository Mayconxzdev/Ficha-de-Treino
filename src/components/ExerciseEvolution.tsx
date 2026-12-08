import {useMemo,useState} from 'react';
import {TrendingUp} from 'lucide-react';
import type {WorkoutSession} from '../types/diary';
import {buildExerciseHistory} from '../utils/exerciseEvolution';
const fmt=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
export function ExerciseEvolution({sessions}:{sessions:WorkoutSession[]}){
 const [opened,setOpened]=useState(false);
 const groups=useMemo(()=>opened?buildExerciseHistory(sessions):[],[opened,sessions]);
 const [key,setKey]=useState('');
 const [routine,setRoutine]=useState('');
 const group=groups.find(g=>g.key===key)??groups[0];
 const options=group?[...new Map(group.points.map(p=>[p.splitId,p.splitLabel])).entries()]:[];
 const selectedRoutine=options.some(([id])=>id===routine)?routine:'';
 const points=group?.points.filter(p=>!selectedRoutine||p.splitId===selectedRoutine)??[];
 const weights=points.flatMap(p=>p.load===null?[]:[p.load]);
 const best=weights.length?Math.max(...weights):null;
 return <details onToggle={e=>setOpened(e.currentTarget.open)} className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3">
  <summary className="cursor-pointer text-sm font-semibold inline-flex items-center gap-2"><TrendingUp size={16}/> Evolução por exercício</summary>
  {opened&&<div className="mt-3 space-y-3">
   {!group?<p className="text-xs text-stone-500">Finalize treinos com séries registradas para acompanhar a evolução.</p>:<>
    <label className="block text-xs">Exercício<select value={group.key} onChange={e=>{setKey(e.target.value);setRoutine('');}} className="mt-1 w-full min-h-11 rounded-xl border border-stone-200 dark:border-zinc-700 bg-transparent px-2 text-sm">{groups.map(g=><option key={g.key} value={g.key}>{g.name}{g.equipment?' · '+g.equipment:''}</option>)}</select></label>
    {options.length>1&&<label className="block text-xs">Treino<select value={selectedRoutine} onChange={e=>setRoutine(e.target.value)} className="mt-1 w-full min-h-11 rounded-xl border border-stone-200 dark:border-zinc-700 bg-transparent px-2 text-sm"><option value="">Todos os treinos</option>{options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
    <div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-stone-50 dark:bg-zinc-900 p-3"><p className="text-xs text-stone-500">Registros</p><p className="text-lg font-bold">{points.length}</p></div><div className="rounded-lg bg-stone-50 dark:bg-zinc-900 p-3"><p className="text-xs text-stone-500">Maior carga registrada</p><p className="text-lg font-bold">{best===null?'—':fmt(best)+' kg'}</p></div></div>
    <p className="text-[11px] text-stone-500">Séries concluídas, sem estimar repetições. A carga máxima não mede sozinha a evolução.</p>
    <div className="max-h-72 overflow-auto divide-y divide-stone-100 dark:divide-zinc-800">
     {points.map((p,i)=><div key={p.sessionId+'-'+i} className="flex items-center justify-between gap-2 py-2.5 text-xs"><div><strong>{p.date.split('-').reverse().join('/')}</strong><p className="text-stone-500">{p.splitLabel} · {p.sets} série(s)</p></div><div className="text-right font-medium">{p.load!==null?<span>{fmt(p.load)} kg{p.repsAtLoad!==null?' × '+fmt(p.repsAtLoad)+' reps':''}</span>:p.seconds!==null?<span>{fmt(p.seconds)} s</span>:p.reps!==null?<span>{fmt(p.reps)} reps</span>:<span>Sem valores</span>}</div></div>)}
    </div>
   </>}
  </div>}
 </details>;
}
