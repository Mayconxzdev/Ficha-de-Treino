import {useState} from 'react';
import type {TrainingMethod, WorkoutExercise} from '../types/workout';
import {TRAINING_METHODS} from '../utils/setTracking';
import {getPrescription,METRIC_LABELS,durationLabel,type Metric,type Prescription,type Protocol,type PrescribedSet,type SetKind} from '../utils/trainingPrescription';
const field='w-full min-h-11 rounded-xl bg-stone-50 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 px-2.5 text-sm text-stone-900 dark:text-zinc-100';
const label='block text-xs text-stone-600 dark:text-zinc-400 space-y-1';
const methods=Object.entries(TRAINING_METHODS).filter(([id])=>id!=='interval');
const segmentMethods=['cluster','dropset','rest_pause','myoreps','mechanical_dropset','method21','custom'];
export function PrescriptionEditor({exercise,onChange}:{exercise:WorkoutExercise;onChange:(next:WorkoutExercise)=>void}){
 const [individual,setIndividual]=useState(false);
 const p=getPrescription(exercise),raw=exercise.prescription??{};
 const patch=(part:Partial<Prescription>)=>onChange({...exercise,prescription:{...raw,...part}});
 const current=p.method==='interval'?(p.protocol??'interval'):p.method;
 function choose(value:string){
  const protocol=['hiit','tabata','interval'].includes(value)?value as Protocol:undefined;
  const method:TrainingMethod=protocol?'interval':value as TrainingMethod;
  const next:WorkoutExercise={...exercise,hideWeightInput:undefined,trainingMethod:method,prescription:{...raw,protocol,metric:undefined,workSeconds:undefined,recoverySeconds:undefined,includeFinalRecovery:undefined,targets:undefined,stageTargets:undefined,microRestSeconds:undefined,group:undefined,needsReview:undefined},setLabels:undefined,prescriptionLabel:undefined,plainSubtitle:undefined,restLabel:undefined,explanations:undefined};
  // Defaults are visible, editable suggestions, never recorded performance.
  if(value==='tabata'){next.sets=8;next.reps='20s';next.restSeconds=10;next.prescription={...next.prescription,workSeconds:20,recoverySeconds:10,includeFinalRecovery:true};}
  if(value==='hiit'){next.sets=4;next.reps='1 min';next.restSeconds=180;next.prescription={...next.prescription,workSeconds:60,recoverySeconds:180,includeFinalRecovery:false};}
  if(value==='emom'){next.restSeconds=0;next.prescription={...next.prescription,protocol:'emom'};}
  if(value==='amrap'){next.sets=1;next.reps='10 min';next.restSeconds=0;next.prescription={...next.prescription,protocol:'amrap',workSeconds:600};}
  if(value==='isometric'){next.reps='30s';next.hideWeightInput=true;}
  if(value==='gvt'){next.sets=10;next.reps='10';}
  if(value==='fst7')next.sets=7;
  if(value==='method21')next.reps='21';
  onChange(next);
 }
 const changeTarget=(i:number,key:keyof PrescribedSet,value:string|number|undefined)=>{
  const targets=Array.from({length:exercise.sets},(_,j)=>({...raw.targets?.[j]}));
  targets[i]={...targets[i],[key]:value};
  patch({targets});
 };
 const showTimed=p.protocol&&p.protocol!=='emom';
 const showSegments=segmentMethods.includes(p.method);
 return <section className="space-y-3 rounded-xl border border-stone-200 dark:border-zinc-800 p-3">
  <h3 className="text-sm font-semibold">Técnica e registro</h3>
  <label className={label}>Método de treino<select className={field} value={current} onChange={e=>choose(e.target.value)}>
   {methods.map(([id,v])=><option key={id} value={id}>{v.label}</option>)}
   <option value="hiit">HIIT / tiros</option><option value="tabata">Tabata</option><option value="interval">Intervalado personalizado</option>
  </select></label>
  <p className="text-[11px] text-stone-500">{TRAINING_METHODS[p.method].help}</p>
  <label className={label}>Dados registrados<select className={field} value={raw.metric??'auto'} onChange={e=>patch({metric:e.target.value==='auto'?undefined:e.target.value as Metric})}><option value="auto">Automático — {METRIC_LABELS[p.metric]}</option>{Object.entries(METRIC_LABELS).map(([key,v])=><option key={key} value={key}>{v}</option>)}</select></label>
  {showTimed&&<div className="space-y-2">
   <div className="grid grid-cols-2 gap-2"><label className={label}>Execução (s)<input className={field} type="number" min="1" max="36000" value={raw.workSeconds??p.rows[0]?.workSeconds??''} onChange={e=>patch({needsReview:false,workSeconds:e.target.value?Math.max(1,Math.min(36000,Math.floor(Number(e.target.value)))):undefined})}/></label>
   <label className={label}>Recuperação (s)<input className={field} type="number" min="0" max="36000" value={raw.recoverySeconds??exercise.restSeconds} onChange={e=>{const seconds=Math.max(0,Math.min(36000,Math.floor(Number(e.target.value))));onChange({...exercise,restSeconds:seconds,restLabel:undefined,prescription:{...raw,recoverySeconds:seconds,needsReview:false}});}}/></label></div>
   <label className="flex gap-2 items-center text-xs"><input type="checkbox" checked={raw.includeFinalRecovery??p.protocol==='tabata'} onChange={e=>patch({includeFinalRecovery:e.target.checked})}/> Incluir recuperação depois do último bloco</label>
   <p className="text-[11px] text-stone-500">{p.rows.length} blocos{p.rows[0]?.workSeconds?' · '+durationLabel(p.rows[0].workSeconds)+' de execução':''}. Ajuste às orientações do personal.</p>
  </div>}
  {p.protocol==='emom'&&<p className="text-xs text-stone-500">Cada série representa um minuto. As repetições prescritas devem caber no minuto; o restante é recuperação.</p>}
  {showSegments&&<div className="space-y-2"><label className={label}>Micropausa entre etapas (s)<input className={field} type="number" min="0" max="36000" placeholder="Não informada" value={raw.microRestSeconds??p.microRestSeconds??''} onChange={e=>patch({microRestSeconds:e.target.value?Math.max(0,Math.min(36000,Math.floor(Number(e.target.value)))):undefined})}/></label>
   <label className={label}>Alvos das etapas (uma por linha)<textarea className={field+' py-2'} rows={3} maxLength={3000} placeholder="Ex.: 10 reps · 30 kg" value={raw.stageTargets?.join('\n')??p.stageTargets.join('\n')} onChange={e=>patch({stageTargets:e.target.value.split('\n').slice(0,30).map(v=>v.slice(0,100))})}/></label>
   <p className="text-[11px] text-stone-500">Use etapas para reduções de carga, miniblocos, variações ou micropausas.</p></div>}
  {(p.method==='superset'||p.method==='giant_set')&&<label className={label}>Identificador do grupo<input className={field} maxLength={60} placeholder="Ex.: A" value={raw.group??''} onChange={e=>patch({group:e.target.value})}/><span className="block text-[11px]">Use o mesmo identificador em exercícios consecutivos. O descanso automático ocorre ao concluir a rodada inteira, usando a pausa do último exercício do grupo.</span></label>}
  <label className={label}>Execução por lado<select className={field} value={raw.sideMode??'auto'} onChange={e=>patch({sideMode:e.target.value==='auto'?undefined:e.target.value as Prescription['sideMode']})}><option value="auto">Automático</option><option value="together">Uma execução</option><option value="per-side">Cada lado separadamente</option></select></label>
  {p.needsReview&&<p className="text-xs text-amber-700 dark:text-amber-300">Intervalos incompletos na importação. Confira os tempos antes de usar o cronômetro.</p>}
  <label className={label}>Cadência (opcional)<input className={field} maxLength={80} placeholder="Ex.: 3-1-1-0" value={raw.tempo??''} onChange={e=>patch({tempo:e.target.value})}/></label>
  <button type="button" className="text-xs font-semibold text-teal-700 dark:text-teal-300 min-h-10" aria-expanded={individual} onClick={()=>setIndividual(v=>!v)}>{individual?'Ocultar':'Personalizar'} alvos de cada {p.rowName.toLowerCase()}</button>
  {individual&&<div className="space-y-2">{p.rows.map((r,i)=><div key={i} className="rounded-lg border border-stone-200 dark:border-zinc-800 p-2.5 space-y-2"><strong className="text-xs">{p.rowName} {i+1} · {r.target}</strong>
    <div className="grid grid-cols-2 gap-2"><label className={label}>Tipo da série<select className={field} value={raw.targets?.[i]?.kind??r.kind} onChange={e=>changeTarget(i,"kind",e.target.value as SetKind)}><option value="work">Principal</option><option value="warmup">Aquecimento</option><option value="failure">Até a falha</option><option value="drop">Redução de carga</option></select></label><label className={label}>Alvo<input className={field} value={raw.targets?.[i]?.target??''} placeholder={r.target} maxLength={100} onChange={e=>changeTarget(i,'target',e.target.value||undefined)}/></label>
    {p.fields.includes('loadKg')&&<label className={label}>Carga prescrita<input className={field} value={raw.targets?.[i]?.load??''} placeholder="kg, % ou orientação" maxLength={80} onChange={e=>changeTarget(i,'load',e.target.value||undefined)}/></label>}
    {p.fields.includes('durationSeconds')&&<label className={label}>Tempo alvo (s)<input className={field} type="number" min="1" max="36000" value={raw.targets?.[i]?.durationSeconds??''} placeholder={r.workSeconds?.toString()} onChange={e=>changeTarget(i,'durationSeconds',e.target.value?Math.max(1,Math.min(36000,Math.floor(Number(e.target.value)))):undefined)}/></label>}
    {p.protocol!=='emom'&&<label className={label}>Pausa depois (s)<input className={field} type="number" min="0" max="36000" value={raw.targets?.[i]?.recoverySeconds??''} placeholder={String(r.recoverySeconds)} onChange={e=>changeTarget(i,'recoverySeconds',e.target.value?Math.max(0,Math.min(36000,Math.floor(Number(e.target.value)))):undefined)}/></label>}</div>
  </div>)}</div>}
 </section>;
}
