import { SUPABASE_PUBLIC_KEY, SUPABASE_URL, supabase } from './supabase';
import type { WorkoutPlan } from '../types/workout';
import type { BodyMeasurement, WorkoutSession } from '../types/diary';
import {freshShareToken,hashShareToken,makeShareUrl} from '../utils/shareCapability';
export {readShareHash} from '../utils/shareCapability';

export type SharePermission = 'viewer' | 'editor';
export interface TrainingShare {
  id: string;
  permission: SharePermission;
  invited_email: string | null;
  include_sessions: boolean;
  include_measurements: boolean;
  include_photos: boolean;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}
export interface SharedSnapshot {
  permission: SharePermission;
  plan: WorkoutPlan;
  revision: number;
  sessions: WorkoutSession[];
  measurements: BodyMeasurement[];
  progress: Record<string, unknown> | null;
  photoUrls: Record<string,string>;
  allowEdit: boolean;
}
const SHARE_FUNCTION = `${SUPABASE_URL}/functions/v1/training-share`;
export async function createTrainingShare(
  ownerId:string,
  request: { permission:SharePermission; invitedEmail?:string; includeSessions:boolean; includeMeasurements:boolean; includePhotos:boolean; days:number }
):Promise<{share:TrainingShare;url:string}> {
  if (!supabase) throw new Error('Supabase indisponível.');
  const { data:{user} } = await supabase.auth.getUser();
  if (!user || user.id !== ownerId) throw new Error('Entre com a sua conta para compartilhar.');
  if (request.permission === 'editor' && !/^\S+@\S+\.\S+$/.test(request.invitedEmail?.trim() ?? '')) throw new Error('Informe o e-mail Google do personal.');
  if (!Number.isInteger(request.days) || request.days < 1 || request.days > 365) throw new Error('A validade deve ser de 1 a 365 dias.');
  const token = freshShareToken();
  const hash = await hashShareToken(token);
  const {data,error} = await supabase.from('training_shares').insert({
    owner_id:ownerId, token_hash:hash, permission:request.permission,
    invited_email:request.permission === 'editor' ? request.invitedEmail?.trim().toLowerCase() : null,
    include_sessions:request.includeSessions,
    include_measurements:request.includeMeasurements,
    include_photos:request.includePhotos && request.includeMeasurements,
    expires_at:new Date(Date.now() + request.days * 86400000).toISOString(),
  }).select('id,permission,invited_email,include_sessions,include_measurements,include_photos,expires_at,revoked_at,created_at').single();
  if(error || !data)throw new Error(error?.message ?? 'Falha ao criar compartilhamento.');
  return {share:data as TrainingShare,url:makeShareUrl(token,request.permission,window.location.origin)};
}
export async function listTrainingShares(ownerId:string):Promise<TrainingShare[]> {
  if(!supabase)return [];
  const {data,error}=await supabase.from('training_shares').select('id,permission,invited_email,include_sessions,include_measurements,include_photos,expires_at,revoked_at,created_at').eq('owner_id',ownerId).order('created_at',{ascending:false}).limit(100);
  if(error)throw new Error(error.message);
  return data as TrainingShare[];
}
export async function revokeTrainingShare(ownerId:string,id:string):Promise<void> {
  if(!supabase)throw new Error('Supabase indisponível.');
  const {data,error}=await supabase.from('training_shares').update({revoked_at:new Date().toISOString()}).eq('id',id).eq('owner_id',ownerId).select('id').maybeSingle();
  if(error || !data)throw new Error(error?.message ?? 'Não foi possível revogar o acesso.');
}
export async function sharedAction<T>(action:'read'|'edit',token:string,plan?:WorkoutPlan,expectedRevision?:number):Promise<T> {
  if(!/^[a-f0-9]{64}$/.test(token)) throw new Error('Link inválido.');
  const jwt = (await supabase?.auth.getSession())?.data.session?.access_token;
  const response = await fetch(SHARE_FUNCTION,{
    method:'POST',cache:'no-store',
    headers:{'Content-Type':'application/json','apikey':SUPABASE_PUBLIC_KEY,...(jwt?{'Authorization':`Bearer ${jwt}`}:{})},
    body:JSON.stringify({action,token,...(plan?{plan,expectedRevision}:{})}),
  });
  const result = await response.json().catch(()=>({error:'Resposta inválida do servidor.'}));
  if(!response.ok)throw new Error(typeof result.error==='string'?result.error:`Erro HTTP ${response.status}`);
  return result as T;
}