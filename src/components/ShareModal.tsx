import {useEffect,useState} from 'react';
import {Copy,ExternalLink,Eye,Link2,LockKeyhole,MessageCircle,Pencil,Share2,ShieldCheck,Trash2,X} from 'lucide-react';
import type {WorkoutPlan} from '../types/workout';
import {createTrainingShare,listTrainingShares,revokeTrainingShare,type SharePermission,type TrainingShare} from '../cloud/sharing';

export function ShareModal({open,plan,ownerId,cloudStatus,onClose}:{open:boolean;plan:WorkoutPlan;ownerId:string;cloudStatus:string;onClose:()=>void}){
  const [permission,setPermission]=useState<SharePermission>('viewer');
  const [email,setEmail]=useState('');
  const [sessions,setSessions]=useState(true);
  const [measures,setMeasures]=useState(false);
  const [photos,setPhotos]=useState(false);
  const [days,setDays]=useState(30);
  const [shares,setShares]=useState<TrainingShare[]>([]);
  const [created,setCreated]=useState('');
  const [copied,setCopied]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  useEffect(()=>{if(!open)return;let alive=true;setCreated('');setMessage('');listTrainingShares(ownerId).then(items=>{if(alive)setShares(items);}).catch(err=>{if(alive)setMessage(err.message);});return()=>{alive=false;};},[open,ownerId]);
  if(!open)return null;
  const make=async()=>{
    setBusy(true);setMessage('');setCreated('');
    try{
      const {url}=await createTrainingShare(ownerId,{permission,invitedEmail:email,includeSessions:sessions,includeMeasurements:measures,includePhotos:photos,days});
      setCreated(url);
      setShares(await listTrainingShares(ownerId));
      setMessage('Link criado. Compartilhe apenas com pessoas de confiança; você pode revogá-lo depois.');
    }catch(e){setMessage(e instanceof Error?e.message:'Falha ao compartilhar.');}
    finally{setBusy(false);}
  };
  const copy=async()=>{try{await navigator.clipboard.writeText(created);setCopied(true);}catch{setMessage('Selecione o link no campo para copiá-lo.');}};
  const whatsappUrl=created?`https://wa.me/?text=${encodeURIComponent(`Confira minha ficha no TreinoFicha (${plan.planTitle}): ${created}`)}`:'';
  const nativeShare=async()=>{
    if(!created||typeof navigator==='undefined'||typeof navigator.share!=='function')return;
    try{await navigator.share({title:plan.planTitle||'TreinoFicha',text:`Ficha de treino — ${plan.studentName}`,url:created});}
    catch{ /* ignore cancel */ }
  };
  const revoke=async (share:TrainingShare)=>{if(!confirm('Revogar acesso imediatamente? O link deixará de funcionar.'))return;
    setBusy(true);try{await revokeTrainingShare(ownerId,share.id);setShares(await listTrainingShares(ownerId));setCreated('');setMessage('Acesso revogado.');}catch(e){setMessage(e instanceof Error?e.message:'Erro ao revogar.');}finally{setBusy(false);}
  };
  const label='text-xs font-medium text-stone-600 dark:text-zinc-300';
  return <div role="dialog" aria-modal="true" aria-label="Compartilhar ficha e evolução" className="fixed inset-0 z-[60] bg-black/60 flex items-end sm:items-center justify-center sm:p-5">
    <section className="w-full sm:max-w-xl max-h-[94dvh] overflow-y-auto bg-white dark:bg-[#18181A] text-stone-900 dark:text-zinc-100 rounded-t-3xl sm:rounded-2xl border border-stone-200 dark:border-zinc-800 shadow-2xl">
      <header className="sticky top-0 z-10 bg-white dark:bg-[#18181A] px-5 py-4 border-b border-stone-200 dark:border-zinc-800 flex justify-between items-center"><div><h2 className="font-bold text-lg">Compartilhar com o personal</h2><p className="text-xs text-stone-500">{plan.planTitle} · Acompanhamento em tempo real</p></div><button type="button" className="min-h-10 min-w-10 rounded-lg flex items-center justify-center" onClick={onClose} aria-label="Fechar"><X size={20}/></button></header>
      <div className="p-5 space-y-5">
        {cloudStatus!=='sincronizado'&&<p className="text-xs rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-3 text-amber-800 dark:text-amber-300">A nuvem está em estado “{cloudStatus}”. O link mostra a última versão salva; confira a sincronização em Evolução antes de compartilhar.</p>}
        <div><p className={label}>Que acesso você quer conceder?</p><div className="grid grid-cols-2 gap-2 mt-2"><button onClick={()=>setPermission('viewer')} className={`min-h-20 rounded-xl border p-3 text-left ${permission==='viewer'?'border-neutral-900 dark:border-neutral-100 bg-neutral-100/80 dark:bg-[#202020]':'border-neutral-200 dark:border-[#303030]'}`}><Eye size={18} className="text-neutral-900 dark:text-neutral-100"/><strong className="block text-sm mt-1">Acompanhar</strong><span className="text-xs text-neutral-500">Sem login e sem alterações</span></button><button onClick={()=>setPermission('editor')} className={`min-h-20 rounded-xl border p-3 text-left ${permission==='editor'?'border-neutral-900 dark:border-neutral-100 bg-neutral-100/80 dark:bg-[#202020]':'border-neutral-200 dark:border-[#303030]'}`}><Pencil size={18} className="text-neutral-900 dark:text-neutral-100"/><strong className="block text-sm mt-1">Editar a ficha</strong><span className="text-xs text-neutral-500">Somente conta Google convidada</span></button></div></div>
        {permission==='editor'&&<label className="block space-y-1"><span className={label}>E-mail Google do personal (obrigatório)</span><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="personal@exemplo.com" autoComplete="off" className="w-full min-h-11 rounded-xl border border-neutral-300 dark:border-[#303030] px-3 bg-transparent text-sm"/><p className="text-xs text-neutral-500">O link sozinho não permite edição. A conta Google deve corresponder exatamente ao e-mail autorizado.</p></label>}
        <div className="space-y-2"><p className={label}>Quais informações o link permite consultar?</p>
          <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={sessions} onChange={e=>setSessions(e.target.checked)} className="accent-neutral-900 dark:accent-neutral-100"/> Histórico dos treinos, séries e cargas</label>
          <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={measures} onChange={e=>{setMeasures(e.target.checked);if(!e.target.checked)setPhotos(false);}} className="accent-neutral-900 dark:accent-neutral-100"/> Histórico de medidas corporais</label>
          <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={photos} disabled={!measures} onChange={e=>setPhotos(e.target.checked)} className="accent-neutral-900 dark:accent-neutral-100"/> Fotos corporais vinculadas às medidas (privadas)</label>
          <p className="text-xs text-neutral-500">Fotos só são exibidas quando você marca explicitamente a opção. Quem tiver o link de acompanhamento pode visualizar o conteúdo autorizado até sua expiração ou revogação.</p>
        </div>
        <label className="block space-y-1"><span className={label}>Validade do link</span><select value={days} onChange={e=>setDays(Number(e.target.value))} className="w-full min-h-11 rounded-xl border border-neutral-300 dark:border-[#303030] px-3 bg-white dark:bg-[#202020] text-sm"><option value={1}>1 dia</option><option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option><option value={365}>365 dias</option></select></label>
        <button disabled={busy} onClick={()=>void make()} className="w-full min-h-12 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 font-semibold text-sm disabled:opacity-50"><Link2 size={16} className="inline mr-2"/>Criar novo link de acesso</button>
        {created&&<div className="rounded-xl border border-neutral-300 dark:border-[#303030] bg-neutral-50 dark:bg-[#202020] p-3 space-y-2"><b className="text-sm">Link de acesso criado</b><input aria-label="Link de compartilhamento" readOnly value={created} onFocus={e=>e.target.select()} className="w-full min-h-10 rounded-lg border border-neutral-300 dark:border-[#303030] bg-transparent text-xs font-mono px-2"/><div className="flex flex-wrap gap-2"><button onClick={()=>void copy()} className="min-h-10 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 px-4 text-xs font-medium"><Copy size={14} className="inline mr-1"/>{copied?'Copiado':'Copiar'}</button><a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="min-h-10 rounded-lg border border-neutral-300 dark:border-[#303030] px-3 text-xs inline-flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-[#2A2A2A]"><MessageCircle size={14}/> WhatsApp</a>{typeof navigator!=='undefined'&&typeof navigator.share==='function'&&<button type="button" onClick={()=>void nativeShare()} className="min-h-10 rounded-lg border border-neutral-300 dark:border-[#303030] px-3 text-xs inline-flex items-center gap-1"><Share2 size={14}/> Compartilhar</button>}<button onClick={()=>window.open(created,'_blank','noopener,noreferrer')} className="min-h-10 rounded-lg border border-neutral-300 dark:border-[#303030] px-4 text-xs"><ExternalLink size={14} className="inline mr-1"/>Testar</button></div><p className="text-xs text-neutral-600 dark:text-neutral-400">Guarde o link agora: por segurança, o código do link não pode ser recuperado depois que este painel for fechado. Você pode criar outro quando quiser.</p></div>}
        {message&&<p role="status" className="text-xs p-3 rounded-xl bg-stone-100 dark:bg-zinc-900">{message}</p>}
        <div className="border-t border-stone-200 dark:border-zinc-800 pt-4 space-y-3"><h3 className="font-semibold text-sm">Links criados nesta conta</h3>{!shares.length?<p className="text-xs text-stone-500">Nenhum link criado ainda.</p>:shares.map(g=>{const active=!g.revoked_at&&new Date(g.expires_at)>new Date();return <div key={g.id} className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3 flex items-center justify-between gap-2"><div><p className="text-sm font-semibold">{g.permission==='editor'?'Personal · editar':'Acompanhamento · leitura'} {active?'· Ativo':'· Encerrado'}</p>{g.invited_email&&<p className="text-xs text-stone-500 truncate">{g.invited_email}</p>}<p className="text-xs text-stone-500">Expira: {new Date(g.expires_at).toLocaleDateString('pt-BR')} · {g.include_sessions?'Cargas':'Sem cargas'} · {g.include_measurements?'Medidas':''} {g.include_photos?'e fotos':''}</p></div>{active&&<button disabled={busy} onClick={()=>void revoke(g)} className="min-h-10 px-3 rounded-lg border border-red-200 text-red-700 dark:text-red-400 text-xs"><Trash2 size={14} className="inline mr-1"/>Revogar</button>}</div>;})}</div>
        <p className="flex gap-2 text-xs text-stone-500"><LockKeyhole className="w-4 h-4 shrink-0"/> Links são secretos e revogáveis, vinculados à versão atual da ficha na nuvem. Edição exige autenticação e não dá acesso às configurações privadas do banco.</p>
        <p className="flex gap-2 text-xs text-stone-500"><ShieldCheck className="w-4 h-4 shrink-0"/> Um personal não recebe permissão de alterar séries realizadas, medidas ou fotos; somente o planejamento dos treinos.</p>
      </div>
    </section>
  </div>;
}