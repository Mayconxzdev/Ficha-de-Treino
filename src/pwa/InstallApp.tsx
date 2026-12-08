import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowDownToLine,CheckCircle2,Download,RefreshCw,Share2,WifiOff,X} from 'lucide-react';
import {getInstallState,initializeInstallEvents,promptInstall,subscribeInstallState} from './install';
import {installInstructions} from './platform';
import {acceptUpdate,hasWaitingUpdate,initializePwaUpdates,listenPwa} from './register';

export function PwaStatusBadge() {
  const [online,setOnline]=useState(()=>typeof navigator==='undefined'||navigator.onLine);
  const [updateAvailable,setUpdateAvailable]=useState(hasWaitingUpdate);
  useEffect(()=>{
    initializeInstallEvents();initializePwaUpdates();
    const unPwa=listenPwa(event=>{
      if(event==='offline')setOnline(false);
      else if(event==='online')setOnline(true);
      else if(event==='updated')setUpdateAvailable(true);
    });
    setUpdateAvailable(hasWaitingUpdate());
    return unPwa;
  },[]);
  if(online && !updateAvailable) return null;
  return <div className="inline-flex items-center gap-1.5">
    {!online&&<span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300" title="Registros locais continuam disponíveis. Sincronize ao reconectar."><WifiOff size={14}/><span>Offline</span></span>}
    {updateAvailable&&<button type="button" onClick={acceptUpdate} className="min-h-10 rounded-xl inline-flex items-center gap-1 px-3 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-semibold"><RefreshCw size={14}/>Atualizar</button>}
  </div>;
}

export function InstallApp({compact=false}: {compact?:boolean}) {
  const [info,setInfo]=useState(getInstallState);
  const [showHelp,setShowHelp]=useState(false);
  const [status,setStatus]=useState<'idle'|'requesting'|'declined'>('idle');
  const [online,setOnline]=useState(()=>typeof navigator==='undefined'||navigator.onLine);
  const [updateAvailable,setUpdateAvailable]=useState(hasWaitingUpdate);
  useEffect(()=>{
    initializeInstallEvents();initializePwaUpdates();
    const unsub=subscribeInstallState(()=>setInfo(getInstallState()));
    const unPwa=listenPwa(event=>{
      if(event==='offline')setOnline(false);
      else if(event==='online')setOnline(true);
      else if(event==='updated')setUpdateAvailable(true);
    });
    setInfo(getInstallState());setUpdateAvailable(hasWaitingUpdate());
    return()=>{unsub();unPwa();};
  },[]);
  useEffect(()=>{
    if(!showHelp||info.installed)return;
    const onKeyDown=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){
        e.stopImmediatePropagation();
        setShowHelp(false);
      }
    };
    window.addEventListener('keydown',onKeyDown,{capture:true});
    return()=>window.removeEventListener('keydown',onKeyDown,{capture:true});
  },[showHelp,info.installed]);
  const startInstall=async()=>{
    if(info.installed)return;
    if(!info.canPrompt){setShowHelp(true);return;}
    setStatus('requesting');
    try {const accepted=await promptInstall();if(!accepted){setStatus('declined');setShowHelp(true);}else setStatus('idle');}
    catch{setStatus('declined');setShowHelp(true);}
  };
  const steps=installInstructions(info.platform,info.browser);
  return <>
    <div className="inline-flex items-center gap-2 flex-wrap">
      {info.installed ? (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
          <CheckCircle2 size={15}/> Aplicativo instalado neste dispositivo
        </span>
      ) : (
        <button type="button" title="Instalar TreinoFicha neste dispositivo" aria-label="Instalar aplicativo" onClick={()=>void startInstall()} disabled={status==='requesting'}
          className="min-h-10 min-w-10 rounded-xl inline-flex items-center justify-center gap-1.5 border border-neutral-300 dark:border-[#303030] bg-neutral-100 dark:bg-[#202020] text-neutral-900 dark:text-neutral-100 px-3 text-xs font-semibold hover:bg-neutral-200 dark:hover:bg-[#2A2A2A] disabled:opacity-50">
          <ArrowDownToLine size={15}/>{compact?<span className="hidden sm:inline">Instalar</span>:<span>Instalar aplicativo</span>}
        </button>
      )}
      {!online&&<span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300" title="Registros locais continuam disponíveis. Sincronize ao reconectar."><WifiOff size={14}/><span>Offline</span></span>}
      {updateAvailable&&<button type="button" onClick={acceptUpdate} className="min-h-10 rounded-xl inline-flex items-center gap-1 px-3 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-semibold"><RefreshCw size={14}/>Atualizar</button>}
    </div>
    {showHelp && !info.installed && createPortal(<div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/55 p-3 sm:p-5" onMouseDown={e=>{if(e.target===e.currentTarget)setShowHelp(false);}}>
      <section role="dialog" aria-modal="true" aria-labelledby="pwa-install-title" className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 border border-stone-200 dark:border-zinc-700 p-5 sm:p-6 shadow-2xl">
        <div className="flex justify-between items-start gap-3"><img src="/brand.svg" width="48" height="48" alt=""/><button type="button" onClick={()=>setShowHelp(false)} aria-label="Fechar instruções" className="min-h-10 min-w-10 rounded-xl border border-stone-200 dark:border-zinc-800 grid place-content-center"><X size={17}/></button></div>
        <h2 id="pwa-install-title" className="font-bold text-xl mt-4">Instale TreinoFicha</h2>
        <p className="text-sm text-stone-600 dark:text-zinc-300 mt-2">Um ícone na tela inicial e uma janela própria, sem precisar de loja de aplicativos. Entre com a mesma conta para sincronizar seus registros.</p>
        {status==='declined'&&<p className="text-xs text-amber-700 dark:text-amber-300 mt-2">A solicitação foi dispensada. Você ainda pode instalar pelo menu do navegador.</p>}
        <ol className="space-y-3 mt-5">{steps.map((step,i)=><li key={step} className="flex items-start gap-3 text-sm"><span className="w-7 h-7 rounded-full bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 flex items-center justify-center font-bold shrink-0">{i+1}</span><span className="pt-1">{step}</span></li>)}</ol>
        {info.platform==='ios'&&<p className="text-xs mt-4 flex gap-2 items-start rounded-xl bg-neutral-50 dark:bg-[#202020] p-3"><Share2 size={16} className="shrink-0"/>No iPhone, a instalação é feita pelo menu Compartilhar, e não por uma janela automática.</p>}
        <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">Para consultar ou registrar treinos sem conexão, faça login ao menos uma vez com internet. Alterações locais serão sincronizadas quando a conexão voltar. Vídeos, fotos e demonstrações externos podem exigir internet.</p>
        <button type="button" onClick={()=>setShowHelp(false)} className="mt-5 min-h-11 w-full rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 font-semibold text-sm inline-flex items-center justify-center gap-2"><CheckCircle2 size={16}/> Entendi</button>
      </section>
    </div>,document.body)}
  </>;
}

/** Small, optional reminder for new mobile users. The install button remains accessible after dismissal. */
export function InstallSuggestion() {
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    const info=getInstallState();
    if(info.installed||info.platform==='desktop')return;
    try {if(window.localStorage.getItem('ficha_install_tip_dismissed_v1'))return;}catch{}
    setVisible(true);
  },[]);
  if(!visible)return null;
  return <aside className="rounded-2xl px-4 py-3 border border-neutral-200 dark:border-[#303030] bg-neutral-50 dark:bg-[#171717] flex items-center justify-between gap-3 text-xs" aria-label="Sugestão de instalação">
    <div className="flex items-center gap-2 min-w-0"><Download size={18} className="text-neutral-900 dark:text-neutral-100 shrink-0"/><span><strong>Use como aplicativo no celular.</strong> Quando quiser, acesse <strong>Eu → Instalar aplicativo</strong>.</span></div>
    <button aria-label="Dispensar sugestão de instalação" type="button" className="min-h-9 min-w-9 rounded-lg hover:bg-neutral-200 dark:hover:bg-[#262626] grid place-content-center shrink-0" onClick={()=>{setVisible(false);try{window.localStorage.setItem('ficha_install_tip_dismissed_v1','1');}catch{}}}><X size={15}/></button>
  </aside>;
}