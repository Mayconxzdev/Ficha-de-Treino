import {useEffect,useState} from 'react';
import {GuidedCreation} from './GuidedCreation';
import {readAssessment,submitAssessment} from './assessmentApi';
export function AssessmentPage({token,onExit}:{token:string;onExit:()=>void}){
 const [status,setStatus]=useState<'loading'|'pending'|'submitted'|'error'>('loading');
 const [error,setError]=useState('');
 const [retry,setRetry]=useState(0);
 useEffect(()=>{const abort=new AbortController();setStatus('loading');void readAssessment(token,abort.signal).then(s=>{if(!abort.signal.aborted)setStatus(s)}).catch(e=>{if(!abort.signal.aborted){setStatus('error');setError(e instanceof Error?e.message:'Falha ao abrir avaliação.')}});return()=>abort.abort()},[token,retry]);
 return <main className="min-h-dvh bg-white dark:bg-[#0A0A0A] text-neutral-900 dark:text-neutral-100 grid place-items-center p-4">
 {status==='pending'?<GuidedCreation initialMode="questions" onClose={onExit} onAssessment={async p=>{await submitAssessment(token,p);setStatus('submitted')}}/>:<section className="max-w-md w-full rounded-3xl border border-neutral-200 dark:border-neutral-800 p-7 space-y-4"><p className="text-xs text-neutral-500">TREINOFICHA</p><h1 className="text-2xl font-bold">{status==='submitted'?'Avaliação enviada':status==='loading'?'Abrindo avaliação…':'Não foi possível abrir'}</h1><p className="text-sm text-neutral-500" role="status">{status==='submitted'?'Seu personal poderá consultar suas respostas e preparar a ficha. Nenhuma ficha foi gerada automaticamente.':status==='loading'?'Verificando o link privado.':error}</p>{status==='error'&&<button onClick={()=>setRetry(x=>x+1)} className="min-h-11 px-4 rounded-xl border">Tentar novamente</button>}<button onClick={onExit} className="block min-h-11 px-4 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950">Voltar ao TreinoFicha</button></section>}
 </main>
}
