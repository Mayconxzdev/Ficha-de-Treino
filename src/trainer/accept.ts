import { supabase } from '../cloud/supabase';
import {userStorageKey} from '../cloud/scopedStorage';
import {DIARY_STORAGE_KEY,HISTORY_STORAGE_KEY,MEASURES_STORAGE_KEY,ARCHIVES_STORAGE_KEY,DATES_STORAGE_KEY,hasUserData,isDiaryDocument} from '../utils/diary';
import {diaryFingerprint} from '../utils/diaryFingerprint';
import {acceptPlan} from './planUtils';
import {readTrainerOffer} from './trainerApi';
import type {DiaryDocument} from '../types/diary';

/** Student explicitly opts in; coach cannot write to a student's diary. */
export async function acceptTrainerOfferForUser(uid:string,token:string,authorizeReplace:(hasData:boolean)=>boolean):Promise<void>{
 if(!supabase)throw new Error('Entre com Google para receber a ficha.');
 const {data:{user},error:userError}=await supabase.auth.getUser();
 if(userError||user?.id!==uid)throw new Error('Conta inválida; entre com o Google do aluno.');
 const offer=await readTrainerOffer(token,true);
 const {data:existing,error:loadError}=await supabase.from('treino_diary').select('diary,revision').eq('user_id',uid).maybeSingle();
 if(loadError)throw new Error(loadError.message);
 if(existing && !isDiaryDocument(existing.diary))throw new Error('Seu histórico está em outro formato. Faça backup antes de importar.');
 const current=existing?.diary as DiaryDocument|undefined;
 if(!authorizeReplace(Boolean(current && hasUserData(current))))throw new Error('Importação cancelada, seus dados não foram alterados.');
 const next=acceptPlan(current??null,offer.plan);
 const revision=Number(existing?.revision??0);
 const result=revision
   ? await supabase.from('treino_diary').update({diary:next,revision:revision+1}).eq('user_id',uid).eq('revision',revision).select('revision').maybeSingle()
   : await supabase.from('treino_diary').insert({user_id:uid,diary:next,revision:1}).select('revision').maybeSingle();
 if(result.error)throw new Error(result.error.message);
 if(!result.data)throw new Error('Sua ficha foi alterada em outro aparelho. Nenhum dado foi sobrescrito. Atualize e tente novamente.');
 // Load the accepted document as the starting point *before* mounting App.
 // Browser storage failure does not invalidate the successful cloud transaction.
 try{
  const save=(key:string,value:unknown)=>window.localStorage.setItem(userStorageKey(uid,key),JSON.stringify(value));
  save(DIARY_STORAGE_KEY,next);
  save('ficha_plan_v2',next.plan);
  save('ficha_progress_v2',next.progress);
  save(HISTORY_STORAGE_KEY,next.sessions);
  save(MEASURES_STORAGE_KEY,next.measurements);
  save(ARCHIVES_STORAGE_KEY,next.archivedPlans);
  save(DATES_STORAGE_KEY,next.sessionDates);
  window.localStorage.setItem(userStorageKey(uid,'ficha_active_split_v2'),next.activeSplitId);
  window.localStorage.setItem(userStorageKey(uid,'ficha_onboarding_v1'),'1');
  window.localStorage.setItem(`ficha_cloud_saved_fingerprint_${uid}`,diaryFingerprint(next));
 }catch{/* cloud remains the durable source of truth */}
}