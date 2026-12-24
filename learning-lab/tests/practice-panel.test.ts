import test, { after, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer, type ViteDevServer } from 'vite'
import { gradedFixtures, originalExercise, practiceRelease, practiceTopics, type PracticeExercise } from '../src/practice/all-catalog.ts'
import { optionOrder } from '../src/optionOrder.ts'
import { LocalPracticeStore, type PracticeScope } from '../src/practice/local-progress.ts'

// The project has no DOM library, so this file drives the real component with the few hooks it uses.
const hooks = `
let instance, index
const cell = init => { const cells = instance.cells; if (index === cells.length) cells.push(init()); return cells[index++] }
const changed = (a, b) => !a || !b || a.some((value, i) => !Object.is(value, b[i]))
export const createContext = value => ({ value })
export const useContext = context => context.value
export const useId = () => cell(() => 'id' + Math.random())
export const useRef = value => cell(() => ({ current: value }))
export const useState = initial => {
  const owner = instance
  const state = cell(() => { const state = { value: typeof initial === 'function' ? initial() : initial }; state.set = next => { state.value = typeof next === 'function' ? next(state.value) : next; owner.root.stale = true }; return state })
  return [state.value, state.set]
}
export const useMemo = (make, deps) => { const memo = cell(() => ({})); if (changed(memo.deps, deps)) { memo.value = make(); memo.deps = deps } return memo.value }
export const useEffect = (run, deps) => { const effect = cell(() => ({ effect: true })); effect.due = changed(effect.deps, deps); effect.deps = deps; effect.run = run }
export const useLayoutEffect = useEffect
export const useReducer = (reducer, value) => [value, () => {}]
export class Component {}
export const Fragment = 'fragment'
export const jsxDEV = (type, props, key) => ({ type, props, key })
export function mount(element) {
  const root = { instances: new Map(), stale: true, tree: null }
  const expand = (node, path) => {
    if (Array.isArray(node)) return node.map((child, i) => expand(child, path + '/' + (child?.key ?? i)))
    if (!node || typeof node !== 'object') return node
    if (typeof node.type !== 'function') return { type: node.type, props: { ...node.props, children: expand(node.props.children, path + '.') } }
    const id = path + node.type.name + ':' + node.key
    if (!root.instances.has(id)) root.instances.set(id, { cells: [], root })
    root.seen.add(id); instance = root.instances.get(id); index = 0
    return expand(node.type(node.props), id)
  }
  const clean = (item, all) => item.cells.filter(value => value.effect && (all || value.due)).forEach(value => value.cleanup?.())
  root.render = () => {
    while (root.stale) {
      root.stale = false; root.seen = new Set(); root.tree = expand(element, ''); root.first ??= root.tree
      for (const [id, item] of root.instances) if (!root.seen.has(id)) { clean(item, true); root.instances.delete(id) }
      for (const item of root.instances.values()) { clean(item); for (const value of item.cells) if (value.effect && value.due) { value.due = false; value.cleanup = value.run() } }
    }
  }
  root.unmount = () => { for (const item of root.instances.values()) clean(item, true); root.instances.clear() }
  root.render()
  return root
}
`
type Node = { type: string; props: Record<string, any> }
type Root = { first: unknown; tree: unknown; render(): void; unmount(): void }
let server: ViteDevServer, mount: (element: unknown) => Root, Panel: { name: string }
let values: Map<string, string>, full = false, lock = Promise.resolve()
const page = globalThis as unknown as Record<string, unknown>, originals = new Map<string, PropertyDescriptor | undefined>()
const define = (name: string, value: unknown) => { originals.set(name, Object.getOwnPropertyDescriptor(page, name)); Object.defineProperty(page, name, { value, configurable: true, writable: true }) }
const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { if (full) throw new Error('quota'); values.set(key, value) } }
const store = () => new LocalPracticeStore(storage, async (_name, action) => action())

before(async () => {
  define('window', Object.assign(new EventTarget(), { localStorage: storage, location: { hash: '' } }))
  define('navigator', { locks: { request: async (_name: string, action: () => unknown) => { await lock; return action() } } })
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false },
    ssr: { noExternal: ['react'] },
    plugins: [{ name: 'test-hooks', enforce: 'pre', resolveId: id => id === 'react' || id === 'react/jsx-dev-runtime' ? '\0test-hooks' : undefined, load: id => id === '\0test-hooks' ? hooks : undefined }],
  })
  mount = (await server.ssrLoadModule('react')).mount
  Panel = (await server.ssrLoadModule('/src/practice/PracticePanel.tsx')).PracticePanel
})
after(async () => { await server.close(); for (const [name, descriptor] of originals) descriptor ? Object.defineProperty(page, name, descriptor) : delete page[name] })

const affine = practiceTopics.find(topic => topic.id === 'unit.neuron.affine')!
let exerciseIndex = 0
beforeEach(() => { values = new Map(); full = false; lock = Promise.resolve() })
/** Each test takes another exercise, because unsaved text lives as long as the loaded module. */
const nextScope = (): PracticeScope => {
  const index = exerciseIndex++, count = affine.exercises.length
  return { releaseId: practiceRelease, exerciseId: affine.exercises[index % count].id, language: (['python', 'javascript'] as const)[Math.floor(index / count)] }
}
const settle = async (...roots: Root[]) => { for (let i = 0; i < 5; i++) { await new Promise(resolve => setImmediate(resolve)); for (const root of roots) root.render() } }
function open(props: object) { return mount({ type: Panel, key: null, props }) }
const openScope = (scope: PracticeScope, props: object = {}) => open({ lessonId: 'neuron', topicId: affine.id, initialSelection: { topicId: affine.id, scope }, ...props })
function all(root: Root, match: (node: Node) => boolean): Node[] {
  const found: Node[] = []
  const visit = (node: any) => { if (Array.isArray(node)) node.forEach(visit); else if (node?.props) { if (match(node)) found.push(node); visit(node.props.children) } }
  visit(root.tree)
  return found
}
const text = (node: any): string => Array.isArray(node) ? node.map(text).join('') : node?.props ? text(node.props.children) : node == null || typeof node === 'boolean' ? '' : String(node)
const button = (root: Root, name: string) => all(root, node => node.type === 'button' && text(node).startsWith(name))[0]
const editor = (root: Root) => all(root, node => node.type === 'textarea' && !node.props.readOnly)[0]
const type = (root: Root, value: string) => { editor(root).props.onChange({ target: { value } }); root.render() }
const status = (root: Root) => text(all(root, node => node.props.role === 'status' && node.props.className === 'practice-save')[0])

test('all open editors of one exercise hold one text, and unsaved text survives closing them', async () => {
  const scope = nextScope()
  const lesson = openScope(scope), workspace = openScope(scope)
  type(lesson, 'first'); type(lesson, 'first version')
  await settle(lesson, workspace)
  assert.equal(editor(workspace).props.value, 'first version', 'the other section shows the saved work')
  type(workspace, 'second version')
  await settle(lesson, workspace)
  assert.equal(status(workspace), '', 'its first edit is not a conflict')
  assert.equal(editor(lesson).props.value, 'second version')
  assert.equal(store().read(scope).draft!.revision, 3)

  full = true
  type(workspace, 'unsaved')
  await settle(lesson, workspace)
  workspace.unmount()
  assert.equal(editor(lesson).props.value, 'unsaved', 'the section that stays open shows it, so the next key continues it')
  lesson.unmount()
  const reopened = openScope(scope)
  assert.equal(editor(reopened).props.value, 'unsaved', 'text without a saved copy survives closing every editor')
  assert.notEqual(status(reopened), '')
  full = false
  await store().saveDraft(scope, 'from another tab', 3)
  type(reopened, 'unsaved, continued')
  await settle(reopened)
  assert.equal(store().read(scope).draft!.code, 'from another tab', 'it does not silently replace a version it never saw')
  assert.match(text(reopened.tree), /Другая сохранённая версия · 4/)
  button(reopened, 'Сохранить мой объединённый код').props.onClick()
  await settle(reopened)
  assert.equal(store().read(scope).draft!.code, 'unsaved, continued')
  reopened.unmount()

  await store().saveDraft(scope, 'saved later', 5)
  const last = openScope(scope)
  assert.equal(editor(last).props.value, 'saved later', 'a closed editor leaves no outdated copy')
  assert.equal(status(last), '')
  last.unmount()
})

test('saving resumes by itself after a size or quota error, and typing stays silent', async () => {
  const scope = nextScope()
  let sent = 0
  const root = openScope(scope, { onGradeCode: async () => { sent++ } })
  type(root, 'x'.repeat(65537))
  await settle(root)
  assert.match(status(root), /превышает 64 КиБ/)
  button(root, 'Проверить код на сервере').props.onClick()
  await settle(root)
  assert.match(text(root.tree), /проверка не отправлена/)
  assert.equal(sent, 0, 'text that is not saved here is not graded')
  assert.match(text(root.tree), /Этот код ещё не сохранён на устройстве/)
  type(root, 'short')
  assert.ok(all(root, node => node.type === 'select').every(node => !node.props.disabled), 'a local save locks nothing')
  assert.ok(!button(root, 'Сохранить на устройстве').props.disabled)
  await settle(root)
  assert.equal(store().read(scope).draft!.code, 'short')
  assert.equal(status(root), '')
  assert.match(text(root.tree), /На этом устройстве сохранена версия 1\./)
  button(root, 'Сохранить на устройстве').props.onClick()
  await settle(root)
  assert.equal(status(root), 'Код сохранён на этом устройстве.')
  root.unmount()
})

test('text counts as saved only when the last queued save stored exactly this text', async () => {
  const scope = nextScope(), root = openScope(scope)
  const release = () => { let open!: () => void; lock = new Promise(resolve => { open = resolve }); return open }
  const first = release()
  type(root, 'mine'); type(root, 'mine+'); type(root, 'mine')
  await settle(root)
  // The first save stores «mine», then the other tab writes before the next queued save.
  const stored = values, set = stored.set.bind(stored)
  let writes = 0
  stored.set = (key, value) => { set(key, value); if (++writes === 2) { const other = JSON.parse(value); other.draft = { ...other.draft, code: 'other tab', revision: other.draft.revision + 1 }; set(key, JSON.stringify(other)) } return stored }
  first()
  await settle(root)
  assert.match(text(root.tree), /Другая сохранённая версия/)
  root.unmount()
  const reopened = openScope(scope)
  assert.equal(editor(reopened).props.value, 'mine')
  assert.match(text(reopened.tree), /Другая сохранённая версия/)
  reopened.unmount()
})

test('a message about the account never hides that the text is not saved here', async () => {
  let finish!: (message: string) => void
  const root = openScope(nextScope(), { onSaveCloudDraft: () => new Promise(resolve => { finish = resolve }) })
  type(root, 'saved'); await settle(root)
  button(root, 'Сохранить на устройстве').props.onClick(); await settle(root)
  assert.equal(status(root), 'Код сохранён на этом устройстве.')
  full = true
  type(root, 'saved and more')
  assert.equal(status(root), '', 'an old success does not describe new text')
  await settle(root)
  button(root, 'Сохранить в аккаунте').props.onClick(); root.render()
  type(root, 'saved and much more'); await settle(root)
  finish('Версия 1.'); await settle(root)
  assert.match(status(root), /^(?!Версия).+ Версия 1\.$/)
  assert.doesNotMatch(status(root), /только на этом устройстве/)
  full = false
  type(root, 'saved and much more!'); await settle(root)
  assert.equal(status(root), '')
  root.unmount()
})

test('the result of a pending submission is fetched even when newer text is not saved', async () => {
  const scope = nextScope()
  full = true
  const first = openScope(scope)
  type(first, 'unsaved'); await settle(first); first.unmount()
  let asked = 0
  const root = openScope(scope, { hasPendingGrade: () => true, onGradeCode: async () => { asked++ } })
  await settle(root)
  assert.equal(asked, 1)
  root.unmount()
})

test('a cloud save says when newer edits are not part of it', async () => {
  let finish!: (message: string) => void
  const root = openScope(nextScope(), { onSaveCloudDraft: () => new Promise(resolve => { finish = resolve }) })
  type(root, 'sent')
  await settle(root)
  button(root, 'Сохранить в аккаунте').props.onClick()
  root.render()
  type(root, 'sent, and more')
  await settle(root)
  assert.ok(button(root, 'Сохранить в аккаунте').props.disabled, 'the local save does not end the cloud request')
  finish('Версия 1.')
  await settle(root)
  assert.equal(status(root), 'Версия 1. Последние правки пока только на этом устройстве.')
  root.unmount()
})

test('only the requested exercise takes focus, a later choice in a list does not', async () => {
  const props = { lessonId: 'neuron', topicId: affine.id, initialSelection: { topicId: affine.id, scope: { releaseId: practiceRelease, exerciseId: affine.exercises[0].id, language: 'rust' } } }
  const root = open(props)
  assert.equal(editor({ ...root, tree: root.first }).props.autoFocus, true, 'autofocus acts on the first render')
  const exercises = all(root, node => node.type === 'select')[1]
  exercises.props.onChange({ target: { value: affine.exercises[1].id } }); root.render()
  assert.equal(all(root, node => node.type === 'select')[1].props.value, affine.exercises[1].id)
  assert.equal(editor(root).props.autoFocus, false)
  root.unmount()
})

test('one checked answer is one record, and opened help keeps its button in the focus order', async () => {
  const scope: PracticeScope = { releaseId: practiceRelease, exerciseId: 'unit.neuron.dense.guided', language: 'python' }
  const root = open({ lessonId: 'neuron', topicId: 'unit.neuron.dense' })
  const radios = () => all(root, node => node.type === 'input')
  radios()[0].props.onChange(); root.render()
  for (let i = 0; i < 3; i++) { button(root, 'Проверить понимание').props.onClick(); await settle(root) }
  assert.equal(store().read(scope).history.length, 1)
  radios()[1].props.onChange(); root.render()
  button(root, 'Проверить понимание').props.onClick(); await settle(root)
  const order = optionOrder(practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === scope.exerciseId)!.quiz.options)
  assert.deepEqual(store().read(scope).history.map(entry => entry.answer), order.slice(0, 2), 'the record keeps the original option index')

  assert.ok(button(root, 'Подсказка 2').props.disabled)
  button(root, 'Подсказка 1').props.onClick(); await settle(root)
  assert.equal(button(root, 'Подсказка 1').props['aria-disabled'], true)
  assert.ok(!button(root, 'Подсказка 1').props.disabled && !button(root, 'Подсказка 2').props.disabled)
  assert.match(text(root.tree), /Подсказка 1: текст открыт ниже кнопки\./)
  full = true
  button(root, 'Открыть полное решение').props.onClick(); await settle(root)
  assert.match(text(root.tree), /Помощь не открыта/)
  assert.equal(all(root, node => node.type === 'textarea').length, 1, 'no solution without a stored record')
  full = false
  button(root, 'Открыть полное решение').props.onClick(); await settle(root)
  assert.equal(all(root, node => node.type === 'textarea').length, 2)
  root.unmount()
  const transfer = open({ lessonId: 'neuron', topicId: 'unit.neuron.dense', initialSelection: { topicId: 'unit.neuron.dense', scope: { ...scope, exerciseId: 'unit.neuron.dense.transfer-a' } } })
  assert.match(text(transfer.tree), /Такое же решение уже открывали в другом задании/)
  assert.ok(!button(transfer, 'Открыть полное решение').props['aria-disabled'], 'only its own record opens the solution here')
  transfer.unmount()
})

test('the statement shows every graded example, the original contract and only hints that add something', () => {
  const show = (match: (exercise: PracticeExercise, original?: PracticeExercise) => boolean) => {
    const topic = practiceTopics.find(topic => topic.exercises.some(exercise => match(exercise, originalExercise(topic, exercise))))!
    const exercise = topic.exercises.find(exercise => match(exercise, originalExercise(topic, exercise)))!
    const root = open({ lessonId: topic.lessonId, topicId: topic.id, initialSelection: { topicId: topic.id, scope: { releaseId: practiceRelease, exerciseId: exercise.id, language: 'python' } } })
    root.unmount()
    return { root, topic, exercise }
  }
  const extra = show(exercise => Boolean(exercise.extraFixtures))
  const cells = all(extra.root, node => node.type === 'td' && text(node).includes('дополнительный пример'))
  assert.equal(cells.length, extra.exercise.extraFixtures!.length)
  for (const fixture of gradedFixtures(extra.exercise)) assert.ok(all(extra.root, node => node.type === 'code').some(node => text(node) === fixture.input), fixture.input)

  const transfer = show((_exercise, original) => Boolean(original))
  assert.ok(text(transfer.root.tree).includes(originalExercise(transfer.topic, transfer.exercise)!.formula))
  assert.ok(!text(show(exercise => exercise.id === 'unit.gnn.depth.transfer-a').root.tree).includes('Исходное условие'))

  const repeated = show(exercise => exercise.hints.includes(exercise.formula))
  assert.equal(all(repeated.root, node => node.type === 'button' && text(node).startsWith('Подсказка')).length, repeated.exercise.hints.length - 1)
})

test('a concept dialog has no link to itself, while the practice page keeps the link', () => {
  const link = 'Разобрать основание'
  const dialog = open({ lessonId: 'math', topicId: 'concept.gradient' }), workspace = open({ lessonId: 'math' })
  assert.ok(!text(dialog.tree).includes(link))
  assert.ok(text(workspace.tree).includes(link))
  dialog.unmount(); workspace.unmount()
})
