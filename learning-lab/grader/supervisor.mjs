import { canonical, sha256 } from './digest.mjs'
import { buildExecution } from './execution.mjs'
import { compareCase, finishResult } from './compare.mjs'
import { signature } from './parameters.mjs'
import { cause, writeLog } from './log.mjs'

export const isUuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
// Include every immutable runtime pin so old snapshot editions remain addressable.
export const runtimeKey = (language, digest, snapshotId, toolchainSha256) => JSON.stringify([language, digest, snapshotId ?? null, toolchainSha256 ?? null])
const infrastructure = () => ({ outcome: 'infrastructure', passed: null, error: 'infrastructure', feedback: 'Проверка временно недоступна.' })
const abortError = () => new Error('execution_aborted')
function untilAbort(promise, signal) {
  if (signal.aborted) return Promise.reject(abortError())
  return new Promise((resolve, reject) => {
    const aborted = () => reject(abortError())
    signal.addEventListener('abort', aborted, { once: true })
    Promise.resolve(promise).then(resolve, reject).finally(() => signal.removeEventListener('abort', aborted))
  })
}
function deadlineBound(promise, milliseconds) {
  let timer
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(Error('operation_timeout')), milliseconds) })]).finally(() => clearTimeout(timer))
}

// Only trusted DB/provider dependencies run here. Neither this module nor its tests
// execute editor source on the host. Provider owns VM isolation and signal cleanup.
export function createSupervisor({ db, provider, runtimes, now = Date.now,
  heartbeatMs = 15000, maxJobMs = 210000, operationMs = 5000, cleanupMs = 5000, minJobMs = 60000, log = writeLog }) {
  if (!db?.query || !provider?.executeCase || !provider?.stopAttempt || !runtimes ||
    heartbeatMs <= 0 || maxJobMs <= 0 || maxJobMs > 210000) throw Error('invalid_supervisor_config')

  return async function runAttempt(attemptId, options = {}) {
    if (!isUuid(attemptId)) return { status: 'unavailable', code: 'invalid_attempt' }
    // A claim reserves budget and uses one of three generations: do not start what cannot finish.
    if (options.deadline !== undefined && options.deadline - now() < minJobMs) return { status: 'idle' }
    let claim
    try {
      const response = await deadlineBound(db.query('select private.claim_practice_job($1::uuid) as job', [attemptId]), operationMs)
      claim = response.rows[0]?.job
    } catch (error) { log({ event: 'claim_failed', attempt: attemptId, ...cause(error) }); return { status: 'unavailable', code: 'infrastructure' } }
    if (!claim) return { status: 'idle' }
    if (claim.attempt_id !== attemptId || !isUuid(claim.job_id) || !isUuid(claim.lease_token) ||
      !Number.isSafeInteger(claim.lease_generation) || claim.lease_generation < 1) {
      log({ event: 'claim_failed', attempt: attemptId, reason: 'invalid_claim' })
      return { status: 'unavailable', code: 'invalid_claim' }
    }

    const scope = Object.freeze({ attemptId, jobId: claim.job_id, leaseGeneration: claim.lease_generation })
    const fence = [claim.job_id, claim.lease_token, claim.lease_generation]
    const failed = (event, fields) => log({ event, attempt: attemptId, generation: claim.lease_generation, ...fields })
    const control = new AbortController()
    let missedRenewals = 0, leaseLost = false, deadlineReached = false, stopped = false, heartbeatTimer, heartbeatWork
    let wallDeadline = Math.min(now() + maxJobMs, options.deadline ?? Infinity)
    // finish needs a live lease, and SQL caps every lease at claim_deadline_at: leave time for the last heartbeat, cleanup and finish.
    if (claim.claim_deadline_at) wallDeadline = Math.min(wallDeadline, Date.parse(claim.claim_deadline_at) - cleanupMs - 2 * operationMs)
    if (!Number.isFinite(wallDeadline)) wallDeadline = now()
    const deadlineTimer = setTimeout(() => { deadlineReached = true; control.abort() }, Math.max(0, wallDeadline - now()))
    const externalAbort = () => { leaseLost = true; control.abort() }
    options.signal?.addEventListener('abort', externalAbort, { once: true })
    if (options.signal?.aborted) externalAbort()
    const heartbeat = () => {
      heartbeatTimer = setTimeout(() => {
        if (stopped || control.signal.aborted) return
        heartbeatWork = deadlineBound(db.query('select private.renew_practice_job($1::uuid,$2::uuid,$3::integer) as renewed', fence), operationMs)
          .then(response => { missedRenewals = 0; if (response.rows[0]?.renewed !== true) { leaseLost = true; control.abort() } })
          // The SQL lease outlives several heartbeats, so one failed query does not lose it.
          .catch(error => { failed('renewal_failed', cause(error)); if (++missedRenewals >= 3) { leaseLost = true; control.abort() } })
          .finally(() => { if (!stopped && !control.signal.aborted) heartbeat() })
      }, heartbeatMs)
    }
    heartbeat()
    let verdict = infrastructure()
    try {
      const spec = claim.runner_spec, runtime = runtimes[runtimeKey(spec?.language, claim.runtime_digest, spec?.snapshot_id, spec?.toolchain_sha256)]
      if (typeof claim.source !== 'string' || Buffer.byteLength(claim.source) > 65536 ||
        sha256(claim.source) !== claim.source_sha256 || !runtime || runtime.language !== spec?.language ||
        !/^sha256:[0-9a-f]{64}$/.test(claim.runtime_digest) || spec?.runtime_digest !== claim.runtime_digest ||
        typeof runtime.image !== 'string' || !runtime.image.endsWith('@' + claim.runtime_digest) ||
        spec.snapshot_id !== runtime.snapshotId || spec.toolchain_sha256 !== runtime.toolchainSha256 ||
        (runtime.snapshotId !== undefined && (typeof runtime.snapshotId !== 'string' || !runtime.snapshotId)) ||
        (runtime.toolchainSha256 !== undefined && !/^[0-9a-f]{64}$/.test(runtime.toolchainSha256)) ||
        spec.enabled !== true || spec.protocol !== 1 || spec.adapter !== 'rustml-public-values-v1' ||
        !Array.isArray(claim.grading_tests) || claim.expected_tests !== claim.grading_tests.length ||
        claim.expected_tests < 1 || claim.expected_tests > 4 ||
        !Number.isSafeInteger(spec.result_bytes) || spec.result_bytes < 1 || spec.result_bytes > 65536 ||
        !Number.isFinite(spec.atol) || spec.atol < 0 || !Number.isFinite(spec.rtol) || spec.rtol < 0 ||
        sha256(canonical({ grading_tests: claim.grading_tests, runner_spec: spec })) !== claim.bundle_sha256) throw Error('invalid_pinned_job')
      const limits = claim.limits
      if (!limits || limits.vcpus !== 1 || limits.memory_mb !== 2048 ||
        !Number.isSafeInteger(limits.case_timeout_ms) || limits.case_timeout_ms < 1000 || limits.case_timeout_ms > 45000 ||
        limits.stdout_bytes !== 16384 || limits.result_bytes !== 65536 ||
        !Number.isSafeInteger(runtime.caseTimeoutMs) || runtime.caseTimeoutMs <= 0 ||
        runtime.caseTimeoutMs > limits.case_timeout_ms) throw Error('invalid_reserved_runtime_profile')
      let executionSpec = spec
      if (spec.parameters === undefined) {
        const response = await deadlineBound(db.query('select private.practice_execution_contract($1::uuid) as contract', [attemptId]), operationMs)
        const contract = response.rows[0]?.contract
        if (contract?.language !== spec.language || contract?.entrypoint !== spec.entrypoint ||
          !['python', 'javascript'].includes(spec.language) || contract.input_language !== 'python') throw Error('invalid_legacy_contract')
        executionSpec = { ...spec, parameters: signature(contract.input_starter, contract.input_language).parameters }
      }
      const results = []
      for (const current of claim.grading_tests) {
        if (control.signal.aborted || now() >= wallDeadline) { deadlineReached = !leaseLost; throw abortError() }
        const execution = buildExecution(claim.source, executionSpec, current)
        const result = await untilAbort(provider.executeCase({ execution, runtime, scope,
          deadline: Math.min(wallDeadline, now() + runtime.caseTimeoutMs), signal: control.signal }), control.signal)
        // Provider results are transport envelopes, never verdicts from guest stdout.
        if (!result || typeof result !== 'object' || !['raw', 'error'].includes(Object.keys(result).sort().join(',')) || (result.error ?
          !['infrastructure', 'compile_error', 'runtime_error', 'time_limit', 'memory_limit', 'output_limit'].includes(result.error) :
          typeof result.raw !== 'string')) throw Error('invalid_provider_result')
        results.push(result)
        // The verdict is already decided: running the other cases in new VMs cannot change it.
        if (result.error === 'infrastructure') throw Error('infrastructure')
        // Python reports a syntax error in result.json; a guest that writes it can only fail its own attempt.
        if (result.error === 'compile_error' || result.raw !== undefined && compareCase(result.raw, current, spec).error === 'compile_error') { while (results.length < claim.expected_tests) results.push(result); break }
      }
      if (control.signal.aborted || now() >= wallDeadline) { deadlineReached = !leaseLost; throw abortError() }
      verdict = finishResult(claim, results)
    } catch (error) {
      failed('attempt_failed', { lease_lost: leaseLost, deadline_reached: deadlineReached, ...cause(error) })
      // Deadline/invocation failure is infrastructure unless provider proves a
      // learner resource limit. No raw DB/SDK/source context escapes this module.
      verdict = infrastructure()
    } finally {
      stopped = true
      clearTimeout(heartbeatTimer); clearTimeout(deadlineTimer)
      options.signal?.removeEventListener('abort', externalAbort)
      control.abort()
      if (heartbeatWork) await heartbeatWork
      try { await deadlineBound(provider.stopAttempt(scope), cleanupMs) } catch (error) { failed('stop_failed', cause(error)); verdict = infrastructure() }
    }
    if (leaseLost) return { status: 'aborted', code: 'lease_lost' }
    if (deadlineReached) verdict = infrastructure()
    const payload = [...fence, verdict.outcome, verdict.passed, verdict.error, verdict.feedback]
    // Unknown finish outcome: retry the exact same arguments, never regrade.
    for (let retry = 0; retry < 2; retry++) {
      try {
        const response = await deadlineBound(db.query('select private.finish_practice_job($1::uuid,$2::uuid,$3::integer,$4::text,$5::integer,$6::text,$7::text) as status', payload), operationMs)
        const status = response.rows[0]?.status
        if (!['queued', 'graded', 'error'].includes(status)) {
          failed('finish_failed', { reason: 'unexpected_status' })
          return { status: 'unavailable', code: 'infrastructure' }
        }
        return { status }
      } catch (error) {
        failed('finish_failed', cause(error))
        if (typeof error?.message === 'string' && error.message.includes('stale_lease')) return { status: 'aborted', code: 'lease_lost' }
      }
    }
    return { status: 'unavailable', code: 'infrastructure' }
  }
}
