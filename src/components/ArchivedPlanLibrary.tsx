import {useMemo,useState} from 'react';
import {Archive,FileDown,RotateCcw,Trash2} from 'lucide-react';
import type {DiaryDocument,PlanArchive} from '../types/diary';
import {HistoricalMetricRows} from './HistoricalMetricRows';
import {archiveCategory,archiveSummary} from '../utils/planLifecycle';

type Props={
 diary:DiaryDocument;
 onRestore:(id:string)=>boolean;
 onDelete:(id:string)=>void;
 onExportPdf:(id:string)=>void;
};
const fmt=(raw:string)=>/^\d{4}-\d{2}-\d{2}/.test(raw)?raw.slice(0,10).split('-').reverse().join('/'):raw;
const btn='min-h-10 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-2 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800';
function ArchiveDetails({archive,diary,onRestore,onDelete,onExportPdf}:{
 archive:PlanArchive;diary:DiaryDocument;onRestore:Props['onRestore'];onDelete:Props['onDelete'];onExportPdf:Props['onExportPdf'];
}){
 const {sessions,workouts,exercises}=archiveSummary(archive,diary);
 const [showSessions,setShowSessions]=useState(false);
 return <div className="mt-3 space-y-4 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40 p-3" data-testid="archived-plan-details">
  <div>
   <strong className="text-sm">{archive.plan.planTitle||'Ficha anterior'}</strong>
   <p className="text-xs text-neutral-500 mt-1">{fmt(archive.archivedAt)} · {archive.plan.splits.length} treino(s) · {exercises} exercício(s) · {workouts} sessão(ões) com séries registradas.</p>
   <p className="text-xs text-neutral-500">A ficha abaixo é uma cópia para consulta. Registros associados a versões de edição podem aparecer em mais de uma cópia, sem representar novos treinos. O histórico real permanece salvo por data.</p>
  </div>
  <div className="grid gap-2">
   {archive.plan.splits.map(split=><details key={split.id} className="bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-700 p-3">
    <summary className="cursor-pointer text-sm font-semibold">{split.code} · {split.title} ({split.exercises.length})</summary>
    <ol className="mt-2 space-y-2 text-xs">{split.exercises.map(e=><li key={e.id} className="border-b border-neutral-100 dark:border-neutral-800 pb-2">
      <strong>{e.name}</strong><p className="text-neutral-500 mt-0.5">{e.sets} × {e.reps} · pausa {e.restSeconds}s{e.equipment?' · '+e.equipment:''}</p>
      {archive.progress?.[e.id]?.weightKg&&<p className="text-neutral-500">Último rascunho desta versão: {archive.progress[e.id].weightKg} kg (não é uma série concluída).</p>}
    </li>)}</ol>
   </details>)}
  </div>
  <details open={showSessions} onToggle={e=>setShowSessions(e.currentTarget.open)}>
   <summary className="cursor-pointer text-sm font-semibold">Registros relacionados a esta ficha ({sessions.length})</summary>
   {!sessions.length?<p className="text-xs text-neutral-500 mt-2">Não há séries registradas usando esta identidade de ficha.</p>:<div className="max-h-[45dvh] overflow-y-auto mt-2 space-y-2">
    {sessions.map(s=><details key={s.id} className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 p-2">
     <summary className="text-xs cursor-pointer">{fmt(s.date)} · {s.splitLabel} · {s.completedSets}/{s.totalSets} séries</summary>
     <div className="space-y-3 mt-3">{s.exercises.filter(e=>e.setsCompleted>0).map(ex=><div key={ex.exerciseId} className="space-y-1"><strong className="text-xs">{ex.name}</strong><HistoricalMetricRows exercise={ex}/></div>)}</div>
    </details>)}
   </div>}
  </details>
  <div className="flex flex-wrap gap-2">
   <button type="button" className={btn+' inline-flex items-center gap-1'} onClick={()=>onExportPdf(archive.id)}><FileDown size={14}/> PDF desta ficha</button>
   <button type="button" className={btn+' inline-flex items-center gap-1'} onClick={()=>onRestore(archive.id)}><RotateCcw size={14}/> Usar como nova ficha</button>
   <button type="button" className={btn+' text-red-700 dark:text-red-400 inline-flex items-center gap-1'} onClick={()=>{
    if(window.confirm('Excluir somente esta cópia arquivada da ficha? Os registros de treinos realizados, as cargas, medidas e fotos NÃO serão apagados. Recomendamos exportar um backup antes.'))onDelete(archive.id);
   }}><Trash2 size={14}/> Excluir cópia</button>
  </div>
 </div>;
}
export function ArchivedPlanLibrary({diary,onRestore,onDelete,onExportPdf}:Props){
 const [selectedId,setSelectedId]=useState<string|null>(null);
 const cycles=useMemo(()=>diary.archivedPlans.filter(a=>archiveCategory(a,diary.plan,diary.archivedPlans,diary.sessions)==='cycle'),[diary.archivedPlans,diary.plan,diary.sessions]);
 const revisions=useMemo(()=>diary.archivedPlans.filter(a=>archiveCategory(a,diary.plan,diary.archivedPlans,diary.sessions)!=='cycle'),[diary.archivedPlans,diary.plan,diary.sessions]);
 const selected=diary.archivedPlans.find(a=>a.id===selectedId);
 const renderRows=(items:PlanArchive[])=>items.map(a=>{
  const info=archiveSummary(a,diary);
  return <button key={a.id} type="button" onClick={()=>setSelectedId(current=>current===a.id?null:a.id)}
    aria-expanded={selectedId===a.id}
    className="w-full min-h-14 flex items-center justify-between gap-3 text-left px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800">
    <span className="min-w-0"><strong className="text-xs block truncate">{a.plan.planTitle||'Ficha anterior'}</strong><span className="text-xs text-neutral-500 block">{info.kind==='cycle'?info.workouts+' treino(s) registrados':'Versão da mesma ficha'} · {a.plan.splits.length} divisão(ões)</span></span><span className="text-xs text-neutral-500 shrink-0">{fmt(a.archivedAt)}</span>
   </button>;
 });
 return <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 space-y-3">
  <div className="flex items-center gap-2"><Archive size={17}/><h3 className="text-sm font-semibold">Minhas fichas anteriores</h3></div>
  <p className="text-xs text-neutral-500">Ciclos de treino são diferentes de versões salvas após pequenas edições. É possível consultar, baixar PDF, reutilizar ou excluir somente a cópia de cada ficha.</p>
  {cycles.length===0?<p className="text-xs text-neutral-500 py-2">Nenhum ciclo anterior identificado. Sua ficha atual continua ativa.</p>:
    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">{renderRows(cycles)}</div>}
  {revisions.length>0&&<details className="border-t border-neutral-200 dark:border-neutral-700 pt-3">
   <summary className="cursor-pointer text-xs font-semibold">Versões antigas de edição e recuperação ({revisions.length})</summary>
   <p className="text-xs text-neutral-500 mt-2">Versões criadas automaticamente em atualizações anteriores. Elas não significam que você tenha iniciado novos ciclos.</p>
   <div className="divide-y divide-neutral-100 dark:divide-neutral-800">{renderRows(revisions)}</div>
  </details>}
  {selected&&<ArchiveDetails key={selected.id} archive={selected} diary={diary} onRestore={onRestore} onDelete={id=>{onDelete(id);setSelectedId(null)}} onExportPdf={onExportPdf}/>}
 </div>;
}
