-- Admission fixes from the December 2026 review. Apply only after SQL001-009.
-- Function signatures, grading error codes and the claim JSON stay the same.
-- The one new error is draft_storage_limit in save_practice_draft. practice_api loses
-- EXECUTE on four functions; browser RPCs and practice_worker keep their grants.
-- Existing attempts, receipts, drafts, reservations and settings are not rewritten.
begin;

create or replace function private.submit_practice(p_user uuid, p_session uuid, p_key uuid, p_revision bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.practice_sessions; d public.practice_drafts;
  m private.practice_grading_manifests; a public.practice_attempts;
  cfg private.practice_grading_settings; aid text; cost bigint; active_cpu bigint; active_creations bigint; own_cpu bigint;
begin
  if p_user is null or p_session is null or p_key is null or p_revision is null or p_revision < 0 then
    raise exception 'invalid_submission';
  end if;
  perform 1 from public.practice_profiles where user_id = p_user for update;
  if not found then raise exception 'profile_not_found'; end if;
  select * into a from public.practice_attempts where user_id = p_user and idempotency_key = p_key;
  if found then
    if a.session_id is distinct from p_session or a.draft_revision is distinct from p_revision then
      raise exception 'idempotency_key_reused_with_different_request';
    end if;
    return a.id;
  end if;
  select * into s from public.practice_sessions where id = p_session and user_id = p_user for update;
  if not found then raise exception 'session_not_found'; end if;
  select * into strict d from public.practice_drafts where session_id = s.id for update;
  if d.revision is distinct from p_revision then raise exception 'draft_conflict'; end if;
  select * into strict cfg from private.practice_grading_settings where singleton for update;
  if not cfg.enabled or cfg.billing_period_start > clock_timestamp()
    or cfg.billing_period_end <= clock_timestamp() then raise exception 'grading_unavailable'; end if;
  select gm.* into m from private.practice_grading_manifests gm
    join public.practice_variants v on v.id = gm.variant_id
    join public.practice_releases r on r.id = v.release_id
    where gm.variant_id = s.variant_id and r.status = 'published'
    order by gm.edition desc limit 1;
  if not found then raise exception 'grading_unavailable'; end if;
  if exists (select 1 from public.practice_attempts where user_id = p_user and status in ('queued','running'))
    or (select count(*) from public.practice_attempts where user_id = p_user
      and submitted_at > clock_timestamp() - interval '1 minute') >= 2
    or (select count(*) from public.practice_attempts where user_id = p_user
      and submitted_at > clock_timestamp() - interval '24 hours'
      and error_kind is distinct from 'infrastructure') >= 10
    or (select count(*) from private.practice_jobs where status <> 'finished') >= 20 then
    raise exception 'submission_limit';
  end if;
  cost := m.expected_tests::bigint * cfg.case_timeout_ms;
  select coalesce(sum(r.reserved_cpu_ms),0), coalesce(sum(r.reserved_creations),0),
      coalesce(sum(r.reserved_cpu_ms) filter (where o.user_id = p_user),0)
    into active_cpu,active_creations,own_cpu from private.practice_grading_reservations r
    left join private.practice_jobs j on j.id = r.job_id
    left join public.practice_attempts o on o.id = j.attempt_id
    where r.expires_at > clock_timestamp();
  -- Admitted but unclaimed jobs will reserve too; do not promise their budget twice.
  select active_cpu + coalesce(sum(o.expected_tests),0) * cfg.case_timeout_ms,
      active_creations + coalesce(sum(o.expected_tests),0)
    into active_cpu,active_creations from private.practice_jobs j
    join public.practice_attempts o on o.id = j.attempt_id where j.status = 'queued';
  -- One account is admitted only up to half of the shared CPU window.
  if active_creations + m.expected_tests > cfg.creations_limit or active_cpu + cost > cfg.cpu_ms_limit
    or own_cpu + cost > cfg.cpu_ms_limit / 2 then
    raise exception 'grading_budget_exhausted';
  end if;
  -- Most A/B transfers repeat the reference solution of their guided exercise, so a
  -- solution counts as shown when the same text was opened in any exercise.
  -- Synced help events are learner-authored: here they can only remove independence.
  select case when exists (
      select 1 from private.practice_bundles mine
      join private.practice_bundles seen on seen.release_id = mine.release_id
        and seen.reference_solution = mine.reference_solution
      join public.practice_variants v on v.id = seen.variant_id
      join public.practice_exercises e on e.id = v.exercise_id
      where mine.variant_id = s.variant_id and (
        exists (select 1 from public.practice_sessions o join public.practice_help_receipts h on h.session_id = o.id
          where o.user_id = p_user and o.variant_id = v.id and h.help_key = 'solution')
        or exists (select 1 from public.practice_learning_events l where l.user_id = p_user
          and l.release_id = v.release_id and l.exercise_key = e.exercise_key and l.language = v.language
          and l.kind = 'help' and l.payload->>'kind' = 'solution'))) then 'solution'
    when exists (select 1 from public.practice_help_receipts where session_id = s.id) then 'hint'
    else 'none' end into aid;
  insert into public.practice_attempts(user_id,session_id,variant_id,release_id,idempotency_key,
    draft_revision,source,source_sha256,runtime_digest,bundle_sha256,assistance,expected_tests)
    values(p_user,s.id,s.variant_id,s.release_id,p_key,d.revision,d.source,
      encode(sha256(convert_to(d.source,'UTF8')),'hex'),m.runtime_digest,m.manifest_sha256,aid,m.expected_tests)
    returning * into a;
  insert into private.practice_jobs(attempt_id) values(a.id);
  return a.id;
end $$;

create or replace function private.claim_practice_job(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare cfg private.practice_grading_settings; j private.practice_jobs;
  a public.practice_attempts; m private.practice_grading_manifests; cost bigint; active_cpu bigint; active_creations bigint;
begin
  if p_attempt is null then raise exception 'invalid_attempt'; end if;
  -- Global lock serializes admission/reservation across accounts and deployments.
  select * into strict cfg from private.practice_grading_settings where singleton for update;
  if not cfg.enabled or cfg.billing_period_start > clock_timestamp()
    or cfg.billing_period_end <= clock_timestamp() then raise exception 'grading_unavailable'; end if;
  select * into j from private.practice_jobs where attempt_id=p_attempt
    and ((status='queued' and available_at<=clock_timestamp())
      or (status='leased' and lease_until<=clock_timestamp())) for update skip locked;
  if not found then return null; end if;
  select * into strict a from public.practice_attempts where id=j.attempt_id for update;
  select * into m from private.practice_grading_manifests
    where variant_id=a.variant_id and manifest_sha256=a.bundle_sha256;
  if j.lease_generation >= 3 or not found
    or m.runtime_digest is distinct from a.runtime_digest
    or m.expected_tests is distinct from a.expected_tests then
    update public.practice_attempts set status='error',error_kind='infrastructure',finished_at=clock_timestamp(),
      feedback='Проверка недоступна. Отправьте решение ещё раз.' where id=a.id;
    update private.practice_jobs set status='finished' where id=j.id;
    return null;
  end if;
  if (select count(*) from private.practice_jobs where status='leased' and lease_until>clock_timestamp()) >= 2 then
    return null;
  end if;
  cost := m.expected_tests::bigint * cfg.case_timeout_ms;
  select coalesce(sum(reserved_cpu_ms),0), coalesce(sum(reserved_creations),0)
    into active_cpu,active_creations from private.practice_grading_reservations
    where expires_at > clock_timestamp();
  if active_creations + m.expected_tests > cfg.creations_limit
    or active_cpu + cost > cfg.cpu_ms_limit then
    -- End the job instead of blocking its owner until old reservations expire.
    update public.practice_attempts set status='error',error_kind='infrastructure',finished_at=clock_timestamp(),
      feedback='Лимит проверок сервиса исчерпан. Повторите позже.' where id=a.id;
    update private.practice_jobs set status='finished' where id=j.id;
    return null;
  end if;
  update private.practice_grading_settings set reserved_cpu_ms=reserved_cpu_ms+cost,
    reserved_creations=reserved_creations+m.expected_tests where singleton;
  update private.practice_jobs set status='leased',lease_generation=lease_generation+1,
    lease_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds',
    claim_deadline_at=clock_timestamp()+interval '210 seconds',result_sha256=null
    where id=j.id returning * into j;
  -- Every retry pays again. Retain usage for a full rolling window after the
  -- last possible VM creation within this claim's execution deadline.
  insert into private.practice_grading_reservations(job_id,lease_generation,
    reserved_cpu_ms,reserved_creations,expires_at)
    values(j.id,j.lease_generation,cost,m.expected_tests,j.claim_deadline_at+interval '31 days');
  update public.practice_attempts set status='running' where id=a.id;
  return jsonb_build_object('job_id',j.id,'attempt_id',a.id,'user_id',a.user_id,
    'variant_id',a.variant_id,'release_id',a.release_id,'lease_token',j.lease_token,
    'lease_generation',j.lease_generation,'lease_until',j.lease_until,'claim_deadline_at',j.claim_deadline_at,
    'source',a.source,'source_sha256',a.source_sha256,'runtime_digest',a.runtime_digest,
    'bundle_sha256',a.bundle_sha256,'expected_tests',a.expected_tests,
    'grading_tests',m.grading_tests,'runner_spec',m.runner_spec,
    'limits',jsonb_build_object('vcpus',1,'memory_mb',2048,'case_timeout_ms',cfg.case_timeout_ms,
      'stdout_bytes',16384,'result_bytes',65536));
end $$;

create or replace function private.save_practice_draft(p_user uuid, p_session uuid, p_revision bigint,
  p_source text, p_origin text default 'editor')
returns bigint language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  if p_origin is null or p_origin not in ('editor', 'guest_import') then raise exception 'invalid_origin'; end if;
  -- 8 MiB per account: 128 drafts of the maximum size. Above the cap a draft can still be replaced by a shorter one.
  if octet_length(p_source) + (select coalesce(sum(octet_length(source)),0) from public.practice_drafts
    where user_id = p_user and session_id <> p_session) > 8388608
    and octet_length(p_source) > coalesce((select octet_length(source) from public.practice_drafts
      where user_id = p_user and session_id = p_session),0) then raise exception 'draft_storage_limit'; end if;
  update public.practice_drafts set source = p_source, origin = p_origin, revision = revision + 1, updated_at = clock_timestamp()
    where session_id = p_session and user_id = p_user and revision = p_revision returning revision into n;
  if not found then raise exception 'draft_conflict_or_not_found'; end if;
  return n;
end $$;

-- The language follows learning events since SQL005; a direct update would bypass them.
drop policy own_language on public.practice_profiles;
revoke update (preferred_language) on public.practice_profiles from authenticated;
-- SQL004 revoked the table only; its identity sequence kept the default grants.
revoke all on sequence public.practice_learning_events_sequence_seq from public, anon, authenticated;
-- The API only submits and reads its owner's attempt; browsers use the security definer RPCs.
revoke execute on function private.start_practice(uuid,uuid), private.choose_practice_language(uuid,uuid,text),
  private.save_practice_draft(uuid,uuid,bigint,text,text), private.open_practice_help(uuid,uuid,text) from practice_api;
commit;
