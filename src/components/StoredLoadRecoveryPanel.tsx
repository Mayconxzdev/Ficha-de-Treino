import {useEffect,useMemo,useState} from 'react';
import {Search,ArchiveRestore,Download} from 'lucide-react';
import type {DiaryDocument} from '../types/diary';
import {listLocalDiaryRecovery,type LocalDiaryRecord} from '../cloud/localDiaryStore';
import {readLegacyLoadRecovery,type LegacyRecoveryCopy} from '../utils/legacyLoadRecovery';
import {collectStoredLoads,restoreMissingLoads,type StoredLoad} from '../utils/storedLoadRecovery';

export function StoredLoadRecoveryPanel({diary,userId,onRestore}:{diary:DiaryDocument;userId:string;onRestore:(doc:DiaryDocument)=>void}) {
  const [opened,setOpened]=useState(false);
  const [search,setSearch]=useState('');
  const [shown,setShown]=useState(40);
  const [snapshots,setSnapshots]=useState<LocalDiaryRecord[]>([]);
  const [snapshotChoice,setSnapshotChoice]=useState('');
  const [legacy,setLegacy]=useState<LegacyRecoveryCopy[]>([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!opened)return;
    let active=true;
    const old=readLegacyLoadRecovery(userId,diary,localStorage);
    setLegacy(old);
    if(old.length)setSnapshotChoice(prev=>prev||'legacy:'+old[0].source);
    void listLocalDiaryRecovery(userId).then(copies=>{
      if(!active)return;
      setSnapshots(copies);
      setSnapshotChoice(prev=>copies[0]?'snap:'+copies[0].savedAt:prev);
    }).catch(()=>{
      if(active)setError('Não foi possível ler as cópias locais deste dispositivo.');
    });
    return()=>{active=false;};
  },[opened,userId]);
  const choices=useMemo(()=>[
    ...snapshots.map(record=>({key:'snap:'+record.savedAt,label:new Date(record.savedAt).toLocaleString('pt-BR'),diary:record.diary,date:record.savedAt})),
    ...legacy.map(copy=>({key:'legacy:'+copy.source,label:({ 'diario-legado':'Diário antigo deste aparelho', 'progresso-legado':'Progresso antigo deste aparelho', 'sessoes-legadas':'Sessões antigas deste aparelho', 'fichas-legadas':'Fichas arquivadas antigas deste aparelho' } as const)[copy.source],diary:copy.diary,date:0})),
  ],[snapshots,legacy]);
  const loads=useMemo(()=>{
    if(!opened)return [];
    const current=collectStoredLoads(diary);
    const known=new Set(current.map(r=>JSON.stringify([r.origin,r.name,r.series,r.loadKg,r.date,r.equipment])));
    const recovered:StoredLoad[]=[];
    for(const copy of snapshots){
      for(const entry of collectStoredLoads(copy.diary)){
        const key=JSON.stringify([entry.origin,entry.name,entry.series,entry.loadKg,entry.date,entry.equipment]);
        if(known.has(key))continue;
        known.add(key);
        recovered.push({...entry,id:'copy-'+copy.savedAt+'/'+entry.id,origin:'copia-local',snapshotSavedAt:copy.savedAt});
      }
    }
    for(const copy of legacy){
      for(const entry of collectStoredLoads(copy.diary)){
        const key=JSON.stringify([entry.origin,entry.name,entry.series,entry.loadKg,entry.date,entry.equipment]);
        if(known.has(key))continue;
        known.add(key);
        recovered.push({...entry,id:'legacy-'+copy.source+'/'+entry.id,origin:'copia-local',
          sourceLabel:({ 'diario-legado':'Diário antigo deste aparelho', 'progresso-legado':'Progresso antigo deste aparelho', 'sessoes-legadas':'Sessões antigas deste aparelho', 'fichas-legadas':'Fichas arquivadas antigas deste aparelho' } as const)[copy.source]});
      }
    }
    return [...current,...recovered].sort((a,b)=>(b.snapshotSavedAt??0)-(a.snapshotSavedAt??0)||((b.date??'').localeCompare(a.date??'')));
  },[opened,diary,snapshots,legacy]);
  const needle=search.trim().toLocaleLowerCase('pt-BR');
  const filtered=useMemo(()=>loads.filter(r=>!needle||(r.name+' '+r.equipment).toLocaleLowerCase('pt-BR').includes(needle)),[loads,needle]);
  const label=(r:StoredLoad)=>r.origin==='copia-local'
    ?(r.sourceLabel??'Cópia anterior deste dispositivo')
    :r.origin==='arquivada'?'Ficha arquivada · apenas digitado'
    :r.origin==='progresso'?(r.completed?'Série marcada no progresso atual':'Rascunho atual · apenas digitado')
    :(r.completed?'Série registrada':'Sessão · apenas digitado');
  const selectedSnapshot=choices.find(r=>r.key===snapshotChoice);
  const fill=useMemo(()=>selectedSnapshot?restoreMissingLoads(diary,selectedSnapshot.diary):{document:diary,count:0},[diary,selectedSnapshot]);
  const applyMissingLoads=()=>{
    if(fill.count===0||!selectedSnapshot)return;
    if(!window.confirm('Preencher apenas '+fill.count+' campo(s) de carga vazio(s) da ficha atual com os valores desta cópia? As cargas existentes, séries concluídas, treinos e outras fichas não serão alterados.'))return;
    onRestore(fill.document);
  };
  const downloadSnapshot=()=>{
    const selected=choices.find(r=>r.key===snapshotChoice);
    if(!selected)return;
    const blob=new Blob([JSON.stringify(selected.diary,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),anchor=document.createElement('a');
    anchor.href=url;anchor.download='meu-treino-recuperacao-local-'+(selected.date?new Date(selected.date).toISOString().slice(0,10):'antigo')+'.json';
    document.body.appendChild(anchor);anchor.click();anchor.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),5000);
  };
  return <details onToggle={e=>{setOpened(e.currentTarget.open);setShown(40);}} className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3">
    <summary className="cursor-pointer text-sm font-semibold inline-flex items-center gap-2"><ArchiveRestore size={16}/> Encontrar pesos antigos e rascunhos</summary>
    {opened&&<div className="mt-3 space-y-3">
      <p className="text-xs text-neutral-600 dark:text-neutral-400">Consulta cargas já guardadas nesta conta: sessões, progresso, fichas arquivadas e cópias antigas deste dispositivo. Não converte rascunhos em treinos concluídos e não altera a ficha.</p>
      <label className="block text-xs font-medium">Buscar exercício
        <span className="flex items-center gap-2 mt-1 rounded-xl border border-neutral-200 dark:border-zinc-700 px-2">
          <Search size={15}/><input className="w-full min-h-11 bg-transparent outline-none" placeholder="Ex.: supino, agachamento, rosca" value={search} onChange={e=>{setSearch(e.target.value);setShown(40)}}/>
        </span>
      </label>
      <p role="status" className="text-xs text-neutral-500">{filtered.length} registro(s) de carga encontrados · {snapshots.length+legacy.length} cópia(s) anteriores neste dispositivo</p>
      {error&&<p role="alert" className="text-xs text-amber-700">{error}</p>}
      {filtered.length===0?<p className="text-xs text-neutral-600 dark:text-neutral-400">Nenhum peso nessas fontes. Uma cópia em outro aparelho ou um arquivo de backup pode conter dados adicionais.</p>:<div className="space-y-1 max-h-[480px] overflow-auto">
        {filtered.slice(0,shown).map((r,i)=><div key={r.id+'/'+r.series+'/'+i} className="rounded-lg border border-neutral-100 dark:border-zinc-800 p-2 flex justify-between gap-3 items-start">
          <div className="min-w-0 space-y-0.5"><p className="text-xs font-semibold">{r.name} · {r.series}ª série</p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{r.equipment? r.equipment+' · ':''}{label(r)}</p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{r.origin==='copia-local'?'Cópia salva em ':r.origin==='arquivada'?'Arquivada em ':r.date?'Registro em ':''}{r.origin==='copia-local'&&r.snapshotSavedAt?new Date(r.snapshotSavedAt).toLocaleDateString('pt-BR'):r.date?r.date.split('-').reverse().join('/'):'sem data confirmada'}</p></div>
          <strong className="text-sm tabular-nums whitespace-nowrap">{r.loadKg.replace('.',',')} kg</strong>
        </div>)}
        {shown<filtered.length&&<button className="min-h-11 text-xs underline" onClick={()=>setShown(n=>n+40)} type="button">Mostrar mais registros</button>}
      </div>}
      {choices.length>0&&<div className="border-t border-stone-200 dark:border-zinc-800 pt-3 space-y-2">
        <label className="block text-xs font-medium">Cópia de recuperação deste aparelho
          <select className="block w-full mt-1 min-h-11 px-2 rounded-lg border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-zinc-900" value={snapshotChoice} onChange={e=>setSnapshotChoice(e.target.value)}>
            {choices.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        {fill.count>0&&<button type="button" onClick={applyMissingLoads} className="min-h-11 w-full rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold">Recuperar {fill.count} campo(s) vazio(s) da ficha atual</button>}
        <button type="button" onClick={downloadSnapshot} className="min-h-11 w-full rounded-xl border border-neutral-300 dark:border-zinc-700 text-xs font-semibold inline-flex items-center justify-center gap-2"><Download size={15}/> Baixar cópia para revisar e restaurar pelo backup</button>
      </div>}
      <p className="text-[11px] text-neutral-500">A data de arquivamento ou da cópia não comprova quando o treino ocorreu. O histórico local depende dos dados que ainda existem neste navegador.</p>
    </div>}
  </details>;
}
