import {useCallback,useEffect,useState} from 'react';
import {ArrowLeft,BookOpen,Cloud,FolderPlus,LockKeyhole,Plus,RefreshCw,Save,ShieldCheck,UserRoundCheck} from 'lucide-react';
import type {User} from '@supabase/supabase-js';
import {sharedAction,type SharedSnapshot} from '../cloud/sharing';
import type {WorkoutPlan,WorkoutExercise} from '../types/workout';
import {EditExerciseModal} from './EditExerciseModal';
import {AddExerciseModal} from './AddExerciseModal';
import {ExerciseVisualStage} from './ExerciseVisualStage';
import {nextSplitCode} from '../utils/splitNaming';

const box='rounded-2xl bg-white dark:bg-[#18181A] border border-stone-200 dark:border-zinc-800 p-4';
function humanDate(date:string){return /^\d{4}-\d{2}-\d{2}$/.test(date)?date.split('-').reverse().join('/'):date;}
export function SharedAccessPage({token,mode,user,onSignIn,onExit}: {token:string;mode:'viewer'|'editor';user:User|null;onSignIn:()=>void;onExit:()=>void}) {
  const [data,setData]=useState<SharedSnapshot|null>(null);
  const [error,setError]=useState('');
  const [working,setWorking]=useState(false);
  const [tab,setTab]=useState<'ficha'|'historico'|'medidas'>('ficha');
  const [splitId,setSplitId]=useState('');
  const [editing,setEditing]=useState<WorkoutExercise|null>(null);
  const [adding,setAdding]=useState(false);
  const [visualId,setVisualId]=useState<string|null>(null);
  const reload=useCallback(async()=>{
    setWorking(true);setError('');
    try {
      const fresh=await sharedAction<SharedSnapshot>('read',token);
      setData(fresh);setSplitId(old=>fresh.plan.splits.some(s=>s.id===old)?old:(fresh.plan.splits[0]?.id??''));
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível abrir este link.');}
    finally{setWorking(false);}
  },[token,user?.id]);
  useEffect(()=>{void reload();},[reload]);
  const savePlan=async (updated:WorkoutPlan)=>{
    if(!data?.allowEdit||!user){setError('Entre com a conta Google convidada para editar a ficha.');return false;}
    setWorking(true);setError('');
    try {
      const saved=await sharedAction<{revision:number;plan:WorkoutPlan}>('edit',token,updated,data.revision);
      setData(old=>old?{...old,plan:saved.plan,revision:saved.revision}:old);
      return true;
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar.');return false;}
    finally{setWorking(false);}
  };
  const active=data?.plan.splits.find(s=>s.id===splitId)??data?.plan.splits[0];
  const canEdit=Boolean(mode==='editor' && data?.allowEdit && user);
  const handleEdit=async(ex:WorkoutExercise)=>{
    if(!data||!active)return;
    const previous=active.exercises.find(x=>x.id===ex.id);
    const changeMovement=Boolean(previous&&(previous.templateId!==ex.templateId||previous.equipment!==ex.equipment||previous.name!==ex.name));
    const savedExercise=changeMovement?{...ex,id:`coach-${crypto.randomUUID()}`} : ex;
    const updated={...data.plan,splits:data.plan.splits.map(s=>s.id===active.id?{...s,exercises:s.exercises.map(x=>x.id===ex.id?savedExercise:x)}:s)};
    if(await savePlan(updated))setEditing(null);
  };
  const handleAdd=async(ex:WorkoutExercise)=>{
    if(!data||!active)return;
    const updated={...data.plan,splits:data.plan.splits.map(s=>s.id===active.id?{...s,exercises:[...s.exercises,ex]}:s)};
    if(await savePlan(updated))setAdding(false);
  };
  const moveExercise=async(id:string,delta:-1|1)=>{
    if(!data||!active)return;
    const list=[...active.exercises];const index=list.findIndex(x=>x.id===id);
    const dest=index+delta;if(index<0||dest<0||dest>=list.length)return;
    [list[index],list[dest]]=[list[dest],list[index]];
    await savePlan({...data.plan,splits:data.plan.splits.map(s=>s.id===active.id?{...s,exercises:list}:s)});
  };
  const remove=async(id:string)=>{
    if(!data||!active||!window.confirm('Remover da ficha? O histórico do aluno continuará preservado.'))return;
    await savePlan({...data.plan,splits:data.plan.splits.map(s=>s.id===active.id?{...s,exercises:s.exercises.filter(x=>x.id!==id)}:s)});
  };
  const addSplit=async()=>{
    if(!data)return;
    const suggested=nextSplitCode(data.plan.splits);
    const name=window.prompt('Nome do novo treino:',suggested)?.trim();
    if(!name)return;
    const id=`split-${crypto.randomUUID()}`;
    if(await savePlan({...data.plan,splits:[...data.plan.splits,{id,code:name.slice(0,40),title:name.slice(0,120),focus:'',exercises:[]}]}))setSplitId(id);
  };
  const renameSplit=async()=>{
    if(!data||!active)return;
    const code=window.prompt('Nome para a aba do treino:',active.code)?.trim();if(!code)return;
    const title=window.prompt('Título do treino:',active.title)?.trim();if(!title)return;
    const focus=window.prompt('Foco:',active.focus);if(focus===null)return;
    await savePlan({...data.plan,splits:data.plan.splits.map(s=>s.id===active.id?{...s,code:code.slice(0,40),title:title.slice(0,120),focus:focus.slice(0,250)}:s)});
  };
  const removeSplit=async()=>{
    if(!data||!active||data.plan.splits.length<=1||!window.confirm(`Excluir ${active.code}? O aluno manterá o histórico de sessões.`))return;
    const next=data.plan.splits.filter(s=>s.id!==active.id);
    if(await savePlan({...data.plan,splits:next}))setSplitId(next[0]?.id??'');
  };
  const userHint=mode==='editor'?'Edição permitida somente à conta Google convidada pelo aluno.':'Link somente de acompanhamento, sem permissão de edição.';
  return <main className="min-h-dvh bg-[#FAFAF9] dark:bg-[#0D0D0E] text-stone-900 dark:text-zinc-100 pb-20">
    <header className="sticky top-0 z-20 bg-white/95 dark:bg-zinc-950/95 border-b border-stone-200 dark:border-zinc-800 backdrop-blur">
      <div className="max-w-5xl mx-auto px-4 flex min-h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-2"><BookOpen className="w-5 h-5 text-teal-600"/><b className="text-sm sm:text-base">Ficha compartilhada</b></div>
        <div className="flex gap-2"><button type="button" className="min-h-10 px-3 rounded-lg border text-xs flex items-center gap-1" onClick={()=>void reload()} disabled={working}><RefreshCw size={14}/> Atualizar</button><button type="button" onClick={onExit} className="min-h-10 px-3 rounded-lg bg-stone-900 text-white dark:bg-white dark:text-black text-xs flex items-center gap-1"><ArrowLeft size={14}/> Minha conta</button></div>
      </div>
    </header>
    <div className="max-w-5xl mx-auto px-4 pt-7 space-y-5">
      {error&&<div role="alert" className="rounded-xl border border-red-300 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200 p-3 text-sm">{error}</div>}
      {!data? <div className={box}>{working?'Abrindo ficha compartilhada...':'Link indisponível. Peça ao aluno um novo compartilhamento.'}</div> : <>
        <section className={box}>
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-teal-700 dark:text-teal-400 flex gap-1 items-center"><ShieldCheck size={14}/>{data.permission==='editor'?'Convite para personal':'Acompanhamento privado'}</p><h1 className="text-xl font-bold mt-2">{data.plan.planTitle || 'Ficha de treino'}</h1><p className="text-sm text-stone-500 dark:text-zinc-400 mt-1">{data.plan.studentName} · {data.plan.splits.length} divisões · {data.plan.goal || 'Treinamento'}</p></div><Cloud className="w-5 h-5 text-teal-500 shrink-0"/></div>
          <p className="text-xs text-stone-500 dark:text-zinc-400 mt-3">{userHint} Atualize a página para consultar novos registros do aluno.</p>
          {mode==='editor'&&!canEdit&&<button onClick={onSignIn} className="min-h-11 bg-teal-700 text-white rounded-xl px-4 text-sm font-semibold mt-3 flex items-center gap-2"><UserRoundCheck size={16}/> Entrar com a conta Google convidada</button>}
          {canEdit&&<p className="text-xs mt-2 text-teal-700 dark:text-teal-300"><Save className="w-4 h-4 inline mr-1"/>Edição autorizada. Alterações na ficha são salvas imediatamente na nuvem.</p>}
        </section>
        <nav aria-label="Informações compartilhadas" className="flex gap-2 flex-wrap">
          {([{id:'ficha',label:'Ficha'},{id:'historico',label:'Treinos e cargas'},{id:'medidas',label:'Medidas e fotos'}] as const).map(t=><button key={t.id} onClick={()=>setTab(t.id)} className={`min-h-11 px-4 rounded-xl text-sm border ${tab===t.id?'bg-teal-700 border-teal-700 text-white':'border-stone-200 dark:border-zinc-700'}`}>{t.label}</button>)}
        </nav>
        {tab==='ficha'&&<div className="space-y-4">
          <div className="flex flex-wrap gap-2">{data.plan.splits.map(s=><button key={s.id} onClick={()=>setSplitId(s.id)} className={`min-h-11 px-3 rounded-xl border text-sm ${s.id===active?.id?'border-teal-600 text-teal-700 dark:text-teal-400 font-semibold':'border-stone-200 dark:border-zinc-700'}`}>{s.code}</button>)}{canEdit&&<button disabled={working} onClick={()=>void addSplit()} className="min-h-11 px-3 rounded-xl border border-teal-500 text-teal-700 dark:text-teal-300 text-sm flex items-center gap-1"><FolderPlus size={16}/> + {nextSplitCode(data.plan.splits)}</button>}</div>
          {active&&<><section className={box}><h2 className="text-xl font-bold">{active.title}</h2><p className="text-sm text-stone-500">{active.focus}</p>{canEdit&&<div className="mt-3 flex flex-wrap gap-2"><button disabled={working} onClick={()=>void renameSplit()} className="text-xs rounded-lg border px-3 py-2">Editar divisão</button><button disabled={working} onClick={()=>void removeSplit()} className="text-xs rounded-lg border px-3 py-2 text-red-600">Excluir divisão</button><button disabled={working} onClick={()=>setAdding(true)} className="text-xs rounded-lg bg-teal-700 text-white px-3 py-2 flex gap-1"><Plus size={14}/> Adicionar exercício</button></div>}</section>
            <div className="space-y-3">{active.exercises.length===0?<div className={box}>Ainda não há exercícios nesta divisão.</div>:active.exercises.map((ex,i)=><article className={box} key={ex.id}><div className="flex items-start justify-between gap-2"><div><span className="text-xs text-stone-500 mr-2">{i+1}</span><b className="text-sm">{ex.name}</b><p className="text-xs text-stone-500 mt-1">{ex.sets} séries · {ex.reps} reps/tempo · {ex.restSeconds}s descanso · {ex.equipment||'Equipamento livre'}</p>{ex.trainingMethod&&<p className="text-xs text-teal-700 dark:text-teal-300 mt-1">Método: {ex.trainingMethod}</p>}{ex.notes&&<p className="text-xs mt-2">{ex.notes}</p>}</div><div className="flex flex-wrap justify-end gap-1 shrink-0"><button type="button" aria-expanded={visualId===ex.id} onClick={()=>setVisualId(v=>v===ex.id?null:ex.id)} className="min-h-10 px-2 rounded-lg border text-xs">{visualId===ex.id?'Ocultar execução':'Ver execução'}</button>{canEdit&&<><button disabled={working||i===0} title="Mover para cima" aria-label={`Subir ${ex.name}`} onClick={()=>void moveExercise(ex.id,-1)} className="min-h-10 px-2 rounded-lg border text-xs disabled:opacity-40">↑</button><button disabled={working||i===active.exercises.length-1} title="Mover para baixo" aria-label={`Descer ${ex.name}`} onClick={()=>void moveExercise(ex.id,1)} className="min-h-10 px-2 rounded-lg border text-xs disabled:opacity-40">↓</button><button disabled={working} onClick={()=>setEditing(ex)} className="min-h-10 px-2 rounded-lg border text-xs">Editar</button><button disabled={working} onClick={()=>void remove(ex.id)} className="min-h-10 px-2 rounded-lg border text-red-600 text-xs">Tirar</button></>}</div></div>{visualId===ex.id&&<div className="mt-4 border-t border-stone-200 dark:border-zinc-800 pt-4 max-w-md"><ExerciseVisualStage key={`${ex.id}-${ex.templateId??''}-${ex.equipment??''}`} exercise={ex}/><p className="mt-2 text-xs text-stone-500">A mídia é exibida somente se corresponder ao movimento cadastrado; confirme equipamentos e técnica com seu personal.</p></div>}</article>)}</div>
          </>}
        </div>}
        {tab==='historico'&&<div className="space-y-4">
          {!data.sessions.length&&!data.progress?<div className={box}>O aluno não compartilhou o histórico e as cargas neste link.</div>:<>
            {data.progress&&<div className={box}><h3 className="font-bold text-sm">Treino em andamento</h3><p className="text-xs text-stone-500 mt-1">Séries ainda não finalizadas também podem aparecer aqui.</p><div className="space-y-2 mt-3">{data.plan.splits.flatMap(s=>s.exercises).filter(ex=>(data.progress?.[ex.id] as {setEntries?:unknown[]} | undefined)?.setEntries?.length).map(ex=>{const p=data.progress?.[ex.id] as {setEntries?:Array<{loadKg:string;actualReps:string;completed:boolean}>};return <div key={ex.id} className="border-t border-stone-200 dark:border-zinc-700 pt-2 text-xs"><b>{ex.name}</b> · {p.setEntries?.filter(x=>x.completed).map((x,i)=>`${i+1}ª ${x.loadKg||'—'} kg × ${x.actualReps||'—'}`).join(' · ')}</div>;})}</div></div>}
            {data.sessions.map(s=><details key={s.id} className={box}><summary className="cursor-pointer"><b>{s.splitLabel}</b><span className="text-xs text-stone-500 block">{humanDate(s.date)} · {s.completedSets}/{s.totalSets} séries</span></summary><div className="mt-3 space-y-2">{s.exercises.filter(x=>x.setsCompleted>0).map(ex=><div key={ex.exerciseId} className="text-sm border-t border-stone-200 dark:border-zinc-800 pt-2"><b>{ex.name}</b><p className="text-xs text-stone-500">{ex.setEntries?.filter(set=>set.completed).map((set,i)=>`${i+1}ª ${set.loadKg||'—'} kg × ${set.actualReps||'—'} reps`).join(' · ') || `${ex.weightKg||'—'} kg · ${ex.setsCompleted} séries`}</p></div>)}</div></details>)}
          </>}
        </div>}
        {tab==='medidas'&&<div className="space-y-3">{data.measurements.length===0?<div className={box}>Este link não inclui as medidas corporais ou ainda não há registros.</div>:data.measurements.map(m=><section key={m.id} className={box}><h3 className="font-semibold">{humanDate(m.date)}</h3><p className="text-sm text-stone-500 mt-2">{[['Peso',m.weightKg,'kg'],['Cintura',m.waistCm,'cm'],['Peito',m.chestCm,'cm'],['Quadril',m.hipsCm,'cm'],['Braço',m.armCm,'cm'],['Ombros',m.shoulderCm,'cm']].filter(x=>x[1]!==undefined).map(x=>`${x[0]}: ${x[1]} ${x[2]}`).join(' · ')}</p>{m.notes&&<p className="text-xs mt-2">{m.notes}</p>}{m.photoPaths?.length? <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">{m.photoPaths.map(path=>data.photoUrls[path]?<img key={path} className="w-full rounded-lg object-cover aspect-[3/4]" src={data.photoUrls[path]} alt={`Registro corporal de ${humanDate(m.date)}`} loading="lazy"/>:null)}</div>:null}</section>)}</div>}
        <p className="text-xs text-stone-500 dark:text-zinc-400 text-center"><LockKeyhole className="w-3 h-3 inline"/> O acesso pode ser encerrado pelo dono da ficha a qualquer momento. Não encaminhe o link sem autorização.</p>
      </>}
    </div>
    {canEdit&&editing&&<EditExerciseModal key={editing.id} exercise={editing} onSave={ex=>void handleEdit(ex)} onClose={()=>setEditing(null)}/>}
    {canEdit&&active&&<AddExerciseModal isOpen={adding} splitCode={active.code} onAdd={ex=>void handleAdd(ex)} onClose={()=>setAdding(false)}/>}
  </main>;
}