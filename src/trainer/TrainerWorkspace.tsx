import {prescriptionHeadline,recoveryHeadline} from '../utils/trainingPrescription';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowUp,ArrowDown,BookOpen,Copy,FolderPlus,Import,Link2,Pencil,Plus,RefreshCw,Save,Trash2,UserRound} from 'lucide-react';
import {AddExerciseModal} from '../components/AddExerciseModal';
import {EditExerciseModal} from '../components/EditExerciseModal';
import {ExerciseDetailPanel} from '../components/ExerciseDetailPanel';
import {ImportModal} from '../components/ImportModal';
import {getExerciseProgress} from '../utils/workoutLogic';
import type {WorkoutExercise,WorkoutPlan} from '../types/workout';
import {addTrainerSplit,createTrainerDraft,cloneForStudent,updateTrainerExercise,validateTrainerPlan} from './planUtils';
import {createTrainerOffer,createTrainerPlan,deleteTrainerPlan,listTrainerOffers,listTrainerPlans,revokeTrainerOffer,saveTrainerPlan,type TrainerOffer,type TrainerPlanRecord} from './trainerApi';

const smallButton='min-h-10 px-3 rounded-xl border border-stone-200 dark:border-zinc-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5';
const entry='w-full rounded-xl min-h-10 px-3 border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm';

export function TrainerWorkspace({userId,onClose,onUseInMyAccount}:{userId:string;onClose:()=>void;onUseInMyAccount:(plan:WorkoutPlan)=>boolean}){
 const [records,setRecords]=useState<TrainerPlanRecord[]>([]);
 const [selected,setSelected]=useState<TrainerPlanRecord|null>(null);
 const [draft,setDraft]=useState<WorkoutPlan|null>(null);
 const [studentEmail,setStudentEmail]=useState('');
 const [activeSplitId,setActiveSplitId]=useState('');
 const [activeExerciseId,setActiveExerciseId]=useState('');
 const [editing,setEditing]=useState<WorkoutExercise|null>(null);
 const [adding,setAdding]=useState(false);
 const [importing,setImporting]=useState(false);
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
 const newRecord=async()=>{
  if(dirty||saving){setError('Conclua a gravação atual antes de criar outra ficha.');return;}
  const name=window.prompt('Nome do aluno (ou identificação para seu controle):','Novo aluno');
  if(name===null||!name.trim())return;
  setBusy(true);
  try{const created=await createTrainerPlan(userId,createTrainerDraft(name.trim()));setRecords(p=>[created,...p]);openRecord(created);}
  catch(e){setError(e instanceof Error?e.message:'Falha ao criar ficha.');}finally{setBusy(false);}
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
 const split=draft?.splits.find(s=>s.id===activeSplitId)??draft?.splits[0];
 const activeExercise=split?.exercises.find(x=>x.id===activeExerciseId)??split?.exercises[0];
 const splitOffers=useMemo(()=>offers.filter(x=>x.trainer_plan_id===selected?.id),[offers,selected]);
 const updateSplit=(fn:(s:typeof split)=>typeof split)=>{
  if(!draft||!split)return;
  const changed=fn(split);if(!changed)return;
  changeDraft({...draft,splits:draft.splits.map(s=>s.id===split.id?changed:s)});
 };
 const updateExercise=(ex:WorkoutExercise)=>{if(!draft||!split)return;changeDraft(updateTrainerExercise(draft,split.id,ex));setEditing(null);};
 const moveExercise=(id:string,delta:number)=>updateSplit(s=>{if(!s)return s;const i=s.exercises.findIndex(e=>e.id===id),j=i+delta;if(i<0||j<0||j>=s.exercises.length)return s;const exercises=[...s.exercises];[exercises[i],exercises[j]]=[exercises[j],exercises[i]];return {...s,exercises};});
 const removeExercise=(ex:WorkoutExercise)=>{if(window.confirm(`Remover ${ex.name} desta ficha?`))updateSplit(s=>s?{...s,exercises:s.exercises.filter(x=>x.id!==ex.id)}:s);};
 const handleImported=(p:WorkoutPlan)=>{if(!validateTrainerPlan(p))return false;const imported=cloneForStudent(p);changeDraft({...imported,studentName:draft?.studentName||p.studentName});setActiveSplitId(imported.splits[0]?.id??'');setImporting(false);setMessage('Ficha importada para este aluno; salvamento automático em andamento.');return true;};
 const usePersonal=()=>{if(!draft)return;if(onUseInMyAccount(draft))onClose();};
 return <div role="dialog" aria-modal="true" aria-label="Espaço do personal" className="fixed inset-0 z-[65] bg-[#FAFAF9] dark:bg-[#0D0D0E] text-stone-900 dark:text-zinc-100 overflow-y-auto">
  <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 pb-20 space-y-5">
   <header className="flex items-center justify-between gap-3 flex-wrap"><div><p className="text-xs text-teal-700 dark:text-teal-400">Espaço do personal</p><h1 className="text-xl sm:text-2xl font-bold">Meus alunos e fichas</h1><p className="text-xs text-stone-500">Cada ficha é independente e salva no seu espaço. O aluno decide quando adotá-la.</p></div><div className="flex gap-2"><button className={smallButton} onClick={()=>void refresh()}><RefreshCw size={14}/> Atualizar</button><button className={smallButton} onClick={()=>void closeWorkspace()}><ArrowLeft size={14}/> Minha ficha</button></div></header>
   {error&&<p role="alert" className="border border-red-300 text-red-700 dark:text-red-300 rounded-xl p-3 text-xs">{error}</p>}
   {message&&<p role="status" className="text-xs text-teal-700 dark:text-teal-300">{message}</p>}
   <div className="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-4">
    <aside className="space-y-2"><button type="button" className="w-full min-h-11 bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2" onClick={()=>void newRecord()} disabled={busy||saving}><Plus size={16}/> Nova ficha / aluno</button>
      {loading?<p className="text-xs text-stone-500 p-3">Carregando fichas…</p>:(records.length===0?<p className="text-xs text-stone-500 p-3">Nenhum aluno ainda. Crie a primeira ficha.</p>:records.map(rec=><button key={rec.id} disabled={saving||dirty} onClick={()=>openRecord(rec)} className={`w-full text-left p-3 rounded-xl border transition-colors ${selected?.id===rec.id?'border-teal-600 bg-teal-50 dark:bg-teal-950/30':'border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#171719]'}`}><span className="text-sm font-semibold block truncate">{rec.student_name}</span><span className="text-xs text-stone-500 truncate block">{rec.plan.planTitle} · {rec.plan.splits.length} treinos</span></button>))}
    </aside>
    <section className="min-w-0 space-y-4">
      {!draft||!selected?<div className="rounded-2xl border border-dashed p-9 text-center text-sm text-stone-500"><UserRound className="mx-auto mb-3"/> Selecione um aluno ou crie uma ficha. Seus treinos pessoais não serão alterados.</div>:<>
      <div className="p-4 rounded-2xl bg-white dark:bg-[#171719] border border-stone-200 dark:border-zinc-800 space-y-3">
       <div className="flex gap-2 items-center justify-between flex-wrap"><strong className="text-sm">Ficha de {draft.studentName}</strong><span className={`text-xs ${dirty?'text-amber-700':'text-teal-700 dark:text-teal-300'}`}>{saving?'Salvando…':dirty?'Alterações pendentes':'Salva no Supabase'}</span></div>
       <div className="grid sm:grid-cols-2 gap-2"><label className="text-xs text-stone-500">Nome do aluno<input className={entry+' mt-1'} value={draft.studentName} maxLength={140} onChange={e=>changeDraft({...draft,studentName:e.target.value})}/></label><label className="text-xs text-stone-500">E-mail do aluno (opcional; restringe o convite)<input className={entry+' mt-1'} type="email" value={studentEmail} placeholder="aluno@gmail.com" onChange={e=>changeEmail(e.target.value)}/></label><label className="text-xs text-stone-500">Título da ficha<input className={entry+' mt-1'} value={draft.planTitle} maxLength={180} onChange={e=>changeDraft({...draft,planTitle:e.target.value})}/></label><label className="text-xs text-stone-500">Objetivo<input className={entry+' mt-1'} value={draft.goal??''} onChange={e=>changeDraft({...draft,goal:e.target.value})}/></label></div>
       <div className="flex gap-2 flex-wrap"><button className={smallButton} onClick={()=>setImporting(true)}><Import size={14}/> Importar PDF/texto</button><button className={smallButton} disabled={!dirty||saving} onClick={()=>void save()}><Save size={14}/> Salvar agora</button><button className={smallButton} disabled={dirty||saving} onClick={usePersonal}><BookOpen size={14}/> Usar na minha conta</button><button className={smallButton+' text-red-600'} disabled={dirty||saving} onClick={()=>void remove()}><Trash2 size={14}/> Excluir ficha</button></div>
       <div className="border-t dark:border-zinc-800 pt-3 space-y-2"><div className="flex items-center gap-2 justify-between flex-wrap"><h3 className="text-sm font-semibold">Enviar para o aluno</h3><button disabled={busy||saving||dirty} className="min-h-10 px-4 rounded-xl bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-2" onClick={()=>void send()}><Link2 size={14}/> Criar convite</button></div><p className="text-xs text-stone-500">O aluno abre o link e escolhe importar para a própria conta. Não altera dados antigos sem confirmação. Se informar o e-mail, somente ele poderá aceitar.</p>{generatedLink&&<div className="flex gap-2"><input aria-label="Link de convite" readOnly value={generatedLink} className={entry+' flex-1 text-xs'}/><button className={smallButton} onClick={()=>{void navigator.clipboard.writeText(generatedLink).then(()=>setMessage('Link copiado.')).catch(()=>setError('Copie o texto manualmente.'));}}><Copy size={14}/> Copiar</button></div>}{splitOffers.filter(o=>!o.revoked_at&&new Date(o.expires_at).getTime()>Date.now()).map(o=><div key={o.id} className="flex justify-between items-center text-xs text-stone-500 gap-2">Convite ativo · {o.recipient_email||'Link aberto'} · vence {new Date(o.expires_at).toLocaleDateString('pt-BR')}<button className="text-red-600" onClick={()=>void deleteOffer(o.id)}>Revogar</button></div>)}</div>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">{draft.splits.map(s=><button key={s.id} className={`min-h-10 px-3 rounded-xl whitespace-nowrap text-xs font-semibold border ${split?.id===s.id?'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300':'border-stone-200 dark:border-zinc-800'}`} onClick={()=>{setActiveSplitId(s.id);setActiveExerciseId(s.exercises[0]?.id??'');}}>{s.code}</button>)}<button className={smallButton} onClick={()=>{const next=addTrainerSplit(draft);changeDraft(next);setActiveSplitId(next.splits.at(-1)?.id??'');setActiveExerciseId('');}}><FolderPlus size={14}/> Nova divisão</button></div>
      {split&&<div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
       <div className="space-y-3"><div className="p-3 bg-white dark:bg-[#171719] border rounded-xl dark:border-zinc-800 space-y-2"><div className="flex justify-between gap-2"><strong>{split.code} — {split.title}</strong><div className="flex gap-2"><button className="text-teal-700 dark:text-teal-300 text-xs" onClick={()=>{const v=window.prompt('Nome deste treino',split.title);if(v?.trim())updateSplit(s=>s?{...s,title:v.trim()}:s);}}>Renomear</button>{draft.splits.length>1&&<button className="text-xs text-red-600" onClick={()=>{if(!window.confirm('Excluir esta divisão?'))return;changeDraft({...draft,splits:draft.splits.filter(s=>s.id!==split.id)});setActiveSplitId(draft.splits.find(s=>s.id!==split.id)?.id??'');}}>Remover</button>}</div></div><label className="block text-xs text-stone-500">Foco<input className={entry+' mt-1'} value={split.focus} onChange={e=>updateSplit(s=>s?{...s,focus:e.target.value}:s)}/></label></div>
       <button className={smallButton} onClick={()=>setAdding(true)}><Plus size={14}/> Adicionar exercício</button>
       {split.exercises.length===0&&<p className="text-sm text-stone-500 border border-dashed rounded-xl p-5">Treino vazio. Adicione exercícios pelo catálogo ou importe uma ficha.</p>}
       {split.exercises.map((ex,i)=><div key={ex.id} className={`rounded-xl p-3 border bg-white dark:bg-[#171719] ${activeExercise?.id===ex.id?'border-teal-600':'border-stone-200 dark:border-zinc-800'}`}><div className="flex gap-2 items-start"><button className="text-left flex-1 min-w-0" onClick={()=>setActiveExerciseId(ex.id)}><p className="font-semibold text-sm">{i+1}. {ex.name}</p><p className="text-xs text-stone-500 mt-1">{prescriptionHeadline(ex)} · {recoveryHeadline(ex)} · {ex.equipment||'Equipamento a confirmar'}</p></button><button className={smallButton} disabled={i===0} aria-label={"Mover "+ex.name+" para cima"} onClick={()=>moveExercise(ex.id,-1)}><ArrowUp size={14}/></button><button className={smallButton} disabled={i===split.exercises.length-1} aria-label={"Mover "+ex.name+" para baixo"} onClick={()=>moveExercise(ex.id,1)}><ArrowDown size={14}/></button><button className={smallButton} aria-label="Editar exercício" title="Editar exercício" onClick={()=>setEditing(ex)}><Pencil size={14}/></button><button className={smallButton+' text-red-600'} title="Remover exercício" onClick={()=>removeExercise(ex)}><Trash2 size={13}/></button></div></div>)}
       </div>
       <aside>{activeExercise?<ExerciseDetailPanel exercise={activeExercise} progress={getExerciseProgress({},activeExercise)} readOnly onStartRest={()=>{}} onWeightChange={()=>{}}/>:<div className="rounded-xl p-5 border text-sm text-stone-500">Selecione um exercício para conferir a execução.</div>}</aside>
      </div>}
      </>}
    </section>
   </div>
  </div>
  {adding&&split&&<AddExerciseModal isOpen splitCode={split.code} onClose={()=>setAdding(false)} onAdd={ex=>{updateSplit(s=>s?{...s,exercises:[...s.exercises,ex]}:s);setActiveExerciseId(ex.id);setAdding(false);}}/>}
  {editing&&<EditExerciseModal exercise={editing} onSave={updateExercise} onClose={()=>setEditing(null)}/>}
  {importing&&<ImportModal isOpen={true} onClose={()=>setImporting(false)} onApplyPlan={handleImported}/>}
 </div>;
}