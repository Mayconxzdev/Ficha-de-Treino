// Pure, testable argument/coverage guards for operator-only Supabase snapshots.
import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';

export function dumpTargetArgs(versionText, helpText, dbUrl) {
  const major=Number.parseInt((versionText||'').match(/\b(\d+)\.\d+\.\d+/)?.[1]??'0',10);
  let url;
  try { url=new URL(dbUrl); } catch {throw new Error('SUPABASE_DB_URL deve ser uma URL Postgres completa.');}
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname||!url.password)
    throw new Error('SUPABASE_DB_URL deve conter host, usuário e senha Postgres.');
  // Supabase CLI v3 changed remote targeting: --remote=<url>; --remote alone
  // dumps the linked project, and passing the URL as the next token is wrong.
  if(major>=3 && /--remote\b/.test(helpText)) return ['--remote='+dbUrl];
  if(/--db-url\b/.test(helpText)) return ['--db-url',dbUrl];
  if(/--remote\b/.test(helpText)) return ['--remote='+dbUrl];
  throw new Error('CLI sem uma flag compatível para banco remoto; atualize Supabase CLI.');
}

export const requiredBackupTables=[
  'auth.users','auth.identities','storage.buckets','storage.objects',
  'public.treino_diary','public.training_shares','public.trainer_plans',
  'public.trainer_plan_offers','public.trainer_assessment_requests',
  'public.user_active_state','public.workout_sessions','public.body_measurements',
  'public.archived_plans','public.trainer_templates','public.student_coach_links',
  'treinoficha_private.account_deletions','treino_internal.site_diary'
];

// Detect table COPY headers without reading or logging any private rows.
// A missing auth schema (or legacy table) makes a restore incomplete.
export async function assertCriticalBackupTables(filename) {
  const seen=new Set();
  const reader=createInterface({input:createReadStream(filename),crlfDelay:Infinity});
  try{
    for await(const line of reader){
      if(!/^\s*COPY\s/i.test(line))continue;
      const match=line.match(/^\s*COPY\s+"?([a-z_][\w]*)"?\."?([a-z_][\w]*)"?\s*\(/i);
      if(match)seen.add(match[1]+'.'+match[2]);
    }
  }finally{reader.close()}
  const missing=requiredBackupTables.filter(table=>!seen.has(table));
  if(missing.length)throw new Error('Backup SQL sem tabelas essenciais: '+missing.join(', ')+'. NÃO aceite este snapshot.');
  return seen.size;
}
