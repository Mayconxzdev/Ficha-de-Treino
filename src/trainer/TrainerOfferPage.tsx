import {useEffect,useState} from 'react';
import type {User} from '@supabase/supabase-js';
import {ArrowLeft,CheckCircle2,Cloud,LockKeyhole,Sun,Moon} from 'lucide-react';
import {readTrainerOffer,type PublicTrainerOffer} from './trainerApi';
import {acceptTrainerOfferForUser} from './accept';
import {ExerciseDetailPanel} from '../components/ExerciseDetailPanel';
import {getExerciseProgress} from '../utils/workoutLogic';
import {PwaStatusBadge} from '../pwa/InstallApp';

export function TrainerOfferPage({token,user,onSignIn,onExit}:{token:string;user:User|null;onSignIn:()=>void;onExit:()=>void}){
 const [data,setData]=useState<PublicTrainerOffer|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [selectedSplit,setSelectedSplit]=useState('');
 const [selectedExercise,setSelectedExercise]=useState('');
 const [dark,setDark]=useState(()=>{try{return localStorage.getItem('ficha_theme_v1')==='dark';}catch{return false;}});
 useEffect(()=>{document.documentElement.classList.toggle('dark',dark);try{localStorage.setItem('ficha_theme_v1',dark?'dark':'light');}catch{}},[dark]);
 useEffect(()=>{let active=true;setBusy(true);readTrainerOffer(token).then(response=>{if(!active)return;setData(response);if(response.plan){setSelectedSplit(response.plan.splits[0]?.id??'');setSelectedExercise(response.plan.splits[0]?.exercises[0]?.id??'');}setError('');}).catch(e=>{if(active){setData(null);setError(e.message||'Não foi possível abrir a ficha.');}}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[token,user?.id]);
 const plan=data?.plan;
 const split=plan?.splits.find(x=>x.id===selectedSplit)??plan?.splits[0];
 const exercise=split?.exercises.find(x=>x.id===selectedExercise)??split?.exercises[0];
 const accept=async()=>{
  if(!user||busy)return;
  setBusy(true);setError('');
  try{
   await acceptTrainerOfferForUser(user.id,token,hasData=>!hasData||window.confirm('Esta conta já tem uma ficha ou histórico. A ficha recebida substituirá a atual; registros locais, histórico, medidas e séries em andamento serão preservados ou arquivados. Continuar?'));
   try{window.sessionStorage.removeItem('ficha_pending_trainer_offer');}catch{}
   window.location.replace(`${window.location.origin}${window.location.pathname}`);
  }catch(e){setError(e instanceof Error?e.message:'Falha ao importar a ficha.');}
  finally{setBusy(false);}
 };
 return <main className="min-h-dvh bg-white dark:bg-[#0A0A0A] text-[#171717] dark:text-[#FAFAFA]">
  <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white/95 dark:bg-[#171717]/95 dark:border-[#303030]"><div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2"><strong>Ficha enviada pelo personal</strong><div className="flex gap-2 items-center"><PwaStatusBadge/><button aria-label="Alternar claro/escuro" className="min-h-10 min-w-10 rounded-xl border border-neutral-200 dark:border-[#303030] grid place-items-center" onClick={()=>setDark(v=>!v)}>{dark?<Sun size={16}/>:<Moon size={16}/>}</button><button onClick={onExit} className="text-xs px-3 min-h-10 rounded-xl border border-neutral-200 dark:border-[#303030] inline-flex items-center gap-1"><ArrowLeft size={14}/> Voltar</button></div></div></header>
  <div className="max-w-6xl mx-auto p-3 sm:p-6 space-y-5">
   {error&&<p role="alert" className="border border-red-300 rounded-xl p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
   {busy&&!data&&<p className="text-sm">Carregando o convite…</p>}
   {data?.requiresAuth&&!plan&&<section className="border border-neutral-200 dark:border-[#303030] bg-white dark:bg-[#171717] rounded-2xl p-6 space-y-4">
     <div className="flex items-start gap-3">
       <LockKeyhole size={20} className="mt-0.5 shrink-0"/>
       <div className="space-y-1">
         <h1 className="text-lg font-bold">Convite exclusivo por conta Google</h1>
         <p className="text-sm text-neutral-600 dark:text-neutral-400">O personal restringiu o acesso desta ficha ao e-mail convidado. Entre com sua conta Google para visualizar e adotar a ficha.</p>
       </div>
     </div>
     <button type="button" disabled={busy} onClick={onSignIn} className="min-h-11 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 px-5 text-sm font-semibold inline-flex gap-2 items-center"><CheckCircle2 size={16}/> Entrar com Google para visualizar</button>
   </section>}
   {plan&&<><section className="border border-neutral-200 dark:border-[#303030] bg-white dark:bg-[#171717] rounded-2xl p-5 space-y-3"><div><p className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Convite de ficha · somente visualização</p><h1 className="text-xl sm:text-2xl font-bold">{plan.planTitle}</h1><p className="text-sm text-neutral-500 dark:text-neutral-400">{plan.studentName} · {plan.goal||'Treino personalizado'} · {plan.splits.length} divisões</p></div><p className="text-xs text-neutral-500 dark:text-neutral-400">Para usar esta ficha no aplicativo e registrar treinos, aceite o convite com sua conta Google. Nenhum dado da sua conta é alterado apenas por abrir este link.</p><button disabled={busy} onClick={user?()=>void accept():onSignIn} className="min-h-11 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 px-5 text-sm font-semibold inline-flex gap-2 items-center"><CheckCircle2 size={16}/>{user?'Usar esta ficha na minha conta':'Entrar com Google para usar'}</button>{data.restricted&&<p className="text-xs text-neutral-500 flex gap-1 items-center"><LockKeyhole size={14}/> Convite destinado a uma conta Google específica.</p>}</section>
    <nav className="flex gap-2 overflow-x-auto pb-1">{plan.splits.map(s=><button key={s.id} onClick={()=>{setSelectedSplit(s.id);setSelectedExercise(s.exercises[0]?.id??'');}} className={`min-h-10 px-3 rounded-xl whitespace-nowrap border text-xs font-medium ${split?.id===s.id?'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950':'border-neutral-200 dark:border-[#303030]'}`}>{s.code}</button>)}</nav>
    <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-4"><div className="space-y-3"><div className="p-4 bg-white dark:bg-[#171717] rounded-xl border border-neutral-200 dark:border-[#303030]"><h2 className="text-lg font-bold">{split?.code} — {split?.title}</h2><p className="text-xs text-neutral-500">{split?.focus}</p></div>{split?.exercises.map((ex,i)=><button key={ex.id} onClick={()=>setSelectedExercise(ex.id)} className={`w-full bg-white dark:bg-[#171717] rounded-xl border p-4 text-left ${ex.id===exercise?.id?'border-neutral-900 dark:border-neutral-100 bg-neutral-50 dark:bg-[#202020]':'border-neutral-200 dark:border-[#303030]'}`}><strong className="text-sm">{String(i+1).padStart(2,'0')} · {ex.name}</strong><p className="text-xs text-neutral-500 mt-1">{ex.prescriptionLabel||`${ex.sets} séries · ${ex.reps}`} · {ex.equipment||'Equipamento a confirmar'} · {ex.restLabel||`${ex.restSeconds}s`}</p></button>)}</div><aside>{exercise?<ExerciseDetailPanel key={exercise.id} exercise={exercise} progress={getExerciseProgress({},exercise)} onStartRest={()=>{}} readOnly/>:<div className="border rounded-2xl p-6 text-sm text-neutral-500">Nenhum exercício nesta divisão.</div>}</aside></div>
   </>}
   <p className="flex items-center justify-center gap-2 text-xs text-stone-500"><Cloud size={14}/> Convite seguro · a ficha fica vinculada à sua conta somente se você aceitar.</p>
  </div>
 </main>;
}