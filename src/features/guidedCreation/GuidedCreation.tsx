import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ClipboardList,Sparkles,X} from 'lucide-react';
import {canSubmitAssessment,type FocusGroup,type Goal} from '../../../supabase/functions/_shared/assessmentProfile';
import type {WorkoutPlan} from '../../types/workout';
import type {DiaryDocument} from '../../types/diary';
import {summarizeTrainingCycle} from '../../utils/planLifecycle';
import {generateDraft,goals,focusLabels,equipmentLabels,profileTemplates,screeningStatus,type GuidedDraft,type Profile} from './engine';

type Props={onClose:()=>void;onManual?:()=>void;onApply?:(plan:WorkoutPlan)=>boolean|Promise<boolean>;onAssessment?:(profile:Profile)=>Promise<void>;initialProfile?:Profile;studentName?:string;initialMode?:'choice'|'questions';previousDiary?:DiaryDocument;};
type Question={key:keyof Profile;title:string;hint:string;options:readonly [string|number,string][];required?:boolean;multi?:number};
const questions:Question[]=[
 {key:'goals',title:'O que você quer conquistar?',hint:'Escolha até 2 objetivos. O primeiro será a prioridade.',options:Object.entries(goals),multi:2},
 {key:'experience',title:'Como está sua experiência?',hint:'Não existe resposta errada. Isso ajuda a ajustar o volume inicial.',options:[['new','Vou começar agora'],['return','Estou voltando a treinar'],['regular','Já treino com frequência']]},
 {key:'days',title:'Quantos dias por semana?',hint:'Inclua os dias que você gostaria de reservar para se movimentar.',options:[1,2,3,4,5,6,7].map(n=>[n,n+' '+(n===1?'dia':'dias')])},
 {key:'minutes',title:'Quanto tempo você tem por sessão?',hint:'Não precisa usar esse tempo inteiro. A sugestão respeita seus limites.',options:[20,30,45,60,75,90,120,150,180].map(n=>[n,n+' min'])},
 {key:'place',title:'Onde você pretende treinar?',hint:'Vamos usar exercícios compatíveis com o lugar.',options:[['gym','Academia'],['dumbbells','Em casa com halteres'],['home','Em casa sem aparelhos']]},
 {key:'equipment',title:'O que você tem disponível?',hint:'Marque tudo que existe na sua academia. Se pular, consideraremos a academia completa.',options:Object.entries(equipmentLabels),multi:5},
 {key:'focusGroups',title:'Quer dar atenção a alguma região?',hint:'Pode marcar até 3. Vamos continuar trabalhando o corpo todo.',options:Object.entries(focusLabels),multi:3},
 {key:'cardio',title:'Quer incluir condicionamento?',hint:'Pode escolher algo leve e ajustar depois.',options:[['none','Prefiro focar na musculação'],['light','Um pouco de caminhada ou bike'],['yes','Também quero melhorar meu fôlego']]},
 {key:'adult',title:'Você tem pelo menos 18 anos?',hint:'A geração automática é voltada a adultos.',options:[['yes','Sim'],['no','Não'],['unknown','Prefiro não informar']],required:true},
 {key:'screening',title:'Há alguma restrição para se exercitar?',hint:'Dor, lesão, condição de saúde ou orientação médica? Não é necessário descrever aqui.',options:[['none','Não tenho conhecimento de restrições'],['review','Sim, preciso de orientação'],['unknown','Não tenho certeza']],required:true}
];
const secondary='min-h-11 rounded-xl border border-neutral-200 dark:border-neutral-700 px-4 py-2 font-medium text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 focus-visible:outline-2';
const primary='min-h-11 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 px-4 py-2 font-semibold text-sm disabled:opacity-40';
function values(p:Profile,q:Question):(string|number)[]{
 if(q.key==='goals')return p.goals?.length?p.goals:p.goal?[p.goal]:[];
 if(q.key==='focusGroups')return p.focusGroups??(p.focus==='upper'?['chest','back','shoulders']:p.focus==='lower'?['legs','glutes']:[]);
 if(q.key==='equipment')return p.equipment??[];
 const val=p[q.key];return typeof val==='string'||typeof val==='number'?[val]:[];
}
function summary(p:Profile,q:Question){
 const current=values(p,q);return current.map(v=>q.options.find(([id])=>id===v)?.[1]??String(v)).join(', ')||'Não informado';
}
export function GuidedCreation({onClose,onManual,onApply,onAssessment,initialProfile,studentName,initialMode='choice',previousDiary}:Props){
 const [mode,setMode]=useState<'choice'|'questions'|'templates'|'preview'|'assessmentReview'>(initialMode);
 const [profile,setProfile]=useState<Profile>(()=>({...initialProfile}));
 const [step,setStep]=useState(0);const [draft,setDraft]=useState<GuidedDraft|null>(null);
 const [customMinutes,setCustomMinutes]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [confirmed,setConfirmed]=useState(false);
 const active=useRef(true),operation=useRef(false),dialog=useRef<HTMLDivElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const activeQuestions=useMemo(()=>questions.filter(q=>q.key!=='equipment'||profile.place==='gym'),[profile.place]);
 const currentIndex=Math.min(step,activeQuestions.length-1),q=activeQuestions[currentIndex],current=values(profile,q);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{heading.current?.focus()},[mode,currentIndex]);
 useEffect(()=>{const before=document.activeElement instanceof HTMLElement?document.activeElement:null;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=overflow;if(before?.isConnected)before.focus()};},[]);
 const close=()=>{if(!operation.current)onClose()};
 const start=()=>{if(operation.current)return false;operation.current=true;setBusy(true);setError('');return true};
 const finish=()=>{operation.current=false;if(active.current)setBusy(false)};
 const choose=(v:string|number)=>{
  if(operation.current)return;
  setError('');
  if(q.multi){
   const selected=current.includes(v)?current.filter(x=>x!==v):current.length<q.multi?[...current,v]:current;
   if(!current.includes(v)&&current.length>=q.multi){setError('Você pode marcar até '+q.multi+' opções.');return;}
   setProfile(p=>{
    if(q.key==='goals'){const next=selected as Goal[];return {...p,goals:next,goal:next[0]};}
    if(q.key==='focusGroups')return {...p,focusGroups:selected as FocusGroup[]};
    return {...p,equipment:selected as Profile['equipment']};
   });
  }else{setProfile(p=>({...p,[q.key]:v}));if(q.key==='minutes')setCustomMinutes('');}
 };
 const next=async()=>{
  if(operation.current)return;
  if(currentIndex<activeQuestions.length-1){setStep(currentIndex+1);setError('');return;}
  if(onAssessment){if(!canSubmitAssessment(profile)){setError('Esta avaliação requer idade adulta e confirmação de triagem.');return;}setConfirmed(false);setMode('assessmentReview');return;}
  if(screeningStatus(profile)!=='eligible'){setError('Antes de gerar uma sugestão, converse com um profissional. Você pode usar o editor manual.');return;}
  if(!start())return;
  try{const result=await generateDraft(profile,studentName,previousDiary);if(active.current){setDraft(result);setConfirmed(false);setMode('preview');}}catch(e){if(active.current)setError(e instanceof Error?e.message:'Não foi possível montar o treino.')}finally{finish();}
 };
 const apply=async()=>{if(!draft||!confirmed||!onApply||!start())return;try{if(await onApply(draft.plan))onClose()}catch(e){if(active.current)setError(e instanceof Error?e.message:'Não foi possível salvar.')}finally{finish();}};
 const submit=async()=>{if(!onAssessment||!confirmed||!canSubmitAssessment(profile)||!start())return;try{await onAssessment(profile)}catch(e){if(active.current)setError(e instanceof Error?e.message:'Não foi possível enviar.')}finally{finish();}};
 const skip=()=>{setProfile(p=>q.key==='goals'?{...p,goals:undefined,goal:undefined}:q.key==='focusGroups'?{...p,focus:undefined,focusGroups:undefined}:{...p,[q.key]:undefined});setError('');setStep(currentIndex+1)};
 return <div ref={dialog} role="dialog" aria-modal="true" aria-label={onAssessment?'Avaliação de rotina':'Criar ficha'} className="fixed inset-0 z-[70] bg-black/65 flex items-center justify-center p-3 sm:p-6" onKeyDown={e=>{
  if(e.key==='Escape'){e.stopPropagation();close();return;}
  if(e.key!=='Tab')return;const focusable=[...(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),a[href],summary,[tabindex="0"]')??[])].filter(el=>el.getClientRects().length>0);
  if(!focusable.length){e.preventDefault();return;}const first=focusable[0],last=focusable[focusable.length-1],focus=document.activeElement;
  if(e.shiftKey&&(focus===first||!focusable.includes(focus as HTMLElement))){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&(focus===last||!focusable.includes(focus as HTMLElement))){e.preventDefault();first.focus();}
 }}>
 <section className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-neutral-800 p-5 sm:p-8 shadow-xl">
  <div className="flex items-center justify-between mb-5"><span className="text-xs font-semibold tracking-wide text-neutral-500">{onAssessment?'AVALIAÇÃO DE ROTINA':'MEU TREINO'}</span><button type="button" aria-label="Fechar criação de ficha" disabled={busy} className={secondary} onClick={close}><X size={18}/></button></div>
  {mode==='choice'&&previousDiary&&previousDiary.sessions.some(s=>s.planId===previousDiary.plan.id)&&<div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/40 p-3 mb-4 text-xs space-y-1"><strong className="block">Sua evolução será considerada</strong><p>{summarizeTrainingCycle(previousDiary,new Date().toISOString().slice(0,10)).advice}</p><p>Ao criar uma ficha nova, suas sessões e medidas antigas permanecem no histórico.</p></div>}
  {mode==='choice'&&<><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold tracking-tight">Como você quer criar seu treino?</h2><div className="grid gap-3 mt-5">
   <button type="button" className={secondary+' text-left flex gap-3 items-center py-4'} onClick={()=>{setProfile({});setStep(0);setMode('questions');}}><Sparkles size={22}/><span><strong className="block">Criar treino guiado</strong><span className="block text-xs text-neutral-500 mt-1">Conte seus objetivos em poucas escolhas. Sem termos técnicos.</span></span></button>
   {onManual&&<button type="button" className={secondary+' text-left flex gap-3 items-center py-4'} onClick={onManual}><ClipboardList size={22}/><span><strong className="block">Criar manualmente</strong><span className="block text-xs text-neutral-500 mt-1">Escolha exercícios, séries e descansos.</span></span></button>}
   <button type="button" className={secondary} onClick={()=>setMode('templates')}>Partir de um modelo</button>
  </div></>}
  {mode==='templates'&&<><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">Modelos para começar</h2><p className="text-sm text-neutral-500 my-3">Um ponto de partida que você pode personalizar.</p><div className="grid gap-2">{profileTemplates.map(t=><button type="button" key={t.id} className={secondary+' text-left py-3'} onClick={()=>{setProfile({...t.profile});setStep(0);setMode('questions');}}><strong className="block">{t.name}</strong><span className="text-xs text-neutral-500">{t.description}</span></button>)}</div><button type="button" className={secondary+' mt-4'} onClick={()=>setMode('choice')}>Voltar</button></>}
  {mode==='questions'&&<><div className="flex justify-between text-xs text-neutral-500 mb-2"><span>Seu perfil</span><span>{currentIndex+1} de {activeQuestions.length}</span></div><div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden mb-5"><div className="h-full bg-neutral-900 dark:bg-white transition-all" style={{width:((currentIndex+1)/activeQuestions.length*100)+'%'}}/></div>
   <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">{q.title}</h2><p className="text-sm text-neutral-500 mt-2 mb-4">{q.hint}</p>
   <div className={'grid gap-2 '+(['days','minutes'].includes(q.key)?'grid-cols-2':'')} role="group" aria-label={q.title}>{q.options.map(([v,label])=><button type="button" key={v} aria-pressed={current.includes(v)} disabled={busy} onClick={()=>choose(v)} className={secondary+' text-left flex items-center justify-between gap-2 '+(current.includes(v)?'bg-neutral-100 dark:bg-neutral-800 ring-1 ring-neutral-500':'')}><span>{label}</span>{current.includes(v)&&<Check className="shrink-0" size={17}/>}</button>)}</div>
   {q.key==='minutes'&&<label className="block text-sm mt-4"><span className="font-medium">Outro tempo (15 a 240 min)</span><input inputMode="numeric" type="number" min={15} max={240} step={5} className="w-full mt-2 min-h-11 border border-neutral-300 dark:border-neutral-700 rounded-xl px-4 bg-transparent" placeholder="Ex.: 105" value={customMinutes} onChange={e=>{const raw=e.target.value;setCustomMinutes(raw);const value=Number(raw);setProfile(p=>({...p,minutes:raw&&Number.isInteger(value)&&value>=15&&value<=240&&value%5===0?value:undefined}));setError('');}}/><span className="block text-xs text-neutral-500 mt-1">Você pode treinar mais de 60 minutos; isso não significa precisar preencher todo esse tempo.</span></label>}
   <div className="flex flex-wrap gap-2 mt-5"><button type="button" aria-label="Voltar uma etapa" disabled={busy} className={secondary} onClick={()=>{setError('');currentIndex===0?(onAssessment?onClose():setMode('choice')):setStep(currentIndex-1);}}><ArrowLeft size={16}/></button><div className="flex-1"/>{!q.required&&currentIndex<activeQuestions.length-1&&<button type="button" disabled={busy} className={secondary} onClick={skip}>Pular</button>}<button type="button" disabled={busy||Boolean(q.required&&!current.length)||(q.key==='minutes'&&Boolean(customMinutes)&&!profile.minutes)} className={primary+' inline-flex items-center gap-2'} onClick={()=>void next()}>{busy?'Preparando…':currentIndex===activeQuestions.length-1?(onAssessment?'Revisar respostas':'Ver sugestão'):'Continuar'}<ArrowRight size={16}/></button></div>
  </>}
  {mode==='assessmentReview'&&<><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">Revise suas respostas</h2><p className="text-sm text-neutral-500 mt-2">O personal que enviou este link poderá consultar suas escolhas. Não informe detalhes médicos.</p><dl className="my-4 space-y-3">{activeQuestions.map(item=><div key={item.key} className="border-b border-neutral-200 dark:border-neutral-800 pb-2"><dt className="text-xs text-neutral-500">{item.title}</dt><dd className="text-sm font-medium">{summary(profile,item)}</dd></div>)}</dl><label className="flex items-start gap-2 text-sm mt-4"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Autorizo o envio destas respostas, inclusive a informação sobre restrição, ao profissional responsável para planejar meu treino. Posso solicitar a exclusão a ele. <a href="/privacidade.html" target="_blank" rel="noreferrer" className="underline">Privacidade</a></label><div className="flex gap-2 mt-5"><button type="button" className={secondary} disabled={busy} onClick={()=>{setMode('questions');setStep(0);}}>Editar</button><button type="button" className={primary+' flex-1'} disabled={!confirmed||busy} onClick={()=>void submit()}>{busy?'Enviando…':'Enviar avaliação'}</button></div></>}
  {mode==='preview'&&draft&&<><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">Sua sugestão, pronta para revisar</h2><p className="text-sm text-neutral-500 mt-2">{draft.days} dias · até {profile.minutes??45} min disponíveis · ~{draft.minutes} min estimados</p><p className="text-xs text-neutral-500 mt-2">Distribuição inicial baseada nos objetivos, experiência, equipamentos e prioridades informados.</p>{draft.continuity&&<div className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-3 mt-4 text-xs space-y-2"><strong className="block text-sm">Comparação com sua ficha anterior</strong><p>{draft.continuity.retained} movimento(s) mantido(s) · {draft.continuity.newMovements} movimento(s) diferente(s).</p>{draft.continuity.lastLoads.length>0&&<details><summary className="cursor-pointer font-medium">Últimas cargas em movimentos equivalentes</summary><ul className="space-y-1 mt-2">{draft.continuity.lastLoads.map(item=><li key={item.name}>{item.name}: {item.loadKg} kg em {item.date.split('-').reverse().join('/')} (registro anterior)</li>)}</ul></details>}<p className="text-neutral-500">As cargas não são copiadas como prescrição. Ajuste o esforço e a técnica a cada sessão.</p></div>}
  <div className="grid gap-2 my-4">{draft.plan.splits.map(s=><details key={s.id} className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-3"><summary className="font-medium cursor-pointer">{s.code} · {s.title} · {s.exercises.length} exercícios</summary><ul className="mt-2 text-sm space-y-1">{s.exercises.map(e=><li key={e.id}>{e.name} · {e.sets} × {e.reps} · {e.restSeconds}s</li>)}</ul></details>)}</div><p className="text-xs text-neutral-600 dark:text-neutral-400">{draft.notes[0]}</p><details className="text-xs text-neutral-600 dark:text-neutral-400 rounded-xl border border-neutral-200 dark:border-neutral-700 p-3 mt-3"><summary className="font-semibold cursor-pointer">Orientações e ajustes importantes</summary><div className="mt-3 space-y-2">{draft.notes.slice(1).map(n=><p key={n}>{n}</p>)}</div></details><label className="flex items-start gap-2 text-sm mt-4"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Entendo que é uma sugestão editável e que preciso revisar a adequação e a execução com um profissional.</label><div className="flex gap-2 mt-5"><button type="button" className={secondary} disabled={busy} onClick={()=>{setMode('questions');setStep(0);}}>Editar respostas</button><button type="button" className={primary+' flex-1'} disabled={!confirmed||busy} onClick={()=>void apply()}>{busy?'Salvando…':'Usar e ajustar ficha'}</button></div></>}
  {error&&<div role="alert" className="text-sm mt-4 text-red-700 dark:text-red-300 space-y-2"><p>{error}</p>{mode==='questions'&&onManual&&screeningStatus(profile)!=='eligible'&&currentIndex===activeQuestions.length-1&&<button type="button" onClick={onManual} className={secondary+' text-neutral-900 dark:text-neutral-100'}>Ir para editor manual</button>}</div>}
 </section>
 </div>;
}
