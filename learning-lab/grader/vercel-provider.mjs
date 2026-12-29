import { Sandbox } from '@vercel/sandbox'
import { randomUUID } from 'node:crypto'
import { cause, writeLog } from './log.mjs'

const USER = 'rustml'
const WORKSPACE = '/home/rustml/work'
const RESULT = `${WORKSPACE}/result.json`
const RESULT_LIMIT = 65536, LOG_LIMIT = 16384, CLEANUP_MS = 4000, RUN_MS = 10000
const environment = { PATH:'/usr/local/bin:/usr/bin:/bin', HOME:'/home/rustml', TMPDIR:WORKSPACE, LANG:'C.UTF-8' }
const commands = {
  javascript: { files:['solution.mjs','input.json','run.mjs'], compile:['node','--check','solution.mjs'], run:['node','run.mjs'] },
  python: { files:['solution.py','input.json','run.py'], run:['python3','-I','run.py'] },
  rust: { files:['run.rs'], compile:['rustc','--edition=2021','--error-format=short','-Awarnings','run.rs','-o','solution'], run:['./solution'] },
}
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b)
const ownership = scope => JSON.stringify([scope?.attemptId,scope?.jobId,scope?.leaseGeneration])
class CaseError extends Error { constructor(category) { super(category); this.category=category } }

/** The SDK retries mutations by default. AbortError/400 prevent a second create/run request. */
export function nonRetryingMutations(fetchImpl=globalThis.fetch,log=writeLog) {
  return async (url,options={})=>{
    const method=String(options.method??'GET').toUpperCase()
    if(!['POST','PATCH','PUT','DELETE'].includes(method))return fetchImpl(url,options)
    // The SDK sees a neutral 400 or AbortError, so the real reason is written here or lost.
    const report=fields=>log({event:'provider_request_failed',method,path:String(url).split('?')[0],...fields})
    try {
      const response=await fetchImpl(url,options)
      if(response.status===429 || response.status>=500){report({status:response.status});await response.body?.cancel();return new Response('{"error":{"code":"provider_mutation_failed"}}',{status:400,headers:{'content-type':'application/json'}})}
      return response
    } catch(error) { report(cause(error)); throw new DOMException('provider_mutation_unknown','AbortError') }
  }
}
/** Pin all command/file operations to the original Session; Sandbox wrappers auto-resume on stopped errors. */
export function pinSession(sandbox) {
  const session=sandbox.currentSession()
  for(const method of ['runCommand','mkDir','writeFiles','readFile','readFileToBuffer']) {
    if(typeof session[method]!=='function')throw new CaseError('infrastructure')
    sandbox[method]=session[method].bind(session)
  }
}

function validate(execution, runtime, deadline, scope) {
  const format = commands[runtime?.language]
  if (!format || typeof runtime.image !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_./-]*@sha256:[a-f0-9]{64}$/.test(runtime.image)
    || runtime.snapshotId!==undefined && (typeof runtime.snapshotId!=='string' || !/^[A-Za-z0-9_-]{1,128}$/.test(runtime.snapshotId))
    || !Number.isSafeInteger(runtime.caseTimeoutMs) || runtime.caseTimeoutMs <= 0 || runtime.caseTimeoutMs >= 60000
    || !Number.isFinite(deadline) || !scope?.attemptId || !scope.jobId || !Number.isSafeInteger(scope.leaseGeneration)
    || execution?.result_file !== 'result.json' || !equal(execution.run,format.run) || !equal(execution.compile,format.compile)
    || !execution.files || !equal(Object.keys(execution.files).sort(),[...format.files].sort())
    || Object.values(execution.files).some(value => typeof value !== 'string' || Buffer.byteLength(value)>131072)
    || Object.values(execution.files).reduce((n,value)=>n+Buffer.byteLength(value),0)>262144) throw new CaseError('infrastructure')
}

/** Ephemeral microVM adapter. Mocks verify orchestration, never provider isolation. */
export function createVercelProvider({ createSandbox = options => Sandbox.create(options), getSandbox = options => Sandbox.get(options), fetch:fetchImpl=globalThis.fetch, now = Date.now, log = writeLog } = {}) {
  const active = new Map()
  const removals = new WeakMap()
  async function remove(sandbox) {
    if(removals.has(sandbox))return removals.get(sandbox)
    const pending=(async()=>{
      let stopped=false, deleted=false, started=now()
      const failed=(step,error)=>log({event:'cleanup_failed',step,sandbox:sandbox.name,ms:now()-started,...cause(error)})
      try { await sandbox.stop({signal:AbortSignal.timeout(CLEANUP_MS)}); stopped=true } catch(error) {failed('stop',error)}
      started=now()
      // Cases are nonpersistent; preserve reusable trusted source snapshots.
      try { await sandbox.delete({deleteOrphanSnapshots:false,signal:AbortSignal.timeout(CLEANUP_MS)}); deleted=true } catch(error) {failed('delete',error)}
      if(!stopped || !deleted)removals.delete(sandbox)
      return stopped && deleted
    })()
    removals.set(sandbox,pending)
    return pending
  }
  async function stopAttempt(scope) {
    const owned = active.get(ownership(scope))
    if (!owned) return
    const results = await Promise.all([...owned].map(async sandbox => {
      const clean = await remove(sandbox)
      if (clean) owned.delete(sandbox)
      return clean
    }))
    if (!owned.size) active.delete(ownership(scope))
    if (results.some(clean=>!clean)) throw new CaseError('infrastructure')
  }
  async function executeCase({execution,runtime,scope,deadline,signal,onCreated}) {
    let sandbox, control, name
    /** @type {{raw?: string, error?: string}} */
    let result={error:'infrastructure'}
    const begun=now()
    let stage='validate', failure
    try {
      validate(execution,runtime,deadline,scope)
      const remaining = Math.min(45000,runtime.caseTimeoutMs,deadline-now()-CLEANUP_MS*2)
      stage='deadline'
      if (remaining<=0 || signal?.aborted) throw new CaseError('infrastructure')
      control = AbortSignal.any([AbortSignal.timeout(Math.floor(remaining)),...(signal?[signal]:[])])
      name=`rustml-case-${randomUUID()}`
      stage='create'
      sandbox = await createSandbox({name,...(runtime.snapshotId?{source:{type:'snapshot',snapshotId:runtime.snapshotId}}:{image:runtime.image}),resources:{vcpus:1},timeout:Math.floor(remaining),networkPolicy:'deny-all',persistent:false,ports:[],env:{},tags:{rustml_attempt:scope.attemptId,rustml_job:scope.jobId,rustml_generation:String(scope.leaseGeneration)},signal:control,fetch:nonRetryingMutations(fetchImpl,log)})
      stage='policy'
      const owned = active.get(ownership(scope)) ?? new Set(); owned.add(sandbox); active.set(ownership(scope),owned)
      /** @type {any} */
      const policy=sandbox.currentSession().networkPolicy
      const pinned=runtime.snapshotId?sandbox.currentSession().sourceSnapshotId===runtime.snapshotId:sandbox.image?.endsWith(runtime.image.slice(runtime.image.indexOf('@')))
      if (sandbox.persistent !== false || !pinned
        || sandbox.currentSession().vcpus !== 1 || sandbox.currentSession().memory !== 2048
        || !(policy==='deny-all' || policy?.mode==='deny-all')) throw new CaseError('infrastructure')
      await onCreated?.({name:sandbox.name,sessionId:sandbox.currentSession().sessionId,scope})
      control.throwIfAborted()
      pinSession(sandbox)
      stage='prepare'
      const user = await sandbox.createUser(USER,{signal:control})
      await user.mkDir(WORKSPACE,{signal:control})
      await user.writeFiles(Object.entries(execution.files).map(([path,content])=>({path:`${WORKSPACE}/${path}`,content,mode:0o600})),{signal:control})
      const root = sandbox.asUser('root')
      let logsSize=0
      async function command(argv, category) {
        stage=category==='compile_error'?'compile':'run'
        const cpuSeconds=runtime.language==='rust'?15:5
        // V8 reserves a large virtual address cage; physical RAM is capped by the 2GB microVM.
        const addressSpace=runtime.language==='javascript'?8589934592:1073741824
        // SDK contract: the sandbox itself kills a command after timeoutMs. A failed run that used the full RUN_MS hit a learner limit.
        const wall=Math.min(category==='runtime_error'?RUN_MS:Infinity,remaining,deadline-now()-CLEANUP_MS*2), started=now()
        const child = await user.runCommand({
          cmd:'/usr/bin/setpriv',args:['--no-new-privs','/usr/bin/prlimit',`--cpu=${cpuSeconds}:${cpuSeconds+1}`, `--as=${addressSpace}:${addressSpace}`,'--nproc=32:32','--nofile=64:64','--fsize=16777216:16777216','--core=0:0','--','/usr/bin/env','-i',...Object.entries(environment).map(([key,value])=>`${key}=${value}`),...argv],
          cwd:WORKSPACE,env:{},detached:true,timeoutMs:Math.max(1,Math.floor(wall)),signal:control,
        })
        // Consume incremental logs; never call stdout()/stderr()/output() which collect all output.
        const logs = child.logs({signal:control})
        const readLogs = (async()=>{for await(const log of logs){logsSize+=Buffer.byteLength(log.data);if(logsSize>LOG_LIMIT)throw new CaseError(category==='compile_error'?category:'output_limit')}})()
        try {
          const [finished] = await Promise.all([child.wait({signal:control}),readLogs])
          const expired=now()-started>=wall
          // 152 = 128+SIGXCPU, sent at the soft CPU limit; the hard limit one second later sends SIGKILL.
          if(finished.exitCode!==0)throw new CaseError(finished.exitCode===152 || expired && wall===RUN_MS?'time_limit':expired?'infrastructure':category)
        } finally { logs.close?.() }
      }
      if(execution.compile)await command(execution.compile,'compile_error')
      await command(execution.run,'runtime_error')
      // Kill all descendants before inspecting paths. no-new-privs prevents a UID escape via setuid/sudo.
      // A child forked during one pass can survive it. Only learner processes run under this UID.
      stage='kill'
      for(let pass=1;;pass++) {
        const killed = await root.runCommand('/usr/bin/pkill',['-KILL','-u',USER],{signal:control,timeoutMs:1000})
        if(![0,1].includes(killed.exitCode))throw new CaseError('infrastructure')
        const survivors = await root.runCommand('/usr/bin/pgrep',['-u',USER],{signal:control,timeoutMs:1000})
        if(survivors.exitCode===1)break
        if(survivors.exitCode!==0)throw new CaseError('infrastructure')
        if(pass===5)throw new CaseError('runtime_error')
      }
      stage='result'
      // The user cannot replace /home/rustml itself because /home is root-owned.
      const homePermission=await root.runCommand('/usr/bin/chmod',['0755','/home/rustml'],{signal:control,timeoutMs:1000})
      if(homePermission.exitCode!==0)throw new CaseError('infrastructure')
      let directory,stat
      try {
        directory=await sandbox.fs.lstat(WORKSPACE,{signal:control})
        if(!directory.isDirectory() || directory.isSymbolicLink())throw new CaseError('runtime_error')
        const directoryPermission=await root.runCommand('/usr/bin/chmod',['0755',WORKSPACE],{signal:control,timeoutMs:1000})
        if(directoryPermission.exitCode!==0)throw new CaseError('runtime_error')
        stat=await sandbox.fs.lstat(RESULT,{signal:control})
      } catch(error){if(error.code==='ENOENT')throw new CaseError('runtime_error');throw error}
      if(!stat.isFile() || stat.isSymbolicLink() || stat.nlink!==1)throw new CaseError('runtime_error')
      if(stat.size>RESULT_LIMIT)throw new CaseError('output_limit')
      // SDK HTTP reader runs as the agent; restore read permission after terminating every learner process.
      const permission = await root.runCommand('/usr/bin/chmod',['0644',RESULT],{signal:control,timeoutMs:1000})
      if(permission.exitCode!==0)throw new CaseError('runtime_error')
      /** @type {any} */
      const stream = await sandbox.readFile({path:RESULT},{signal:control})
      if(!stream)throw new CaseError('runtime_error')
      const chunks=[]; let bytes=0
      try { for await(const chunk of stream){const data=Buffer.from(chunk);bytes+=data.length;if(bytes>RESULT_LIMIT)throw new CaseError('output_limit');chunks.push(data)} }
      finally { stream.destroy?.() }
      try {result={raw:new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,bytes))}}
      catch {throw new CaseError('runtime_error')}
    } catch(error) {
      // Shared SDK/deadline abort does not prove learner CPU/OOM; never turn transport uncertainty into a failed grade.
      result={error:error instanceof CaseError?error.category:'infrastructure'}
      failure=error
    } finally {
      const finished=now()
      // Unknown POST outcome: lookup only the preallocated name owned by this case, never create/resume again.
      if(!sandbox && name){try {sandbox=await getSandbox({name,resume:false,signal:AbortSignal.timeout(CLEANUP_MS),fetch:nonRetryingMutations(fetchImpl,log)})}catch(error){log({event:'lookup_failed',sandbox:name,...cause(error)})}}
      if(sandbox){
        const clean=await remove(sandbox)
        if(clean){const owned=active.get(ownership(scope));owned?.delete(sandbox);if(owned && !owned.size)active.delete(ownership(scope))}
        else {if(result.error!=='infrastructure')stage='cleanup';result={error:'infrastructure'}}
      }
      // One line per case: a normal duration shows how close a failed one was to its limit.
      log({event:'case',attempt:scope?.attemptId,generation:scope?.leaseGeneration,language:runtime?.language,result:result.error??'done',
        ...(result.error==='infrastructure'?{stage,...cause(failure)}:{}),ms:finished-begun,cleanup_ms:now()-finished})
    }
    return result
  }
  return {executeCase,stopAttempt}
}
