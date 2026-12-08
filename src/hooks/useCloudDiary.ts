import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../cloud/supabase';
import type { DiaryDocument } from '../types/diary';
import { hasUserData, isDiaryDocument, stableStringify } from '../utils/diary';
import { diaryFingerprint } from '../utils/diaryFingerprint';
import { decideConflictResolution } from '../cloud/conflictResolution';

type CloudStatus = 'desativado' | 'verificando' | 'desconectado' | 'conflito' | 'salvando' | 'sincronizado' | 'offline' | 'erro';
type CloudChoice = 'nuvem' | 'local' | 'mesclar';

export function useCloudDiary(diary: DiaryDocument, onApply: (doc: DiaryDocument) => void, disabled: boolean) {
  const [status, setStatus] = useState<CloudStatus>(supabase ? 'verificando' : 'desativado');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [lastSync, setLastSync] = useState('');
  const [remoteConflict, setRemoteConflict] = useState<DiaryDocument | null>(null);
  const latestDoc = useRef(diary);
  latestDoc.current = diary;
  const latestApply = useRef(onApply);
  latestApply.current = onApply;
  const remoteRevision = useRef(0);
  const userId = useRef<string | null>(null);
  const lastSynced = useRef('');
  const saving = useRef(false);
  const hydrating = useRef(false);
  const loadingUser = useRef<string | null>(null);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const cloudMarkKey=(uid:string)=>`ficha_cloud_saved_fingerprint_${uid}`;
  const markSaved=(uid:string,doc:DiaryDocument)=>{
    try{window.localStorage.setItem(cloudMarkKey(uid),diaryFingerprint(doc));}catch{}
  };
  const wasLastCloudVersion=(uid:string,doc:DiaryDocument)=>{
    try{return window.localStorage.getItem(cloudMarkKey(uid))===diaryFingerprint(doc);}catch{return false;}
  };
  const statusRef = useRef(status);
  statusRef.current = status;

  const hydrate = useCallback((doc: DiaryDocument, remoteBaseline: DiaryDocument = doc) => {
    hydrating.current = true;
    latestApply.current(doc);
    // Track the ACTUAL cloud snapshot, not a newly merged local draft.
    lastSynced.current = stableStringify(remoteBaseline);
    if(userId.current)markSaved(userId.current,remoteBaseline);
    // Wait for React to commit the loaded state before enabling autosave.
    window.setTimeout(() => { hydrating.current = false; setStatus('sincronizado'); }, 350);
  }, []);

  const loadCloud = useCallback(async (uid: string) => {
    if (!supabase || loadingUser.current === uid) return;
    loadingUser.current = uid;
    userId.current = uid;
    setStatus(navigator.onLine ? 'verificando' : 'offline');
    if (!navigator.onLine) {setMessage('Sem internet. Alterações continuam salvas no dispositivo até reconectar.');loadingUser.current=null;return;}
    try {
      const { data, error } = await supabase.from('treino_diary')
        .select('revision,diary').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      remoteRevision.current = Number(data?.revision ?? 0);
      if (!data) {
        lastSynced.current = '';
        setStatus('sincronizado');
      } else if (isDiaryDocument(data.diary)) {
        const serverDoc = data.diary as DiaryDocument;
        if (stableStringify(serverDoc) === stableStringify(latestDoc.current)) {
          lastSynced.current = stableStringify(serverDoc);
          markSaved(uid,serverDoc);
          setStatus('sincronizado');
        } else if (wasLastCloudVersion(uid, serverDoc) && !wasLastCloudVersion(uid,latestDoc.current)) {
          // While offline the local diary may advance past the last cloud snapshot.
          // A matching remote fingerprint means nobody else changed the remote copy:
          // resume optimistic sync instead of manufacturing a false conflict.
          lastSynced.current = stableStringify(serverDoc);
          setMessage('Alterações locais pendentes. Enviando quando houver conexão.');
          setStatus('sincronizado');
        } else if (hasUserData(latestDoc.current) && !wasLastCloudVersion(uid,latestDoc.current)) {
          setRemoteConflict(serverDoc);
          setStatus('conflito');
        } else {
          hydrate(serverDoc);
        }
      } else {
        // Another app may use the same table with a different shape. Never overwrite it.
        setMessage('O banco tem um formato diferente. Por segurança, a gravação foi bloqueada. Exporte um backup antes de qualquer migração.');
        setStatus('erro');
      }
    } catch (e) {
      setMessage(navigator.onLine ? (e instanceof Error ? e.message : 'Não foi possível ler a nuvem.') : 'Sem conexão. Os dados locais permanecem disponíveis.');
      setStatus(navigator.onLine ? 'erro' : 'offline');
    } finally {
      loadingUser.current = null;
    }
  }, [hydrate]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) { setMessage(error.message); setStatus('erro'); return; }
      const user = data.session?.user;
      setEmail(user?.email ?? '');
      if (user) void loadCloud(user.id);
      else setStatus('desconectado');
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setEmail(session?.user?.email ?? '');
      if (session?.user && session.user.id !== userId.current) {
        window.setTimeout(() => { if (active) void loadCloud(session.user.id); }, 0);
      } else if (!session) {
        userId.current = null;
        remoteRevision.current = 0;
        lastSynced.current = '';
        setStatus('desconectado');
      }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [loadCloud]);

  // A trainer can update only the plan on the server. Refresh when owner returns
  // to the page; do not clobber dirty local series or measurements.
  const inspectRemote=useCallback(async()=>{
    if(!supabase||!userId.current||disabledRef.current||saving.current||hydrating.current||statusRef.current!=='sincronizado')return;
    const uid=userId.current;
    try{
      const {data,error}=await supabase.from('treino_diary').select('revision,diary').eq('user_id',uid).maybeSingle();
      if(error||!data||Number(data.revision)<=remoteRevision.current||!isDiaryDocument(data.diary))return;
      remoteRevision.current=Number(data.revision);
      const remoteDoc=data.diary as DiaryDocument;
      if(stableStringify(latestDoc.current)===lastSynced.current){
        hydrate(remoteDoc);
      } else {
        setRemoteConflict(remoteDoc);
        setMessage('Seu personal ou outro dispositivo mudou a ficha. Escolha como mesclar antes de continuar a sincronização.');
        setStatus('conflito');
      }
    }catch{/* transient network issue: leave optimistic revision guard intact */}
  },[hydrate]);
  useEffect(()=>{
    if(disabled)return;
    const onFocus=()=>{if(document.visibilityState==='visible')void inspectRemote();};
    window.addEventListener('focus',onFocus);
    document.addEventListener('visibilitychange',onFocus);
    const id=window.setInterval(onFocus,45000);
    return()=>{window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);window.clearInterval(id);};
  },[disabled,inspectRemote]);

  const persist = useCallback(async (doc: DiaryDocument) => {
    if (!supabase || !userId.current || disabledRef.current || hydrating.current ||
        statusRef.current === 'conflito' || statusRef.current === 'erro' || statusRef.current === 'offline' || saving.current) return;
    if (!navigator.onLine) {setStatus('offline');setMessage('Treino armazenado no dispositivo. Será sincronizado quando voltar a internet.');return;}
    const payload = stableStringify(doc);
    if (payload === lastSynced.current) return;
    saving.current = true;
    setStatus('salvando');
    try {
      let result;
      if (!remoteRevision.current) {
        result = await supabase.from('treino_diary').insert({user_id: userId.current, diary: doc, revision: 1}).select('revision').single();
      } else {
        result = await supabase.from('treino_diary')
          .update({diary: doc, revision: remoteRevision.current + 1})
          .eq('user_id', userId.current).eq('revision', remoteRevision.current)
          .select('revision').maybeSingle();
      }
      if (result.error) throw result.error;
      if (!result.data) {
        // Lost update from another device. Do not silently clobber it.
        setMessage('Outro dispositivo alterou os dados. Recarregue para comparar as duas versões.');
        setStatus('erro');
        return;
      }
      remoteRevision.current = Number(result.data.revision);
      lastSynced.current = payload;
      if(userId.current)markSaved(userId.current,doc);
      setLastSync(new Date().toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'}));
      setMessage('');
      setStatus('sincronizado');
    } catch (e) {
      setMessage(navigator.onLine ? (e instanceof Error ? e.message : 'Falha na sincronização. Seus dados locais permanecem salvos.') : 'Treino armazenado localmente. Sincronização pendente até voltar a internet.');
      setStatus(navigator.onLine ? 'erro' : 'offline');
    } finally {
      saving.current = false;
      if (lastSynced.current !== stableStringify(latestDoc.current)) {
        window.setTimeout(() => void persist(latestDoc.current), 1500);
      }
    }
  }, []);

  useEffect(() => {
    if (disabled || !supabase || !userId.current || hydrating.current || status !== 'sincronizado') return;
    if (stableStringify(diary) === lastSynced.current) return;
    const timer = window.setTimeout(() => void persist(latestDoc.current), 1250);
    return () => window.clearTimeout(timer);
  }, [diary, status, disabled, persist]);

  const loginWithLink = async (mail: string) => {
    if (!supabase) return;
    const {error} = await supabase.auth.signInWithOtp({email: mail.trim(), options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}${window.location.pathname}` }});
    setMessage(error ? error.message : 'Confira seu e-mail e abra o link neste aplicativo.');
  };
  const verifyCode = async (mail: string, code: string) => {
    if (!supabase) return;
    const {error} = await supabase.auth.verifyOtp({email: mail.trim(), token: code.trim(), type:'email'});
    setMessage(error ? error.message : 'Conta conectada.');
  };
  const loginWithPassword = async (mail: string, password: string) => {
    if (!supabase) return;
    const {error} = await supabase.auth.signInWithPassword({email:mail.trim(), password});
    setMessage(error ? error.message : 'Conta conectada.');
  };
  const retry = async () => {
    if (!supabase) return;
    const {data,error}=await supabase.auth.getSession();
    if (error) { setMessage(error.message); return; }
    if (data.session?.user) void loadCloud(data.session.user.id);
    else setStatus('desconectado');
  };
  useEffect(() => {
    const onOnline=() => { if (statusRef.current === 'erro' || statusRef.current === 'offline') void retry(); };
    const onOffline=() => {if (statusRef.current !== 'conflito') {setStatus('offline');setMessage('Sem internet: alterações preservadas no aparelho.');}};
    window.addEventListener('online',onOnline);
    window.addEventListener('offline',onOffline);
    return () => {window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline);};
  }, [loadCloud]);
  const logout = async () => {
    if (!supabase) return;
    const {error} = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  };
  const resolveConflict = (choice: CloudChoice) => {
    if (!remoteConflict) return;
    const { document: doc, remoteBaseline, requiresUpload } =
      decideConflictResolution(choice, latestDoc.current, remoteConflict);
    setRemoteConflict(null);
    if (choice === 'nuvem') {
      hydrate(doc);
    } else if (choice === 'mesclar') {
      // A merge is LOCAL UNTIL ACKNOWLEDGED BY POSTGRES. Never mark merged
      // content as saved or the autosave effect will skip uploading it.
      hydrate(doc, remoteBaseline);
    } else {
      if (userId.current) markSaved(userId.current, remoteBaseline);
      lastSynced.current = requiresUpload ? stableStringify(remoteBaseline) : stableStringify(doc);
      setStatus('sincronizado');
    }
  };

  return { status, email, message, lastSync, remoteConflict, loginWithLink, verifyCode, loginWithPassword, logout,
    resolveConflict, retry, syncNow: () => { if (status === 'offline') {setMessage('Conecte-se à internet para sincronizar. Os registros locais continuam guardados.');return;} if (status === 'erro') { setMessage('Recarregue a página antes de tentar novamente. Os dados locais estão seguros.'); return; } void persist(latestDoc.current); } };
}
export type CloudDiary = ReturnType<typeof useCloudDiary>;