import { useCallback, useEffect, useState, lazy, Suspense } from 'react';
import type { User } from '@supabase/supabase-js';
import { Dumbbell, ShieldCheck, Cloud, LoaderCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../cloud/supabase';
import {isLocallyDeleted,deletedAccountKey,clearDeletedAccountStorage} from '../cloud/scopedStorage';
import { readShareHash } from '../cloud/sharing';
import { parseShareHash } from '../utils/shareLink';
import {InstallApp} from '../pwa/InstallApp';
import {readTrainerOfferHash} from '../trainer/trainerApi';

const App = lazy(() => import('../App'));
const TrainerOfferPage = lazy(() => import('../trainer/TrainerOfferPage').then(m=>({default:m.TrainerOfferPage})));
const SharedAccessPage = lazy(() => import('../components/SharedAccessPage').then(m=>({default:m.SharedAccessPage})));
const LegacySharePage = lazy(() => import('../components/LegacySharePage').then(m=>({default:m.LegacySharePage})));
const LazyScreen = ({children}:{children:React.ReactNode}) => <Suspense fallback={<div role="status" className="min-h-dvh bg-[#FAFAF9] dark:bg-[#0D0D0E] dark:text-zinc-100 grid place-items-center text-sm">Carregando sua ficha…</div>}>{children}</Suspense>;

type AuthPhase = 'carregando' | 'desconectado' | 'conectado';

/** Guard mounted *before* the diary. A different account always gets a fresh App tree. */
export default function AuthGate() {
  const [phase, setPhase] = useState<AuthPhase>('carregando');
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const [shareLink,setShareLink]=useState(()=>{
    const current=readShareHash(window.location.hash);
    if(current)return current;
    try {const pending=window.sessionStorage.getItem('ficha_pending_coach_link');return pending?readShareHash(`#coach=${pending}`):null;}catch{return null;}
  });
  const [legacyShare,setLegacyShare]=useState(()=>parseShareHash(window.location.hash));
  const [trainerOffer,setTrainerOffer]=useState(()=>{
    const current=readTrainerOfferHash(window.location.hash);if(current)return current;
    try{const stored=window.sessionStorage.getItem('ficha_pending_trainer_offer');return stored&&/^[a-f0-9]{64}$/.test(stored)?stored:null;}catch{return null;}
  });
  useEffect(()=>{
    const onHash=()=>{
      const share=readShareHash(window.location.hash);
      if(share)setShareLink(share);
      const offer=readTrainerOfferHash(window.location.hash);if(offer)setTrainerOffer(offer);
      const legacy=parseShareHash(window.location.hash);
      if(legacy)setLegacyShare(legacy);
    };
    window.addEventListener('hashchange',onHash);
    return()=>window.removeEventListener('hashchange',onHash);
  },[]);
  const exitShared=()=>{
    try{window.sessionStorage.removeItem('ficha_pending_coach_link');window.sessionStorage.removeItem('ficha_pending_trainer_offer');}catch{}
    window.history.replaceState(null,'',window.location.pathname+window.location.search);
    setShareLink(null);setLegacyShare(null);setTrainerOffer(null);
  };

  useEffect(() => {
    // OAuth failures can return to this origin with an error fragment.
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthError = params.get('error_description') || params.get('error');
    if (oauthError) {
      setMessage(oauthError.replace(/\+/g, ' '));
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (!supabase) { setPhase('desconectado'); return; }
    let mounted = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const next=session?.user;
      if(next&&isLocallyDeleted(next.id)){setUser(null);setPhase('desconectado');setTimeout(()=>void supabase?.auth.signOut({scope:'local'}),0);return;}
      setUser(next ?? null);
      setPhase(next ? 'conectado' : 'desconectado');
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setMessage(error.message);
      const next=data.session?.user;
      if(next&&isLocallyDeleted(next.id)){setUser(null);setPhase('desconectado');void supabase?.auth.signOut({scope:'local'});return;}
      setUser(next ?? null);
      setPhase(next ? 'conectado' : 'desconectado');
    }).catch((err) => {
      if (mounted) {setMessage(err instanceof Error ? err.message : 'Falha ao verificar a sessão.');setPhase('desconectado');}
    });
    return () => { mounted = false;listener.subscription.unsubscribe(); };
  }, []);

  useEffect(()=>{
    if(!user)return;
    const onDeleted=()=>{
      try{clearDeletedAccountStorage(localStorage,user.id);}catch{}
      setUser(null);setPhase('desconectado');
      setMessage('Conta excluída no servidor. Para eliminar qualquer cópia local restante, limpe os dados deste site nas configurações do navegador.');
      void supabase?.auth.signOut({scope:'local'});
    };
    const onStorage=(event:StorageEvent)=>{if(event.key===deletedAccountKey(user.id)&&event.newValue==='1')onDeleted();};
    const onLocal=(event:Event)=>{if((event as CustomEvent).detail===user.id)onDeleted();};
    window.addEventListener('storage',onStorage);
    window.addEventListener('treinoficha-account-deleted',onLocal);
    return()=>{window.removeEventListener('storage',onStorage);window.removeEventListener('treinoficha-account-deleted',onLocal);};
  },[user]);
  const signInGoogle = useCallback(async () => {
    if (!supabase) { setMessage('Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no Netlify.'); return; }
    setWorking(true);
    setMessage('');
    try {
      if(shareLink?.mode==='editor')window.sessionStorage.setItem('ficha_pending_coach_link',shareLink.token);
      if(trainerOffer)window.sessionStorage.setItem('ficha_pending_trainer_offer',trainerOffer);
      const {error} = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {redirectTo: `${window.location.origin}/`},
      });
      if (error) throw error;
      // The browser navigates to Google; the session is recovered on return.
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Não foi possível conectar com o Google.');
      setWorking(false);
    }
  }, [shareLink,trainerOffer]);

  if(trainerOffer)return <LazyScreen><TrainerOfferPage key={trainerOffer+'-'+(user?.id||'guest')} token={trainerOffer} user={user} onSignIn={()=>void signInGoogle()} onExit={exitShared}/></LazyScreen>;
  if(shareLink)return <LazyScreen><SharedAccessPage key={`${shareLink.mode}-${shareLink.token}-${user?.id||'guest'}`} token={shareLink.token} mode={shareLink.mode} user={user} onSignIn={()=>void signInGoogle()} onExit={exitShared}/></LazyScreen>;
  if(legacyShare)return <LazyScreen><LegacySharePage plan={legacyShare.plan} onExit={exitShared}/></LazyScreen>;
  if (phase === 'conectado' && user) return <LazyScreen><App key={user.id} userId={user.id} userEmail={user.email ?? ''} /></LazyScreen>;

  return <main className="min-h-dvh bg-[#FAFAF9] dark:bg-[#0D0D0E] flex items-center justify-center px-5 py-12 text-[#141413] dark:text-[#F4F4F3]">
    <div className="w-full max-w-md">
      <div className="mx-auto w-14 h-14 bg-teal-700 text-white rounded-2xl flex items-center justify-center shadow-lg"><Dumbbell className="w-7 h-7"/></div>
      <h1 className="text-center text-3xl font-bold tracking-tight mt-6">Minha Ficha</h1>
      <p className="text-center text-sm text-stone-500 dark:text-zinc-400 mt-3">Seu treino, suas cargas, sua evolução. Acesse no celular ou computador.</p>
      <div className="flex justify-center mt-5"><InstallApp/></div>
      <section className="bg-white dark:bg-zinc-900 mt-8 rounded-3xl border border-stone-200 dark:border-zinc-800 shadow-sm p-6 sm:p-8">
        <p className="font-semibold text-lg text-center">Entre para continuar</p>
        <p className="text-xs text-stone-500 dark:text-zinc-400 text-center mt-2 mb-7">Cada conta mantém seu próprio histórico protegido e sincronizado na nuvem.</p>
        <button type="button" onClick={() => void signInGoogle()} disabled={working || phase === 'carregando' || !supabase}
          className="w-full min-h-12 flex items-center justify-center gap-3 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-semibold text-sm hover:border-teal-600 hover:bg-stone-50 dark:hover:bg-zinc-700 disabled:opacity-60 transition-colors">
          {phase === 'carregando' || working ? <LoaderCircle className="w-5 h-5 animate-spin"/> : <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.27 5.48-4.8 7.18l7.73 6C44.38 38.03 46.98 31.88 46.98 24.55z"/><path fill="#FBBC05" d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.2A24 24 0 0 0 0 24c0 3.87.93 7.51 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48z"/></svg>}
          Continuar com Google
        </button>
        {message && <p role="alert" className="text-xs mt-4 text-red-700 dark:text-red-300 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0"/>{message}</p>}
        {!supabase && <p className="text-xs mt-3 text-amber-800 dark:text-amber-300">Este site ainda não recebeu as variáveis públicas do Supabase no Netlify.</p>}
        <div className="mt-7 pt-5 border-t border-stone-100 dark:border-zinc-800 flex items-center gap-3 text-xs text-stone-500 dark:text-zinc-400"><ShieldCheck className="w-5 h-5 text-teal-600 shrink-0"/> Dados privados por conta, protegidos pelo Supabase. Nenhuma senha Google é armazenada aqui.</div>
      </section>
      <p className="text-xs text-center text-stone-400 mt-5 flex items-center gap-2 justify-center"><Cloud className="w-4 h-4"/> Backup local e sincronização entre dispositivos</p>
      <p className="text-xs text-center mt-3 text-stone-500"><a className="underline hover:text-teal-700" href="/privacidade.html">Privacidade</a> · <a className="underline hover:text-teal-700" href="/termos.html">Termos de uso</a></p>
    </div>
  </main>;
}