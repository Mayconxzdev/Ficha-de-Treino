import { supabase, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from '../cloud/supabase';
import type { WorkoutPlan } from '../types/workout';
import { freshShareToken, hashShareToken } from '../utils/shareCapability';
import { validateTrainerPlan } from './planUtils';

export interface TrainerPlanRecord {
  id: string;
  coach_id: string;
  student_name: string;
  student_email: string | null;
  plan: WorkoutPlan;
  revision: number;
  updated_at: string;
}
export interface TrainerOffer {
  id:string; trainer_plan_id:string; recipient_email:string|null;
  expires_at:string;revoked_at:string|null;created_at:string;
}
export const VALID_EMAIL = /^\S+@\S+\.\S+$/;
function client(){if(!supabase) throw new Error('Não foi possível conectar ao Supabase.');return supabase;}

export async function listTrainerPlans(userId:string):Promise<TrainerPlanRecord[]> {
  const {data,error}=await client().from('trainer_plans').select('id,coach_id,student_name,student_email,plan,revision,updated_at').eq('coach_id',userId).order('updated_at',{ascending:false}).limit(200);
  if(error)throw new Error(error.message);
  return data as TrainerPlanRecord[];
}
export async function createTrainerPlan(userId:string,plan:WorkoutPlan,studentEmail?:string):Promise<TrainerPlanRecord>{
  if(!validateTrainerPlan(plan))throw new Error('Ficha inválida. Confira os nomes, séries e repetições.');
  const email=studentEmail?.trim().toLowerCase()||null;
  if(email&&!VALID_EMAIL.test(email))throw new Error('E-mail inválido.');
  const {data,error}=await client().from('trainer_plans').insert({coach_id:userId,student_name:plan.studentName,student_email:email,plan,revision:1}).select('id,coach_id,student_name,student_email,plan,revision,updated_at').single();
  if(error||!data)throw new Error(error?.message||'Erro ao criar ficha.');
  return data as TrainerPlanRecord;
}
export async function saveTrainerPlan(record:TrainerPlanRecord,plan:WorkoutPlan,email:string):Promise<TrainerPlanRecord>{
  if(!validateTrainerPlan(plan))throw new Error('Ficha incompleta ou inválida.');
  const recipient=email.trim().toLowerCase()||null;
  if(recipient&&!VALID_EMAIL.test(recipient))throw new Error('E-mail inválido.');
  const {data,error}=await client().from('trainer_plans')
    .update({plan,student_name:plan.studentName,student_email:recipient,revision:record.revision+1,updated_at:new Date().toISOString()})
    .eq('id',record.id).eq('coach_id',record.coach_id).eq('revision',record.revision)
    .select('id,coach_id,student_name,student_email,plan,revision,updated_at').maybeSingle();
  if(error)throw new Error(error.message);
  if(!data)throw new Error('Esta ficha foi alterada em outro dispositivo. Atualize antes de salvar; nada foi sobrescrito.');
  return data as TrainerPlanRecord;
}
export async function deleteTrainerPlan(record:TrainerPlanRecord):Promise<void>{
  const {data,error}=await client().from('trainer_plans').delete().eq('id',record.id).eq('coach_id',record.coach_id).select('id').maybeSingle();
  if(error||!data)throw new Error(error?.message??'Não foi possível remover a ficha.');
}
export async function listTrainerOffers(coachId:string):Promise<TrainerOffer[]>{
  const {data,error}=await client().from('trainer_plan_offers')
    .select('id,trainer_plan_id,recipient_email,expires_at,revoked_at,created_at').eq('coach_id',coachId).order('created_at',{ascending:false}).limit(200);
  if(error)throw new Error(error.message);
  return (data??[]) as TrainerOffer[];
}
export async function createTrainerOffer(record:TrainerPlanRecord,email:string,days=30):Promise<string>{
  if(!Number.isInteger(days)||days<1||days>365)throw new Error('Validade entre 1 e 365 dias.');
  const recipient=email.trim().toLowerCase()||null;
  if(recipient&&!VALID_EMAIL.test(recipient))throw new Error('E-mail inválido.');
  const token=freshShareToken();
  const hash=await hashShareToken(token);
  const {error}=await client().from('trainer_plan_offers').insert({
    coach_id:record.coach_id,trainer_plan_id:record.id,token_hash:hash,recipient_email:recipient,
    expires_at:new Date(Date.now()+days*86400000).toISOString(),
  });
  if(error)throw new Error(error.message);
  return `${window.location.origin}${window.location.pathname}#offer=${token}`;
}
export async function revokeTrainerOffer(coachId:string,offerId:string):Promise<void>{
  const {error}=await client().from('trainer_plan_offers').update({revoked_at:new Date().toISOString()}).eq('coach_id',coachId).eq('id',offerId);
  if(error)throw new Error(error.message);
}
export interface PublicTrainerOffer {plan?:WorkoutPlan;restricted:boolean;requiresAuth?:boolean;expiresAt:string;}
export async function readTrainerOffer(token:string,accept=false):Promise<PublicTrainerOffer>{
  if(!/^[a-f0-9]{64}$/.test(token))throw new Error('Convite inválido.');
  const jwt=(await client().auth.getSession()).data.session?.access_token;
  const response=await fetch(`${SUPABASE_URL}/functions/v1/training-offer`,{
    method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLIC_KEY,...(jwt?{Authorization:`Bearer ${jwt}`}:{})},
    body:JSON.stringify({action:accept?'accept':'read',token}),
  });
  const payload=await response.json().catch(()=>({error:'Resposta inválida do servidor.'}));
  if(!response.ok)throw new Error(payload.error||`Erro ${response.status}`);
  if(payload.requiresAuth===true&&!accept){
    return {restricted:true,requiresAuth:true,expiresAt:String(payload.expiresAt??'')};
  }
  if(!validateTrainerPlan(payload.plan))throw new Error('A ficha recebida contém informações inválidas.');
  return payload as PublicTrainerOffer;
}
export function readTrainerOfferHash(hash:string):string|null{
  if(!hash.startsWith('#offer='))return null;
  const token=new URLSearchParams(hash.slice(1)).get('offer');
  return token&&/^[a-f0-9]{64}$/.test(token)?token:null;
}