import {useState} from 'react';
import {Trash2} from 'lucide-react';
import {supabase,SUPABASE_URL,SUPABASE_PUBLIC_KEY} from '../cloud/supabase';
import {markAccountDeleted} from '../cloud/scopedStorage';
const CONFIRM='EXCLUIR MINHA CONTA';
export function AccountDeletionPanel({userId}:{userId:string}){
 const [opened,setOpened]=useState(false);
 const [confirmation,setConfirmation]=useState('');
 const [busy,setBusy]=useState(false);
 const [reauth,setReauth]=useState(false);
 const [message,setMessage]=useState('');
 if(import.meta.env.VITE_ENABLE_ACCOUNT_DELETION!=='true'||!supabase)return null;
 const client=supabase;
 async function removeAccount(){
  if(busy||confirmation!==CONFIRM)return;
  if(!window.confirm('Confirma a exclusão definitiva da conta do TreinoFicha e de seus registros na nuvem?'))return;
  setBusy(true);setMessage('');setReauth(false);
  try{
   const {data,error}=await client.auth.getSession();
   if(error||!data.session||data.session.user.id!==userId)throw new Error('A conta mudou. Entre novamente e confirme a exclusão.');
   const response=await fetch(`${SUPABASE_URL}/functions/v1/account-delete`,{
    method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLIC_KEY,Authorization:`Bearer ${data.session.access_token}`},
    body:JSON.stringify({confirmation:CONFIRM}),
   });
   const result=await response.json();
   if(result.accountDeleted===true){
    if(result.code==='cleanup')window.alert('A conta foi removida. A limpeza final de arquivos ainda precisa ser conferida pelo responsável.');
    await markAccountDeleted(userId);
    await client.auth.signOut({scope:'local'}).catch(()=>{});
    return;
   }
   if(result.code==='reauth'){setReauth(true);setMessage('Por segurança, autentique-se novamente com o Google. Depois volte a esta tela e confirme a exclusão.');return;}
   if(result.code==='pending'){setMessage('A exclusão foi iniciada, mas ainda não terminou. Repita a operação quando a conexão estiver estável. Se persistir, contate o responsável em Privacidade.');return;}
   throw new Error('A exclusão não foi confirmada. Nenhum sucesso pode ser presumido; confira a conexão e tente novamente.');
  }catch(e){setMessage(e instanceof Error?e.message:'Não foi possível confirmar a exclusão.');}finally{setBusy(false);}
 }
 async function signInAgain(){
  setBusy(true);
  try{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/',queryParams:{prompt:'select_account'}}});if(error)throw error;}
  catch{setMessage('Não foi possível autenticar novamente.');setBusy(false);}
 }
 return <section className="rounded-xl border border-red-200 dark:border-red-900 p-4 space-y-3">
  <button type="button" onClick={()=>setOpened(x=>!x)} className="flex items-center gap-2 text-sm font-semibold text-red-700 dark:text-red-300"><Trash2 size={16}/> {opened?'Cancelar exclusão':'Excluir minha conta'}</button>
  {opened&&<div className="space-y-3">
    <p className="text-xs text-stone-600 dark:text-zinc-400">A operação é definitiva. Exporte o backup antes. Exclui a conta do aplicativo, seus treinos, medidas, arquivos e links na nuvem; não exclui a conta Google. Cópias exportadas, recebidas por terceiros ou guardadas em outros aparelhos devem ser removidas separadamente. Backups administrativos seguem a política de retenção.</p>
    <label className="block text-xs">Digite EXCLUIR MINHA CONTA<input value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="off" className="mt-1 h-11 w-full rounded-xl border border-stone-300 dark:border-zinc-700 bg-transparent px-3 text-sm"/></label>
    <button type="button" disabled={busy||confirmation!==CONFIRM} onClick={()=>void removeAccount()} className="w-full min-h-11 rounded-xl bg-red-700 text-white font-semibold text-sm disabled:opacity-40">{busy?'Aguarde…':'Excluir definitivamente'}</button>
    {reauth&&<button type="button" disabled={busy} onClick={()=>void signInAgain()} className="w-full min-h-11 rounded-xl border border-neutral-300 dark:border-[#3A3A3A] text-sm">Autenticar novamente com Google</button>}
    {message&&<p role="alert" className="text-xs text-amber-800 dark:text-amber-300">{message}</p>}
    <a href="/privacidade.html" className="text-xs underline">Privacidade e direitos do titular</a>
  </div>}
 </section>;
}
