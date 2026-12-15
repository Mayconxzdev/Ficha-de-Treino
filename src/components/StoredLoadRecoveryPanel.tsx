import {useMemo,useState} from 'react';
import {Search,ArchiveRestore} from 'lucide-react';
import type {DiaryDocument} from '../types/diary';
import {collectStoredLoads} from '../utils/storedLoadRecovery';

export function StoredLoadRecoveryPanel({diary}:{diary:DiaryDocument}) {
  const [opened,setOpened]=useState(false);
  const [search,setSearch]=useState('');
  const [shown,setShown]=useState(40);
  const loads=useMemo(()=>opened?collectStoredLoads(diary):[],[opened,diary]);
  const needle=search.trim().toLocaleLowerCase('pt-BR');
  const filtered=useMemo(()=>loads.filter(r=>!needle||(r.name+' '+r.equipment).toLocaleLowerCase('pt-BR').includes(needle)),[loads,needle]);
  const label=(origin:string,completed:boolean)=>origin==='arquivada'?'Ficha arquivada · apenas digitado':origin==='progresso'?(completed?'Série marcada no progresso atual':'Rascunho atual · apenas digitado'):(completed?'Série registrada':'Sessão · apenas digitado');
  return <details onToggle={e=>{setOpened(e.currentTarget.open);setShown(40);}} className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3">
    <summary className="cursor-pointer text-sm font-semibold inline-flex items-center gap-2"><ArchiveRestore size={16}/> Encontrar pesos antigos e rascunhos</summary>
    {opened&&<div className="mt-3 space-y-3">
      <p className="text-xs text-neutral-600 dark:text-neutral-400">Busca somente valores já guardados nesta conta: sessões, progresso e fichas arquivadas. Não transforma peso digitado em série concluída e não altera sua ficha.</p>
      <label className="block text-xs font-medium">Buscar exercício
        <span className="flex items-center gap-2 mt-1 rounded-xl border border-neutral-200 dark:border-zinc-700 px-2">
          <Search size={15}/><input className="w-full min-h-11 bg-transparent outline-none" placeholder="Ex.: supino, agachamento, rosca" value={search} onChange={e=>{setSearch(e.target.value);setShown(40)}}/>
        </span>
      </label>
      <p role="status" className="text-xs text-neutral-500">{filtered.length} registro(s) de carga encontrados</p>
      {filtered.length===0?<p className="text-xs text-neutral-600 dark:text-neutral-400">Nenhum valor registrado nas fontes acessíveis. Uma cópia de outro aparelho ou backup pode conter dados adicionais.</p>:<div className="space-y-1 max-h-[480px] overflow-auto">
        {filtered.slice(0,shown).map((r,i)=><div key={r.id+'/'+r.series+'/'+i} className="rounded-lg border border-neutral-100 dark:border-zinc-800 p-2 flex justify-between gap-3 items-start">
          <div className="min-w-0 space-y-0.5"><p className="text-xs font-semibold">{r.name} · {r.series}ª série</p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{r.equipment? r.equipment+' · ':''}{label(r.origin,r.completed)}</p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{r.origin==='arquivada'?'Arquivada em ':r.date?'Registro em ':'Sem data de treino · '}{r.date?r.date.split('-').reverse().join('/'):'sem data confirmada'}</p></div>
          <strong className="text-sm tabular-nums whitespace-nowrap">{r.loadKg.replace('.',',')} kg</strong>
        </div>)}
        {shown<filtered.length&&<button className="min-h-11 text-xs underline" onClick={()=>setShown(n=>n+40)} type="button">Mostrar mais registros</button>}
      </div>}
      <p className="text-[11px] text-neutral-500">A data de arquivamento não é a data do treino. Registros inexistentes nesta conta não podem ser reconstruídos automaticamente.</p>
    </div>}
  </details>;
}
