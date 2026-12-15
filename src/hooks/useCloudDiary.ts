import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../cloud/supabase';
import type { DiaryDocument } from '../types/diary';
import { hasUserData, isDiaryDocument, stableStringify } from '../utils/diary';
import { diaryFingerprint } from '../utils/diaryFingerprint';
import { decideConflictResolution } from '../cloud/conflictResolution';
import { userStorageKey } from '../cloud/scopedStorage';

type CloudStatus = 'desativado' | 'verificando' | 'desconectado' | 'conflito' | 'salvando' | 'sincronizado' | 'offline' | 'erro';
type CloudDisplayStatus = CloudStatus | 'pendente';
type CloudChoice = 'nuvem' | 'local' | 'mesclar';

export function useCloudDiary(diary: DiaryDocument, onApply: (doc: DiaryDocument) => void, disabled: boolean, expectedUserId: string) {
  const [status, setStatus] = useState<CloudStatus>(supabase ? 'verificando' : 'desativado');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [lastSync, setLastSync] = useState('');
  const [remoteConflict, setRemoteConflict] = useState<DiaryDocument | null>(null);
  const serializedDiary=useMemo(()=>stableStringify(diary),[diary]);
  const serializedRef = useRef(serializedDiary);
  serializedRef.current = serializedDiary;
  const lastVisibilityRefresh = useRef(0);
  const latestDoc = useRef(diary);
  latestDoc.current = diary;
  const latestApply = useRef(onApply);
  latestApply.current = onApply;
  const remoteRevision = useRef(0);
  const userId = useRef<string | null>(null);
  const mounted = useRef(true);
  const isCurrent = useCallback((uid: string) => mounted.current && uid === expectedUserId && userId.current === uid, [expectedUserId]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const lastSynced = useRef('');
  const saving = useRef(false);
  const hydrating = useRef(false);
  const loadingUser = useRef<string | null>(null);
  const retryAttempts = useRef(0);
  const autoRetryTimer = useRef<number | null>(null);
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
    const uid = userId.current;
    if (!uid || !isCurrent(uid)) return;
    hydrating.current = true;
    latestApply.current(doc);
    // Track the ACTUAL cloud snapshot, not a newly merged local draft.
    lastSynced.current = stableStringify(remoteBaseline);
    markSaved(uid,remoteBaseline);
    // Wait for React to commit the loaded state before enabling autosave.
    window.setTimeout(() => { if (isCurrent(uid)) { hydrating.current = false; setStatus(navigator.onLine?'sincronizado':'offline'); } }, 350);
  }, [isCurrent]);

  const loadCloud = useCallback(async (uid: string) => {
    if (!supabase || !mounted.current || uid !== expectedUserId || loadingUser.current === uid || saving.current) return;
    loadingUser.current = uid;
    userId.current = uid;
    setStatus(navigator.onLine ? 'verificando' : 'offline');
    if (!navigator.onLine) {setMessage('Sem internet. Alterações continuam salvas no dispositivo até reconectar.');loadingUser.current=null;return;}
    try {
      const { data, error } = await supabase.from('treino_diary')
        .select('revision,diary').eq('user_id', uid).maybeSingle();
      if (!isCurrent(uid)) return;
      if (error) throw error;
      remoteRevision.current = Number(data?.revision ?? 0);
      if (!data) {
        lastSynced.current = '';
        setRemoteConflict(null);
        setMessage('');
        setStatus('sincronizado');
      } else if (isDiaryDocument(data.diary)) {
        const serverDoc = data.diary as DiaryDocument;
        if (stableStringify(serverDoc) === stableStringify(latestDoc.current)) {
          lastSynced.current = stableStringify(serverDoc);
          markSaved(uid,serverDoc);
          setRemoteConflict(null);
          setMessage('');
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
          setRemoteConflict(null);
          setMessage('');
          hydrate(serverDoc);
        }
      } else {
        // Another app may use the same table with a different shape. Never overwrite it.
        setMessage('O banco tem um formato diferente. Por segurança, a gravação foi bloqueada. Exporte um backup antes de qualquer migração.');
        setStatus('erro');
      }
    } catch (e) {
      if (!isCurrent(uid)) return;
      setMessage(navigator.onLine ? (e instanceof Error ? e.message : 'Não foi possível ler a nuvem.') : 'Sem conexão. Os dados locais permanecem disponíveis.');
      setStatus(navigator.onLine ? 'erro' : 'offline');
    } finally {
      loadingUser.current = null;
    }
  }, [hydrate, expectedUserId, isCurrent]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) { setMessage(error.message); setStatus('erro'); return; }
      const user = data.session?.user;
      setEmail(user?.email ?? '');
      if (user?.id === expectedUserId) void loadCloud(user.id);
      else setStatus('desconectado');
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setEmail(session?.user?.email ?? '');
      if (session?.user.id === expectedUserId && session.user.id !== userId.current) {
        window.setTimeout(() => { if (active) void loadCloud(session.user.id); }, 0);
      } else if (!session || session.user.id !== expectedUserId) {
        userId.current = null;
        remoteRevision.current = 0;
        lastSynced.current = '';
        setStatus('desconectado');
      }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [loadCloud, expectedUserId]);

  // A trainer can update only the plan on the server. Refresh when owner returns
  // to the page; do not clobber dirty local series or measurements.
  const inspectRemote=useCallback(async()=>{
    if(!supabase||!userId.current||disabledRef.current||saving.current||hydrating.current||statusRef.current!=='sincronizado')return;
    const uid=userId.current;
    try{
      const {data,error}=await supabase.from('treino_diary').select('revision,diary').eq('user_id',uid).maybeSingle();
      if(!isCurrent(uid)||saving.current||hydrating.current||disabledRef.current||statusRef.current!=='sincronizado')return;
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
  },[hydrate,isCurrent]);
  useEffect(()=>{
    if(disabled)return;
    const onFocus=()=>{if(document.visibilityState==='visible')void inspectRemote();};
    window.addEventListener('focus',onFocus);
    document.addEventListener('visibilitychange',onFocus);
    const id=window.setInterval(onFocus,45000);
    return()=>{window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);window.clearInterval(id);};
  },[disabled,inspectRemote]);

  const persist = useCallback(async (doc: DiaryDocument) => {
    const uid = userId.current;
    if (!supabase || !uid || !isCurrent(uid) || disabledRef.current || hydrating.current || loadingUser.current ||
        statusRef.current !== 'sincronizado' || saving.current) return;
    if (!navigator.onLine) {setStatus('offline');setMessage('Treino armazenado no dispositivo. Será sincronizado quando voltar a internet.');return;}
    const payload = stableStringify(doc);
    if (payload === lastSynced.current) return;
    saving.current = true;
    setStatus('salvando');
    try {
      let result;
      if (!remoteRevision.current) {
        result = await supabase.from('treino_diary').insert({user_id: uid, diary: doc, revision: 1}).select('revision').single();
      } else {
        result = await supabase.from('treino_diary')
          .update({diary: doc, revision: remoteRevision.current + 1})
          .eq('user_id', uid).eq('revision', remoteRevision.current)
          .select('revision').maybeSingle();
      }
      if (!isCurrent(uid)) return;
      if (result.error) throw result.error;
      if (!result.data) {
        // Lost update from another device/tab. Fetch latest remote immediately so the user can merge.
        const latest = await supabase.from('treino_diary').select('revision,diary').eq('user_id', uid).maybeSingle();
        if (!isCurrent(uid)) return;
        if (!latest.error && latest.data && isDiaryDocument(latest.data.diary)) {
          remoteRevision.current = Number(latest.data.revision);
          setRemoteConflict(latest.data.diary as DiaryDocument);
          setMessage('Outro dispositivo ou seu personal alterou os dados. Compare e escolha como mesclar.');
          setStatus('conflito');
        } else {
          setMessage('Outro dispositivo alterou os dados. Recarregue para comparar as duas versões.');
          setStatus('erro');
        }
        return;
      }
      remoteRevision.current = Number(result.data.revision);
      retryAttempts.current = 0;
      if (autoRetryTimer.current !== null) {
        window.clearTimeout(autoRetryTimer.current);
        autoRetryTimer.current = null;
      }
      lastSynced.current = payload;
      markSaved(uid,doc);
      setLastSync(new Date().toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'}));
      setMessage('');
      setStatus('sincronizado');
    } catch (e) {
      if (!isCurrent(uid)) return;
      if (!navigator.onLine) {
        setMessage('Treino armazenado localmente. Sincronização pendente até voltar a internet.');
        setStatus('offline');
      } else {
        setMessage(e instanceof Error ? e.message : 'Falha na sincronização. Seus dados locais permanecem salvos.');
        setStatus('erro');
        if (retryAttempts.current < 3) {
          const delayMs = [5000, 15000, 30000][retryAttempts.current] ?? 30000;
          retryAttempts.current += 1;
          if (autoRetryTimer.current !== null) window.clearTimeout(autoRetryTimer.current);
          autoRetryTimer.current = window.setTimeout(() => {
            autoRetryTimer.current = null;
            if (isCurrent(uid) && navigator.onLine && statusRef.current === 'erro') void loadCloud(uid);
          }, delayMs);
        }
      }
    } finally {
      saving.current = false;
      if (isCurrent(uid) && statusRef.current === 'sincronizado' && lastSynced.current !== stableStringify(latestDoc.current)) {
        window.setTimeout(() => { if (isCurrent(uid)) void persist(latestDoc.current); }, 1500);
      }
    }
  }, [isCurrent, loadCloud]);

  useEffect(() => {
    if (disabled || !supabase || !userId.current || hydrating.current || status !== 'sincronizado') return;
    if (serializedDiary === lastSynced.current) return;
    const timer = window.setTimeout(() => void persist(latestDoc.current), 700);
    return () => window.clearTimeout(timer);
  }, [serializedDiary, status, disabled, persist]);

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
    if (data.session?.user.id === expectedUserId) void loadCloud(data.session.user.id);
    else setStatus('desconectado');
  };
  useEffect(() => {
    const onOnline=() => { if (statusRef.current === 'erro' || statusRef.current === 'offline') void retry(); };
    const onOffline=() => {if (statusRef.current !== 'conflito') {setStatus('offline');setMessage('Sem internet: confira o estado do armazenamento local. A nuvem será sincronizada após reconectar.');}};
    const onVisibility=()=>{
      if(document.visibilityState==='hidden'){
        if(!disabledRef.current&&!hydrating.current&&statusRef.current==='sincronizado'&&serializedRef.current!==lastSynced.current){
          void persist(latestDoc.current);
        }
        return;
      }
      if(!navigator.onLine||disabledRef.current)return;
      if(statusRef.current==='erro'&&!saving.current&&!loadingUser.current){void retry();return;}
      if(statusRef.current!=='sincronizado'||saving.current||loadingUser.current)return;
      if(serializedRef.current!==lastSynced.current){void persist(latestDoc.current);return;}
      const now=Date.now();
      if(now-lastVisibilityRefresh.current<15000)return;
      lastVisibilityRefresh.current=now;
      if(userId.current)void loadCloud(userId.current);
    };
    const onPageHide=()=>{
      if(!disabledRef.current&&!hydrating.current&&statusRef.current==='sincronizado'&&serializedRef.current!==lastSynced.current){
        void persist(latestDoc.current);
      }
    };
    let snapshotKey='';
    let fingerprintKey='';
    try{snapshotKey=userStorageKey(expectedUserId,'ficha_diary_snapshot_v10');fingerprintKey=cloudMarkKey(expectedUserId);}catch{}
    const onStorage=(event:StorageEvent)=>{
      if(disabledRef.current||saving.current||hydrating.current)return;
      if(fingerprintKey&&event.key===fingerprintKey&&wasLastCloudVersion(expectedUserId,latestDoc.current)){
        lastSynced.current=serializedRef.current;
        return;
      }
      if(!snapshotKey||event.key!==snapshotKey||!event.newValue)return;
      try{
        const parsed=JSON.parse(event.newValue) as {diary?:unknown}|null;
        if(!parsed||!isDiaryDocument(parsed.diary))return;
        const incoming=stableStringify(parsed.diary);
        if(incoming===serializedRef.current)return;
        const alreadyCloudSaved=wasLastCloudVersion(expectedUserId,parsed.diary);
        if(serializedRef.current===lastSynced.current){
          latestApply.current(parsed.diary);
          if(alreadyCloudSaved){lastSynced.current=incoming;}
        }
        if(navigator.onLine&&userId.current&&!loadingUser.current){
          void loadCloud(userId.current);
        }
      }catch{}
    };
    window.addEventListener('online',onOnline);
    window.addEventListener('offline',onOffline);
    window.addEventListener('storage',onStorage);
    window.addEventListener('pagehide',onPageHide);
    document.addEventListener('visibilitychange',onVisibility);
    return () => {
      if (autoRetryTimer.current !== null) {
        window.clearTimeout(autoRetryTimer.current);
        autoRetryTimer.current = null;
      }
      window.removeEventListener('online',onOnline);
      window.removeEventListener('offline',onOffline);
      window.removeEventListener('storage',onStorage);
      window.removeEventListener('pagehide',onPageHide);
      document.removeEventListener('visibilitychange',onVisibility);
    };
  }, [expectedUserId, loadCloud, persist]);
  const logout = async () => {
    if (!supabase) return;
    try {
      const {error} = await supabase.auth.signOut();
      if (error) {
        await supabase.auth.signOut({ scope: 'local' });
        setMessage(error.message);
      }
    } catch {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    }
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

  // The write state can remain internally ready while the debounce is pending.
  // Never advertise this newer local snapshot as confirmed by the server.
  const hasPendingChanges = !disabled && (serializedDiary !== lastSynced.current || status === 'salvando');
  const displayStatus: CloudDisplayStatus = status === 'sincronizado' && !disabled &&
    serializedDiary !== lastSynced.current ? 'pendente' : status;
  return { status: displayStatus, hasPendingChanges, email, message, lastSync, remoteConflict, loginWithLink, verifyCode, loginWithPassword, logout,
    resolveConflict, retry, syncNow: () => { if (status === 'offline') {setMessage('Conecte-se à internet para sincronizar. Os registros locais continuam guardados.');return;} if (status === 'erro') { void retry(); return; } void persist(latestDoc.current); } };
}
export type CloudDiary = ReturnType<typeof useCloudDiary>;