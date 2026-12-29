import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createServer } from 'node:http'
import { createVercelProvider, nonRetryingMutations, pinSession } from '../grader/vercel-provider.mjs'
import { Sandbox } from '@vercel/sandbox'
import { buildExecution } from '../grader/execution.mjs'
import { cause } from '../grader/log.mjs'

const runtime={language:'javascript',image:'vercel/sandbox/universal@sha256:'+'a'.repeat(64),caseTimeoutMs:45000}
const scope={attemptId:'10000000-0000-4000-8000-000000000001',jobId:'20000000-0000-4000-8000-000000000001',leaseGeneration:1}
const execution=buildExecution('function solve(x){return x}',{language:'javascript',protocol:1,adapter:'rustml-public-values-v1',entrypoint:'solve',parameters:[{name:'x'}]},{id:'case1',input:{x:2}})
const raw='{"protocol":1,"case_id":"case1","value":2}'
function fixture(options={}) {
  const state={clock:0,creates:[],commands:[],stops:0,deletes:0,deleteOptions:[],reads:0,writes:[],root:[],stats:0,failCleanup:false,log:[]}
  const survivors=[...options.survivors??[1]]
  const user={async mkDir(path){assert.equal(path,'/home/rustml/work')},async writeFiles(files){state.writes=files},async runCommand(command){
    state.commands.push(command)
    const index=state.commands.length-1
    state.clock+=options.took?.[index]??0
    const logs=()=>Object.assign((async function*(){for(const data of options.logs?.[index]??[])yield {stream:'stdout',data}})(),{close(){}})
    return {logs,async wait({signal}){
      if(options.abort){await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('secret SDK context')),{once:true}))}
      return {exitCode:options.exit?.[index]??0}
    }}
  }}
  const readFile=async()=>{state.reads++;return Readable.from(options.resultChunks??[Buffer.from(raw)])}
  const sandbox={name:'mock-sandbox',persistent:false,image:runtime.image,
    currentSession(){return {vcpus:options.vcpus??1,memory:2048,networkPolicy:{mode:'deny-all'},sessionId:'mock-session',sourceSnapshotId:options.snapshotId,runCommand:user.runCommand,mkDir:user.mkDir,writeFiles:user.writeFiles,readFile,readFileToBuffer:()=>{throw Error('must not read whole file')}}},
    async createUser(name){assert.equal(name,'rustml');if(options.userError)throw Error('private provider token');return user},
    asUser(name){assert.equal(name,'root');return {async runCommand(command,args){assert.ok(['/usr/bin/pkill','/usr/bin/pgrep','/usr/bin/chmod'].includes(command));state.root.push(command)
      return {exitCode:command==='/usr/bin/pgrep'?survivors.length>1?survivors.shift():survivors[0]:command==='/usr/bin/pkill'?options.pkill??0:0}}}},
    fs:{async lstat(path){state.stats++;if(options.missing){const error=Error('missing');error.code='ENOENT';throw error}return {isDirectory:()=>!options.directorySymlink,isFile:()=>!options.notRegular,isSymbolicLink:()=>path.endsWith('/work')?!!options.directorySymlink:!!options.symlink,nlink:options.hardlink?2:1,size:options.size??Buffer.byteLength(raw)}}},
    readFile,
    async stop(){state.stops++;if(state.failCleanup)throw Error('stop failed')},async delete(params){state.deletes++;state.deleteOptions.push(params);if(state.failCleanup)throw Error('delete failed')},
  }
  const provider=createVercelProvider({log:line=>state.log.push(line),createSandbox:async params=>{state.creates.push(params);if(options.createDelay)await new Promise(resolve=>setTimeout(resolve,10));if(options.createError)throw Error('secret provision error');return sandbox},getSandbox:async()=>{if(options.recoverCreate)return sandbox;throw Error('not found')},...(options.took?{now:()=>state.clock}:{})})
  const run=(changes={})=>provider.executeCase({execution,runtime,scope,deadline:Date.now()+45000,...changes})
  return {state,provider,run,sandbox}
}

test('provider creates a pinned ephemeral 1CPU/2GB deny-all VM and only fixed unprivileged argv/files',async()=>{
  const f=fixture()
  assert.deepEqual(await f.run(),{raw})
  const created=f.state.creates[0]
  assert.equal(created.image,runtime.image);assert.equal(created.persistent,false);assert.equal(created.networkPolicy,'deny-all')
  assert.deepEqual(created.resources,{vcpus:1});assert.deepEqual(created.ports,[]);assert.deepEqual(created.env,{})
  assert.ok(created.timeout<=45000 && created.timeout<60000)
  assert.equal('source' in created,false);assert.equal('mounts' in created,false)
  assert.ok(f.state.writes.every(file=>file.path.startsWith('/home/rustml/work/') && file.mode===0o600))
  assert.equal(f.state.commands.length,2)
  for(const cmd of f.state.commands){assert.equal(cmd.cmd,'/usr/bin/setpriv');assert.equal(cmd.args[0],'--no-new-privs');assert.ok(cmd.args.includes('--nproc=32:32'));assert.ok(cmd.args.includes('--nofile=64:64'));assert.ok(cmd.args.includes('-i'));assert.equal(cmd.cwd,'/home/rustml/work');assert.equal(cmd.detached,true);assert.equal('sudo' in cmd,false)}
  assert.equal(f.state.stops,1);assert.equal(f.state.deletes,1)
})
test('unsafe image tags, client file paths/commands and exhausted deadlines fail before creating a VM',async()=>{
  for(const change of [{runtime:{...runtime,image:'vercel/sandbox/universal:latest'}},{runtime:{...runtime,caseTimeoutMs:60000}},{execution:{...execution,result_file:'../secret'}},{execution:{...execution,run:['bash','-c','bad']}},{execution:{...execution,files:{'../secret':'bad'}}},{deadline:Date.now()}]){
    const f=fixture();assert.deepEqual(await f.run(change),{error:'infrastructure'});assert.equal(f.state.creates.length,0)
  }
})
test('compile/run nonzero results use safe learner categories and always clean the VM',async()=>{
  for(const [exit,error] of [[[1,0],'compile_error'],[[0,1],'runtime_error']]){const f=fixture({exit});assert.deepEqual(await f.run(),{error});assert.equal(f.state.stops,1);assert.equal(f.state.deletes,1)}
})
test('proven learner limits are time_limit; a shorter allowance and a quick kill are not',async()=>{
  // [exit codes, duration of each command, deadline, expected result]; the clock starts at 0.
  for(const [exit,took,deadline,error] of [[[0,137],[500,10000],45000,'time_limit'],[[0,152],[500,5000],45000,'time_limit'],[[152,0],[5000,0],45000,'time_limit'],
    [[0,137],[500,4500],13000,'infrastructure'],[[137,0],[37000,0],45000,'infrastructure'],[[0,137],[500,900],45000,'runtime_error'],[[0,1],[500,100],45000,'runtime_error']]){
    const f=fixture({exit,took});assert.deepEqual(await f.run({deadline}),{error},JSON.stringify([exit,took,deadline]));assert.equal(f.state.stops,1)
  }
  const f=fixture({took:[500,9000]});assert.deepEqual(await f.run({deadline:45000}),{raw})
  assert.equal(f.state.commands[1].timeoutMs,10000);assert.ok(f.state.commands[0].timeoutMs>10000)
  assert.ok(f.state.commands.every(command=>command.args.includes('--cpu=5:6')))
})
test('Rust compiler warnings and long reports stay outside the 16 KB log limit in both pinned command lists',async()=>{
  const rust=buildExecution('pub fn solve(x:f64)->Result<f64,String>{Ok(x)}',{language:'rust',protocol:1,adapter:'rustml-public-values-v1',entrypoint:'solve',parameters:[{name:'x',type:'f64'}]},{id:'case1',input:{x:2}})
  const f=fixture();assert.deepEqual(await f.run({execution:rust,runtime:{...runtime,language:'rust'}}),{raw})
  assert.ok(['--error-format=short','-Awarnings'].every(flag=>f.state.commands[0].args.includes(flag)))
})
test('incremental combined stdout/stderr overflow stops without reading a result',async()=>{
  const f=fixture({logs:[[],['a'.repeat(8192),'b'.repeat(8193)]]})
  assert.deepEqual(await f.run(),{error:'output_limit'});assert.equal(f.state.reads,0);assert.equal(f.state.stops,1)
})
test('a compiler report above the log limit is a compile error and the solution does not start',async()=>{
  const f=fixture({logs:[['x'.repeat(16385)]]})
  assert.deepEqual(await f.run(),{error:'compile_error'});assert.equal(f.state.commands.length,1);assert.equal(f.state.stops,1)
})
test('processes that outlive repeated kills are a learner failure; a broken process check is infrastructure',async()=>{
  for(const [options,expected,kills] of [[{survivors:[0,0,1]},{raw},3],[{survivors:[0]},{error:'runtime_error'},5],[{survivors:[2]},{error:'infrastructure'},1],[{pkill:2},{error:'infrastructure'},1]]){
    const f=fixture(options);assert.deepEqual(await f.run(),expected,JSON.stringify(options))
    assert.equal(f.state.root.filter(command=>command==='/usr/bin/pkill').length,kills)
    assert.equal(f.state.reads,expected.raw?1:0);assert.equal(f.state.stops,1)
  }
})
test('result must be regular, not a symlink, and bounded before streaming starts',async()=>{
  for(const [options,error] of [[{symlink:true},'runtime_error'],[{directorySymlink:true},'runtime_error'],[{hardlink:true},'runtime_error'],[{missing:true},'runtime_error'],[{notRegular:true},'runtime_error'],[{size:65537},'output_limit']]){const f=fixture(options);assert.deepEqual(await f.run(),{error});assert.equal(f.state.reads,0);assert.equal(f.state.deletes,1)}
})
test('result streaming independently enforces 64KiB without whole-file SDK reads',async()=>{
  const f=fixture({size:1,resultChunks:[Buffer.alloc(32768),Buffer.alloc(32769)]})
  assert.deepEqual(await f.run(),{error:'output_limit'});assert.equal(f.state.reads,1);assert.equal(f.state.stops,1)
})
test('invalid UTF-8 is a malformed learner result rather than silent replacement text',async()=>{
  const f=fixture({resultChunks:[Buffer.from([0xff])]})
  assert.deepEqual(await f.run(),{error:'runtime_error'});assert.equal(f.state.deletes,1)
})
test('external lease abort does not classify a learner failure and still cleans the VM',async()=>{
  const f=fixture({abort:true}),control=new AbortController()
  const pending=f.run({signal:control.signal});setTimeout(()=>control.abort(),10)
  assert.deepEqual(await pending,{error:'infrastructure'});assert.equal(f.state.stops,1);assert.equal(f.state.deletes,1)
})
test('provisioning/setup/metadata failures redact SDK context and retain honest infrastructure status',async()=>{
  for(const [stage,options] of Object.entries({create:{createError:true},prepare:{userError:true},policy:{vcpus:2}})){const f=fixture(options);assert.deepEqual(await f.run(),{error:'infrastructure'});const line=f.state.log.at(-1);assert.equal(line.event,'case');assert.equal(line.stage,stage);assert.equal(line.attempt,scope.attemptId);assert.doesNotMatch(JSON.stringify(f.state.log),/secret|private|token/);if(!options.createError){assert.equal(f.state.stops,1);assert.equal(f.state.deletes,1)}}
})
test('failed cleanup prevents success; stopAttempt retries only its own scope',async()=>{
  const f=fixture();f.state.failCleanup=true
  assert.deepEqual(await f.run(),{error:'infrastructure'})
  assert.deepEqual(f.state.log.map(line=>line.step??line.stage),['stop','delete','cleanup'])
  const both=fixture({userError:true});both.state.failCleanup=true;await both.run()
  assert.equal(both.state.log.at(-1).stage,'prepare')
  await f.provider.stopAttempt({...scope,leaseGeneration:2});assert.equal(f.state.stops,1)
  f.state.failCleanup=false;await f.provider.stopAttempt(scope)
  assert.equal(f.state.stops,2);assert.equal(f.state.deletes,2)
  await f.provider.stopAttempt(scope);assert.equal(f.state.stops,2)
})

test('fixed Session operations never invoke an auto-resuming Sandbox wrapper',async()=>{
  let original=0,direct=0
  const session=Object.fromEntries(['runCommand','mkDir','writeFiles','readFile','readFileToBuffer'].map(method=>[method,async()=>{direct++;throw Error('stopped original session')}]))
  const sandbox={currentSession:()=>session,...Object.fromEntries(Object.keys(session).map(method=>[method,async()=>{original++}]))}
  pinSession(sandbox)
  for(const method of Object.keys(session))await assert.rejects(sandbox[method](),/stopped original session/)
  assert.equal(original,0);assert.equal(direct,5)
})
test('actual installed SDK create performs one POST on network loss or 503, without automatic retries',async()=>{
  for(const failure of ['network','503']){
    let requests=0
    const fetch=nonRetryingMutations(async()=>{requests++;if(failure==='network')throw Error('response lost after acceptance');return new Response('{}',{status:503})})
    await assert.rejects(Sandbox.create({name:'mock-owned-create',image:runtime.image,persistent:false,networkPolicy:'deny-all',resources:{vcpus:1},token:'test-api-token',teamId:'test-team',projectId:'test-project',fetch}))
    assert.equal(requests,1)
  }
})
test('installed SDK sends one request through Node fetch over a real socket and returns the server status',async()=>{
  // The SDK brings its own undici; a mocked fetch would not notice a dispatcher that Node fetch cannot use.
  let requests=0
  const server=createServer((request,response)=>{requests++;request.resume();response.writeHead(404,{'content-type':'application/json'}).end('{"error":{"message":"mock"}}')})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try {
    await assert.rejects(Sandbox.create({name:'mock-owned-create',image:runtime.image,persistent:false,networkPolicy:'deny-all',token:'test-api-token',teamId:'test-team',projectId:'test-project',
      baseUrl:`http://127.0.0.1:${server.address().port}`,fetch:nonRetryingMutations()}),error=>error.response?.status===404)
    assert.equal(requests,1)
  } finally {server.closeAllConnections();server.close()}
})
test('unknown creation response is recovered only by owned name with resume disabled, then cleaned',async()=>{
  const f=fixture({createError:true,recoverCreate:true})
  assert.deepEqual(await f.run(),{error:'infrastructure'});assert.equal(f.state.creates.length,1);assert.equal(f.state.stops,1);assert.equal(f.state.deletes,1)
})
test('a late creation response after lease loss is cleaned before any learner execution',async()=>{
  const f=fixture({createDelay:true}),control=new AbortController()
  const pending=f.run({signal:control.signal});control.abort()
  assert.deepEqual(await pending,{error:'infrastructure'});assert.equal(f.state.commands.length,0);assert.equal(f.state.stops,1);assert.equal(f.state.deletes,1)
})

test('stalled result transport after successful execution remains infrastructure, not learner time-limit',async()=>{
  const f=fixture()
  const session=f.sandbox.currentSession()
  session.readFile=async (_file,{signal})=>Readable.from((async function*(){await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('transport stalled')),{once:true}));yield Buffer.from(raw)})())
  f.sandbox.currentSession=()=>session
  assert.deepEqual(await f.run({deadline:Date.now()+8100,runtime:{...runtime,caseTimeoutMs:100}}),{error:'infrastructure'})
  assert.equal(f.state.stops,1);assert.equal(f.state.deletes,1)
})
test('trusted prepared snapshot is mutually exclusive with image and verified against original Session',async()=>{
  const snapshotId='snp_trusted_rust_001'
  const f=fixture({snapshotId});f.sandbox.image=undefined
  assert.deepEqual(await f.run({runtime:{...runtime,snapshotId}}),{raw})
  assert.deepEqual(f.state.creates[0].source,{type:'snapshot',snapshotId})
  assert.equal('image' in f.state.creates[0],false)
  assert.equal(f.state.creates[0].persistent,false);assert.equal(f.state.stops,1);assert.equal(f.state.deletes,1)
  const mismatch=fixture({snapshotId:'snp_wrong'})
  assert.deepEqual(await mismatch.run({runtime:{...runtime,snapshotId}}),{error:'infrastructure'})
  assert.equal(mismatch.state.commands.length,0);assert.equal(mismatch.state.deletes,1)
})

test('normal, recovered unknown-create and retried cleanup always preserve pinned source snapshots',async()=>{
  const snapshotId='snp_reusable_toolchain_001'
  for(const options of [{},{createError:true,recoverCreate:true},{retryCleanup:true}]){
    const f=fixture({snapshotId,...options})
    if(options.retryCleanup)f.state.failCleanup=true
    const result=await f.run({runtime:{...runtime,snapshotId}})
    assert.deepEqual(result,options.createError || options.retryCleanup?{error:'infrastructure'}:{raw})
    if(options.retryCleanup){f.state.failCleanup=false;await f.provider.stopAttempt(scope)}
    assert.ok(f.state.deleteOptions.length>0)
    assert.ok(f.state.deleteOptions.every(params=>params.deleteOrphanSnapshots===false))
    assert.equal(f.state.creates[0].persistent,false)
    assert.deepEqual(f.state.creates[0].source,{type:'snapshot',snapshotId})
  }
})

test('the log keeps the real status and network code that the SDK never sees',async()=>{
  const lines=[],url='https://api.vercel.com/v1/sandboxes?teamId=private-team',log=line=>lines.push(line)
  assert.equal((await nonRetryingMutations(async()=>new Response('secret body',{status:503}),log)(url,{method:'POST',body:'secret source'})).status,400)
  const lost=new TypeError('secret address',{cause:Object.assign(Error('secret address'),{code:'ECONNRESET'})})
  await assert.rejects(nonRetryingMutations(async()=>{throw lost},log)(url,{method:'DELETE'}),{name:'AbortError'})
  assert.deepEqual(JSON.parse(JSON.stringify(lines)),[
    {event:'provider_request_failed',method:'POST',path:'https://api.vercel.com/v1/sandboxes',status:503},
    {event:'provider_request_failed',method:'DELETE',path:'https://api.vercel.com/v1/sandboxes',cause:[{name:'TypeError'},{name:'Error',code:'ECONNRESET'}]}])
})
test('the log takes names, codes and own words from an error, never its text',()=>{
  const error=Object.assign(Error('password is hunter2'),{code:'secret value',response:{status:'401 secret'},cause:Object.assign(Error('stale_lease'),{code:'P0001'})})
  assert.deepEqual(JSON.parse(JSON.stringify(cause(error))),{cause:[{name:'Error'},{name:'Error',code:'P0001',reason:'stale_lease'}]})
  assert.deepEqual(cause(undefined),{});assert.deepEqual(cause('secret'),{})
  const loop=Error('x');loop.cause=loop;assert.equal(cause(loop).cause.length,3)
})
test('each step of a case is named in the log when it breaks',async()=>{
  const late=fixture();await late.run({deadline:Date.now()+3000});assert.equal(late.state.log.at(-1).stage,'deadline')
  const lost=(async function*(){throw Error('secret transport')})()
  for(const [stage,options] of Object.entries({compile:{abort:true},kill:{pkill:2},result:{resultChunks:lost}})){
    const f=fixture(options),control=new AbortController();if(options.abort)setTimeout(()=>control.abort(),10)
    assert.deepEqual(await f.run({signal:control.signal}),{error:'infrastructure'})
    assert.equal(f.state.log.at(-1).stage,stage)
  }
})
test('a finished case writes one line with its durations and no learner data',async()=>{
  const f=fixture();await f.run();assert.equal(f.state.log.length,1)
  const {ms,cleanup_ms,...line}=f.state.log[0];assert.ok(ms>=0&&cleanup_ms>=0)
  assert.deepEqual(line,{event:'case',attempt:scope.attemptId,generation:1,language:'javascript',result:'done'})
})
