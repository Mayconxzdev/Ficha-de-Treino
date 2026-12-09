import {supabase,SUPABASE_URL,SUPABASE_PUBLIC_KEY} from '../../cloud/supabase';
import {freshShareToken,hashShareToken} from '../../utils/shareCapability';
import {consentVersion,parseProfile,type Profile} from '../../../supabase/functions/_shared/assessmentProfile';
export interface AssessmentRecord{id:string;student_name:string;expires_at:string;created_at:string;revoked_at:string|null;submitted_at:string|null;profile:Profile|null;consent_version:string|null}
const columns='id,student_name,expires_at,created_at,revoked_at,submitted_at,profile,consent_version';
function client(){if(!supabase)throw Error('Não foi possível conectar.');return supabase;}
export async function listAssessments(userId:string):Promise<AssessmentRecord[]>{
 const {data,error}=await client().from('trainer_assessment_requests').select(columns).eq('coach_id',userId).order('created_at',{ascending:false}).limit(100);
 if(error)throw Error(error.message);
 return (data??[]).map(x=>({...x,profile:parseProfile(x.profile)})) as AssessmentRecord[];
}
export async function createAssessment(userId:string,studentName:string):Promise<string>{
 const name=studentName.trim();if(!name||name.length>140)throw Error('Informe um nome válido.');
 const token=freshShareToken();
 const {error}=await client().from('trainer_assessment_requests').insert({coach_id:userId,student_name:name,token_hash:await hashShareToken(token)});
 if(error)throw Error(error.message);
 return window.location.origin+window.location.pathname+'#assessment='+token;
}
export async function revokeAssessment(userId:string,id:string){
 const {error,data}=await client().from('trainer_assessment_requests').update({revoked_at:new Date().toISOString()}).eq('coach_id',userId).eq('id',id).select('id').maybeSingle();
 if(error||!data)throw Error('Não foi possível revogar esta avaliação.');
}
export async function deleteAssessment(userId:string,id:string){
 const {error,data}=await client().from('trainer_assessment_requests').delete().eq('coach_id',userId).eq('id',id).select('id').maybeSingle();
 if(error||!data)throw Error('Não foi possível excluir esta avaliação.');
}
async function publicRequest(token:string,action:'read'|'submit',profile?:Profile,signal?:AbortSignal){
 if(!/^[a-f0-9]{64}$/.test(token))throw Error('Link inválido.');
 const res=await fetch(SUPABASE_URL+'/functions/v1/training-assessment',{method:'POST',cache:'no-store',referrerPolicy:'no-referrer',signal,headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLIC_KEY},body:JSON.stringify({token,action,...(profile?{profile,consent:consentVersion}:{})})});
 const value=await res.json().catch(()=>({error:'Resposta inválida do servidor.'}));
 if(!res.ok)throw Error(typeof value.error==='string'?value.error:'Não foi possível acessar a avaliação.');
 return value;
}
export async function readAssessment(token:string,signal?:AbortSignal):Promise<'pending'|'submitted'>{
 const result=await publicRequest(token,'read',undefined,signal);
 if(result.status!=='pending'&&result.status!=='submitted')throw Error('Resposta inválida.');
 return result.status;
}
export async function submitAssessment(token:string,profile:Profile):Promise<void>{
 const result=await publicRequest(token,'submit',profile);
 if(result.status!=='submitted')throw Error('Envio não confirmado. Tente novamente.');
}
