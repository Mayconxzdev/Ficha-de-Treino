import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ClipboardList,Sparkles,X} from 'lucide-react';
import {canSubmitAssessment} from '../../../supabase/functions/_shared/assessmentProfile';
import type {WorkoutPlan} from '../../types/workout';
import {generateDraft,goals,profileTemplates,screeningStatus,type GuidedDraft,type Profile} from './engine';
type Props={onClose:()=>void;onManual?:()=>void;onApply?:(plan:WorkoutPlan)=>boolean|Promise<boolean>;onAssessment?:(profile:Profile)=>Promise<void>;initialProfile?:Profile;studentName?:string;initialMode?:'choice'|'questions';};
type Question={key:keyof Profile;title:string;hint:string;options:readonly [string|number,string][];required?:boolean};
const questions:Question[]=[
 {key:'goal',title:'O que você quer conquistar?',hint:'Escolha o objetivo principal.',options:Object.entries(goals)},
 {key:'experience',title:'Como é sua experiência?',hint:'Vamos ajustar a complexidade.',options:[['new','Estou começando'],['return','Estou voltando'],['regular','Já treino regularmente']]},
 {key:'days',title:'Quantos dias por semana?',hint:'Escolha a frequência que cabe na sua rotina.',options:[1,2,3,4,5,6].map(n=>[n,n+' '+(n===1?'dia':'dias')])},
 {key:'minutes',title:'Quanto tempo por treino?',hint:'Uma estimativa já ajuda.',options:[20,30,45,60].map(n=>[n,n+' minutos'])},
 {key:'place',title:'Onde você vai treinar?',hint:'Vamos considerar somente equipamentos compatíveis.',options:[['gym','Academia completa'],['dumbbells','Em casa com halteres'],['home','Em casa sem equipamentos']]},
 {key:'focus',title:'Quer priorizar alguma região?',hint:'Opcional, sem esquecer as outras regiões.',options:[['upper','Parte superior'],['lower','Pernas e glúteos'],['balanced','Sem preferência']]},
 {key:'adult',title:'Você tem 18 anos ou mais?',hint:'Esta sugestão inicial foi limitada a adultos.',options:[['yes','Sim'],['no','Não'],['unknown','Prefiro não informar']],required:true},
 {key:'screening',title:'Precisamos considerar alguma restrição?',hint:'Informe se há dor ao se exercitar, lesão, condição de saúde, gestação/pós-parto ou orientação para limitar exercícios. Não precisamos de detalhes médicos.',options:[['none','Não tenho conhecimento de restrições'],['review','Sim, preciso de orientação'],['unknown','Não sei / prefiro não responder']],required:true}
];
const secondary='min-h-11 rounded-xl border border-neutral-200 dark:border-neutral-700 px-4 py-2 font-medium text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40';
const primary='min-h-11 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 px-4 py-2 font-semibold text-sm disabled:opacity-40';
export function GuidedCreation({onClose,onManual,onApply,onAssessment,initialProfile,studentName,initialMode='choice'}:Props){
 const [mode,setMode]=useState<'choice'|'questions'|'templates'|'preview'|'assessmentReview'>(initialMode);
 const [profile,setProfile]=useState<Profile>(()=>({...initialProfile}));
 const [step,setStep]=useState(0);const [draft,setDraft]=useState<GuidedDraft|null>(null);
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [confirmed,setConfirmed]=useState(false);
 const active=useRef(true);
 const operation=useRef(false);
 const dialog=useRef<HTMLDivElement>(null);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{heading.current?.focus()},[mode,step]);
 useEffect(()=>{
  const before=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{document.body.style.overflow=overflow;if(before?.isConnected)before.focus()};
 },[]);
 const close=()=>{if(!operation.current)onClose()};
 const start=()=>{if(operation.current)return false;operation.current=true;setBusy(true);setError('');return true};
 const finish=()=>{operation.current=false;if(active.current)setBusy(false)};

 const next=async()=>{if(operation.current)return;if(step<questions.length-1){setStep(x=>x+1);return;}
  if(onAssessment){if(!canSubmitAssessment(profile)){setError('Esta avaliação está disponível apenas para adultos. Converse com seu personal.');return;}setConfirmed(false);setMode('assessmentReview');return;}
  if(screeningStatus(profile)!=='eligible'){setError('Para sua segurança, converse com um profissional antes de gerar a ficha. Você pode continuar pelo editor manual.');return;}
  if(!start())return;
  try{const d=await generateDraft(profile,studentName);if(active.current){setDraft(d);setConfirmed(false);setMode('preview')}}catch(e){if(active.current)setError(e instanceof Error?e.message:'Não foi possível gerar a ficha.')}finally{finish()}
 };
 const apply=async()=>{if(!draft||!confirmed||!onApply||!start())return;try{if(await onApply(draft.plan))onClose()}catch(e){if(active.current)setError(e instanceof Error?e.message:'Não foi possível salvar.')}finally{finish()}};
 const submit=async()=>{if(!onAssessment||!confirmed||!canSubmitAssessment(profile)||!start())return;try{await onAssessment(profile)}catch(e){if(active.current)setError(e instanceof Error?e.message:'Não foi possível enviar.')}finally{finish()}};
 const q=questions[step];const selected=profile[q.key];
 return <div ref={dialog} role="dialog" aria-modal="true" aria-label={onAssessment?"Avaliação de rotina":"Criar ficha"} className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-3 sm:p-6" onKeyDown={e=>{
  if(e.key==='Escape'){e.stopPropagation();close();return}
  if(e.key!=='Tab')return;
  const focusable=[...(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),a[href],summary,[tabindex="0"]')??[])].filter(el=>el.getClientRects().length>0);
  if(!focusable.length){e.preventDefault();return}
  const first=focusable[0],last=focusable[focusable.length-1],current=document.activeElement;
  if(e.shiftKey&&(current===first||!focusable.includes(current as HTMLElement))){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&(current===last||!focusable.includes(current as HTMLElement))){e.preventDefault();first.focus()}
 }}>
  <section className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-neutral-800 p-5 sm:p-8 shadow-xl">
   <div className="flex justify-between items-center mb-5"><span className="text-xs font-semibold tracking-wide text-neutral-500">{onAssessment?"AVALIAÇÃO DE ROTINA":"MINHA FICHA"}</span><button type="button" aria-label="Fechar criação de ficha" disabled={busy} className={secondary} onClick={close}><X size={18}/></button></div>
   {mode==='choice'&&<><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold tracking-tight">Como você quer criar seu treino?</h2><div className="grid gap-3 mt-5">
    <button type="button" className={secondary+' text-left flex gap-3 items-center py-4'} onClick={()=>{setProfile({});setStep(0);setMode('questions')}}><Sparkles size={22}/><span><strong className="block">Criar treino guiado</strong><span className="block text-xs text-neutral-500 mt-1">Responda perguntas rápidas e revise uma sugestão.</span></span></button>
    {onManual&&<button type="button" className={secondary+' text-left flex gap-3 items-center py-4'} onClick={onManual}><ClipboardList size={22}/><span><strong className="block">Criar manualmente</strong><span className="block text-xs text-neutral-500 mt-1">Escolha exercícios, séries e repetições.</span></span></button>}
    <button type="button" className={secondary} onClick={()=>setMode('templates')}>Começar com um modelo</button></div></>}
   {mode==='templates'&&<><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">Modelos de treino</h2><p className="text-sm text-neutral-500 my-3">Escolha um ponto de partida. Você poderá ajustar tudo no editor.</p><div className="grid gap-2">{profileTemplates.map(t=><button key={t.id} className={secondary+' text-left py-3'} onClick={()=>{setProfile({...t.profile});setStep(0);setMode('questions')}}><strong className="block">{t.name}</strong><span className="text-xs text-neutral-500">{t.description}</span></button>)}</div><button className={secondary+' mt-4'} onClick={()=>setMode('choice')}>Voltar</button></>}
   {mode==='questions'&&<><div className="flex justify-between text-xs text-neutral-500 mb-2"><span>Seu perfil</span><span>{step+1} de {questions.length}</span></div><div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden mb-5"><div className="h-full bg-neutral-900 dark:bg-white transition-all" style={{width:((step+1)/questions.length*100)+'%'}}/></div>
    <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">{q.title}</h2><p className="text-sm text-neutral-500 mt-2 mb-4">{q.hint}</p>
    <div className="grid gap-2" role="group" aria-label={q.title}>{q.options.map(([value,label])=><button type="button" aria-pressed={selected===value} disabled={busy} key={value} onClick={()=>{if(operation.current)return;setProfile(p=>({...p,[q.key]:value}));setError('')}} className={secondary+' text-left flex items-center justify-between '+(selected===value?'bg-neutral-100 dark:bg-neutral-800 ring-1 ring-neutral-500':'')}><span>{label}</span>{selected===value&&<Check size={17}/>}</button>)}</div>
    <div className="flex gap-2 mt-5 flex-wrap"><button type="button" aria-label="Voltar uma etapa" disabled={busy} className={secondary} onClick={()=>{setError('');step===0?(onAssessment?onClose():setMode('choice')):setStep(x=>x-1)}}><ArrowLeft size={16}/></button><div className="flex-1"/>{!q.required&&<button type="button" disabled={busy} className={secondary} onClick={()=>{if(operation.current)return;setProfile(p=>({...p,[q.key]:undefined}));setStep(x=>x+1)}}>Pular</button>}<button type="button" disabled={busy||q.required&&selected===undefined} className={primary+' inline-flex items-center gap-2'} onClick={()=>void next()}>{busy?'Preparando…':step===questions.length-1?(onAssessment?'Revisar respostas':'Ver sugestão'):'Continuar'}<ArrowRight size={16}/></button></div></>}
   {mode==='assessmentReview'&&<><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">Revise suas respostas</h2><p className="text-sm text-neutral-500 mt-2">Somente o profissional que criou este link poderá consultar as respostas na conta dele. Não envie detalhes clínicos.</p><dl className="my-4 space-y-3">{questions.map(item=><div key={item.key} className="border-b border-neutral-200 dark:border-neutral-800 pb-2"><dt className="text-xs text-neutral-500">{item.title}</dt><dd className="text-sm font-medium">{item.options.find(([value])=>value===profile[item.key])?.[1]??'Não informado'}</dd></div>)}</dl><label className="flex items-start gap-2 text-sm mt-4"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Autorizo o envio destas respostas, incluindo a informação de restrição, ao profissional responsável por este link para planejar meu treino. Posso solicitar a exclusão a ele. <a href="/privacidade.html" target="_blank" rel="noreferrer" className="underline">Privacidade</a></label><div className="flex gap-2 mt-5"><button className={secondary} disabled={busy} onClick={()=>{setMode('questions');setStep(0)}}>Editar</button><button className={primary+' flex-1'} disabled={!confirmed||busy} onClick={()=>void submit()}>{busy?'Enviando…':'Enviar avaliação'}</button></div></>}
   {mode==='preview'&&draft&&<><h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">Revise sua sugestão</h2><p className="text-sm text-neutral-500 mt-2">{draft.days} dias · {draft.minutes} min estimados · {draft.plan.goal}</p><div className="grid gap-2 my-4">{draft.plan.splits.map(s=><details key={s.id} className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-3"><summary className="font-medium cursor-pointer">{s.code} — {s.title} · {s.exercises.length} exercícios</summary><ul className="mt-2 text-sm space-y-1">{s.exercises.map(e=><li key={e.id}>{e.name} · {e.sets} × {e.reps}</li>)}</ul></details>)}</div><div className="text-xs space-y-2 text-neutral-600 dark:text-neutral-400">{draft.notes.map(n=><p key={n}>{n}</p>)}</div><label className="flex items-start gap-2 text-sm mt-4"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Entendo que é um rascunho editável e devo revisar os exercícios e esforço com um profissional.</label><div className="flex gap-2 mt-5"><button className={secondary} disabled={busy} onClick={()=>{setMode('questions');setStep(0)}}>Revisar respostas</button><button className={primary+' flex-1'} disabled={!confirmed||busy} onClick={()=>void apply()}>{busy?'Salvando…':'Abrir ficha para editar'}</button></div></>}
   {error&&<p role="alert" className="text-sm mt-4 text-red-700 dark:text-red-300">{error}</p>}
  </section>
 </div>
}
