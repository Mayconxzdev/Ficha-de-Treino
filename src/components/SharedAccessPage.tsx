import {HistoricalMetricRows} from './HistoricalMetricRows';
import {MetricRows} from './MetricRows';
import {hasCompletedStage} from '../utils/metricHistory';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {ArrowLeft,FolderPlus,LockKeyhole,Plus,RefreshCw,Save,ShieldCheck,Sun,Moon,UserRoundCheck} from 'lucide-react';
import type {User} from '@supabase/supabase-js';
import {sharedAction,type SharedSnapshot} from '../cloud/sharing';
import type {WorkoutPlan,WorkoutExercise} from '../types/workout';
import {EditExerciseModal} from './EditExerciseModal';
import {AddExerciseModal} from './AddExerciseModal';
import {ExerciseDetailPanel} from './ExerciseDetailPanel';
import {ExerciseRow} from './ExerciseRow';
import {getExerciseProgress} from '../utils/workoutLogic';
import {getSetEntries,indexLastExerciseSets} from '../utils/setTracking';
import type {ProgressMap,ExerciseProgress} from '../types/workout';
import {nextSplitCode} from '../utils/splitNaming';
import {sharedPermissions} from '../utils/sharedPermissions';
import {PwaStatusBadge} from '../pwa/InstallApp';

const box='rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-[#303030] p-4';
function humanDate(date:string){return /^\d{4}-\d{2}-\d{2}$/.test(date)?date.split('-').reverse().join('/'):date;}
export function SharedAccessPage({token,mode,user,onSignIn,onExit}: {token:string;mode:'viewer'|'editor';user:User|null;onSignIn:()=>void;onExit:()=>void}) {
  const [data,setData]=useState<SharedSnapshot|null>(null);
  const [error,setError]=useState('');
  const [working,setWorking]=useState(false);
  const [tab,setTab]=useState<'ficha'|'historico'|'medidas'>('ficha');
  const [splitId,setSplitId]=useState('');
  const [editing,setEditing]=useState<WorkoutExercise|null>(null);
  const [adding,setAdding]=useState(false);
  const [selectedId,setSelectedId]=useState<string>('');
  const [mobileDetailOpen,setMobileDetailOpen]=useState(false);
  const [darkMode,setDarkMode]=useState<boolean>(()=>{
    try{
      const saved=window.localStorage.getItem('ficha_theme_v1');
      if(saved==='dark')return true;
      if(saved==='system')return window.matchMedia?.('(prefers-color-scheme: dark)').matches??false;
      return false;
    }catch{return false;}
  });
  useEffect(()=>{
    document.documentElement.classList.toggle('dark',darkMode);
  },[darkMode]);
  const toggleTheme=()=>{
    setDarkMode(v=>{
      const next=!v;
      try{window.localStorage.setItem('ficha_theme_v1',next?'dark':'light');}catch{}
      return next;
    });
  };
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
  const permissions=sharedPermissions({urlMode:mode,serverAllowsEdit:Boolean(data?.allowEdit),authenticatedUserId:user?.id,serverSharedProgress:Boolean(data?.progress||data?.sessions.length)});
  const canEdit=permissions.canEdit;
  const selectedExercise=active?.exercises.find(x=>x.id===selectedId) ?? active?.exercises[0];
  const canSeeSets=permissions.canSeeSets;
  const lastExerciseSet=useMemo(()=>indexLastExerciseSets(data?.sessions??[]),[data?.sessions]);
  const visibleProgress=(ex:WorkoutExercise):ExerciseProgress=>{
    const p=data?.progress?.[ex.id] as ExerciseProgress|undefined;
    return p && Array.isArray(p.completedSets) ? p : getExerciseProgress({} as ProgressMap,ex);
  };
  useEffect(()=>{
    if(active && !active.exercises.some(x=>x.id===selectedId))setSelectedId(active.exercises[0]?.id??'');
  },[active?.id,active?.exercises,selectedId]);
  const selectExercise=(id:string)=>{
    setSelectedId(id);
    if(window.matchMedia('(max-width: 1023px)').matches)setMobileDetailOpen(true);
  };
  const handleEdit=async(ex:WorkoutExercise)=>{
    if(!data||!active)return;
    const previous=active.exercises.find(x=>x.id===ex.id);
    const changeMovement=Boolean(previous&&(previous.templateId!==ex.templateId||previous.equipment!==ex.equipment||previous.name!==ex.name));
    const savedExercise=changeMovement?{...ex,id:`coach-${crypto.randomUUID()}`} : ex;
    const updated={...data.plan,splits:data.plan.splits.map(s=>s.id===active.id?{...s,exercises:s.exercises.map(x=>x.id===ex.id?savedExercise:x)}:s)};
    if(await savePlan(updated))setEditing(null);
  };
  const handleAdd=async(ex:WorkoutExercise):Promise<boolean>=>{
    if(!data||!active)return false;
    const updated={...data.plan,splits:data.plan.splits.map(s=>s.id===active.id?{...s,exercises:[...s.exercises,ex]}:s)};
    return savePlan(updated);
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
  return <div className="min-h-dvh bg-white dark:bg-[#0A0A0A] text-[#171717] dark:text-[#FAFAFA] pb-20">
    <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#0A0A0A]/95 backdrop-blur-md border-b border-neutral-200 dark:border-[#303030]">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-8">
        <strong className="font-display text-lg tracking-tight shrink-0">Ficha</strong>
        <nav aria-label="Divisões do treino compartilhado" className="hidden md:flex items-center gap-6 flex-1 justify-center overflow-x-auto no-scrollbar">
          {data?.plan.splits.map(s=><button key={s.id} type="button" onClick={()=>setSplitId(s.id)} aria-current={active?.id===s.id?'page':undefined}
            className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 ${active?.id===s.id?'text-neutral-900 dark:text-neutral-100':'text-neutral-500 dark:text-neutral-400'}`}>
            {s.code}{active?.id===s.id&&<span className="absolute inset-x-0 bottom-0 h-0.5 bg-neutral-900 dark:bg-neutral-100"/>}
          </button>)}
          {canEdit&&<button type="button" disabled={working} aria-label={`Criar ${nextSplitCode(data!.plan.splits)}`} onClick={()=>void addSplit()} className="min-h-10 min-w-10 rounded-lg border border-stone-200 dark:border-zinc-700 flex items-center justify-center"><FolderPlus size={16}/></button>}
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <PwaStatusBadge/>
          <button type="button" title="Atualizar dados compartilhados" onClick={()=>void reload()} disabled={working} className="min-h-10 px-2.5 rounded-xl border border-stone-200 dark:border-zinc-800 text-xs flex items-center gap-1.5"><RefreshCw size={14} className={working?'animate-spin':''}/><span className="hidden sm:inline">Atualizar</span></button>
          <button type="button" title={darkMode?'Modo claro':'Modo escuro'} aria-label={darkMode?'Ativar modo claro':'Ativar modo escuro'} onClick={toggleTheme} className="min-h-10 min-w-10 rounded-xl border border-stone-200 dark:border-zinc-800 flex items-center justify-center">{darkMode?<Sun size={16}/>:<Moon size={16}/>}</button>
          <button type="button" onClick={onExit} className="min-h-10 px-3 rounded-xl bg-stone-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium flex items-center gap-1"><ArrowLeft size={14}/><span className="hidden sm:inline">Minha conta</span></button>
        </div>
      </div>
    </header>
    {data&&<nav className="md:hidden border-b border-stone-200 dark:border-zinc-800 px-4 py-2.5 flex gap-2 overflow-x-auto no-scrollbar" aria-label="Selecionar treino compartilhado">
      {data.plan.splits.map(s=><button key={s.id} type="button" onClick={()=>setSplitId(s.id)} className={`min-h-11 px-4 rounded-xl text-sm whitespace-nowrap ${active?.id===s.id?'bg-stone-900 dark:bg-white text-white dark:text-black':'bg-stone-100 dark:bg-zinc-900 text-stone-600 dark:text-zinc-300'}`}>{s.code}</button>)}
      {canEdit&&<button type="button" onClick={()=>void addSplit()} className="min-h-11 px-3 border border-neutral-300 dark:border-[#303030] rounded-xl text-neutral-900 dark:text-neutral-100 whitespace-nowrap">+ {nextSplitCode(data.plan.splits)}</button>}
    </nav>}
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24">
      {error&&<div role="alert" className="mb-4 border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200 rounded-xl px-4 py-3 text-sm">{error}</div>}
      {!data ? <div className={box}>{working?'Abrindo a ficha compartilhada…':'Link indisponível. Solicite um novo convite ao aluno.'}</div> : <>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5 rounded-2xl border border-neutral-200 dark:border-[#303030] bg-neutral-50 dark:bg-[#171717] px-4 py-3">
          <div className="min-w-0"><p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100"><ShieldCheck size={14}/>{canEdit?'Personal autorizado a editar':data.permission==='editor'?'Convite de personal':'Ficha compartilhada — somente leitura'}</p>
            <p className="font-semibold text-sm mt-1">{data.plan.studentName} <span className="font-normal text-neutral-500 dark:text-neutral-400">· {data.plan.goal||'Treinamento'}</span></p>
            <p className="text-xs mt-1 text-neutral-600 dark:text-neutral-400">{canEdit?'Você pode editar a ficha; cargas, medidas e histórico permanecem do aluno.':'Acompanhe os treinos e a evolução nas áreas autorizadas pelo aluno.'}</p>
          </div>
          {mode==='editor'&&!canEdit&&<button type="button" onClick={onSignIn} className="min-h-11 rounded-xl px-4 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-xs font-semibold flex items-center gap-1.5"><UserRoundCheck size={16}/> Entrar com Google para editar</button>}
          {canEdit&&<span className="text-xs text-neutral-800 dark:text-neutral-200 flex gap-1 items-center"><Save size={14}/> Edições salvas na nuvem</span>}
        </div>
        <nav aria-label="Áreas compartilhadas" className="flex flex-wrap gap-2 mb-6">
          {([{id:'ficha',label:'Ficha de treino'},{id:'historico',label:'Treinos e resultados'},{id:'medidas',label:'Medidas e fotos'}] as const).map(t=><button key={t.id} type="button" onClick={()=>setTab(t.id)} aria-current={tab===t.id?'page':undefined} className={`min-h-10 px-3.5 rounded-xl border text-sm font-medium ${tab===t.id?'bg-neutral-900 dark:bg-white text-white dark:text-black border-neutral-900 dark:border-white':'border-neutral-200 dark:border-[#303030] text-neutral-600 dark:text-neutral-300 hover:border-neutral-900 dark:hover:border-neutral-200'}`}>{t.label}</button>)}
        </nav>
        {tab==='ficha'&&active&&<div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start">
          <section className="lg:col-span-7 space-y-5" aria-label="Exercícios da divisão">
            <div>
              <p className="text-xs text-stone-500 dark:text-zinc-400 mb-1">{data.plan.planTitle||'Ficha de treino'} · {data.plan.cycle||`${data.plan.splits.length} divisões`}</p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{active.code} — {active.title}</h1>
              {active.focus&&<p className="text-sm text-stone-500 dark:text-zinc-400 mt-0.5">{active.focus}</p>}
              <div className="flex flex-wrap gap-2 mt-4 items-center">
                {canEdit&&<><button disabled={working} type="button" onClick={()=>void renameSplit()} className="min-h-10 px-3 rounded-xl text-xs border border-stone-200 dark:border-zinc-700">Editar divisão</button>
                  <button disabled={working} type="button" onClick={()=>setAdding(true)} className="min-h-10 px-3 rounded-xl text-xs bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-semibold flex gap-1.5 items-center"><Plus size={15}/> Exercício</button>
                  <button disabled={working||data.plan.splits.length<=1} type="button" onClick={()=>void removeSplit()} className="min-h-10 px-3 text-xs rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400">Excluir divisão</button></>}
                {!canEdit&&<span className="inline-flex items-center gap-1.5 text-xs text-stone-500 dark:text-zinc-400"><LockKeyhole size={14}/> Modo de consulta · não altera o treino</span>}
              </div>
            </div>
            <div className="h-px bg-stone-200 dark:bg-zinc-800"/>
            {!active.exercises.length?<div className={box}>Nenhum exercício nesta divisão.{canEdit?' Use “Exercício” para adicionar.':''}</div>:
              (['warmup','workout'] as const).map(phase=>{
                const exercises=active.exercises.filter(ex=>(ex.phase==='warmup'?'warmup':'workout')===phase);
                if(!exercises.length)return null;
                const offset=phase==='warmup'?0:active.exercises.filter(e=>e.phase==='warmup').length;
                return <div key={phase} className="space-y-3">
                  <div className="flex items-center gap-3"><h2 className="text-xs font-semibold text-stone-600 dark:text-zinc-300">{phase==='warmup'?'Aquecimento':'Treino principal'}</h2><div className="h-px flex-1 bg-stone-200/80 dark:bg-zinc-800"/></div>
                  {exercises.map((ex,i)=><div key={ex.id}>
                    <ExerciseRow index={offset+i} exercise={ex} progress={visibleProgress(ex)} readOnly showSharedLoads={canSeeSets} isSelected={selectedExercise?.id===ex.id} onSelect={()=>selectExercise(ex.id)}
                      onEdit={canEdit?()=>setEditing(ex):undefined} previous={canSeeSets?lastExerciseSet(ex):null}/>
                    {canEdit&&<div className="flex flex-wrap justify-end gap-1.5 mt-1.5"><button type="button" disabled={working||i===0} onClick={()=>void moveExercise(ex.id,-1)} className="text-[11px] px-2 py-1 rounded-md text-neutral-600 dark:text-neutral-400 disabled:opacity-30">↑ Subir</button><button type="button" disabled={working||i===exercises.length-1} onClick={()=>void moveExercise(ex.id,1)} className="text-[11px] px-2 py-1 rounded-md text-neutral-600 dark:text-neutral-400 disabled:opacity-30">↓ Descer</button><button type="button" disabled={working} onClick={()=>void remove(ex.id)} className="text-[11px] px-2 py-1 rounded-md text-red-700 dark:text-red-400">Remover</button></div>}
                  </div>)}
                </div>;
              })}
          </section>
          <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6.5rem)] lg:overflow-y-auto no-scrollbar" aria-label="Demonstração visual do exercício selecionado">
            {selectedExercise?<ExerciseDetailPanel key={selectedExercise.id} exercise={selectedExercise} progress={visibleProgress(selectedExercise)} readOnly onStartRest={()=>{}}
              onEdit={canEdit?()=>setEditing(selectedExercise):undefined}
              onMoveUp={canEdit?()=>void moveExercise(selectedExercise.id,-1):undefined}
              onMoveDown={canEdit?()=>void moveExercise(selectedExercise.id,1):undefined}
              onRemove={canEdit?()=>void remove(selectedExercise.id):undefined}/>:<div className={box}>Selecione um exercício para ver a execução e os músculos ativados.</div>}
          </aside>
        </div>}
        {tab==='historico'&&<section className="space-y-4 max-w-4xl">
          <h1 className="text-2xl font-bold">Treinos e resultados</h1>
          {!canSeeSets?<div className={box}>O aluno não autorizou a visualização das cargas e sessões neste link.</div>:<>
            {data.progress&&<div className={box}><h2 className="font-semibold text-sm">Registros em andamento</h2><div className="space-y-3 mt-3">{data.plan.splits.flatMap(s=>s.exercises).filter(ex=>(data.progress?.[ex.id] as ExerciseProgress|undefined)?.setEntries?.some(x=>x.completed||hasCompletedStage(x)||Object.values(x.metrics??{}).some(Boolean)||x.loadKg||x.actualReps||x.durationSeconds||x.speedKmh||x.distanceKm||x.actualRounds||x.rpe||x.rir||x.notes||x.segments?.length)).map(ex=>{
              const sets=getSetEntries(getExerciseProgress((data.progress??{}) as ProgressMap,ex),ex);
              return <div key={ex.id} className="border-t border-stone-200 dark:border-zinc-800 pt-2 text-xs"><b>{ex.name}</b><MetricRows exercise={ex} entries={sets} showLoads/></div>;
            })}</div></div>}
            {data.sessions.map(s=><details key={s.id} className={box}><summary className="cursor-pointer"><b>{s.splitLabel}</b><span className="text-xs text-stone-500 dark:text-zinc-400 block mt-1">{humanDate(s.date)} · {s.completedSets}/{s.totalSets} séries</span></summary><div className="space-y-2 mt-3">{s.exercises.filter(ex=>ex.setsCompleted||ex.setEntries?.some(hasCompletedStage)).map(ex=><div key={ex.exerciseId} className="border-t border-stone-200 dark:border-zinc-800 pt-2"><b className="text-sm">{ex.name}</b><HistoricalMetricRows exercise={ex}/></div>)}</div></details>)}
            {!data.sessions.length&&!data.progress&&<div className={box}>Ainda não existem registros.</div>}
          </>}
        </section>}
        {tab==='medidas'&&<section className="space-y-4 max-w-4xl">
          <h1 className="text-2xl font-bold">Evolução corporal</h1>
          {!data.measurements.length?<div className={box}>Este link não inclui medidas ou ainda não há avaliações registradas.</div>:data.measurements.map(m=><div key={m.id} className={box}>
            <h2 className="text-base font-semibold">Avaliação de {humanDate(m.date)}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4">{([['Peso',m.weightKg,'kg'],['Cintura',m.waistCm,'cm'],['Peito',m.chestCm,'cm'],['Quadril',m.hipsCm,'cm'],['Braço',m.armCm,'cm'],['Ombros',m.shoulderCm,'cm']] as const).filter(x=>x[1]!==undefined&&x[1]!==null).map(([label,value,unit])=><div key={label} className="rounded-xl p-3 bg-stone-50 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800"><span className="text-xs text-stone-500">{label}</span><div className="font-semibold mt-1">{value} {unit}</div></div>)}</div>
            {m.notes&&<p className="text-xs mt-3 text-stone-600 dark:text-zinc-400">{m.notes}</p>}
            {m.photoPaths?.length?<div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">{m.photoPaths.map(path=>data.photoUrls[path]?<img key={path} src={data.photoUrls[path]} className="rounded-xl object-cover w-full aspect-[3/4]" alt={`Foto de evolução ${humanDate(m.date)}`} loading="lazy"/>:null)}</div>:null}
          </div>)}
        </section>}
        <p className="mt-10 flex justify-center items-center gap-1.5 text-[11px] text-stone-500 dark:text-zinc-500"><LockKeyhole size={13}/> O dono pode revogar ou limitar o acesso a qualquer momento.</p>
      </>}
    </main>
    {mobileDetailOpen&&selectedExercise&&tab==='ficha'&&<div className="fixed inset-0 z-50 lg:hidden flex items-end bg-black/55" role="dialog" aria-modal="true" aria-label={`Execução de ${selectedExercise.name}`} onClick={e=>{if(e.target===e.currentTarget)setMobileDetailOpen(false);}}>
      <div className="w-full rounded-t-3xl overflow-hidden bg-white dark:bg-[#141416] border-t border-stone-200 dark:border-zinc-800">
        <ExerciseDetailPanel key={selectedExercise.id} exercise={selectedExercise} progress={visibleProgress(selectedExercise)} readOnly isSheet onStartRest={()=>{}} onCloseMobile={()=>setMobileDetailOpen(false)} onEdit={canEdit?()=>{setMobileDetailOpen(false);setEditing(selectedExercise);}:undefined}/>
      </div>
    </div>}
    {canEdit&&editing&&<EditExerciseModal key={editing.id} exercise={editing} onSave={ex=>void handleEdit(ex)} onClose={()=>setEditing(null)}/>}
    {canEdit&&active&&<AddExerciseModal isOpen={adding} splitCode={active.code} onAdd={handleAdd} onClose={()=>setAdding(false)}/>}
  </div>;
}