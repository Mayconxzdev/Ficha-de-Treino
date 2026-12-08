import {resolveFields,resolveStages,goalText,fieldCaption} from '../utils/exerciseMetrics';
import {getPrescription,durationLabel} from '../utils/trainingPrescription';
import {TRAINING_METHODS} from '../utils/setTracking';
import {intervalSchedule} from '../utils/intervalSchedule';
import type {WorkoutExercise} from '../types/workout';
export function PrescriptionSummary({exercise}:{exercise:WorkoutExercise}){
 const p=getPrescription(exercise),total=intervalSchedule(exercise).reduce((s,v)=>s+v.seconds,0);
 const title=exercise.prescription?.methodName|| (p.protocol==='hiit'?'HIIT':p.protocol==='tabata'?'Tabata':TRAINING_METHODS[p.method].label);
 return <details className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3"><summary className="cursor-pointer text-xs font-semibold text-teal-700 dark:text-teal-300">Prescrição completa · {title}</summary>
 <div className="mt-3 text-xs space-y-2"><p>{p.rows.length} {p.rowName.toLowerCase()}(s){total?' · '+durationLabel(total)+' planejados':''}</p>
 {p.tempo&&<p>Cadência: {p.tempo}</p>}{p.group&&<p>Grupo: {p.group}</p>}{p.microRestSeconds!==undefined&&<p>Micropausa: {durationLabel(p.microRestSeconds)}</p>}
 {p.stageTargets.length>0&&<p>Etapas: {p.stageTargets.join(' → ')}</p>}
 {p.sideMode==='per-side'&&<p>Executar cada lado separadamente</p>}
 {p.needsReview&&<p className="text-amber-700 dark:text-amber-300">Intervalos a confirmar</p>}
 <div className="divide-y divide-stone-100 dark:divide-zinc-800">{p.rows.map((r,i)=><div key={i} className="flex items-start justify-between gap-2 py-1.5"><span>{p.rowName} {i+1} · {r.target}{r.kind!=='work'?' · '+({warmup:'Aquecimento',drop:'Redução',failure:'Até a falha'}[r.kind]):''}{r.load?' · '+r.load:''}{resolveStages(exercise,i).map(st=> <span className="block text-[10px] text-stone-500" key={st.id}>{st.name}: {st.resolvedFields.map(f=>fieldCaption(f)+(goalText(f)?' '+goalText(f):'')).join(' · ')}</span>)}{resolveFields(exercise,i).map(f=><span className="block text-[10px] text-stone-500" key={f.id}>{fieldCaption(f)}{goalText(f)?': '+goalText(f):''}</span>)}</span><span className="text-stone-500 shrink-0">{p.protocol==='emom'?'Tempo restante do minuto':r.recoverySeconds>0?'Pausa '+durationLabel(r.recoverySeconds):'Sem pausa'}</span></div>)}</div>
 </div></details>;
}
