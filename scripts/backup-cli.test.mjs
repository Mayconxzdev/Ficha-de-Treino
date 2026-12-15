import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {dumpTargetArgs,requiredBackupTables,assertCriticalBackupTables} from './backup-cli.mjs';

const DB='postgresql://db_user:sample-password@db.example.invalid:5432/postgres';
test('Supabase CLI v3 targets the specified database with --remote=<url>, never a linked project by accident',()=>{
  assert.deepEqual(dumpTargetArgs('3.4.1','  --remote string\n  --db-url string',DB),['--remote='+DB]);
});
test('Supabase CLI v2 uses the deprecated --db-url',()=>{
  assert.deepEqual(dumpTargetArgs('2.79.0','  --remote bool\n  --db-url string',DB),['--db-url',DB]);
});
test('Refuses a URL without a password or non-Postgres endpoint',()=>{
  assert.throws(()=>dumpTargetArgs('3.4.1','--remote','postgresql://db_user@db.example.invalid/postgres'),/senha/);
  assert.throws(()=>dumpTargetArgs('3.4.1','--remote','https://example.invalid'),/Postgres/);
});
test('Refuses unknown flags rather than dumping localhost by default',()=>{
  assert.throws(()=>dumpTargetArgs('3.4.1','--local',DB),/flag compatível/);
});
test('Supabase data-only COPY contains Auth identities, all public tables, Storage metadata and private legacy data',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'treinoficha-backup-q-'));
  try{
    const file=join(dir,'data.sql');
    const text=requiredBackupTables.map(t=>`COPY ${t} (id) FROM stdin;\n\\.\n`).join('');
    await writeFile(file,text);
    assert.equal(await assertCriticalBackupTables(file),requiredBackupTables.length);
    const quoted=requiredBackupTables.map(t=>`COPY "${t.split('.')[0]}"."${t.split('.')[1]}" (id) FROM stdin;\n\\.\n`).join('');
    await writeFile(file,quoted);
    assert.equal(await assertCriticalBackupTables(file),requiredBackupTables.length);
    await writeFile(file,text.replace('COPY auth.users','COPY public.other'));
    await assert.rejects(assertCriticalBackupTables(file),/auth\.users/);
    await writeFile(file,text.replace('COPY treino_internal.site_diary','COPY public.other'));
    await assert.rejects(assertCriticalBackupTables(file),/treino_internal\.site_diary/);
    for(const table of ['public.user_active_state','public.workout_sessions','public.body_measurements','public.archived_plans','public.trainer_templates','public.student_coach_links','treinoficha_private.account_deletions']){
      await writeFile(file,text.replace('COPY '+table,'COPY public.other'));
      await assert.rejects(assertCriticalBackupTables(file),e=>e.message.includes(table));
    }
  }finally{await rm(dir,{recursive:true,force:true})}
});
