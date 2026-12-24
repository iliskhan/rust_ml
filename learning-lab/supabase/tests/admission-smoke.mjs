// SQL010 admission rules on the complete local schema; no hosted DB. Optional argument: another PGlite dist/index.js.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const { PGlite } = await import(process.argv[2] ? pathToFileURL(resolve(process.argv[2])).href : '@electric-sql/pglite')
const migrations = new URL('../migrations/', import.meta.url)
const db = new PGlite()
// Supabase grants public-schema defaults to API roles; the sequence check needs them.
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
alter default privileges in schema public grant all on sequences to anon,authenticated,service_role;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth,public to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`)
for (const file of readdirSync(migrations).filter(f => f.endsWith('.sql')).sort()) await db.exec(readFileSync(new URL(file, migrations), 'utf8'))
const q = async (sql, params = []) => (await db.query(sql, params)).rows[0]
await db.exec(`insert into private.practice_grading_manifests(variant_id,manifest_sha256,edition,runtime_digest,expected_tests,grading_tests,runner_spec)
 select id,encode(sha256(id::text::bytea),'hex'),1,'sha256:'||repeat('a',64),2,'[{},{}]',jsonb_build_object('enabled',true,'protocol',1,
  'adapter','rustml-public-values-v1','language',language,'entrypoint',entrypoint,'runtime_digest','sha256:'||repeat('a',64),
  'result_bytes',65536,'source_bytes',65536,'max_depth',16) from public.practice_variants;
 update private.practice_grading_settings set enabled=true,billing_period_start=now()-interval '1 day',billing_period_end='infinity'`)
const user = async () => { const id = randomUUID(); await q('insert into auth.users values($1)', [id]); return id }
const start = async (owner, key, language = 'python') => (await q(`select private.start_practice($1,v.id) as id from public.practice_variants v
 join public.practice_exercises e on e.id=v.exercise_id where e.exercise_key=$2 and v.language=$3`, [owner, key, language])).id
const submit = async (owner, session) => (await q('select private.submit_practice($1,$2,$3,0) as id', [owner, session, randomUUID()])).id
const claim = async id => (await q('select private.claim_practice_job($1) as job', [id])).job
const finish = (job, outcome = 'pass', passed = 2, error = null) => q('select private.finish_practice_job($1,$2,$3,$4,$5,$6,$7)', [job.job_id, job.lease_token, job.lease_generation, outcome, passed, error, 'x'])
const pass = async (owner, session) => { const id = await submit(owner, session); await finish(await claim(id)); return (await q('select assistance from public.practice_attempts where id=$1', [id])).assistance }
const help = (owner, session, key) => q('select private.open_practice_help($1,$2,$3)', [owner, session, key])
const independent = async owner => (await q('select sum(independent_required_passed)::int as n from public.practice_topic_progress where user_id=$1', [owner])).n
const sgd = 'unit.optimizer.sgd.'

// The same reference text opened in a sibling exercise is not independent work.
const a = await user()
await help(a, await start(a, sgd + 'guided'), 'solution')
assert.equal(await pass(a, await start(a, sgd + 'transfer-b')), 'solution'); assert.equal(await independent(a), 0)
assert.equal(await pass(a, await start(a, sgd + 'transfer-b', 'rust')), 'none')
// A synced help event counts when the guided exercise never had a cloud session.
const b = await user(), release = (await q('select id from public.practice_releases')).id
await q("select set_config('request.jwt.claim.sub',$1,false)", [b])
await q('select count(*) from public.practice_sync_learning($1,$2,0)', [release, JSON.stringify([{ event_id: randomUUID(), exercise_key: sgd + 'guided', language: 'python', kind: 'help', occurred_at: new Date().toISOString(), payload: { kind: 'solution' } }])])
assert.equal(await pass(b, await start(b, sgd + 'transfer-b')), 'solution')
// Different reference text and hints in another exercise keep independence.
const c = await user()
await help(c, await start(c, 'unit.loss.mse.guided'), 'solution'); await help(c, await start(c, sgd + 'guided'), 'hint:1')
assert.equal(await pass(c, await start(c, 'unit.loss.mse.transfer-b')), 'none')
assert.equal(await pass(c, await start(c, sgd + 'transfer-b')), 'none'); assert.equal(await independent(c), 2)
// Admission counts queued jobs; a starved retry ends instead of blocking its owner.
const used = (await q('select sum(reserved_cpu_ms)::int as n from private.practice_grading_reservations')).n
await q('update private.practice_grading_settings set cpu_ms_limit=$1', [used + 60000])
const d = await user(), e = await user(), ds = await start(d, sgd + 'guided'), es = await start(e, sgd + 'guided')
const starved = await submit(d, ds)
await assert.rejects(submit(e, es), /grading_budget_exhausted/)
await finish(await claim(starved), 'infrastructure', null, 'infrastructure')
await db.exec("update private.practice_jobs set available_at=now() where status='queued'")
assert.equal(await claim(starved), null)
assert.deepEqual(await q('select status,error_kind from public.practice_attempts where id=$1', [starved]), { status: 'error', error_kind: 'infrastructure' })
await db.exec('update private.practice_grading_settings set cpu_ms_limit=3600000')
// Infrastructure failures do not use the daily limit; ten graded attempts do.
const seed = (id, count, values) => db.query(`insert into public.practice_attempts(user_id,session_id,variant_id,release_id,idempotency_key,draft_revision,source,source_sha256,runtime_digest,bundle_sha256,assistance,expected_tests,status,verdict,error_kind,passed_tests,submitted_at,finished_at)
 select user_id,session_id,variant_id,release_id,gen_random_uuid(),0,source,source_sha256,runtime_digest,bundle_sha256,'none',expected_tests,${values},now()-interval '1 hour',now()-interval '1 hour' from public.practice_attempts cross join generate_series(1,${count}) where id=$1`, [id])
await seed(starved, 10, "'error',null,'infrastructure',null")
const last = await submit(d, ds), job = await claim(last); await finish(job)
const f = await user(), fs = await start(f, sgd + 'guided'), first = await submit(f, fs); const firstJob = await claim(first); await finish(firstJob)
await seed(first, 9, "'graded','fail',null,0")
await assert.rejects(submit(f, fs), /submission_limit/)
// One account cannot reserve more than half of the window; another account still can.
const g = await user(), gs = await start(g, sgd + 'guided'), own = await claim(await submit(g, gs)); await finish(own)
await db.query("insert into private.practice_grading_reservations(job_id,lease_generation,reserved_cpu_ms,reserved_creations,expires_at) values($1,2,1740000,1,now()+interval '1 day')", [own.job_id])
await assert.rejects(submit(g, gs), /grading_budget_exhausted/)
const h = await user(); assert.match(await submit(h, await start(h, sgd + 'guided')), /^[0-9a-f-]{36}$/)
// Drafts of one account are bounded; direct language writes and sequence access are closed.
const i = await user()
await db.query("insert into public.practice_profiles values($1,'python')", [i]); await db.query("insert into public.practice_enrollments values($1,$2,'python')", [i, release])
await db.query(`with s as (insert into public.practice_sessions(user_id,variant_id,release_id) select $1,id,release_id from public.practice_variants limit 128 returning id)
 insert into public.practice_drafts(session_id,user_id,source) select id,$1,repeat('x',65536) from s`, [i])
const is = (await q('select session_id as id from public.practice_drafts where user_id=$1 limit 1', [i])).id
assert.equal((await q("select private.save_practice_draft($1,$2,0,repeat('y',65536))::int as r", [i, is])).r, 1)
await q("update public.practice_drafts set source=repeat('x',65536) where user_id=$1", [i])
const extra = (await q('select private.start_practice($1,id) as id from public.practice_variants v where not exists (select 1 from public.practice_sessions s where s.user_id=$1 and s.variant_id=v.id) limit 1', [i])).id
await assert.rejects(q("select private.save_practice_draft($1,$2,0,repeat('x',65536))", [i, extra]), /draft_storage_limit/)
// Accounts above the cap from before SQL010 can shorten a draft, but not enlarge one.
await q("update public.practice_drafts set source=repeat('x',65536) where session_id=$1", [extra])
const rev = async () => (await q('select revision::int as r from public.practice_drafts where session_id=$1', [is])).r
assert.ok((await q("select private.save_practice_draft($1,$2,$3,'short') as r", [i, is, await rev()])).r)
await assert.rejects(q("select private.save_practice_draft($1,$2,$3,repeat('x',65536))", [i, is, await rev()]), /draft_storage_limit/)
await db.exec('set role authenticated')
await assert.rejects(db.exec("update public.practice_profiles set preferred_language='rust'"), /permission denied/)
await db.exec('reset role')
for (const name of ['anon', 'authenticated']) assert.equal((await q("select has_sequence_privilege($1,'public.practice_learning_events_sequence_seq','usage,select,update') as ok", [name])).ok, false)
// The API credential can only submit and read; browsers still reach the other operations through their RPCs.
const api = async name => (await q("select has_function_privilege('practice_api',$1,'execute') as ok", ['private.' + name])).ok
for (const name of ['start_practice(uuid,uuid)', 'choose_practice_language(uuid,uuid,text)', 'save_practice_draft(uuid,uuid,bigint,text,text)', 'open_practice_help(uuid,uuid,text)']) assert.equal(await api(name), false, name)
for (const name of ['submit_practice(uuid,uuid,uuid,bigint)', 'practice_attempt_for_owner(uuid,uuid)']) assert.equal(await api(name), true, name)
const variant = (await q('select id from public.practice_variants limit 1')).id, u = await user()
await q("select set_config('request.jwt.claim.sub',$1,false)", [u]); await db.exec('set role authenticated')
const session = (await q('select public.practice_start($1) as id', [variant])).id
assert.equal((await q("select public.practice_save_draft($1,0,'x')::int as r", [session])).r, 1)
assert.ok((await q("select public.practice_open_help($1,'solution') as r", [session])).r)
await db.exec('reset role')
console.log(JSON.stringify({ migration: '010', status: 'PASS' }))
await db.close()
