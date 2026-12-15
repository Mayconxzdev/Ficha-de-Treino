import {prescriptionHeadline,recoveryHeadline} from '../utils/trainingPrescription';
import {lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowUp,ArrowDown,BookOpen,Copy,CopyPlus,FileDown,FolderPlus,Import,Link2,MessageCircle,Pencil,Plus,RefreshCw,Save,Search,Share2,Trash2,UserRound} from 'lucide-react';
import {AddExerciseModal} from '../components/AddExerciseModal';
import {EditExerciseModal} from '../components/EditExerciseModal';
import {getTargetFieldMeta} from '../components/ExerciseConfigForm';
import {ExerciseDetailPanel} from '../components/ExerciseDetailPanel';
import {ExportPdfModal} from '../components/ExportPdfModal';
import {ImportModal} from '../components/ImportModal';
import {getExerciseProgress} from '../utils/workoutLogic';
import type {WorkoutExercise,WorkoutPlan} from '../types/workout';
import {
  addTrainerSplit,
  cloneForStudent,
  clonePlanAsNewStudent,
  createTrainerDraft,
  duplicateTrainerExercise,
  duplicateTrainerSplit,
  patchTrainerExerciseInline,
  reorderTrainerSplits,
  updateTrainerExercise,
  validateTrainerPlan,
} from './planUtils';
import {createTrainerOffer,createTrainerPlan,deleteTrainerPlan,listTrainerOffers,listTrainerPlans,revokeTrainerOffer,saveTrainerPlan,type TrainerOffer,type TrainerPlanRecord} from './trainerApi';

import type {Profile} from '../features/guidedCreation/engine';
const TrainerAssessmentPanel=lazy(()=>import('./TrainerAssessmentPanel').then(m=>({default:m.TrainerAssessmentPanel})));
const GuidedCreation=lazy(()=>import('../features/guidedCreation/GuidedCreation').then(m=>({default:m.GuidedCreation})));
const smallButton='min-h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 disabled:opacity-40';
const entry='w-full rounded-xl min-h-10 px-3 border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm';

function InlineIntInput({value,min,max,className,onCommit}:{value:number;min:number;max:number;className:string;onCommit:(next:number)=>void}){
 const [text,setText]=useState(String(value));
 const focused=useRef(false);
 useEffect(()=>{if(!focused.current)setText(String(value));},[value]);
 return <input type="number" min={min} max={max} className={className} value={text}
   onFocus={()=>{focused.current=true;}}
   onChange={e=>{
     const raw=e.target.value;
     setText(raw);
     if(raw.trim()==='')return;
     const parsed=Math.floor(Number(raw));
     if(Number.isFinite(parsed)&&parsed>=min)onCommit(Math.min(max,parsed));
   }}
   onBlur={()=>{
     focused.current=false;
     const parsed=Number(text);
     const next=text.trim()===''?(min===0?0:value):Math.max(min,Math.min(max,Math.floor(Number.isFinite(parsed)?parsed:value)));
     setText(String(next));
     if(next!==value)onCommit(next);
   }}
 />;
}

export function TrainerWorkspace({userId,onClose,onUseInMyAccount}:{userId:string;onClose:()=>void;onUseInMyAccount:(plan:WorkoutPlan)=>boolean}){
  const [records,setRecords]=useState<TrainerPlanRecord[]>([]);
  const [selected,setSelected]=useState<TrainerPlanRecord|null>(null);
  const [draft,setDraft]=useState<WorkoutPlan|null>(null);
  const [studentEmail,setStudentEmail]=useState('');
  const [studentQuery,setStudentQuery]=useState('');
  const [creatingOpen,setCreatingOpen]=useState(false);
  const [guidedOpen,setGuidedOpen]=useState(false);
  const [assessmentOpen,setAssessmentOpen]=useState(false);
  const [guidedProfile,setGuidedProfile]=useState<Profile|undefined>();
  const [newStudentName,setNewStudentName]=useState('');
  const [newSourceId,setNewSourceId]=useState('');
  const [activeSplitId,setActiveSplitId]=useState('');
  const [activeExerciseId,setActiveExerciseId]=useState('');
  const [editing,setEditing]=useState<WorkoutExercise|null>(null);
  const [adding,setAdding]=useState(false);
  const [importing,setImporting]=useState(false);
  const [exportingPdf,setExportingPdf]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [saving,setSaving]=useState(false);
  const [busy,setBusy]=useState(false);
  const [offers,setOffers]=useState<TrainerOffer[]>([]);
  const [generatedLink,setGeneratedLink]=useState('');
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const sequence=useRef(0);
  const inFlight=useRef(false);
  const currentDraft=useRef(draft);currentDraft.current=draft;
  const emailRef=useRef(studentEmail);emailRef.current=studentEmail;
  const selectedRef=useRef(selected);selectedRef.current=selected;
  const [loading,setLoading]=useState(true);

  const refresh=useCallback(async()=>{
    setLoading(true);
    try{const [all,links]=await Promise.all([listTrainerPlans(userId),listTrainerOffers(userId)]);setRecords(all);setOffers(links);setError('');}
    catch(e){setError(e instanceof Error?e.message:'Falha ao carregar fichas do personal.');}
    finally{setLoading(false);}
  },[userId]);
  useEffect(()=>{void refresh();},[refresh]);

  const openRecord=(record:TrainerPlanRecord)=>{
    if(dirty||saving){setError('As alterações estão sendo salvas. Conclua a gravação antes de trocar de aluno.');return;}
    setSelected(record);setDraft(structuredClone(record.plan));setStudentEmail(record.student_email??'');
    setActiveSplitId(record.plan.splits[0]?.id??'');setActiveExerciseId(record.plan.splits[0]?.exercises[0]?.id??'');
    setGeneratedLink('');setError('');setMessage('');setDirty(false);
  };
  const changeDraft=(next:WorkoutPlan)=>{setDraft({...next,updatedAt:new Date().toISOString()});setDirty(true);sequence.current++;};
  const changeEmail=(value:string)=>{setStudentEmail(value);setDirty(true);sequence.current++;};

  const save=useCallback(async()=>{
    const record=selectedRef.current,plan=currentDraft.current,email=emailRef.current;
    if(!record||!plan||!validateTrainerPlan(plan)||inFlight.current)return false;
    inFlight.current=true;setSaving(true);const version=sequence.current;
    try{
      const updated=await saveTrainerPlan(record,plan,email);
      selectedRef.current=updated;
      setSelected(updated);
      setRecords(prev=>prev.map(x=>x.id===updated.id?updated:x));
      if(version===sequence.current){setDirty(false);setMessage('Ficha salva na nuvem.');}
      setError('');return true;
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar.');return false;}
    finally{inFlight.current=false;setSaving(false);}
  },[]);

  useEffect(()=>{if(!dirty||!selected||!draft||saving)return;const timer=window.setTimeout(()=>void save(),950);return()=>clearTimeout(timer);},[dirty,selected,draft,studentEmail,saving,save]);

  const closeWorkspace=async()=>{
    if(saving||inFlight.current){setError('O salvamento está em andamento. Confira a confirmação antes de sair.');return;}
    if(!dirty){onClose();return;}
    const version=sequence.current;
    const saved=await save();
    if(saved&&version===sequence.current)onClose();
    else setError('Existem alterações ainda não salvas. Continue no editor e salve novamente.');
  };

  useEffect(()=>{
    if(!dirty)return;
    const protect=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',protect);
    return()=>window.removeEventListener('beforeunload',protect);
  },[dirty]);

  const createPlanFromForm=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(dirty||saving){setError('Conclua a gravação atual antes de criar outra ficha.');return;}
    const trimmed=newStudentName.trim();
    if(!trimmed)return;
    setBusy(true);
    try{
      const sourceRecord=records.find(r=>r.id===newSourceId);
      const basePlan=sourceRecord?clonePlanAsNewStudent(sourceRecord.plan,trimmed):createTrainerDraft(trimmed);
      const created=await createTrainerPlan(userId,basePlan);
      setRecords(p=>[created,...p]);
      setCreatingOpen(false);
      setNewStudentName('');
      setNewSourceId('');
      openRecord(created);
    }
    catch(err){setError(err instanceof Error?err.message:'Falha ao criar ficha.');}
    finally{setBusy(false);}
  };

  const createGuidedPlan=async(plan:WorkoutPlan):Promise<boolean>=>{
    if(dirty||saving||busy)throw Error('Conclua a gravacao atual antes de criar outra ficha.');
    setBusy(true);
    try{
      const created=await createTrainerPlan(userId,plan);
      setRecords(p=>[created,...p]);setCreatingOpen(false);setNewStudentName('');setNewSourceId('');
      openRecord(created);return true;
    }finally{setBusy(false);}
  };

  const duplicateCurrentForStudent=async()=>{
    if(!draft||dirty||saving||busy)return;
    const name=window.prompt('Nome do novo aluno para receber cópia desta ficha:',`${draft.studentName} (cópia)`);
    if(name===null||!name.trim())return;
    setBusy(true);
    try{
      const created=await createTrainerPlan(userId,clonePlanAsNewStudent(draft,name.trim()));
      setRecords(p=>[created,...p]);
      openRecord(created);
      setMessage(`Cópia criada para ${name.trim()}.`);
    }
    catch(err){setError(err instanceof Error?err.message:'Falha ao duplicar ficha.');}
    finally{setBusy(false);}
  };

  const remove=async()=>{
    if(!selected||busy||dirty||saving)return;
    if(!window.confirm(`Excluir a ficha de ${selected.student_name}? Os links desse plano serão invalidados. O diário pessoal do aluno não será afetado.`))return;
    setBusy(true);
    try{await deleteTrainerPlan(selected);setRecords(prev=>prev.filter(x=>x.id!==selected.id));setSelected(null);setDraft(null);setMessage('Ficha removida.');setError('');}
    catch(e){setError(e instanceof Error?e.message:'Falha ao remover.');}finally{setBusy(false);}
  };

  const send=async()=>{
    if(!selected||!draft||dirty||saving){setError('Aguarde o salvamento antes de compartilhar.');return;}
    if(!draft.splits.some(s=>s.exercises.length>0)){setError('Adicione pelo menos um exercício antes de enviar a ficha.');return;}
    setBusy(true);try{const url=await createTrainerOffer(selected,studentEmail,30);setGeneratedLink(url);setOffers(await listTrainerOffers(userId));setMessage('Convite de 30 dias criado. O aluno deverá aceitar antes de alterar a própria ficha.');setError('');}
    catch(e){setError(e instanceof Error?e.message:'Falha ao criar convite.');}finally{setBusy(false);}
  };

  const deleteOffer=async(id:string)=>{
    if(!selected||!window.confirm('Revogar este convite?'))return;
    try{await revokeTrainerOffer(userId,id);setOffers(await listTrainerOffers(userId));setMessage('Convite revogado.');setGeneratedLink('');}
    catch(e){setError(e instanceof Error?e.message:'Falha ao revogar convite.');}
  };

  const filteredRecords=useMemo(()=>{
    const q=studentQuery.trim().toLowerCase();
    if(!q)return records;
    return records.filter(r=>
      r.student_name.toLowerCase().includes(q)
      ||(r.student_email??'').toLowerCase().includes(q)
      ||r.plan.planTitle.toLowerCase().includes(q)
    );
  },[records,studentQuery]);

  const splitIndex=draft?.splits.findIndex(s=>s.id===activeSplitId)??-1;
  const split=splitIndex>=0?draft?.splits[splitIndex]:draft?.splits[0];
  const resolvedSplitIndex=draft?.splits.findIndex(s=>s.id===split?.id)??0;
  const activeExercise=split?.exercises.find(x=>x.id===activeExerciseId)??split?.exercises[0];
  const activeExerciseIndex=split?.exercises.findIndex(x=>x.id===activeExercise?.id)??-1;
  const splitOffers=useMemo(()=>offers.filter(x=>x.trainer_plan_id===selected?.id),[offers,selected]);

  const updateSplit=(fn:(s:typeof split)=>typeof split)=>{
    if(!draft||!split)return;
    const changed=fn(split);if(!changed)return;
    changeDraft({...draft,splits:draft.splits.map(s=>s.id===split.id?changed:s)});
  };
  const updateExercise=(ex:WorkoutExercise)=>{if(!draft||!split)return;changeDraft(updateTrainerExercise(draft,split.id,ex));setEditing(null);};
  const patchExerciseInline=(ex:WorkoutExercise,patch:Partial<WorkoutExercise>)=>{
    if(!draft||!split)return;
    changeDraft(updateTrainerExercise(draft,split.id,patchTrainerExerciseInline(ex,patch)));
  };
  const moveExercise=(id:string,delta:number)=>updateSplit(s=>{if(!s)return s;const i=s.exercises.findIndex(e=>e.id===id),j=i+delta;if(i<0||j<0||j>=s.exercises.length)return s;const exercises=[...s.exercises];[exercises[i],exercises[j]]=[exercises[j],exercises[i]];return {...s,exercises};});
  const duplicateExercise=(id:string)=>{if(!draft||!split)return;changeDraft(duplicateTrainerExercise(draft,split.id,id));};
  const removeExercise=(ex:WorkoutExercise)=>{if(window.confirm(`Remover ${ex.name} desta ficha?`))updateSplit(s=>s?{...s,exercises:s.exercises.filter(x=>x.id!==ex.id)}:s);};
  const handleImported=(p:WorkoutPlan)=>{if(!validateTrainerPlan(p))return false;const imported=cloneForStudent(p);changeDraft({...imported,studentName:draft?.studentName||p.studentName});setActiveSplitId(imported.splits[0]?.id??'');setImporting(false);setMessage('Ficha importada para este aluno; salvamento automático em andamento.');return true;};
  const usePersonal=()=>{if(!draft)return;if(onUseInMyAccount(draft))onClose();};

  const whatsappInviteUrl=generatedLink
    ? `https://wa.me/?text=${encodeURIComponent(`Olá ${draft?.studentName||''}! Segue sua ficha no Meu Treino (${draft?.planTitle||''}): ${generatedLink}`)}`
    : '';
  const nativeInviteShare=async()=>{
    if(!generatedLink||typeof navigator==='undefined'||typeof navigator.share!=='function')return;
    try{await navigator.share({title:draft?.planTitle||'Ficha Meu Treino',text:`Ficha de treino — ${draft?.studentName||''}`,url:generatedLink});}
    catch{ /* ignore cancel */ }
  };

  return <div role="dialog" aria-modal="true" aria-label="Espaço do personal" className="fixed inset-0 z-[65] bg-white dark:bg-[#0A0A0A] text-neutral-900 dark:text-neutral-100 overflow-y-auto">
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 pb-20 space-y-5">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Espaço do personal</p>
          <h1 className="text-xl sm:text-2xl font-bold">Meus alunos e fichas</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Monte fichas rápidas, baixe em PDF ou envie convites. O aluno mantém seu próprio histórico.</p>
        </div>
        <div className="flex gap-2">
          <button className={smallButton} onClick={()=>void refresh()}><RefreshCw size={14}/> Atualizar</button>
          <button className={smallButton} onClick={()=>void closeWorkspace()}><ArrowLeft size={14}/> Minha ficha</button>
        </div>
      </header>
      {error&&<p role="alert" className="border border-red-300 text-red-700 dark:text-red-300 rounded-xl p-3 text-xs">{error}</p>}
      {message&&<p role="status" className="text-xs text-neutral-700 dark:text-neutral-300 font-medium">{message}</p>}

      <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-4">
        <aside className="space-y-2.5">
          <button type="button" className="w-full min-h-11 bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors" onClick={()=>{setCreatingOpen(v=>!v);setNewSourceId(selected?.id??'');}} disabled={busy||saving}>
            <Plus size={16}/> Nova ficha / aluno
          </button>

          <button type="button" className={smallButton+' w-full justify-center'} disabled={dirty||saving||busy} onClick={()=>setAssessmentOpen(true)}><BookOpen size={14}/> Avaliações por link</button>
          {assessmentOpen&&<Suspense fallback={<div role="status">Carregando avaliações...</div>}><TrainerAssessmentPanel userId={userId} onClose={()=>setAssessmentOpen(false)} onUse={(name,profile)=>{if(dirty||saving||busy)return;setNewStudentName(name);setGuidedProfile(profile);setAssessmentOpen(false);setGuidedOpen(true)}}/></Suspense>}
          {guidedOpen && <Suspense fallback={<div role="status">Preparando sugestão...</div>}><GuidedCreation initialMode="questions" initialProfile={guidedProfile} studentName={newStudentName.trim()} onClose={()=>setGuidedOpen(false)} onApply={createGuidedPlan}/></Suspense>}
          {creatingOpen && (
            <form onSubmit={createPlanFromForm} className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171717] p-3 space-y-2.5">
              <label className="block text-xs text-neutral-600 dark:text-neutral-400">
                Nome do aluno
                <input autoFocus required maxLength={140} className={entry+' mt-1'} placeholder="Ex.: Ana Paula" value={newStudentName} onChange={e=>setNewStudentName(e.target.value)}/>
              </label>
              {records.length>0 && (
                <label className="block text-xs text-neutral-600 dark:text-neutral-400">
                  Começar a partir de
                  <select className={entry+' mt-1'} value={newSourceId} onChange={e=>setNewSourceId(e.target.value)}>
                    <option value="">Ficha em branco</option>
                    {records.map(r=><option key={r.id} value={r.id}>Modelo: {r.student_name} ({r.plan.planTitle})</option>)}
                  </select>
                </label>
              )}
              <div className="flex gap-2 justify-end">
                <button type="button" className={smallButton} onClick={()=>setCreatingOpen(false)}>Cancelar</button>
                <button type="button" disabled={busy||saving||dirty||!newStudentName.trim()} className={smallButton} onClick={()=>{setGuidedProfile(undefined);setGuidedOpen(true)}}>Guiado</button>
                <button type="submit" disabled={busy||!newStudentName.trim()} className="min-h-10 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-semibold disabled:opacity-40">Criar</button>
              </div>
            </form>
          )}

          {records.length>2 && (
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"/>
              <input aria-label="Buscar aluno ou ficha" className={entry+' pl-8 text-xs'} placeholder="Buscar aluno ou ficha..." value={studentQuery} onChange={e=>setStudentQuery(e.target.value)}/>
            </div>
          )}

          {loading?<p className="text-xs text-neutral-500 p-3">Carregando fichas…</p>:(records.length===0?<p className="text-xs text-neutral-500 p-3">Nenhum aluno ainda. Crie a primeira ficha.</p>:filteredRecords.length===0?<p className="text-xs text-neutral-500 p-3">Nenhum aluno encontrado para "{studentQuery}".</p>:filteredRecords.map(rec=>(
            <button key={rec.id} disabled={saving||dirty} onClick={()=>openRecord(rec)} className={`w-full text-left p-3 rounded-xl border transition-colors ${selected?.id===rec.id?'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-900':'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717]'}`}>
              <span className="text-sm font-semibold block truncate">{rec.student_name}</span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate block">{rec.plan.planTitle} · {rec.plan.splits.length} {rec.plan.splits.length===1?'treino':'treinos'}</span>
            </button>
          )))}
        </aside>

        <section className="min-w-0 space-y-4">
          {!draft||!selected?<div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-9 text-center text-sm text-neutral-500 dark:text-neutral-400"><UserRound className="mx-auto mb-3"/> Selecione um aluno ou crie uma ficha. Seus treinos pessoais não serão alterados.</div>:<>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="flex gap-2 items-center justify-between flex-wrap">
                <strong className="text-sm">Ficha de {draft.studentName}</strong>
                <span className={`text-xs ${dirty?'text-amber-700 dark:text-amber-400':'text-neutral-700 dark:text-neutral-300'}`}>{saving?'Salvando…':dirty?'Alterações pendentes':'Salva na nuvem'}</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                <label className="text-xs text-neutral-500 dark:text-neutral-400">Nome do aluno<input className={entry+' mt-1'} value={draft.studentName} maxLength={140} onChange={e=>changeDraft({...draft,studentName:e.target.value})}/></label>
                <label className="text-xs text-neutral-500 dark:text-neutral-400">E-mail do aluno (opcional; restringe o convite)<input className={entry+' mt-1'} type="email" value={studentEmail} placeholder="aluno@gmail.com" onChange={e=>changeEmail(e.target.value)}/></label>
                <label className="text-xs text-neutral-500 dark:text-neutral-400">Título da ficha<input className={entry+' mt-1'} value={draft.planTitle} maxLength={180} onChange={e=>changeDraft({...draft,planTitle:e.target.value})}/></label>
                <label className="text-xs text-neutral-500 dark:text-neutral-400">Objetivo<input className={entry+' mt-1'} value={draft.goal??''} onChange={e=>changeDraft({...draft,goal:e.target.value})}/></label>
                <label className="text-xs text-neutral-500 dark:text-neutral-400 sm:col-span-2">Ciclo / validade<input className={entry+' mt-1'} placeholder="Ex.: 8 semanas · Foco hipertrofia" maxLength={140} value={draft.cycle??''} onChange={e=>changeDraft({...draft,cycle:e.target.value})}/></label>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button type="button" className="min-h-10 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-semibold inline-flex items-center gap-1.5" onClick={()=>setExportingPdf(true)}>
                  <FileDown size={14}/> Baixar PDF
                </button>
                <button type="button" className={smallButton} disabled={dirty||saving||busy} onClick={()=>void duplicateCurrentForStudent()}><CopyPlus size={14}/> Duplicar para aluno</button>
                <button type="button" className={smallButton} onClick={()=>setImporting(true)}><Import size={14}/> Importar PDF/texto</button>
                <button type="button" className={smallButton} disabled={!dirty||saving} onClick={()=>void save()}><Save size={14}/> Salvar agora</button>
                <button type="button" className={smallButton} disabled={dirty||saving} onClick={usePersonal}><BookOpen size={14}/> Usar na minha conta</button>
                <button type="button" className={smallButton+' text-red-600 dark:text-red-400'} disabled={dirty||saving} onClick={()=>void remove()}><Trash2 size={14}/> Excluir ficha</button>
              </div>

              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-3 space-y-2">
                <div className="flex items-center gap-2 justify-between flex-wrap">
                  <h3 className="text-sm font-semibold">Enviar para o aluno</h3>
                  <button disabled={busy||saving||dirty} className="min-h-10 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-40" onClick={()=>void send()}>
                    <Link2 size={14}/> Criar convite
                  </button>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">O aluno abre o link e escolhe importar para a própria conta, sem perder o histórico anterior.</p>
                {generatedLink&&(
                  <div className="flex flex-wrap gap-2">
                    <input aria-label="Link de convite" readOnly value={generatedLink} className={entry+' flex-1 min-w-[200px] text-xs font-mono'}/>
                    <button type="button" className={smallButton} onClick={()=>{void navigator.clipboard.writeText(generatedLink).then(()=>setMessage('Link copiado.')).catch(()=>setError('Copie o texto manualmente.'));}}><Copy size={14}/> Copiar</button>
                    <a href={whatsappInviteUrl} target="_blank" rel="noopener noreferrer" className={smallButton}><MessageCircle size={14}/> WhatsApp</a>
                    {typeof navigator!=='undefined'&&typeof navigator.share==='function'&&<button type="button" className={smallButton} onClick={()=>void nativeInviteShare()}><Share2 size={14}/> Compartilhar</button>}
                  </div>
                )}
                {splitOffers.filter(o=>!o.revoked_at&&new Date(o.expires_at).getTime()>Date.now()).map(o=>(
                  <div key={o.id} className="flex justify-between items-center text-xs text-neutral-500 dark:text-neutral-400 gap-2">
                    <span>Convite ativo · {o.recipient_email||'Link aberto'} · vence {new Date(o.expires_at).toLocaleDateString('pt-BR')}</span>
                    <button type="button" className="text-red-600 dark:text-red-400" onClick={()=>void deleteOffer(o.id)}>Revogar</button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {draft.splits.map(s=>(
                <button key={s.id} type="button" className={`min-h-10 px-3 rounded-xl whitespace-nowrap text-xs font-semibold border ${split?.id===s.id?'border-neutral-900 dark:border-white bg-neutral-900 dark:bg-white text-white dark:text-neutral-950':'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'}`} onClick={()=>{setActiveSplitId(s.id);setActiveExerciseId(s.exercises[0]?.id??'');}}>
                  {s.code} ({s.exercises.length})
                </button>
              ))}
              <button type="button" className={smallButton} onClick={()=>{const next=addTrainerSplit(draft);changeDraft(next);setActiveSplitId(next.splits.at(-1)?.id??'');setActiveExerciseId('');}}>
                <FolderPlus size={14}/> Nova divisão
              </button>
            </div>

            {split&&<div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
              <div className="space-y-3">
                <div className="p-3 bg-white dark:bg-[#171717] border border-neutral-200 rounded-xl dark:border-neutral-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{split.code} — {split.title}</strong>
                    <div className="flex flex-wrap gap-2 items-center">
                      <button type="button" className="text-neutral-900 dark:text-neutral-100 underline underline-offset-2 text-xs font-medium" onClick={()=>{const v=window.prompt('Nome deste treino',split.title);if(v?.trim())updateSplit(s=>s?{...s,title:v.trim()}:s);}}>Renomear</button>
                      <button type="button" className="text-neutral-900 dark:text-neutral-100 underline underline-offset-2 text-xs font-medium" onClick={()=>{const next=duplicateTrainerSplit(draft,split.id);changeDraft(next);const created=next.splits[resolvedSplitIndex+1];if(created)setActiveSplitId(created.id);}}>Duplicar treino</button>
                      {draft.splits.length>1&&<>
                        <button type="button" disabled={resolvedSplitIndex===0} className="text-xs text-neutral-600 dark:text-neutral-300 disabled:opacity-40" onClick={()=>changeDraft(reorderTrainerSplits(draft,resolvedSplitIndex,resolvedSplitIndex-1))}>Mover ←</button>
                        <button type="button" disabled={resolvedSplitIndex===draft.splits.length-1} className="text-xs text-neutral-600 dark:text-neutral-300 disabled:opacity-40" onClick={()=>changeDraft(reorderTrainerSplits(draft,resolvedSplitIndex,resolvedSplitIndex+1))}>Mover →</button>
                        <button type="button" className="text-xs text-red-600 dark:text-red-400" onClick={()=>{if(!window.confirm('Excluir esta divisão?'))return;changeDraft({...draft,splits:draft.splits.filter(s=>s.id!==split.id)});setActiveSplitId(draft.splits.find(s=>s.id!==split.id)?.id??'');}}>Remover</button>
                      </>}
                    </div>
                  </div>
                  <label className="block text-xs text-neutral-500 dark:text-neutral-400">Foco<input className={entry+' mt-1'} value={split.focus} onChange={e=>updateSplit(s=>s?{...s,focus:e.target.value}:s)}/></label>
                </div>

                <button type="button" className={smallButton} onClick={()=>setAdding(true)}><Plus size={14}/> Adicionar exercício</button>
                {split.exercises.length===0&&<p className="text-sm text-neutral-500 dark:text-neutral-400 border border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl p-5">Treino vazio. Adicione exercícios pelo catálogo ou importe uma ficha.</p>}

                {split.exercises.map((ex,i)=>{
                  const isFocused=activeExercise?.id===ex.id;
                  return (
                    <div key={ex.id} className={`rounded-xl p-3 border bg-white dark:bg-[#171717] space-y-2.5 ${isFocused?'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-900/60':'border-neutral-200 dark:border-neutral-800'}`}>
                      <div className="flex gap-2 items-start">
                        <button type="button" className="text-left flex-1 min-w-0" onClick={()=>setActiveExerciseId(ex.id)}>
                          <p className="font-semibold text-sm">{i+1}. {ex.name}</p>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{prescriptionHeadline(ex)} · {recoveryHeadline(ex)} · {ex.equipment||'Equipamento a confirmar'}</p>
                        </button>
                        <div className="flex gap-1 flex-wrap shrink-0">
                          <button type="button" className={smallButton} title="Duplicar exercício" aria-label={`Duplicar ${ex.name}`} onClick={()=>duplicateExercise(ex.id)}><CopyPlus size={14}/></button>
                          <button type="button" className={smallButton} disabled={i===0} aria-label={"Mover "+ex.name+" para cima"} onClick={()=>moveExercise(ex.id,-1)}><ArrowUp size={14}/></button>
                          <button type="button" className={smallButton} disabled={i===split.exercises.length-1} aria-label={"Mover "+ex.name+" para baixo"} onClick={()=>moveExercise(ex.id,1)}><ArrowDown size={14}/></button>
                          <button type="button" className={smallButton} aria-label="Editar exercício" title="Editar exercício" onClick={()=>setEditing(ex)}><Pencil size={14}/></button>
                          <button type="button" className={smallButton+' text-red-600 dark:text-red-400'} aria-label={`Remover ${ex.name}`} title="Remover exercício" onClick={()=>removeExercise(ex)}><Trash2 size={13}/></button>
                        </div>
                      </div>
                      {isFocused && (() => {
                        const targetMeta = getTargetFieldMeta(ex);
                        return (
                          <div className={`grid gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 ${targetMeta.showTarget ? 'grid-cols-3' : 'grid-cols-2'}`}>
                            <label className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              Séries
                              <InlineIntInput key={`${ex.id}-sets`} value={ex.sets} min={1} max={30} className={entry+' mt-0.5 font-mono'} onCommit={next=>patchExerciseInline(ex,{sets:next})}/>
                            </label>
                            {targetMeta.showTarget && (
                              <label className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                {targetMeta.label}
                                <input type="text" maxLength={100} className={entry+' mt-0.5 font-mono'} value={ex.reps} onChange={e=>patchExerciseInline(ex,{reps:e.target.value})}/>
                              </label>
                            )}
                            <label className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              Descanso (s)
                              <InlineIntInput key={`${ex.id}-rest`} value={ex.restSeconds} min={0} max={36000} className={entry+' mt-0.5 font-mono'} onCommit={next=>patchExerciseInline(ex,{restSeconds:next,restLabel:undefined})}/>
                            </label>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>

              <aside>
                {activeExercise?<ExerciseDetailPanel key={activeExercise.id} exercise={activeExercise} progress={getExerciseProgress({},activeExercise)} selectedIndex={activeExerciseIndex>=0?activeExerciseIndex:undefined} totalExercises={split.exercises.length} readOnly onStartRest={()=>{}}/>:<div className="rounded-xl p-5 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-500 dark:text-neutral-400">Selecione um exercício para conferir a execução.</div>}
              </aside>
            </div>}
          </>}
        </section>
      </div>
    </div>

    {adding&&split&&<AddExerciseModal isOpen splitCode={split.code} onClose={()=>setAdding(false)} onAdd={ex=>{updateSplit(s=>s?{...s,exercises:[...s.exercises,ex]}:s);setActiveExerciseId(ex.id);}}/>}
    {editing&&<EditExerciseModal exercise={editing} onSave={updateExercise} onClose={()=>setEditing(null)}/>}
    {importing&&<ImportModal isOpen={true} onClose={()=>setImporting(false)} onApplyPlan={handleImported}/>}
    {exportingPdf&&draft&&<ExportPdfModal open={exportingPdf} plan={draft} userId={userId} activeSplitId={split?.id} onClose={()=>setExportingPdf(false)}/>}
  </div>;
}
