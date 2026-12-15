import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const db = new PGlite();
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create table auth.sessions (id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create schema storage;
    create table storage.buckets (
      id text primary key,
      name text,
      public boolean,
      file_size_limit bigint,
      allowed_mime_types text[]
    );
    create table storage.objects (
      id bigserial primary key,
      bucket_id text,
      name text,
      owner uuid,
      owner_id text
    );
    create function storage.foldername(name text) returns text[] language sql immutable as $$
      select string_to_array(name, '/')
    $$;
    grant usage on schema public, auth, storage to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    grant execute on function storage.foldername(text) to anon, authenticated, service_role;
  `);

  const migrations = [
    '../supabase/migrations/202612080001_treino_diary.sql',
    '../supabase/migrations/20261208_sharing_and_body_photos.sql',
    '../supabase/migrations/20261208_trainer_workspace.sql',
    '../supabase/migrations/20261209161104_trainer_assessment_requests_v13.sql',
    '../supabase/migrations/20261209173019_guided_assessment_v14.sql',
    '../supabase/migrations/202612150001_normalized_delta_sync_and_hardening.sql',
    '../supabase/migrations/202612150002_account_deletion_guards_v19.sql',
    '../supabase/migrations/202612150003_adherence_private_rpc_v19.sql',
  ];

  for (const file of migrations) {
    await db.exec(await readFile(new URL(file, import.meta.url), 'utf8'));
  }

  const student = '00000000-0000-4000-8000-000000000011';
  const coach = '00000000-0000-4000-8000-000000000022';
  const stranger = '00000000-0000-4000-8000-000000000033';
  await db.query('insert into auth.users(id) values ($1),($2),($3)', [student, coach, stranger]);

  async function as(role, uid, fn) {
    await db.exec('set role ' + role);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
    try {
      return await fn();
    } finally {
      await db.exec('reset role');
    }
  }

  // 1. Anonymous denial across all tables & RPC
  await as('anon', '', async () => {
    for (const tbl of [
      'treino_diary',
      'training_shares',
      'trainer_plans',
      'trainer_plan_offers',
      'user_active_state',
      'workout_sessions',
      'body_measurements',
      'archived_plans',
      'trainer_templates',
      'student_coach_links',
    ]) {
      await assert.rejects(db.query(`select * from public.${tbl}`));
    }
    await assert.rejects(db.query('select * from public.coach_student_adherence($1)', [student]));
  });

  // 2. Owner-scoped delta tables + trainer plans + hardening constraints
  let trainerPlanId;
  await as('authenticated', coach, async () => {
    const planRes = await db.query(
      `insert into trainer_plans(coach_id, student_name, plan) values ($1, 'Aluno 1', '{"id":"p1","splits":[]}'::jsonb) returning id`,
      [coach]
    );
    trainerPlanId = planRes.rows[0].id;

    // Expiry upper bound enforced on trainer_plan_offers
    await assert.rejects(
      db.query(
        `insert into trainer_plan_offers(coach_id, trainer_plan_id, token_hash, expires_at) values ($1, $2, $3, now() + interval '500 days')`,
        [coach, trainerPlanId, 'a'.repeat(64)]
      )
    );
    await db.query(
      `insert into trainer_plan_offers(coach_id, trainer_plan_id, token_hash, expires_at) values ($1, $2, $3, now() + interval '7 days')`,
      [coach, trainerPlanId, 'a'.repeat(64)]
    );
    // Column-level grant blocks mutating token_hash on trainer_plan_offers
    await assert.rejects(
      db.query(`update trainer_plan_offers set token_hash = $1`, ['b'.repeat(64)])
    );

    // Trainer template creation
    await db.query(
      `insert into trainer_templates(coach_id, scope, title, payload) values ($1, 'split', 'Pernas Base', '{"id":"s1"}'::jsonb)`,
      [coach]
    );
  });

  await as('authenticated', student, async () => {
    await db.query(
      `insert into user_active_state(user_id, active_split_id, plan) values ($1, 'treino-a', '{"id":"p1","splits":[]}'::jsonb)`,
      [student]
    );
    await db.query(
      `insert into workout_sessions(user_id, id, split_id, date, status, finished_at, payload) values ($1, 'sess-1', 'treino-a', to_char(now(),'YYYY-MM-DD'), 'completed', '2026-12-15T10:00:00Z', '{"id":"sess-1"}'::jsonb)`,
      [student]
    );
    await db.query(
      `insert into body_measurements(user_id, id, date, payload) values ($1, 'meas-1', '2026-12-15', '{"weightKg":75}'::jsonb)`,
      [student]
    );
    await db.query(
      `insert into archived_plans(user_id, id, archived_at, kind, payload) values ($1, 'arch-1', '2026-12-15T10:00:00Z', 'cycle', '{"id":"old"}'::jsonb)`,
      [student]
    );
    await db.query(
      `insert into training_shares(owner_id, token_hash, permission, expires_at) values ($1, $2, 'viewer', now() + interval '10 days')`,
      [student, 'c'.repeat(64)]
    );
    // Column-level grant blocks mutating token_hash on training_shares
    await assert.rejects(
      db.query(`update training_shares set token_hash = $1`, ['d'.repeat(64)])
    );
    // Student creates consent link to coach
    await db.query(
      `insert into student_coach_links(student_id, coach_id, trainer_plan_id, allow_adherence) values ($1, $2, $3, true)`,
      [student, coach, trainerPlanId]
    );
  });

  // 3. Cross-tenant isolation & consent-gated coach_student_adherence RPC
  await as('authenticated', stranger, async () => {
    assert.equal((await db.query('select * from user_active_state')).rows.length, 0);
    assert.equal((await db.query('select * from workout_sessions')).rows.length, 0);
    assert.equal((await db.query('select * from body_measurements')).rows.length, 0);
    assert.equal((await db.query('select * from archived_plans')).rows.length, 0);
    assert.equal((await db.query('select * from trainer_plans')).rows.length, 0);
    assert.equal((await db.query('select * from trainer_templates')).rows.length, 0);
    assert.equal((await db.query('select * from student_coach_links')).rows.length, 0);
    assert.equal((await db.query('select * from coach_student_adherence($1)', [student])).rows.length, 0);
  });

  await as('authenticated', coach, async () => {
    assert.equal((await db.query('select * from student_coach_links')).rows.length, 1);
    const adh = await db.query('select * from coach_student_adherence($1)', [student]);
    assert.equal(adh.rows.length, 1);
    assert.equal(adh.rows[0].total_completed_sessions, 1);
    assert.equal(adh.rows[0].sessions_last_7d, 1);
    // Coach cannot read raw student tables
    assert.equal((await db.query('select * from workout_sessions')).rows.length, 0);
    assert.equal((await db.query('select * from body_measurements')).rows.length, 0);
  });

  // 3b. Tombstones and deleted Auth subjects must block both direct data access and privileged aggregate.
  await as('authenticated', coach, async () => {
    await assert.rejects(db.query('select public.treinoficha_account_is_active($1)', [student]));
    await assert.rejects(db.query('select * from treinoficha_private.account_deletions'));
  });
  await as('service_role', '', async () => {
    assert.equal((await db.query('select public.treinoficha_account_is_active($1) as active', [student])).rows[0].active, true);
  });
  for (const subject of [student, coach]) {
    await db.query('insert into treinoficha_private.account_deletions(user_id) values ($1)', [subject]);
    await as('authenticated', coach, async () => {
      assert.equal((await db.query('select * from public.coach_student_adherence($1)', [student])).rows.length, 0);
    });
    await as('authenticated', subject, async () => {
      assert.equal((await db.query('select * from public.workout_sessions')).rows.length, 0);
      await assert.rejects(db.query(`insert into body_measurements(user_id,id,date,payload) values ($1,'blocked','2026-12-15','{}'::jsonb)`, [subject]));
    });
    await as('service_role', '', async () => {
      assert.equal((await db.query('select public.treinoficha_account_is_active($1) as active', [subject])).rows[0].active, false);
    });
    await db.query('delete from treinoficha_private.account_deletions where user_id=$1', [subject]);
  }
  await as('authenticated', coach, async () => {
    assert.equal((await db.query('select * from public.coach_student_adherence($1)', [student])).rows.length, 1);
  });

  // 4. Instant revocation by student stops coach link & adherence access immediately
  await as('authenticated', student, async () => {
    await db.query('update student_coach_links set revoked_at = now() where student_id = $1', [student]);
  });
  await as('authenticated', coach, async () => {
    assert.equal((await db.query('select * from student_coach_links')).rows.length, 0);
    assert.equal((await db.query('select * from coach_student_adherence($1)', [student])).rows.length, 0);
  });

  // 5. User deletion cascades cleanly
  await db.query('delete from auth.users where id = $1', [student]);
  assert.equal((await db.query('select * from workout_sessions where user_id = $1', [student])).rows.length, 0);
  assert.equal((await db.query('select * from user_active_state where user_id = $1', [student])).rows.length, 0);

  await as('authenticated', student, async () => {
    await assert.rejects(db.query(`insert into body_measurements(user_id,id,date,payload) values ($1,'deleted','2026-12-15','{}'::jsonb)`, [student]));
  });
  console.log('SQL ALL-TABLES QA OK: delta tables, templates, consent links, adherence RPC, grants, bounds & cascade');
} finally {
  await db.close();
}
