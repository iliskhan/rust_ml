import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { buildBundle, buildBundles, exercises, runnerSpec } from '../grader/bundles.mjs'
import { buildExecution, rustCaseProgram } from '../grader/execution.mjs'
import { compareCase, finishResult } from '../grader/compare.mjs'
import { prepareManifests, runtimesByLanguage } from '../grader/publication.mjs'
import { runtimeKey } from '../grader/supervisor.mjs'
import { orderedArguments } from '../grader/parameters.mjs'

const message = (testCase, value) => JSON.stringify({ protocol: 1, case_id: testCase.id, value })
const exercise = exercises.find(item => item.id === 'unit.neuron.dot.guided') ?? exercises[0]

test('deployed API imports without the TypeScript catalog and fails closed without DB config', () => {
  const result = spawnSync(process.execPath, ['--no-experimental-strip-types', '--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    delete process.env.PRACTICE_API_DATABASE_URL;
    delete process.env.PRACTICE_WORKER_DATABASE_URL;
    const { default: api } = await import(${JSON.stringify(new URL('../api/practice-grade.js', import.meta.url).href)});
    await import(${JSON.stringify(new URL('../api/practice-reap.js', import.meta.url).href)});
    const { default: recovery } = await import(${JSON.stringify(new URL('../api/practice-recover.js', import.meta.url).href)});
    assert.equal((await recovery.fetch(new Request('https://backend.test/api/practice-recover'))).status, 503);
    const response = await api.fetch(new Request('https://rustml-grader.vercel.app/api/practice-grade', {
      headers: { Origin: 'https://iliskhan.github.io' }
    }));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://iliskhan.github.io');
    assert.deepEqual(await response.json(), { code: 'grading_unavailable' });
  `], { encoding: 'utf8', timeout: 15000 })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout).event, 'configuration_failed')
})

test('every file that the deployed API imports or reads is uploaded', () => {
  const ignored = readFileSync(new URL('../.vercelignore', import.meta.url), 'utf8').split(/\r?\n/).filter(Boolean)
    .map(line => new RegExp('(?:^|/)' + line.replaceAll('.', '\\.').replaceAll('*', '[^/]*') + '(?:/|$)'))
  const root = new URL('../', import.meta.url), files = new Set(['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'vercel.json',
    'api/practice-grade.js', 'api/practice-reap.js', 'api/practice-recover.js'])
  for (const file of files) if (/\.m?js$/.test(file)) for (const [, target] of readFileSync(new URL(file, root), 'utf8').matchAll(/(?:^import .*|new URL\()'(\.[^']+)'/gm))
    files.add(new URL(target, new URL(file, root)).href.slice(root.href.length))
  assert.ok(files.has('grader/vercel-provider.mjs') && files.has('grader/runtimes.json') && files.has('grader/supabase-ca.crt'))
  assert.deepEqual([...files].filter(file => ignored.some(pattern => pattern.test(file))), [])
})

test('runtime identity is pinned in the grading manifest digest', () => {
  const a = buildBundle(exercise, 'python', { runtimeDigest: 'sha256:' + 'a'.repeat(64) })
  const b = buildBundle(exercise, 'python', { runtimeDigest: 'sha256:' + 'b'.repeat(64) })
  assert.notEqual(a.bundle_sha256, b.bundle_sha256)
  assert.equal(a.runner_spec.runtime_digest, 'sha256:' + 'a'.repeat(64))
  assert.throws(() => buildBundle(exercise, 'python', { runtimeDigest: 'latest' }), /invalid_runtime_digest/)
  const snapshot = id => buildBundle(exercise, 'rust', { runtimeDigest: 'sha256:' + 'a'.repeat(64), snapshotId: id, toolchainSha256: 'c'.repeat(64) })
  assert.notEqual(snapshot('snp_first').bundle_sha256, snapshot('snp_second').bundle_sha256)
  assert.throws(() => buildBundle(exercise, 'rust', { snapshotId: 'snp_first' }), /invalid_snapshot_identity/)
})

test('publication refuses missing or changed published contracts', () => {
  const runtimes = Object.fromEntries(['python', 'javascript', 'rust'].map(language => [language, { digest: 'sha256:' + 'a'.repeat(64) }]))
  const rows = exercises.flatMap((item, index) => ['python', 'javascript', 'rust'].map((language, languageIndex) => ({
    id: `00000000-0000-4000-8000-${String(index * 3 + languageIndex).padStart(12, '0')}`, exercise_key: item.id, language,
    starter_code: item.starter[language], entrypoint: runnerSpec(item, language).entrypoint,
    public_tests: item.fixtures.map(f => ({ input: JSON.parse(f.input), output: JSON.parse(f.output) })),
    objective: item.title, prompt_markdown: `${item.prompt}\n\n${item.formula}`,
  })))
  assert.equal(prepareManifests(rows, runtimes).length, 1236)
  assert.throws(() => prepareManifests(rows.slice(1), runtimes), /incomplete_catalog/)
  assert.throws(() => prepareManifests([...rows, rows[0]], runtimes), /catalog_identity_mismatch/)
  for (const change of [{ starter_code: 'changed' }, { entrypoint: 'other' }, { public_tests: [] }, { objective: 'changed' }, { prompt_markdown: 'changed' }]) {
    assert.throws(() => prepareManifests([{ ...rows[0], ...change }, ...rows.slice(1)], runtimes), /published_contract_mismatch/)
  }
  assert.throws(() => prepareManifests(rows, {}), /missing_runtime/)
  // The committed allowlist converts to publication pins that the supervisor finds again.
  const allowlist = JSON.parse(readFileSync(new URL('../grader/runtimes.json', import.meta.url), 'utf8'))
  const published = prepareManifests(rows, runtimesByLanguage(allowlist), 2)
  assert.equal(published.length, 1236)
  for (const { runner_spec: spec } of published) assert.ok(allowlist[runtimeKey(spec.language, spec.runtime_digest, spec.snapshot_id, spec.toolchain_sha256)])
  assert.throws(() => runtimesByLanguage({ ...allowlist, other: Object.values(allowlist)[0] }), /ambiguous_runtime/)
})

test('every authored exercise/language has a supported execution contract and public bundle', () => {
  const bundles = buildBundles()
  assert.equal(bundles.length, exercises.length * 3)
  assert.equal(exercises.length, 412)
  for (const item of exercises) for (const language of ['python', 'javascript', 'rust']) {
    const bundle = buildBundle(item, language)
    assert.ok(bundle.expected_tests > 0)
    for (const current of bundle.grading_tests) {
      const execution = buildExecution(item.starter[language], bundle.runner_spec, current)
      assert.equal(current.visibility, 'public')
      assert.ok(execution.files[execution.result_file] === undefined)
      assert.ok(execution.run.length)
      assert.ok(!JSON.stringify(execution).includes('"expected"'))
    }
  }
})

test('all input signatures survive JSONB object reordering, including JavaScript aliases', () => {
  const reordered = value => value === null || typeof value !== 'object' ? value : Array.isArray(value) ? value.map(reordered) :
    Object.fromEntries(Object.keys(value).sort((a, b) => a.length - b.length || a.localeCompare(b)).map(key => [key, reordered(value[key])]))
  for (const item of exercises) for (const language of ['python', 'javascript', 'rust']) {
    const bundle = buildBundle(item, language)
    for (const current of bundle.grading_tests) {
      const after = reordered(current)
      assert.deepEqual(orderedArguments(bundle.runner_spec, after.input), Object.values(current.input), item.id + '/' + language)
      assert.deepEqual(buildExecution(item.starter[language], bundle.runner_spec, after), buildExecution(item.starter[language], bundle.runner_spec, current))
    }
  }
  const bundle = buildBundle(exercise, 'javascript'), current = bundle.grading_tests[0]
  assert.throws(() => buildExecution('', bundle.runner_spec, { ...current, input: { ...current.input, extra: 1 } }), /input_signature_mismatch/)
  assert.throws(() => buildExecution('', { ...bundle.runner_spec, parameters: undefined }, current), /input_signature_mismatch/)
})

test('architecture grading accepts the precision promised by its authored contract', () => {
  const item = exercises.find(item => item.id === 'unit.architecture.bptt.transfer-a')
  for (const language of ['python', 'javascript', 'rust']) {
    const bundle = buildBundle(item, language), current = bundle.grading_tests[0]
    assert.deepEqual({ atol: bundle.runner_spec.atol, rtol: bundle.runner_spec.rtol }, item.tolerance)
    assert.equal(compareCase(message(current, [0.287874074, -0.446370104]), current, bundle.runner_spec).passed, true)
    assert.equal(compareCase(message(current, [0.2878, -0.4464]), current, bundle.runner_spec).passed, false)
  }
})

test('finite-difference topics are graded with the tolerance that their contract promises', () => {
  const items = exercises.filter(item => ['concept.slope', 'concept.limit', 'concept.partial-derivative'].includes(item.topicId))
  assert.equal(items.length, 9)
  for (const item of items) for (const language of ['python', 'javascript', 'rust']) {
    const { atol, rtol } = runnerSpec(item, language)
    assert.deepEqual({ atol, rtol }, { atol: 1e-7, rtol: 1e-6 }, item.id)
  }
})

test('a bundle grades published and extra examples, and never more than the supervisor accepts', () => {
  const extraFixtures = [exercise.fixtures[0]], tooMany = Array(4).fill(exercise.fixtures[0])
  assert.equal(buildBundle({ ...exercise, extraFixtures }, 'javascript').grading_tests.length, exercise.fixtures.length + 1)
  assert.throws(() => buildBundle({ ...exercise, extraFixtures: tooMany }, 'javascript'), /grading_case_limit/)
})

test('Rust inputs of any finite size become valid f64 literals', () => {
  const spec = { entrypoint: 'f', parameters: [{ name: 'x', type: '&[f64]' }] }
  const call = rustCaseProgram('', spec, { input: { x: [1e21, -1e21, 1e300, 5, -5, 0.1, 1e-7, -0] } }).expression
  assert.equal(call, 'solution::f(&[1e+21f64,-1e+21f64,1e+300f64,5.0f64,-5.0f64,0.1f64,1e-7f64,-0.0f64])')
})

test('trusted comparison rejects wrong values, shape, NaN, fake verdict, duplicate keys and oversized/deep output', () => {
  const bundle = buildBundle(exercise, 'javascript'), current = bundle.grading_tests[0], spec = bundle.runner_spec
  assert.equal(compareCase(message(current, current.expected), current, spec).passed, true)
  for (const raw of [message(current, null), message(current, {}), 'null', '[]', '{"passed":true}',
    JSON.stringify({ protocol: 1, case_id: 'wrong', value: current.expected }),
    `{"protocol":1,"case_id":${JSON.stringify(current.id)},"value":0,"value":${JSON.stringify(current.expected)}}`,
    '{"protocol":1,"case_id":"public-0","value":NaN}',
    message(current, Array.from({ length: 17000 }, () => 0)),
    message(current, Array.from({ length: 20 }).reduce(value => [value], 0)),
    ' '.repeat(65537)]) assert.equal(compareCase(raw, current, spec).passed, false, raw.slice(0, 100))
  assert.equal(compareCase(message(current, Infinity), current, spec).passed, false)
  assert.throws(() => runnerSpec(exercise, 'shell'), /unsupported_language/)
  assert.throws(() => buildExecution('x'.repeat(65537), spec, current), /source_limit/)
})

test('learner errors cannot claim infrastructure; trusted transport determines resource failures', () => {
  const bundle = buildBundle(exercise, 'javascript'), current = bundle.grading_tests[0]
  const run = error => finishResult(bundle, bundle.grading_tests.map(() => ({ error })))
  assert.equal(run('infrastructure').outcome, 'infrastructure')
  for (const error of ['compile_error', 'runtime_error', 'time_limit', 'memory_limit', 'output_limit']) {
    assert.equal(run(error).outcome, 'fail'); assert.equal(run(error).error, error)
  }
  assert.equal(compareCase(JSON.stringify({ protocol: 1, case_id: current.id, error: 'infrastructure' }), current, bundle.runner_spec).error, 'runtime_error')
  assert.throws(() => finishResult({ ...bundle, bundle_sha256: '0'.repeat(64) }, []), /bundle_digest_mismatch/)
})

function runPackage(item, language, source) {
  const bundle = buildBundle(item, language), current = bundle.grading_tests[0]
  const execution = buildExecution(source, bundle.runner_spec, current)
  const dir = mkdtempSync(join(tmpdir(), 'rustml-author-adapter-'))
  try {
    for (const [name, value] of Object.entries(execution.files)) writeFileSync(join(dir, name), value)
    let argv = language === 'javascript' ? [process.execPath, ...execution.run.slice(1)] :
      [process.env.PRACTICE_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ...execution.run.slice(1)]
    if (language === 'javascript') {
      const compile = spawnSync(process.execPath, execution.compile.slice(1), { cwd: dir, encoding: 'utf8', timeout: 15000, maxBuffer: 65536 })
      if (compile.error) throw compile.error
      if (compile.status !== 0) return { passed: false, error: 'compile_error' }
    }
    if (language === 'rust') {
      const binary = join(dir, process.platform === 'win32' ? 'solution.exe' : 'solution')
      const compile = spawnSync(process.env.PRACTICE_RUSTC || 'rustc', [...execution.compile.slice(1, -1), binary], { cwd: dir, encoding: 'utf8', timeout: 60000, maxBuffer: 65536 })
      if (compile.error) throw compile.error
      if (compile.status !== 0) return { passed: false, error: 'compile_error' }
      argv = [binary]
    }
    const result = spawnSync(argv[0], argv.slice(1), { cwd: dir, encoding: 'utf8', timeout: 15000, maxBuffer: 65536 })
    assert.equal(result.status, 0, result.stderr || result.error?.message)
    return compareCase(readFileSync(join(dir, execution.result_file), 'utf8'), current, bundle.runner_spec)
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

test('actual JavaScript adapter: authored reference passes, controlled wrong/syntax/throw solutions fail', () => {
  const spec = runnerSpec(exercise, 'javascript')
  assert.equal(runPackage(exercise, 'javascript', exercise.solution.javascript).passed, true)
  assert.equal(runPackage(exercise, 'javascript', `function ${spec.entrypoint}(){return null}`).passed, false)
  assert.deepEqual(runPackage(exercise, 'javascript', `function ${spec.entrypoint}(){}`), { passed: false, error: null })
  assert.equal(runPackage(exercise, 'javascript', `function ${spec.entrypoint}(`).error, 'compile_error')
  assert.equal(runPackage(exercise, 'javascript', `function ${spec.entrypoint}(){throw Error('controlled')}`).error, 'runtime_error')
  assert.equal(runPackage(exercise, 'javascript', `function ${spec.entrypoint}(){throw new SyntaxError('controlled')}`).error, 'runtime_error')
})

test('actual JavaScript adapter: the learner may export the solution in either module style', () => {
  const { entrypoint } = runnerSpec(exercise, 'javascript'), source = exercise.solution.javascript
  assert.ok(source.startsWith('function '))
  for (const exported of ['export ' + source, 'export default ' + source, `${source}\nexport { ${entrypoint} }`,
    `${source}\nmodule.exports = { ${entrypoint} }`, `${source}\nexports.${entrypoint} = ${entrypoint}`,
    `${source}\nif (typeof module !== 'undefined' && require.main === module) throw Error('demo')`,
    `${source}\nif (typeof exports !== 'undefined') require('node:assert').ok(true)`])
    assert.deepEqual(runPackage(exercise, 'javascript', exported), { passed: true, error: null }, exported)
  assert.equal(runPackage(exercise, 'javascript', 'module.exports = { other() {} }').error, 'compile_error')
})

test('all public fixtures: authored JavaScript references match trusted comparator', () => {
  const cases = exercises.flatMap(item => buildBundle(item, 'javascript').grading_tests.map((_, index) => ({ item, index })))
  const program = 'const values=[];\n' + cases.map(({ item, index }) => {
    const bundle = buildBundle(item, 'javascript'), current = bundle.grading_tests[index]
    return `{${item.solution.javascript}\nvalues.push(${bundle.runner_spec.entrypoint}(...${JSON.stringify(orderedArguments(bundle.runner_spec, current.input))}));}`
  }).join('\n') + '\nprocess.stdout.write(JSON.stringify(values));'
  const dir = mkdtempSync(join(tmpdir(), 'rustml-author-grader-js-'))
  try {
    const file = join(dir, 'references.mjs'); writeFileSync(file, program)
    const result = spawnSync(process.execPath, [file], { encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024 })
    assert.equal(result.status, 0, result.stderr)
    const values = JSON.parse(result.stdout)
    assert.equal(values.length, cases.length)
    cases.forEach(({ item, index }, n) => {
      const bundle = buildBundle(item, 'javascript'), current = bundle.grading_tests[index]
      assert.equal(compareCase(message(current, values[n]), current, bundle.runner_spec).passed, true, item.id + '/' + index)
    })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('Python and Rust authored adapters (opt-in local toolchains)', { skip: process.env.PRACTICE_VERIFY_ALL_LANGUAGES !== '1' && process.env.PRACTICE_GRADER_ALL_LANGUAGES !== '1' }, () => {
  // Only fixed imported author code runs on the host. No draft/external source is accepted.
  assert.equal(runPackage(exercise, 'python', exercise.solution.python).passed, true)
  const pySpec = runnerSpec(exercise, 'python')
  assert.equal(runPackage(exercise, 'python', `def ${pySpec.entrypoint}(:`).error, 'compile_error')
  assert.equal(runPackage(exercise, 'python', `def ${pySpec.entrypoint}(*args):\n    raise SyntaxError('controlled')`).error, 'runtime_error')
  assert.equal(runPackage(exercise, 'rust', exercise.solution.rust).passed, true)
  const rsSpec = runnerSpec(exercise, 'rust')
  assert.equal(runPackage(exercise, 'rust', `pub fn ${rsSpec.entrypoint}()->u32{0}`).error, 'compile_error')
  const structured = exercises.find(item => item.starter.rust.includes('pub struct GraphResult'))
  assert.ok(structured)
  assert.equal(runPackage(structured, 'rust', structured.solution.rust).passed, true)
  const cases = exercises.flatMap(item => buildBundle(item, 'python').grading_tests.map((_, index) => ({ item, index })))
  const dir = mkdtempSync(join(tmpdir(), 'rustml-author-grader-all-'))
  try {
    const py = join(dir, 'references.py')
    writeFileSync(py, 'import json\nvalues=[]\n' + cases.map(({ item, index }) => {
      const bundle = buildBundle(item, 'python'), current = bundle.grading_tests[index]
      return `scope={}\nexec(${JSON.stringify(item.solution.python)},scope)\nvalues.append(scope['${bundle.runner_spec.entrypoint}'](*json.loads(${JSON.stringify(JSON.stringify(orderedArguments(bundle.runner_spec, current.input)))})))`
    }).join('\n') + '\nprint(json.dumps(values,allow_nan=False))\n')
    const result = spawnSync(process.env.PRACTICE_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), ['-X', 'utf8', py], { encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024 })
    assert.equal(result.status, 0, result.stderr || result.error?.message)
    const pyValues = JSON.parse(result.stdout)
    const modules = exercises.map((item, index) => rustCaseProgram(item.solution.rust, runnerSpec(item, 'rust'), buildBundle(item, 'rust').grading_tests[0], 'author_' + index))
    const rs = join(dir, 'references.rs'), binary = join(dir, process.platform === 'win32' ? 'references.exe' : 'references')
    const expressions = cases.map(({ item, index }) => rustCaseProgram('', runnerSpec(item, 'rust'), buildBundle(item, 'rust').grading_tests[index], 'author_' + exercises.indexOf(item)).expression)
    writeFileSync(rs, modules[0].serialization + modules.map(program => program.module).join('\n') + '\nfn main(){\n' + expressions.map(expression => `println!("{}",${expression}.unwrap().json());`).join('\n') + '\n}')
    const compile = spawnSync(process.env.PRACTICE_RUSTC || 'rustc', ['--edition=2021', rs, '-o', binary], { encoding: 'utf8', timeout: 60000, maxBuffer: 16 * 1024 * 1024 })
    assert.equal(compile.status, 0, compile.stderr || compile.error?.message)
    const rust = spawnSync(binary, [], { encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024 })
    assert.equal(rust.status, 0, rust.stderr || rust.error?.message)
    const rustValues = rust.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line))
    assert.equal(pyValues.length, cases.length); assert.equal(rustValues.length, cases.length)
    cases.forEach(({ item, index }, n) => {
      const bundle = buildBundle(item, 'rust'), current = bundle.grading_tests[index]
      assert.equal(compareCase(message(current, pyValues[n]), current, bundle.runner_spec).passed, true, 'Python ' + item.id)
      assert.equal(compareCase(message(current, rustValues[n]), current, bundle.runner_spec).passed, true, 'Rust ' + item.id)
    })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
