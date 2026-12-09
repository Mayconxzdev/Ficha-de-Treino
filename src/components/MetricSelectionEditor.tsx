import {useState} from 'react';
import {Plus,X} from 'lucide-react';
import {BUILTIN_FIELDS,MAX_FIELDS,definition,type FieldDefinition,type FieldSelection,type FieldGoal,type FieldKind} from '../utils/metricDefinitions';
import {fieldCaption} from '../utils/exerciseMetrics';
const input='w-full min-w-0 min-h-11 rounded-lg border border-stone-200 dark:border-zinc-700 bg-transparent px-2 text-sm';
const small='min-h-10 rounded-lg border border-stone-200 dark:border-zinc-700 px-2 text-xs font-medium';
export function MetricSelectionEditor({fields,custom,onChange,onAddCustom,scope}:{fields:FieldSelection[];custom:FieldDefinition[];onChange:(fields:FieldSelection[])=>void;onAddCustom?:(f:FieldDefinition)=>void;scope:string}){
 const [search,setSearch]=useState('');
 const [creating,setCreating]=useState(false),[name,setName]=useState(''),[unit,setUnit]=useState(''),[kind,setKind]=useState<FieldKind>('decimal'),[aggregate,setAggregate]=useState<FieldDefinition['aggregate']>('none'),[direction,setDirection]=useState<FieldDefinition['direction']>('neutral');
 const all=[...BUILTIN_FIELDS,...custom];
 const matches=all.filter(f=>!fields.some(v=>v.id===f.id)&&[f.label,f.unit].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(search.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()));
 const changeGoal=(id:string,part:Partial<FieldGoal>)=>onChange(fields.map(f=>f.id===id?{...f,goal:{...f.goal,...part}}:f));
 const create=()=>{if(!name.trim()||!onAddCustom||custom.length>=MAX_FIELDS||fields.length>=MAX_FIELDS)return;
  const f:FieldDefinition={id:'custom-'+crypto.randomUUID(),label:name.trim().slice(0,60),unit:unit.trim().slice(0,24),kind,aggregate:kind==='text'?'none':aggregate,direction:kind==='text'?'neutral':direction};
  onAddCustom(f);setName('');setUnit('');setCreating(false);
 };
 return <div className="space-y-2">
  <div className="space-y-2">{fields.map((v,i)=>{const f=definition(v.id,custom);if(!f)return null;return <div key={v.id} className="rounded-lg border border-stone-200 dark:border-zinc-800 p-2.5 space-y-2">
   <div className="flex justify-between items-center gap-2"><strong className="text-xs">{fieldCaption(f)}</strong><div className="flex items-center gap-2"><button type="button" className={small} disabled={i===0} aria-label={'Subir '+f.label+' '+scope} onClick={()=>{const n=[...fields];[n[i-1],n[i]]=[n[i],n[i-1]];onChange(n);}}>↑</button><button type="button" className={small} disabled={i===fields.length-1} aria-label={'Descer '+f.label+' '+scope} onClick={()=>{const n=[...fields];[n[i],n[i+1]]=[n[i+1],n[i]];onChange(n);}}>↓</button><button type="button" className={small} aria-label={'Remover variável '+f.label+' '+scope} onClick={()=>onChange(fields.filter(x=>x.id!==v.id))}><X size={14}/></button></div></div>
   <label className="block text-[11px] text-stone-500">Meta {f.label}<input className={input} maxLength={100} aria-label={'Meta '+f.label+' '+scope} value={v.goal?.value??''} placeholder={f.kind==='text'?'Ex.: faixa verde':'Valor ou orientação'} onChange={e=>changeGoal(v.id,{value:e.target.value,min:undefined,max:undefined})}/></label>
   {f.kind!=='text'&&<div className="grid grid-cols-2 gap-2"><label className="text-[11px] text-stone-500">Mínimo<input className={input} aria-label={'Mínimo '+f.label+' '+scope} maxLength={100} inputMode="decimal" value={v.goal?.min??''} onChange={e=>changeGoal(v.id,{min:e.target.value,value:undefined})}/></label><label className="text-[11px] text-stone-500">Máximo<input className={input} aria-label={'Máximo '+f.label+' '+scope} maxLength={100} inputMode="decimal" value={v.goal?.max??''} onChange={e=>changeGoal(v.id,{max:e.target.value,value:undefined})}/></label></div>}
   <label className="flex items-center gap-2 text-[11px]"><input type="checkbox" checked={v.optional??false} onChange={e=>onChange(fields.map(x=>x.id===v.id?{...x,optional:e.target.checked}:x))}/> Registro opcional</label>
  </div>;})}</div>
  {fields.length===0&&<p className="text-xs text-stone-500">Sem campos de medição: o aluno apenas confirma a execução.</p>}
  {fields.length<MAX_FIELDS&&<><label className="block text-xs">Buscar variável<input className={input} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ex.: distância, potência, inclinação"/></label>
   <select className={input} aria-label={'Adicionar variável '+scope} value="" onChange={e=>{if(e.target.value){onChange([...fields,{id:e.target.value}]);setSearch('');}}}><option value="">+ Adicionar variável</option>{matches.map(f=><option key={f.id} value={f.id}>{fieldCaption(f)}</option>)}</select></>}
  {onAddCustom&&fields.length<MAX_FIELDS&&custom.length<MAX_FIELDS&&<><button className={small+' inline-flex items-center gap-1'} type="button" onClick={()=>setCreating(v=>!v)}><Plus size={14}/> {creating?'Cancelar nova variável':'Criar variável própria'}</button>
   {creating&&<div className="rounded-lg border p-2.5 space-y-2"><label className="block text-xs">Nome da variável<input className={input} maxLength={60} value={name} onChange={e=>setName(e.target.value)} placeholder="Ex.: Tensão do elástico"/></label>
    <div className="grid grid-cols-2 gap-2"><label className="text-xs">Unidade<input className={input} maxLength={24} value={unit} onChange={e=>setUnit(e.target.value)} placeholder="Ex.: N"/></label><label className="text-xs">Tipo<select className={input} value={kind} onChange={e=>setKind(e.target.value as FieldKind)}><option value="decimal">Número decimal</option><option value="integer">Número inteiro</option><option value="text">Texto</option></select></label></div>
    {kind!=='text'&&<div className="grid grid-cols-2 gap-2"><label className="text-xs">Resumo da sessão<select className={input} value={aggregate} onChange={e=>setAggregate(e.target.value as FieldDefinition['aggregate'])}><option value="none">Último valor</option><option value="sum">Somar valores</option><option value="max">Maior valor</option><option value="min">Menor valor</option></select></label><label className="text-xs">Comparação<select className={input} value={direction} onChange={e=>setDirection(e.target.value as FieldDefinition['direction'])}><option value="neutral">Sem recorde</option><option value="higher">Maior valor</option><option value="lower">Menor valor</option></select></label></div>}
    <button type="button" disabled={!name.trim()} className={small+' bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950 border-neutral-900 dark:border-neutral-100'} onClick={create}>Criar e adicionar</button></div>}</>}
  {fields.length>=MAX_FIELDS&&<p className="text-xs text-stone-500">Limite de {MAX_FIELDS} variáveis nesta série. Divida em etapas se necessário.</p>}
 </div>;
}
