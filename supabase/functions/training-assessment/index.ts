// The one-time 256-bit capability is the authentication mechanism. No GET or direct anonymous database grants.
import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
import {assessmentHandler,type AssessmentStore} from '../_shared/assessmentHandler.ts';
import {consentVersion} from '../_shared/assessmentProfile.ts';
const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const origin=Deno.env.get('APP_ORIGIN')??'https://treinoficha.netlify.app';
const store:AssessmentStore={
 async read(hash,now){
  const {data,error}=await admin.from('trainer_assessment_requests').select('submitted_at').eq('token_hash',hash).is('revoked_at',null).gt('expires_at',now).maybeSingle();
  if(error)throw Error('read');
  return data?data.submitted_at?'submitted':'pending':null;
 },
 async submit(hash,now,profile){
  const {data,error}=await admin.from('trainer_assessment_requests').update({profile,consent_version:consentVersion,submitted_at:now}).eq('token_hash',hash).is('revoked_at',null).is('submitted_at',null).gt('expires_at',now).select('id').maybeSingle();
  if(error)throw Error('submit');
  return Boolean(data);
 }
};
Deno.serve(assessmentHandler(store,origin));
