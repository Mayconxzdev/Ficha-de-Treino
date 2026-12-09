import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const db=new PGlite();
try{
 await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema public,auth to anon,authenticated,service_role; grant execute on function auth.uid() to anon,authenticated,service_role;");
 await db.exec(await readFile(new URL('../supabase/migrations/20261209161104_trainer_assessment_requests_v13.sql',import.meta.url),'utf8'));
 const A='00000000-0000-4000-8000-000000000001',B='00000000-0000-4000-8000-000000000002', hash='a'.repeat(64);
 await db.query('insert into auth.users values ($1),($2)',[A,B]);
 async function as(role,uid,fn){await db.exec('set role '+role);await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);try{return await fn()}finally{await db.exec('reset role')}}
 await as('authenticated',A,async()=>{
  await db.query('insert into trainer_assessment_requests(coach_id,student_name,token_hash) values($1,$2,$3)',[A,'QA A',hash]);
  assert.equal((await db.query('select id,profile from trainer_assessment_requests')).rows.length,1);
  await assert.rejects(db.query('select token_hash from trainer_assessment_requests'));
  await assert.rejects(db.query('insert into trainer_assessment_requests(coach_id,student_name,token_hash) values($1,$2,$3)',[B,'QA B','b'.repeat(64)]));
  await assert.rejects(db.query("update trainer_assessment_requests set profile='{}'"));
 });
 await as('authenticated',B,async()=>{
  assert.equal((await db.query('select id from trainer_assessment_requests')).rows.length,0);
  assert.equal((await db.query('update trainer_assessment_requests set revoked_at=now() returning id')).rows.length,0);
  assert.equal((await db.query('delete from trainer_assessment_requests returning id')).rows.length,0);
 });
 await as('anon','',async()=>{await assert.rejects(db.query('select id from trainer_assessment_requests'));await assert.rejects(db.query("insert into trainer_assessment_requests(student_name,token_hash) values ('QA','x')"))});
 await as('service_role','',async()=>{
  const q="update trainer_assessment_requests set profile=$1,consent_version='assessment-v1',submitted_at=now() where token_hash=$2 and submitted_at is null and revoked_at is null and expires_at>now() returning id";
  await assert.rejects(db.query(q,[JSON.stringify({adult:'yes',screening:'none',diagnosis:'x'}),hash]));
  const profile={adult:'yes',screening:'review',goal:'muscle'};
  assert.equal((await db.query(q,[JSON.stringify(profile),hash])).rows.length,1);
  assert.equal((await db.query(q,[JSON.stringify({...profile,goal:'strength'}),hash])).rows.length,0);
 });
 await as('authenticated',A,async()=>{
  const r=await db.query('select profile from trainer_assessment_requests');assert.equal(r.rows[0].profile.goal,'muscle');
  assert.equal((await db.query('update trainer_assessment_requests set revoked_at=now() returning id')).rows.length,0);
 });
 await db.query('delete from auth.users where id=$1',[A]);
 assert.equal((await db.query('select id from trainer_assessment_requests')).rows.length,0);
 console.log('SQL QA OK: owner RLS, column grants, anonymous denial, one-time submit, consent schema, cascade');
}finally{await db.close()}
