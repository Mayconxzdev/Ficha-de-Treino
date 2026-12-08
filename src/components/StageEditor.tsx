import {useState} from 'react';
import {BUILTIN_FIELDS,definition,type FieldDefinition,type FieldSelection} from '../utils/metricDefinitions';
import {STAGE_PURPOSE,type EndCondition,type PrescribedStage,type StagePurpose} from '../utils/trainingStructure';
import {MetricSelectionEditor} from './MetricSelectionEditor';
const input='w-full min-w-0 min-h-11 rounded-lg border border-stone-200 dark:border-zinc-700 bg-transparent px-2 text-sm';
const btn='min-h-10 rounded-lg border border-stone-200 dark:border-zinc-700 px-3 text-xs';
export function ConditionEditor({value,onChange,custom,allowAuto=false,label='Quando termina'}:{value?:EndCondition;onChange:(v:EndCondition|undefined)=>void;custom:FieldDefinition[];allowAuto?:boolean;label?:string}){
 const all=[...BUILTIN_FIELDS,...custom];
 const c=value??{type:'manual'};
 return <div className="space-y-2">
  <label className="block text-xs">{label}<select className={input} value={value?.type??(allowAuto?'auto':'manual')} onChange={e=>{const v=e.target.value;onChange(v==='auto'?undefined:v==='time'?{type:'time',seconds:30}:v==='metric'?{type:'metric',fieldId:'actualReps',value:'10',operator:'atLeast'}:v==='failure'?{type:'failure'}:{type:'manual'});}}>{allowAuto&&<option value="auto">Conforme a técnica / ficha</option>}<option value="manual">Confirmação manual</option><option value="time">Tempo definido</option><option value="metric">Ao atingir uma meta</option><option value="failure">Até a falha prescrita</option></select></label>
  {c.type==='time'&&<label className="block text-xs">Tempo da etapa (s)<input className={input} type="number" min={1} max={36000} value={c.seconds} onChange={e=>onChange({type:'time',seconds:Math.max(1,Math.min(36000,Math.floor(Number(e.target.value)||1)))})}/></label>}
  {c.type==='metric'&&<div className="grid grid-cols-2 gap-2"><label className="text-xs">Variável de término<select className={input} value={c.fieldId} onChange={e=>onChange({...c,fieldId:e.target.value})}>{all.map(f=><option key={f.id} value={f.id}>{f.label}{f.unit?' ('+f.unit+')':''}</option>)}</select></label><label className="text-xs">Meta ({definition(c.fieldId,custom)?.unit||'valor'})<input className={input} maxLength={100} value={c.value} onChange={e=>onChange({...c,value:e.target.value})}/></label><label className="col-span-2 text-xs">Critério<select className={input} value={c.operator??"atLeast"} onChange={e=>onChange({...c,operator:e.target.value as "atLeast"|"atMost"|"equals"})}><option value="atLeast">No mínimo</option><option value="atMost">No máximo</option><option value="equals">Valor exato</option></select></label><p className="col-span-2 text-[11px] text-stone-500">O aluno confirma o resultado; não existe medição automática sem sensor.</p></div>}
 </div>;
}
export function StageEditor({stages,baseFields,custom,onChange,onAddCustom}:{stages:PrescribedStage[];baseFields:FieldSelection[];custom:FieldDefinition[];onChange:(v:PrescribedStage[])=>void;onAddCustom:(v:FieldDefinition,stages:PrescribedStage[])=>void}){
 const [open,setOpen]=useState<string|null>(null);
 const patch=(id:string,part:Partial<PrescribedStage>)=>onChange(stages.map(s=>s.id===id?{...s,...part}:s));
 const move=(i:number,delta:number)=>{const n=[...stages];[n[i],n[i+delta]]=[n[i+delta],n[i]];onChange(n);};
 return <div className="space-y-2">
 {stages.map((s,i)=><div key={s.id} className="rounded-lg border border-stone-200 dark:border-zinc-800 p-2.5 space-y-2">
  <div className="flex justify-between items-center gap-1"><button type="button" className="text-left text-xs font-medium flex-1 min-w-0 break-words" onClick={()=>setOpen(v=>v===s.id?null:s.id)}>{i+1}. {s.name} · {STAGE_PURPOSE[s.purpose]}</button><button type="button" className={btn} disabled={i===0} onClick={()=>move(i,-1)} aria-label={'Subir etapa '+(i+1)}>↑</button><button type="button" className={btn} disabled={i===stages.length-1} onClick={()=>move(i,1)} aria-label={'Descer etapa '+(i+1)}>↓</button><button type="button" className={btn} onClick={()=>onChange(stages.filter(x=>x.id!==s.id))} aria-label={'Excluir etapa '+(i+1)}>×</button></div>
  {open===s.id&&<div className="space-y-2">
   <label className="block text-xs">Nome da etapa<input className={input} maxLength={100} value={s.name} onChange={e=>patch(s.id,{name:e.target.value})}/></label>
   <label className="block text-xs">Papel<select className={input} value={s.purpose} onChange={e=>patch(s.id,{purpose:e.target.value as StagePurpose})}>{Object.entries(STAGE_PURPOSE).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <ConditionEditor label="Término desta etapa" value={s.endCondition} custom={custom} onChange={v=>patch(s.id,{endCondition:v??{type:'manual'}})}/>
   <label className="block text-xs">Pausa depois (s)<input className={input} type="number" min={0} max={36000} value={s.recoverySeconds??0} onChange={e=>patch(s.id,{recoverySeconds:Math.max(0,Math.min(36000,Math.floor(Number(e.target.value)||0)))})}/></label>
   <label className="block text-xs">Orientação<textarea className={input} maxLength={500} rows={2} value={s.note??''} onChange={e=>patch(s.id,{note:e.target.value})}/></label>
   {s.fields===undefined?<button type="button" className={btn} onClick={()=>patch(s.id,{fields:s.purpose==='recovery'||s.purpose==='transition'?[]:baseFields.map(f=>({...f}))})}>Definir variáveis da etapa</button>:<><MetricSelectionEditor scope={'da etapa '+(i+1)} fields={s.fields} custom={custom} onChange={fields=>patch(s.id,{fields})} onAddCustom={f=>onAddCustom(f,stages.map(x=>x.id===s.id?{...x,fields:[...x.fields!,{id:f.id}]}:x))}/><button type="button" className={btn} onClick={()=>patch(s.id,{fields:undefined})}>Herdar variáveis da série</button></>}
  </div>}
 </div>)}
 {stages.length<30&&<button type="button" className={btn+' font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#262626]'} onClick={()=>{const id=crypto.randomUUID();onChange([...stages,{id,name:'Etapa '+(stages.length+1),purpose:'work',endCondition:{type:'manual'}}]);setOpen(id);}}>+ Adicionar etapa estruturada</button>}
 <p className="text-[11px] text-stone-500">As etapas são executadas na ordem, dentro de cada série. Podem ter métricas e término próprios. A recuperação não exige valores de execução por padrão.</p>
 </div>;
}
