import {HistoricalMetricRows} from './HistoricalMetricRows';
import {hasCompletedStage} from '../utils/metricHistory';
import {ExerciseEvolution} from './ExerciseEvolution';
import { AccountDeletionPanel } from './AccountDeletionPanel';
import { PrivateBackupPanel } from './PrivateBackupPanel';
import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownToLine, BookOpen, Cloud, Download, FileDown, ImagePlus, LockKeyhole, LogOut, Ruler, UserRound, X } from 'lucide-react';
import { InstallApp } from '../pwa/InstallApp';
import type { CloudDiary } from '../hooks/useCloudDiary';
import { supabase } from '../cloud/supabase';
import { BODY_PHOTO_BUCKET, bodyPhotoPath, compressBodyPhoto, validateBodyPhoto } from '../utils/measurePhotos';
import type { BodyMeasurement, DiaryDocument, WorkoutSession } from '../types/diary';
import { getExerciseProgress } from '../utils/workoutLogic';
import { TRAINING_METHODS } from '../utils/setTracking';
import { isRecoveredDraft, localDate, mergeDiaries, parseDiaryBackup, sortedMeasurements, summarizeSessions } from '../utils/diary';

interface Props {
  diary: DiaryDocument;
  cloud: CloudDiary;
  userId: string;
  onClose: () => void;
  onAddMeasurement: (entry: BodyMeasurement) => void;
  onDeleteMeasurement: (id: string) => void;
  onUpdateSession: (id: string, patch: Partial<Pick<WorkoutSession, 'date' | 'note' | 'exercises'>>) => void;
  onDeleteSession: (id: string) => void;
  onRestore: (doc: DiaryDocument) => void;
  onExportPdf?: () => void;
  onOpenGlossary?: () => void;
}

type Tab = 'historico' | 'medidas' | 'dados';
const FIELDS: { key: keyof BodyMeasurement; label: string; unit: string }[] = [
  {key:'weightKg',label:'Peso corporal',unit:'kg'},
  {key:'waistCm',label:'Cintura',unit:'cm'},
  {key:'chestCm',label:'Peitoral',unit:'cm'},
  {key:'hipsCm',label:'Quadril',unit:'cm'},
  {key:'armCm',label:'Braço',unit:'cm'},
  {key:'shoulderCm',label:'Ombros',unit:'cm'},
];

function downloadJson(doc: DiaryDocument) {
  const now = localDate();
  const data = new Blob([JSON.stringify(doc, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url; link.download = `treinoficha-backup-${now}.json`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function MeasurementPhoto({photoPath,date}:{photoPath:string;date:string}) {
  const [url,setUrl]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    supabase?.storage.from(BODY_PHOTO_BUCKET).createSignedUrl(photoPath,300).then(({data,error})=>{
      if(!active)return;
      if(error)setError('Imagem indisponível.');
      else if(data?.signedUrl)setUrl(data.signedUrl);
    }).catch(()=>{if(active)setError('Imagem indisponível.');});
    return ()=>{active=false;};
  },[photoPath]);
  return url?<img loading="lazy" src={url} alt={`Fotografia de avaliação corporal em ${date}`} className="w-full rounded-xl aspect-[3/4] object-cover bg-stone-100 dark:bg-zinc-900"/>:<div className="rounded-xl aspect-[3/4] bg-stone-100 dark:bg-zinc-900 p-2 text-xs flex items-center justify-center text-center text-stone-500">{error||'Carregando foto privada...'}</div>;
}

export function DiaryModal({ diary, cloud, userId, onClose, onAddMeasurement, onDeleteMeasurement, onUpdateSession, onDeleteSession, onRestore, onExportPdf, onOpenGlossary }: Props) {
  const [tab, setTab] = useState<Tab>('historico');
  const [date, setDate] = useState(localDate());
  const [fieldValues, setFieldValues] = useState<Record<string,string>>({});
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [photoFiles,setPhotoFiles]=useState<File[]>([]);
  const [savingMeasure,setSavingMeasure]=useState(false);
  const summary = useMemo(() => summarizeSessions(diary.sessions), [diary.sessions]);
  const entries = useMemo(() => [...diary.sessions].sort((a,b) => b.date.localeCompare(a.date) || b.finishedAt.localeCompare(a.finishedAt)), [diary.sessions]);
  const pending = useMemo(() => diary.plan.splits.map(s => {
    const count=s.exercises.reduce((sum,ex)=>sum+getExerciseProgress(diary.progress,ex).completedSets.filter(Boolean).length,0);
    return { id:s.id, name:s.code, date:diary.sessionDates[s.id], count };
  }).filter(x=>x.count>0), [diary]);
  const measures = useMemo(() => sortedMeasurements(diary.measurements), [diary.measurements]);
  const latestWeight = measures.find(m => m.weightKg !== undefined)?.weightKg;
  const firstWeight = [...measures].reverse().find(m => m.weightKg !== undefined)?.weightKg;
  const weightChange = latestWeight !== undefined && firstWeight !== undefined ? latestWeight-firstWeight : null;
  const fieldClass = 'w-full min-h-[42px] rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3 text-sm focus:border-neutral-900 dark:focus:border-neutral-100 focus:outline-none';

  const saveMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if(savingMeasure)return;
    const numeric = Object.fromEntries(FIELDS.filter(({key}) => fieldValues[key]?.trim()).map(({key}) => [key, Number(fieldValues[key].replace(',','.'))]));
    if (Object.values(numeric).some(v => !Number.isFinite(v) || v <= 0 || v > 1000)) { setMessage('Verifique os valores das medidas.'); return; }
    if (!Object.keys(numeric).length && !notes.trim() && photoFiles.length===0) { setMessage('Informe ao menos uma medida, uma observação ou uma foto.'); return; }
    const id=`measure-${crypto.randomUUID()}`;
    const uploaded:string[]=[];
    setSavingMeasure(true);setMessage('');
    try {
      if(photoFiles.length&&!supabase)throw new Error('A nuvem precisa estar conectada para salvar fotografias.');
      for(const photo of photoFiles){
        const compressed=await compressBodyPhoto(photo);
        const path=bodyPhotoPath(userId,id,crypto.randomUUID());
        const {error}=await supabase!.storage.from(BODY_PHOTO_BUCKET).upload(path,compressed,{contentType:'image/jpeg',upsert:false,cacheControl:'3600'});
        if(error)throw error;
        uploaded.push(path);
      }
      onAddMeasurement({id,date,...numeric,notes:notes.trim(),...(uploaded.length?{photoPaths:uploaded}:{})});
      setFieldValues({});setNotes('');setPhotoFiles([]);
      setMessage(`Avaliação salva em ${date.split('-').reverse().join('/')}${uploaded.length?` com ${uploaded.length} foto(s)`:''}. O histórico anterior foi mantido.`);
    }catch(e){
      if(uploaded.length&&supabase)await supabase.storage.from(BODY_PHOTO_BUCKET).remove(uploaded).catch(()=>{});
      setMessage(e instanceof Error?`Erro ao salvar: ${e.message}`:'Não foi possível salvar a avaliação.');
    }finally{setSavingMeasure(false);}
  };
  const deleteMeasurement=async(m:BodyMeasurement)=>{
    if(!window.confirm(`Excluir a avaliação de ${m.date.split('-').reverse().join('/')} e suas fotos? Esta ação não pode ser desfeita.`))return;
    if(m.photoPaths?.length&&supabase){
      const {error}=await supabase.storage.from(BODY_PHOTO_BUCKET).remove(m.photoPaths);
      if(error){setMessage(`Não foi possível apagar as fotos. A medição não foi excluída: ${error.message}`);return;}
    }
    onDeleteMeasurement(m.id);
    setMessage('Avaliação removida. As outras datas foram preservadas.');
  };

  const restoreFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 15_000_000) throw new Error('Backup excede 15 MB.');
      const parsed = parseDiaryBackup(await file.text());
      const foreign=parsed.measurements.some(m=>m.photoPaths?.some(path=>!path.startsWith(userId+'/')));
      if(foreign){setMessage('Este arquivo contém fotos de outra conta. Use o backup completo protegido por senha para restaurar as imagens.');return;}
      if (!window.confirm('Restaurar a ficha do backup e MESCLAR o histórico com os dados atuais? As sessões atuais não serão apagadas.')) return;
      onRestore(mergeDiaries(parsed, diary));
      setMessage('Backup restaurado e histórico mesclado.');
    } catch(e) { setMessage(e instanceof Error ? e.message : 'Não foi possível restaurar o arquivo.'); }
  };

  return <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 sm:p-5" role="dialog" aria-modal="true" aria-label="Área pessoal Eu" onMouseDown={e => {if(e.target===e.currentTarget) onClose();}}>
    <section className="w-full sm:max-w-2xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden bg-white dark:bg-[#171717] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-[#303030] shadow-2xl">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-neutral-200 dark:border-[#303030]">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Eu</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
            {cloud.email ? `${cloud.email} · ` : ''}Evolução, medidas, PDF e conta
          </p>
        </div>
        <button onClick={onClose} aria-label="Fechar área pessoal" className="h-11 w-11 flex items-center justify-center rounded-xl hover:bg-neutral-100 dark:hover:bg-[#242424] shrink-0"><X className="w-5 h-5"/></button>
      </div>
      <nav className="grid grid-cols-3 border-b border-neutral-200 dark:border-[#303030]" aria-label="Seções da área pessoal">
        {([{id:'historico',title:'Evolução',icon:Activity},{id:'medidas',title:'Medidas',icon:Ruler},{id:'dados',title:'Conta',icon:UserRound}] as const).map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`min-h-12 inline-flex gap-1.5 items-center justify-center px-2 text-xs sm:text-sm font-semibold ${tab === item.id ? 'border-b-2 border-neutral-900 dark:border-neutral-100 text-neutral-900 dark:text-neutral-50' : 'text-neutral-500 dark:text-neutral-400'}`} aria-current={tab === item.id ? 'page':undefined}><item.icon className="w-4 h-4"/>{item.title}</button>)}
      </nav>
      <div className="overflow-y-auto p-5 space-y-5">
        {message && <p role="status" className="text-xs text-neutral-800 dark:text-neutral-200">{message}</p>}
        {tab === 'historico' && <>
          <div className="grid grid-cols-3 gap-2">
            {[['Treinos',String(summary.completedSessions)],['Últimos 7 dias',String(summary.last7Sessions)],['Séries concluídas',String(summary.totalSets)]].map(([k,v]) => <div key={k} className="rounded-xl bg-stone-50 dark:bg-zinc-900 p-3 border border-stone-200/80 dark:border-zinc-800"><p className="text-xl font-bold tabular-nums">{v}</p><p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">{k}</p></div>)}
          </div>
          {pending.length > 0 && <div className="rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 p-3"><p className="font-semibold text-xs text-amber-900 dark:text-amber-300 mb-1">Marcações ainda não finalizadas</p>{pending.map(p=><p key={p.id} className="text-xs text-amber-800 dark:text-amber-300">{p.name} · {p.count} séries · {p.date ?? 'data não registrada'}</p>)}<p className="text-xs text-amber-700 dark:text-amber-400 mt-1">Elas ficam salvas como progresso atual. Para incluí-las no histórico, use Finalizar no treino.</p></div>}
          <ExerciseEvolution sessions={diary.sessions}/>
          {entries.length === 0 ? <p className="text-sm text-stone-500 dark:text-zinc-400 py-7 text-center">Nenhum treino finalizado ainda. Ao concluir um treino, ele aparecerá aqui com suas cargas e marcações.</p> : <div className="space-y-3">
            {entries.map(s => <details key={s.id} className="rounded-xl border border-neutral-200 dark:border-[#303030] p-3.5 group"><summary className="cursor-pointer list-none flex items-center justify-between gap-3"><span className="font-medium text-sm">{s.splitLabel}<span className="block text-xs font-normal text-neutral-500 dark:text-neutral-400">{isRecoveredDraft(s) && <span className="font-semibold text-amber-700 dark:text-amber-300">Rascunho recuperado — não finalizado · </span>}{s.date.split('-').reverse().join('/')} · {s.completedSets}/{s.totalSets} séries</span></span><span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">Detalhes</span></summary>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 border-t border-stone-200 dark:border-zinc-800 pt-3">
                <label className="text-xs text-stone-500">Corrigir data do treino<input type="date" className={fieldClass+' mt-1'} value={s.date} onChange={e=>onUpdateSession(s.id,{date:e.target.value})}/></label>
                <label className="text-xs text-stone-500">Observação da sessão<input className={fieldClass+' mt-1'} value={s.note ?? ''} maxLength={500} onChange={e=>onUpdateSession(s.id,{note:e.target.value})}/></label>
              </div>
              <div className="mt-3 border-t border-stone-200 dark:border-zinc-800 divide-y divide-stone-100 dark:divide-zinc-800">
                {s.exercises.filter(x=>x.setsCompleted>0||x.setEntries?.some(hasCompletedStage)).map(x=><div key={x.exerciseId} className="py-3 text-xs space-y-2">
                  <div className="font-semibold">{x.name} <span className="font-normal text-neutral-500 dark:text-neutral-400">· {x.setsCompleted}/{x.setsPlanned} séries · {x.trainingMethod ? (TRAINING_METHODS[x.trainingMethod]?.label ?? x.trainingMethod) : 'Séries tradicionais'}</span></div>
                  <HistoricalMetricRows exercise={x} onChange={next=>onUpdateSession(s.id,{exercises:s.exercises.map(item=>item.exerciseId===x.exerciseId?next:item)})}/>
                </div>)}
              </div>
              <button type="button" className="mt-3 min-h-10 text-xs text-red-600 dark:text-red-400 hover:underline" onClick={() => { if (window.confirm('Excluir permanentemente este registro de treino? Exporte um backup antes se tiver dúvidas.')) onDeleteSession(s.id); }}>Excluir este registro</button>
            </details>)}
          </div>}
        </>}
        {tab === 'medidas' && <>
          <div className="grid grid-cols-2 gap-3"><div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3"><p className="text-xs text-stone-500">Peso atual</p><p className="font-bold text-xl mt-1">{latestWeight !== undefined ? `${latestWeight} kg` : '—'}</p></div><div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3"><p className="text-xs text-stone-500">Mudança desde a 1ª medição</p><p className="font-bold text-xl mt-1">{weightChange === null ? '—' : `${weightChange > 0 ? '+' : ''}${weightChange.toFixed(1)} kg`}</p></div></div>
          {measures.filter(x => x.weightKg != null).length > 1 && <div className="rounded-xl bg-neutral-50 dark:bg-[#202020] p-3 space-y-2"><p className="text-xs font-semibold">Evolução do peso (do mais antigo ao mais recente)</p><div className="flex items-end gap-1.5 h-24" role="img" aria-label="Gráfico de peso corporal">{[...measures].reverse().filter(x => x.weightKg != null).slice(-16).map((m,_i,arr) => {const weights=arr.map(x=>x.weightKg!); const min=Math.min(...weights)-1; const max=Math.max(...weights)+1;return <div key={m.id} title={`${m.date}: ${m.weightKg} kg`} style={{height:`${25+65*((m.weightKg!-min)/(max-min))}%`}} className="flex-1 bg-neutral-900/80 dark:bg-neutral-100/80 rounded-t-md"/>;})}</div></div>}
          <form onSubmit={saveMeasurement} className="rounded-xl border border-stone-200 dark:border-zinc-800 p-4 space-y-3">
            <h3 className="text-sm font-semibold">Registrar medidas</h3>
            <div><label htmlFor="measure-date" className="block text-xs text-stone-500 mb-1">Data</label><input id="measure-date" type="date" className={fieldClass} value={date} onChange={e=>setDate(e.target.value)} required /></div>
            <div className="grid grid-cols-2 gap-3">{FIELDS.map(f => <div key={f.key}><label htmlFor={`measure-${f.key}`} className="block text-xs text-stone-500 mb-1">{f.label} ({f.unit})</label><input id={`measure-${f.key}`} type="text" inputMode="decimal" className={fieldClass} placeholder="—" value={fieldValues[f.key] ?? ''} onChange={e=>setFieldValues(v =>({...v,[f.key]:e.target.value}))}/></div>)}</div>
            <div><label htmlFor="measure-notes" className="text-xs text-stone-500">Observação</label><textarea id="measure-notes" className={fieldClass+' py-2'} rows={2} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Como foi sua semana?"/></div>
            <div className="space-y-2"><label className="text-xs font-semibold flex items-center gap-2"><ImagePlus size={16}/> Fotografias desta avaliação (opcional)</label>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Anexar até quatro fotografias de evolução" className={fieldClass+' pt-2'} onChange={e=>{
                try {const files=Array.from(e.target.files??[]);if(files.length>4)throw new Error('Selecione até quatro fotos por avaliação.');files.forEach(validateBodyPhoto);setPhotoFiles(files);setMessage('');}catch(err){setPhotoFiles([]);setMessage(err instanceof Error?err.message:'Foto inválida.');}
              }}/>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Até 4 imagens JPG/PNG/WEBP (8 MB cada). São compactadas e guardadas em pasta privada da sua conta na nuvem. Você decide se um personal pode vê-las.</p>
              {photoFiles.length>0&&<p className="text-xs text-neutral-900 dark:text-neutral-100 font-medium">Selecionadas: {photoFiles.map(f=>f.name).join(' · ')}</p>}
            </div>
            <button type="submit" disabled={savingMeasure} className="w-full h-11 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 font-semibold rounded-xl text-sm">{savingMeasure?'Salvando avaliação e fotos...':'Salvar avaliação'}</button>
          </form>
          {measures.length>1&&<div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3 space-y-2"><h3 className="font-semibold text-sm">Comparação: primeiro registro × mais recente</h3>
            <div className="grid sm:grid-cols-2 gap-2">{FIELDS.map(f=>{
              const valid=measures.filter(m=>typeof m[f.key]==='number');
              if(valid.length<2)return null;
              const recent=Number(valid[0][f.key]); const oldest=Number(valid[valid.length-1][f.key]);
              return <div key={f.key} className="text-xs rounded-lg bg-neutral-50 dark:bg-[#202020] px-3 py-2"><strong>{f.label}</strong><p>{oldest} → {recent} {f.unit} <span className="font-medium text-neutral-900 dark:text-neutral-100">({recent-oldest>0?'+':''}{(recent-oldest).toFixed(1)} {f.unit})</span></p></div>;
            })}</div><p className="text-xs text-stone-500">Diferenças numéricas não indicam, por si só, ganho ou perda de músculo ou gordura.</p></div>}
          <div className="space-y-2"><h3 className="text-sm font-semibold">Histórico de avaliações com datas e fotos</h3>{measures.length===0?<p className="text-xs text-neutral-500 dark:text-neutral-400">Sem avaliações ainda.</p>:measures.map(m=><article key={m.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-3"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-sm">{m.date.split('-').reverse().join('/')}</p><p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{FIELDS.filter(f=>m[f.key]!=null).map(f=>`${f.label}: ${m[f.key]} ${f.unit}`).join(' · ')} {m.notes&&`· ${m.notes}`}</p></div><button type="button" onClick={()=>void deleteMeasurement(m)} className="text-xs text-red-700 dark:text-red-400 px-2 py-2 shrink-0">Excluir</button></div>{Boolean(m.photoPaths?.length)&&<div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{m.photoPaths!.map(path=><MeasurementPhoto key={path} photoPath={path} date={m.date}/>)}</div>}</article>)}</div>
        </>}
        {tab === 'dados' && <>
          <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2.5 min-w-0">
                <Cloud className="w-5 h-5 text-neutral-900 dark:text-neutral-100 shrink-0 mt-0.5"/>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm">{cloud.email || 'Minha conta'}</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Sincronização: {cloud.status === 'pendente' ? 'aguardando envio à nuvem' : cloud.status === 'sincronizado' ? 'salvo na nuvem' : cloud.status} {cloud.lastSync && `· ${cloud.lastSync}`}
                  </p>
                </div>
              </div>
              {cloud.email && (
                <button
                  type="button"
                  onClick={() => {
                    const msg = cloud.hasPendingChanges || cloud.status === 'pendente'
                      ? 'Há alterações ainda aguardando envio à nuvem. Deseja sair da conta mesmo assim? Seus registros locais continuam isolados apenas para esta conta neste aparelho.'
                      : 'Sair da conta neste aparelho? Seu histórico e fichas permanecem guardados e isolados neste dispositivo.';
                    if (confirm(msg)) void cloud.logout();
                  }}
                  className="min-h-10 px-3 rounded-xl border border-neutral-300 dark:border-[#3A3A3A] text-xs font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#242424] inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sair da conta
                </button>
              )}
            </div>
            {cloud.message && <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">{cloud.message}</p>}
            {cloud.status === 'pendente' && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">Alterações locais aguardando confirmação do servidor. Não limpe o navegador antes de sincronizar.</p>}
            {cloud.status === 'offline' && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">Você pode continuar treinando sem conexão. Os registros ficam neste aparelho e serão conferidos com a nuvem quando voltar a internet.</p>}
            {cloud.status === 'erro' && <button type="button" onClick={() => void cloud.retry()} className="w-full h-11 rounded-xl border border-amber-300 dark:border-amber-700 text-sm font-semibold">Reverificar conexão sem sobrescrever dados</button>}
            {cloud.status === 'desconectado' && <p className="text-xs text-amber-700 dark:text-amber-300">Sessão encerrada. Entre novamente com a sua conta Google para sincronizar seus dados.</p>}
            {cloud.status === 'conflito' && <div className="space-y-3"><p className="text-xs text-amber-700 dark:text-amber-300">Há alterações locais e na nuvem. Escolha conscientemente; nada foi sobrescrito.</p><button onClick={()=>cloud.resolveConflict('mesclar')} className="h-11 w-full bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 rounded-xl text-sm font-semibold">Mesclar histórico e manter minha ficha local</button><div className="grid grid-cols-2 gap-2"><button onClick={()=>cloud.resolveConflict('nuvem')} className="rounded-xl border min-h-11 text-xs px-2">Usar dados da nuvem</button><button onClick={()=>{ if(confirm('Enviar os dados locais e substituir a versão da nuvem? Faça um backup antes.')) cloud.resolveConflict('local'); }} className="rounded-xl border min-h-11 text-xs px-2">Usar dados locais</button></div></div>}
            {['sincronizado','salvando','pendente'].includes(cloud.status) && <button onClick={cloud.syncNow} className="rounded-xl h-10 w-full border border-neutral-200 dark:border-[#303030] text-xs font-medium hover:bg-neutral-100 dark:hover:bg-[#242424]">Sincronizar agora</button>}
            <p className="text-xs text-neutral-500 dark:text-neutral-400 flex items-start gap-1"><LockKeyhole className="w-4 h-4 shrink-0"/> Seus dados são protegidos por autenticação e isolados por conta.</p>
          </div>

          {(onExportPdf || onOpenGlossary) && (
            <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-2.5">
              <h3 className="font-semibold text-sm">Minha ficha e ajuda</h3>
              <div className="grid sm:grid-cols-2 gap-2">
                {onExportPdf && (
                  <button type="button" onClick={onExportPdf} className="min-h-11 px-3 rounded-xl border border-neutral-300 dark:border-[#3A3A3A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-[#242424]">
                    <FileDown className="w-4 h-4" /> Baixar ficha em PDF
                  </button>
                )}
                {onOpenGlossary && (
                  <button type="button" onClick={onOpenGlossary} className="min-h-11 px-3 rounded-xl border border-neutral-300 dark:border-[#3A3A3A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-[#242424]">
                    <BookOpen className="w-4 h-4" /> Guia de siglas e métodos
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-2">
            <h3 className="font-semibold text-sm">Aplicativo no dispositivo</h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Use como aplicativo para abrir direto da tela inicial e treinar offline.</p>
            <InstallApp />
          </div>
          <div className="border border-neutral-200 dark:border-[#303030] p-4 rounded-xl space-y-3"><div><h3 className="font-semibold text-sm">Backup independente</h3><p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">Guarde fichas, séries, cargas e medidas em um arquivo de dados. Não depende da nuvem, mas não inclui arquivos de fotografias.</p></div>
            <button onClick={()=>downloadJson(diary)} className="w-full h-11 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-sm font-semibold inline-flex items-center justify-center gap-2"><Download className="w-4 h-4"/> Exportar ficha e histórico</button>
            {diary.measurements.some(m=>Boolean(m.photoPaths?.length)) && <p role="note" className="text-xs text-amber-800 dark:text-amber-300">Importante: esta exportação registra apenas os links das fotos privadas, não as imagens. Use o backup protegido por senha acima para incluir fotografias.</p>}
            <label className="min-h-11 flex items-center justify-center gap-2 rounded-xl border border-neutral-200 dark:border-[#303030] cursor-pointer text-xs"><ArrowDownToLine className="w-4 h-4"/> Restaurar arquivo de backup<input type="file" accept=".json,application/json" className="sr-only" onChange={e=>void restoreFile(e.target.files?.[0])}/></label>
          </div>
          <PrivateBackupPanel diary={diary} userId={userId} cloudStatus={cloud.status} onRestore={onRestore}/>
          <AccountDeletionPanel userId={userId}/>
          {diary.archivedPlans.length>0 && <p className="text-xs text-stone-500 dark:text-zinc-400">Fichas anteriores preservadas: {diary.archivedPlans.length}. O arquivo de backup inclui essas versões.</p>}
        </>}
      </div>
    </section>
  </div>;
}