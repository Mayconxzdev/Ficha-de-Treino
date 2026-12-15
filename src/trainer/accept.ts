import {supabase} from '../cloud/supabase';
import {userStorageKey} from '../cloud/scopedStorage';
import {loadLocalDiary,persistLocalDiary} from '../cloud/localDiaryStore';
import {hasUserData,isDiaryDocument} from '../utils/diary';
import {diaryFingerprint} from '../utils/diaryFingerprint';
import {acceptPlan} from './planUtils';
import {trainerAcceptanceBase} from './acceptanceBase';
import {readTrainerOffer} from './trainerApi';
import type {DiaryDocument} from '../types/diary';

const fingerprintKey=(uid:string)=>`ficha_cloud_saved_fingerprint_${uid}`;
function readFingerprint(uid:string):string|null{try{return localStorage.getItem(fingerprintKey(uid));}catch{return null;}}
const identity=(doc:DiaryDocument|null|undefined)=>doc?diaryFingerprint(doc):null;

/** Explicit student acceptance; read local and cloud copies before changing routine. */
export async function acceptTrainerOfferForUser(uid:string,token:string,authorizeReplace:(hasData:boolean)=>boolean):Promise<void>{
 if(!supabase)throw new Error('Entre com Google para receber a ficha.');
 const {data:{user},error:userError}=await supabase.auth.getUser();
 if(userError||user?.id!==uid)throw new Error('Conta inválida; entre com o Google do aluno.');
 const offer=await readTrainerOffer(token,true);
 if(!offer.plan)throw new Error('A ficha não está disponível neste convite.');
 const [local,remote]=await Promise.all([
  loadLocalDiary(uid),supabase.from('treino_diary').select('diary,revision').eq('user_id',uid).maybeSingle()
 ]);
 if(remote.error)throw new Error(remote.error.message);
 const existing=remote.data;
 if(existing&&!isDiaryDocument(existing.diary))throw new Error('Seu histórico está em outro formato. Faça backup antes de importar.');
 const current=trainerAcceptanceBase(local?.diary??null,existing?.diary as DiaryDocument??null,readFingerprint(uid));
 if(!authorizeReplace(Boolean(current&&hasUserData(current))))throw new Error('Importação cancelada, seus dados não foram alterados.');
 const next=acceptPlan(current,offer.plan);
 const check=await loadLocalDiary(uid);
 if(identity(check?.diary)!==identity(local?.diary))throw new Error('Há alterações neste aparelho feitas durante a importação. Feche outras abas de treino e tente novamente.');
 const {data:session}=await supabase.auth.getSession();
 if(session.session?.user.id!==uid)throw new Error('A conta mudou. Nenhum dado foi alterado.');
 const revision=Number(existing?.revision??0);
 const result=revision
   ? await supabase.from('treino_diary').update({diary:next,revision:revision+1}).eq('user_id',uid).eq('revision',revision).select('revision').maybeSingle()
   : await supabase.from('treino_diary').insert({user_id:uid,diary:next,revision:1}).select('revision').maybeSingle();
 if(result.error)throw new Error(result.error.message);
 if(!result.data)throw new Error('Sua ficha foi alterada em outro aparelho. Nenhum dado foi sobrescrito. Atualize e tente novamente.');
 // Do not trample a new local workout from another tab while the cloud request was in flight.
 const latest=await loadLocalDiary(uid);
 if(identity(latest?.diary)!==identity(local?.diary))return;
 const persisted=await persistLocalDiary(uid,next,Math.max(Date.now(),(latest?.savedAt??0)+1));
 try{
  localStorage.setItem(userStorageKey(uid,'ficha_onboarding_v1'),'1');
  if(persisted.local||persisted.indexed)localStorage.setItem(fingerprintKey(uid),diaryFingerprint(next));
 }catch{/* the confirmed cloud transaction remains durable */}
}
