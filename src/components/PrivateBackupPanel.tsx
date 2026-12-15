import { useEffect, useRef, useState } from 'react';
import { Download, LockKeyhole } from 'lucide-react';
import { supabase } from '../cloud/supabase';
import { BODY_PHOTO_BUCKET } from '../utils/measurePhotos';
import { localDate } from '../utils/diary';
import type { DiaryDocument } from '../types/diary';
import type { CloudDiary } from '../hooks/useCloudDiary';

interface Props {
  diary:DiaryDocument;
  userId:string;
  cloudStatus:CloudDiary['status'];
  onRestore:(doc:DiaryDocument)=>void;
}
export function PrivateBackupPanel({diary,userId,cloudStatus,onRestore}:Props){
  const [password,setPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const active=useRef(true);
  const fileInputRef=useRef<HTMLInputElement>(null);
  const current=useRef(diary);current.current=diary;
  const latestCloud=useRef(cloudStatus);latestCloud.current=cloudStatus;
  const pending=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const available=Boolean(supabase)&&!['offline','erro','conflito','desconectado','verificando','desativado'].includes(cloudStatus);
  const assertAccount=async()=>{
    if(!supabase)throw new Error('A nuvem não está configurada.');
    const {data,error}=await supabase.auth.getUser();
    if(error||data.user?.id!==userId)throw new Error('Entre novamente com a conta que iniciou a operação.');
  };
  async function run(action:'export'|'restore'){
    if(pending.current)return;
    if(password.length<12){setMessage('Informe uma senha exclusiva de pelo menos 12 caracteres.');return;}
    if(action==='export'&&new Set(password).size<4){setMessage('Use uma senha mais variada com pelo menos 4 caracteres diferentes.');return;}
    if(action==='export'&&password!==confirmPassword){setMessage('As duas senhas digitadas não coincidem.');return;}
    if(action==='restore'&&(!file||!available)){setMessage('Escolha um backup e resolva eventuais pendências de conexão.');return;}
    const pass=password;setPassword('');setConfirmPassword('');setBusy(true);pending.current=true;setMessage('');
    const snapshot=diary;
    try{
      const {createPrivateBackup,openPrivateBackup,restorePrivateBackup,sameBytes}=await import('../utils/privateBackup');
      if(!active.current)return;
      const photos=diary.measurements.some(m=>Boolean(m.photoPaths?.length));
      if(action==='export'){
        if(photos)await assertAccount();
        const encrypted=await createPrivateBackup(snapshot,userId,pass,async path=>{
          if(!active.current)throw new Error('Exportação cancelada.');
          if(!supabase)throw new Error('Conecte-se para baixar as fotos.');
          const {data,error}=await supabase.storage.from(BODY_PHOTO_BUCKET).download(path);
          if(error||!data)throw new Error('Uma fotografia não pôde ser recuperada. Nenhum backup incompleto foi gerado.');
          return data;
        });
        if(!active.current)return;
        const url=URL.createObjectURL(encrypted);
        const link=document.createElement('a');link.href=url;link.download=`meu-treino-completo-${localDate()}.tfbackup`;
        document.body.appendChild(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),5000);
        setMessage('Arquivo cifrado preparado. Guarde-o e memorize a senha: não existe recuperação de senha.');
      }else{
        const archive=await openPrivateBackup(file!,pass);
        if(!active.current)return;
        await assertAccount();
        if(!window.confirm('Restaurar a ficha e mesclar o histórico e as fotografias? Os dados atuais serão preservados na mesclagem. Confira a sincronização ao terminar.'))return;
        if(!supabase)throw new Error('Nuvem indisponível.');
        const bucket=supabase.storage.from(BODY_PHOTO_BUCKET);
        const assertCurrent=()=>{
          if(!active.current||current.current!==snapshot||['offline','erro','conflito','desconectado','verificando','desativado'].includes(latestCloud.current))
            throw new Error('A ficha, a conexão ou a tela mudou durante a restauração. Tente novamente sem fechar o aplicativo.');
        };
        const restored=await restorePrivateBackup(archive,snapshot,userId,{
          async put(path,jpeg){
            assertCurrent();
            const blob=new Blob([jpeg],{type:'image/jpeg'});
            const {error}=await bucket.upload(path,blob,{contentType:'image/jpeg',upsert:false,cacheControl:'3600'});
            if(!error)return 'created';
            // Existing immutable objects can be reused only after byte equality.
            const existing=await bucket.download(path);
            if(!existing.error&&existing.data&&sameBytes(new Uint8Array(await existing.data.arrayBuffer()),jpeg))return 'existing';
            throw new Error('Uma foto não pôde ser restaurada. Nenhum arquivo existente foi sobrescrito.');
          },
          async remove(paths){
            const {error}=await bucket.remove(paths);
            if(error)throw error;
          },
        },assertCurrent);
        // restorePrivateBackup has checked current state after the last await.
        onRestore(restored);setFile(null);if(fileInputRef.current)fileInputRef.current.value='';
        setMessage('Backup importado. Mantenha o app aberto até a nuvem confirmar a sincronização.');
      }
    }catch(error){if(active.current)setMessage(error instanceof Error?error.message:'Não foi possível concluir o backup.');}
    finally{pending.current=false;if(active.current)setBusy(false);}
  }
  return <details className="rounded-xl border border-stone-200 dark:border-zinc-700 p-3">
    <summary className="cursor-pointer text-sm font-semibold inline-flex gap-2 items-center"><LockKeyhole size={16}/> Backup com fotos (cifrado)</summary>
    <div className="mt-3 space-y-3">
      <p className="text-xs text-stone-500 dark:text-zinc-400">Arquivo independente protegido por senha, com ficha, histórico, medidas e fotos privadas. Limite: 28 MiB de fotografias e 48 MiB por arquivo. A senha não é enviada nem guardada pelo app.</p>
      <label className="block text-xs">Senha exclusiva do arquivo
        <input type="password" autoComplete="new-password" minLength={12} maxLength={512} disabled={busy} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full min-h-11 rounded-xl border border-stone-200 dark:border-zinc-700 px-3 bg-white dark:bg-zinc-900" placeholder="Pelo menos 12 caracteres"/>
      </label>
      <label className="block text-xs">Confirmar senha para exportação
        <input type="password" autoComplete="new-password" minLength={12} maxLength={512} disabled={busy} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="mt-1 w-full min-h-11 rounded-xl border border-stone-200 dark:border-zinc-700 px-3 bg-white dark:bg-zinc-900" placeholder="Repita a senha ao exportar"/>
      </label>
      <button type="button" disabled={busy||password.length<12||password!==confirmPassword} onClick={()=>void run('export')} className="w-full min-h-11 rounded-xl border border-neutral-900 dark:border-neutral-100 text-sm font-semibold inline-flex gap-2 justify-center items-center text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50"><Download size={16}/> Exportar backup completo</button>
      <div className="space-y-1.5">
        <span className="block text-xs">Restaurar arquivo .tfbackup</span>
        <input ref={fileInputRef} id="tfbackup-restore-input" type="file" accept=".tfbackup,application/octet-stream" tabIndex={-1} aria-hidden="true" disabled={busy} onChange={e=>setFile(e.target.files?.[0]??null)} className="hidden"/>
        <button type="button" disabled={busy} onClick={()=>fileInputRef.current?.click()} className="w-full min-h-10 px-3 rounded-xl border border-neutral-200 dark:border-[#303030] hover:bg-neutral-100 dark:hover:bg-[#242424] disabled:opacity-50 text-xs font-medium inline-flex items-center justify-center gap-2">
          {file ? `Selecionado: ${file.name}` : 'Selecionar arquivo .tfbackup'}
        </button>
      </div>
      <button type="button" disabled={busy||!file||!available||password.length<12} onClick={()=>void run('restore')} className="w-full min-h-11 rounded-xl border border-stone-200 dark:border-zinc-700 text-sm font-semibold disabled:opacity-50">Restaurar backup cifrado</button>
      {!available&&<p className="text-xs text-amber-700 dark:text-amber-300">Resolva a conexão ou o conflito antes de restaurar.</p>}
      {busy&&<p role="status" className="text-xs">Processando backup. Mantenha esta tela aberta.</p>}
      {message&&<p role="status" className="text-xs break-words">{message}</p>}
    </div>
  </details>;
}
