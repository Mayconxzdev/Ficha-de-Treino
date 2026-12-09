// Public link redemption and authenticated trainer editing.
// This file runs ONLY in Supabase Edge Functions. Do not bundle into Vite.
// Deploy with verify_jwt=false: requests are authenticated here by high-entropy
// capability token for viewing, AND a verified Google JWT + invited email for edits.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

const base = Deno.env.get('SUPABASE_URL') ?? '';
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const admin = createClient(base, secret, {auth:{persistSession:false,autoRefreshToken:false}});
const appOrigin = Deno.env.get('APP_ORIGIN') || 'https://meutreino.cv';
const allowedOrigins=new Set([appOrigin,'https://meutreino.cv','https://www.meutreino.cv','https://treinoficha.netlify.app','http://localhost:3000']);
function headers(req:Request):Record<string,string> {
  const origin = req.headers.get('origin') ?? '';
  const approved = allowedOrigins.has(origin);
  return {
    'Content-Type':'application/json; charset=utf-8',
    'Access-Control-Allow-Origin':approved?origin:appOrigin,
    'Vary':'Origin',
    'Access-Control-Allow-Headers':'apikey,authorization,content-type,x-client-info',
    'Access-Control-Allow-Methods':'POST,OPTIONS',
    'Cache-Control':'no-store',
    'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff',
  };
}
function response(req:Request, data:unknown,status=200):Response {return new Response(JSON.stringify(data),{status,headers:headers(req)});}
function isPlan(p:unknown):p is Record<string,unknown>{
  if(!p || typeof p!=='object')return false;
  const plan=p as Record<string,unknown>;
  if(typeof plan.id!=='string'||!Array.isArray(plan.splits)||!plan.splits.length||plan.splits.length>80)return false;
  return plan.splits.every((split:unknown)=>{
    if(!split||typeof split!=='object')return false;
    const s=split as Record<string,unknown>;
    return typeof s.id==='string' && typeof s.code==='string' && typeof s.title==='string' && typeof s.focus==='string' && s.code.length<=40 && s.title.length<=120 && Array.isArray(s.exercises) && s.exercises.length<=250 && s.exercises.every((e:unknown)=>{
      if(!e||typeof e!=='object')return false;
      const ex=e as Record<string,unknown>;
      return typeof ex.id==='string' && typeof ex.name==='string' && ex.name.length<=180 && Number.isInteger(ex.sets) && Number(ex.sets)>=1 && Number(ex.sets)<=30 && typeof ex.reps==='string' && ex.reps.length<100 && typeof ex.restSeconds==='number' && ex.restSeconds>=0 && ex.restSeconds<=36000;
    });
  });
}
async function shaHex(input:string):Promise<string> {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
async function activeAccount(uid:string):Promise<boolean>{
 const {data,error}=await admin.rpc('treinoficha_account_is_active',{p_user_id:uid});
 if(error)throw error;
 return data===true;
}
function isCurrentGrant(g:Record<string,unknown>):boolean {return !g.revoked_at && Date.parse(String(g.expires_at))>Date.now();}

Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:headers(req)});
  if(req.method!=='POST')return response(req,{error:'Método não permitido.'},405);
  if(!base||!secret)return response(req,{error:'Servidor de compartilhamento não configurado.'},503);
  const origin=req.headers.get('origin');
  if(origin && !allowedOrigins.has(origin))return response(req,{error:'Origem não permitida.'},403);
  if(Number(req.headers.get('content-length')||0)>500_000)return response(req,{error:'Requisição grande demais.'},413);
  let body:Record<string,unknown>;
  try { body=await req.json(); }catch {return response(req,{error:'JSON inválido.'},400);}
  if(!body||!['read','edit'].includes(String(body.action)) || typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return response(req,{error:'Link inválido.'},400);
  try {
    const hash=await shaHex(body.token);
    const {data:grant,error:grantError}=await admin.from('training_shares').select('id,owner_id,permission,invited_email,include_sessions,include_measurements,include_photos,expires_at,revoked_at').eq('token_hash',hash).maybeSingle();
    if(grantError)throw grantError;
    if(!grant||!isCurrentGrant(grant)||!await activeAccount(grant.owner_id))return response(req,{error:'Este link expirou ou foi revogado.'},404);
    const {data:entry,error:entryError}=await admin.from('treino_diary').select('revision,diary').eq('user_id',grant.owner_id).maybeSingle();
    if(entryError)throw entryError;
    if(!entry||!entry.diary||typeof entry.diary!=='object')return response(req,{error:'Ficha ainda não disponível.'},404);
    const diary=entry.diary as Record<string,unknown>;
    if(body.action==='edit') {
      if(grant.permission!=='editor'||!grant.invited_email)return response(req,{error:'Este link permite apenas acompanhar a ficha.'},403);
      const jwt=req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'').trim();
      if(!jwt)return response(req,{error:'Entre com o Google autorizado antes de editar.'},401);
      const {data:{user},error:userError}=await admin.auth.getUser(jwt);
      if(userError||!user?.email||user.email.toLowerCase()!==grant.invited_email.toLowerCase()||!await activeAccount(user.id))return response(req,{error:'A edição é exclusiva da conta Google convidada pelo aluno.'},403);
      const plan=body.plan;
      if(JSON.stringify(plan??'').length>280_000 || !isPlan(plan))return response(req,{error:'Ficha inválida ou acima do limite.'},422);
      if(Number(body.expectedRevision)!==Number(entry.revision))return response(req,{error:'A ficha mudou desde que você a abriu. Atualize para preservar as alterações.'},409);
      const original=diary.plan as Record<string,unknown>;
      // Never allow editors to hijack a diary or change its owner/identity.
      const nextPlan={...plan,id:original.id,studentName:original.studentName,source:'custom',updatedAt:new Date().toISOString()};
      const archive={id:crypto.randomUUID(),archivedAt:new Date().toISOString(),plan:original};
      const archivedPlans=[archive,...(Array.isArray(diary.archivedPlans)?diary.archivedPlans:[])];
      if(archivedPlans.length>500)return response(req,{error:'Limite de fichas arquivadas alcançado. O aluno precisa exportar e revisar seus arquivos; nenhuma ficha foi removida.'},422);
      const updated={...diary,plan:nextPlan,archivedPlans};
      const {data:changed,error:saveError}=await admin.from('treino_diary').update({diary:updated,revision:Number(entry.revision)+1}).eq('user_id',grant.owner_id).eq('revision',entry.revision).select('revision').maybeSingle();
      if(saveError)throw saveError;
      if(!changed)return response(req,{error:'Outra alteração foi salva antes da sua. Recarregue e tente novamente.'},409);
      return response(req,{revision:changed.revision,plan:nextPlan});
    }
    const jwt=req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'').trim();
    let allowEdit=false;
    if(grant.permission==='editor' && grant.invited_email && jwt){
      const {data:{user}}=await admin.auth.getUser(jwt);
      allowEdit=Boolean(user?.email && user.email.toLowerCase()===grant.invited_email.toLowerCase() && await activeAccount(user.id));
    }
    const sessions=grant.include_sessions && Array.isArray(diary.sessions)?diary.sessions:[];
    const measurements=grant.include_measurements && Array.isArray(diary.measurements)?diary.measurements:[];
    const sanitizedMeasures=measurements.map((m:Record<string,unknown>)=>{
      const {photoPaths,...rest}=m;
      return {...rest,...(grant.include_photos?{photoPaths}:{} )};
    });
    const photoUrls:Record<string,string>={};
    if(grant.include_photos && grant.include_measurements){
      const paths=sanitizedMeasures.flatMap((m:Record<string,unknown>)=>Array.isArray(m.photoPaths)?m.photoPaths:[]).filter((p:unknown):p is string=>typeof p==='string' && p.startsWith(`${grant.owner_id}/`)).slice(0,100);
      if(paths.length){
        // Sign in a single Storage request, not up to 100 sequential remote calls.
        const {data:signed,error:signError}=await admin.storage.from('body-progress-private').createSignedUrls(paths,300);
        if(signError)console.warn('Could not sign some private progress photos');
        (signed??[]).forEach((item,index)=>{
          if(item.signedUrl && paths[index])photoUrls[paths[index]]=item.signedUrl;
        });
      }
    }
    return response(req,{
      permission:grant.permission,
      plan:diary.plan,
      revision:entry.revision,
      progress:grant.include_sessions?diary.progress??{}:null,
      sessions,
      measurements:sanitizedMeasures,
      photoUrls,
      allowEdit,
    });
  }catch{
    console.error('training-share failure');
    return response(req,{error:'Não foi possível acessar este compartilhamento.'},500);
  }
});