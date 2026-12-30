import test, { after, before, beforeEach, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import { fileURLToPath } from 'node:url'
import { createServer, type ViteDevServer } from 'vite'
import { gradedFixtures, guessableQuiz, originalExercise, practiceRelease, practiceTopics, type PracticeExercise } from '../src/practice/all-catalog.ts'
import { optionOrder } from '../src/optionOrder.ts'
import { LocalPracticeStore, practiceStorageKey, type PracticeScope } from '../src/practice/local-progress.ts'
import { hideExamplesUntilQuiz, quizMistakes, quizNeedsExample } from '../src/practice/practice-overlays.ts'
import { readLearningProgress } from '../src/practice/progress/learning-progress.ts'

// The project has no DOM library, so this file drives the real component with the few hooks it uses.
const hooks = `
let instance, index
const cell = init => { const cells = instance.cells; if (index === cells.length) cells.push(init()); return cells[index++] }
const changed = (a, b) => !a || !b || a.some((value, i) => !Object.is(value, b[i]))
export const createContext = value => { const context = { value, Provider: props => { context.value = props.value; return props.children } }; return context }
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
export const lazy = () => 'lazy'
export const Suspense = 'suspense'
export const Fragment = 'fragment'
export const jsxDEV = (type, props, key) => ({ type, props, key })
export function mount(element) {
  const root = { instances: new Map(), stale: true, tree: null }
  const expand = (node, path) => {
    if (Array.isArray(node)) return node.map((child, i) => expand(child, path + '/' + (child?.key ?? i)))
    if (!node || typeof node !== 'object') return node
    // The only class components are error boundaries: without an error they show their children.
    // A host element that takes the focus while it mounts leaves its tag name; a test can put its own element into the ref later.
    if (typeof node.type === 'string' && node.props.ref && typeof node.props.ref === 'object') node.props.ref.current ??= { focus: () => { root.focused = node.type }, closest: () => null, getBoundingClientRect: () => ({ top: 0 }) }
    if (typeof node.type !== 'function' || node.type.prototype instanceof Component) return { type: node.type, props: { ...node.props, children: expand(node.props.children, path + '.') } }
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
type Root = { focused?: string; first: unknown; tree: unknown; render(): void; unmount(): void }
type Component = { name: string }
let server: ViteDevServer, mount: (element: unknown) => Root, Panel: Component, Progress: Component, Review: Component, Provider: Component, Account: Component, Section: Component, knownAnswers: (scope: PracticeScope, stored: { correct: boolean }[]) => boolean[]
let values: Map<string, string>, full = false, lock = Promise.resolve(), tick = () => {}, requests: string[] = [], links: { href: string; download: string }[] = [], address = ''
const page = globalThis as unknown as Record<string, unknown>, originals = new Map<string, PropertyDescriptor | undefined>()
const define = (name: string, value: unknown) => { originals.set(name, Object.getOwnPropertyDescriptor(page, name)); Object.defineProperty(page, name, { value, configurable: true, writable: true }) }
const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { if (full) throw new Error('quota'); values.set(key, value) }, removeItem: (key: string) => { values.delete(key) }, get length() { return values.size }, key: (index: number) => [...values.keys()][index] ?? null }
const network = { onLine: true, locks: { request: async (_name: string, action: () => unknown) => { await lock; return action() } } }
const focused = { code: 0 }, body = {}
const document = Object.assign(new EventTarget(), { visibilityState: 'visible', scrollingElement: { scrollTop: 0 }, body, activeElement: body as object, getElementById: () => ({ focus: () => { focused.code++ } }), createElement: () => { const link = { href: '', download: '', click: () => { links.push(link) } }; return link } })
const user = { id: 'user-a', email: 'a@example.com' }, auth = { access_token: 'access-a', refresh_token: 'refresh-a', expires_at: Date.now() / 1000 + 3600, user }
const cloudUrl = 'https://practice.supabase.co', sessionKey = `rustml-auth:${cloudUrl}`
const store = () => new LocalPracticeStore(storage, async (_name, action) => action())

before(async () => {
  define('window', Object.assign(new EventTarget(), {
    localStorage: storage, location: { hash: '', search: '', pathname: '/learning/', origin: 'https://rustml.example' }, history: { replaceState: (_state: unknown, _title: string, url: string) => { address = url } },
    setTimeout, clearTimeout, setInterval: (run: () => void) => { tick = run; return 0 }, clearInterval: () => {},
  }))
  define('document', document); define('location', window.location); define('localStorage', storage); define('navigator', network); define('HashChangeEvent', class extends Event {})
  define('practiceCloudUrl', cloudUrl)
  define('FormData', class extends Map<string, string> { constructor() { super([['email', 'a@example.com'], ['password', 'password-a']]) } })
  // Only Auth requests count here; the learning sync also asks for its catalogue.
  define('fetch', async (input: string) => {
    const { pathname, search } = new URL(input)
    if (!pathname.startsWith('/auth/')) return Response.json([])
    requests.push(pathname.slice('/auth/v1/'.length) + search)
    return Response.json(/\/(?:user|signup)$/.test(pathname) ? user : pathname.endsWith('/token') ? auth : {})
  })
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false },
    ssr: { noExternal: ['react'] },
    define: { 'import.meta.env.VITE_SUPABASE_URL': 'globalThis.practiceCloudUrl', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('sb_publishable_test') },
    plugins: [{ name: 'test-hooks', enforce: 'pre', resolveId: id => id === 'react' || id === 'react/jsx-dev-runtime' ? '\0test-hooks' : undefined, load: id => id === '\0test-hooks' ? hooks : undefined }],
  })
  mount = (await server.ssrLoadModule('react')).mount
  Panel = (await server.ssrLoadModule('/src/practice/PracticePanel.tsx')).PracticePanel;
  // The answers that storage refused live in the module that the panel loads.
  ({ knownAnswers } = await server.ssrLoadModule('/src/practice/progress/learning-progress.ts'))
  Progress = (await server.ssrLoadModule('/src/practice/progress/PracticeProgress.tsx')).PracticeProgress
  Review = (await server.ssrLoadModule('/src/practice/progress/PracticeReview.tsx')).PracticeReview;
  ({ PracticeCloudProvider: Provider, PracticeAccount: Account, PracticeSection: Section } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx'))
})
after(async () => { await server.close(); for (const [name, descriptor] of originals) descriptor ? Object.defineProperty(page, name, descriptor) : delete page[name] })

const affine = practiceTopics.find(topic => topic.id === 'unit.neuron.affine')!
let exerciseIndex = 0
beforeEach(() => { values = new Map(); full = false; lock = Promise.resolve(); requests = []; links = []; address = ''; network.onLine = true; document.activeElement = body })
/** Each test takes another exercise, because unsaved text lives as long as the loaded module. */
const nextScope = (): PracticeScope => {
  const index = exerciseIndex++, count = affine.exercises.length
  return { releaseId: practiceRelease, exerciseId: affine.exercises[index % count].id, language: (['python', 'javascript', 'rust'] as const)[Math.floor(index / count)] }
}
const settle = async (...roots: Root[]) => { for (let i = 0; i < 5; i++) { await new Promise(resolve => setImmediate(resolve)); for (const root of roots) root.render() } }
function open(props: object) { return mount({ type: Panel, key: null, props }) }
/** The learning sync polls while it is mounted, so a failed test must unmount it too. */
const openAccount = (context: TestContext) => { const root = mount({ type: Provider, key: null, props: { children: { type: Account, key: null, props: {} } } }); context.after(root.unmount); return root }
const openScope = (scope: PracticeScope, props: object = {}) => open({ lessonId: 'neuron', topicId: affine.id, initialSelection: { topicId: affine.id, scope }, ...props })
function all(root: Root, match: (node: Node) => boolean): Node[] {
  const found: Node[] = []
  const visit = (node: any) => { if (Array.isArray(node)) node.forEach(visit); else if (node?.props) { if (match(node)) found.push(node); visit(node.props.children) } }
  visit(root.tree)
  return found
}
const text = (node: any): string => Array.isArray(node) ? node.map(text).join('') : node?.props ? text(node.props.children) : node == null || typeof node === 'boolean' ? '' : String(node)
const button = (root: Root, name: string) => all(root, node => node.type === 'button' && text(node).startsWith(name))[0]
const radios = (root: Root) => all(root, node => node.type === 'input' && node.props.type === 'radio')
const pick = (root: Root, exerciseId: string) => { const topic = practiceTopics.find(topic => topic.exercises.some(exercise => exercise.id === exerciseId))!; button(root, `${topic.exercises.findIndex(exercise => exercise.id === exerciseId) + 1} · `).props.onClick(); root.render() }
const answerWith = async (root: Root, exerciseId: string, right: boolean, wrongIndex = 0) => {
  const { options, correctIndex } = practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === exerciseId)!.quiz, order = optionOrder(options)
  radios(root)[right ? order.indexOf(correctIndex) : order.map((_, shown) => shown).filter(shown => order[shown] !== correctIndex)[wrongIndex]].props.onChange(); root.render()
  button(root, 'Проверить ответ').props.onClick(); await settle(root)
}
const buttons = (root: Root) => all(root, node => node.type === 'button' && node.props['aria-pressed'] !== undefined).map(text)
const quiz = (root: Root) => all(root, node => node.props.className === 'practice-quiz')[0]
const summary = (root: Root) => text(all(root, node => String(node.props.className).includes('practice-summary'))[0])
const help = (root: Root) => all(root, node => node.type === 'details' && node.props.className === 'practice-help')[0]
const editor = (root: Root) => all(root, node => node.type === 'textarea' && !node.props.readOnly)[0]
const type = (root: Root, value: string) => { editor(root).props.onChange({ target: { value } }); root.render() }
const code = (root: Root) => all(root, node => node.type === 'details' && node.props.className === 'practice-code')[0]
/** The text that is on screen: a closed details shows only its summary. */
const visible = (node: any): string => Array.isArray(node) ? node.map(visible).join('') : !node?.props ? text(node)
  : visible(node.type === 'details' && !node.props.open ? node.props.children.filter((child: any) => child?.type === 'summary') : node.props.children)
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

test('a damaged record can be downloaded and replaced; the text in the editor is then saved', async () => {
  const scope = nextScope(), key = practiceStorageKey(scope), name = 'Скачать повреждённую запись и начать заново'
  values.set(key, '{broken')
  const root = openScope(scope)
  type(root, 'typed meanwhile'); await settle(root)
  assert.equal(values.get(key), '{broken', 'typing never replaces it')
  assert.match(text(root.tree), /Прежний черновик, открытая помощь и ответы останутся только в этом файле/)
  full = true
  button(root, name).props.onClick(); await settle(root)
  assert.equal(values.get(key), '{broken'); assert.match(status(root), /хранилище недоступно или заполнено/)
  full = false; focused.code = 0
  const twice = button(root, name)
  twice.props.onClick(); twice.props.onClick(); type(root, 'typed meanwhile, continued'); await settle(root)
  assert.deepEqual([store().read(scope).draft!.code, store().read(scope).draft!.revision], ['typed meanwhile, continued', 1])
  assert.equal(status(root), 'Код сохранён на этом устройстве.')
  assert.ok(!button(root, name)); assert.equal(focused.code, 1, 'the pressed button is gone, so the editor takes the focus')
  assert.equal(links[0].download, `${scope.exerciseId}-damaged.txt`)
  assert.equal(await resolveObjectURL(links[0].href)!.text(), '{broken')
  type(root, 'next'); await settle(root)
  assert.equal(store().read(scope).draft!.revision, 2)
  values.set(key, '{broken'); type(root, 'damaged later'); await settle(root)
  button(root, name).props.onClick(); await settle(root)
  assert.deepEqual([store().read(scope).draft!.code, store().read(scope).draft!.revision], ['damaged later', 1])
  root.unmount()
})

test('an editor of a damaged record continues when another tab has replaced the record', async () => {
  for (const mine of ['', 'mine']) {
    const scope = nextScope(), key = practiceStorageKey(scope)
    values.set(key, '{broken')
    const root = openScope(scope)
    const replace = async (draft: object | null) => { values.set(key, JSON.stringify({ version: 1, draft, help: [], history: [] })); window.dispatchEvent(new Event('storage')); await settle(root) }
    if (mine) { type(root, mine); await settle(root) } else { await replace(null); assert.equal(status(root), '') }
    await replace({ code: 'other tab', revision: 1, updatedAt: '2026-10-13T08:00:00.000Z' })
    assert.doesNotMatch(text(root.tree), /не читается|повреждён/)
    assert.equal(editor(root).props.value, mine || 'other tab')
    assert.equal(text(root.tree).includes('Другая сохранённая версия · 1'), Boolean(mine), 'only different text needs a decision')
    if (!mine) { type(root, 'next'); await settle(root); assert.deepEqual([store().read(scope).draft!.code, status(root)], ['next', '']) }
    root.unmount()
  }
})

test('the note about a damaged record names what the account keeps, and that draft can be opened', async () => {
  const scope: PracticeScope = { releaseId: practiceRelease, exerciseId: affine.exercises[0].id, language: 'python', ownerId: 'user-a' }
  values.set(practiceStorageKey(scope), '{broken')
  const root = openScope(scope, { ownerId: 'user-a', onLoadCloudDraft: async () => 'cloud text' })
  assert.match(text(root.tree), /уже отправленные в аккаунт, вернутся при синхронизации/)
  assert.doesNotMatch(text(root.tree), /Прежний черновик, открытая помощь и ответы останутся/)
  button(root, 'Открыть облачный черновик').props.onClick(); await settle(root)
  assert.ok(all(root, node => node.type === 'textarea').some(node => node.props.value === 'cloud text'))
  root.unmount()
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

test('only the requested exercise takes focus, a later choice in the picker does not', async () => {
  const scope = { releaseId: practiceRelease, exerciseId: affine.exercises[0].id, language: 'rust' as const }
  await store().saveDraft(scope, 'mine', 0)
  const root = openScope(scope)
  assert.equal(editor({ ...root, tree: root.first }).props.autoFocus, true, 'autofocus acts on the first render')
  assert.equal(code({ ...root, tree: root.first }).props.open, true, 'a field in closed details cannot take the focus')
  pick(root, affine.exercises[1].id)
  assert.deepEqual(all(root, node => node.type === 'button' && node.props['aria-pressed'] !== undefined).map(node => [text(node), node.props['aria-pressed']]), [['1 · С разбором', false], ['2 · Новый пример', true], ['3 · Новый пример', false]])
  assert.equal(editor(root).props.autoFocus, false)
  root.unmount()
})

test('a requested exercise without the reader\'s text takes the focus on its title, so the task is on the screen', async () => {
  const id = 'unit.neuron.dense.guided', scope: PracticeScope = { releaseId: practiceRelease, exerciseId: id, language: 'python' }
  const starter = practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === id)!.starter.python
  for (const [draft, onTitle] of [[null, true], [starter, true], ['mine', false]] as const) {
    values.clear()
    if (draft !== null) await store().saveDraft(scope, draft, 0)
    const root = show(id, {}, true), title = all({ ...root, tree: root.first } as Root, node => node.type === 'h3')[0]
    assert.equal(title.props.tabIndex, -1)
    assert.equal(root.focused, onTitle ? 'h3' : undefined, String(draft))
    assert.equal(editor({ ...root, tree: root.first }).props.autoFocus, !onTitle)
    assert.equal(code(root).props.open, !onTitle)
    root.unmount()
  }
  values.clear()
  const chosen = show(id)
  assert.equal(chosen.focused, undefined, 'an exercise chosen in the picker leaves the focus there')
  chosen.unmount()
})

test('one checked answer is one record, and opened help keeps its button in the focus order', async () => {
  const scope: PracticeScope = { releaseId: practiceRelease, exerciseId: 'unit.neuron.dense.guided', language: 'python' }
  const root = open({ lessonId: 'neuron', topicId: 'unit.neuron.dense' })
  radios(root)[0].props.onChange(); root.render()
  for (let i = 0; i < 3; i++) { button(root, 'Проверить ответ').props.onClick(); await settle(root) }
  assert.equal(store().read(scope).history.length, 1)
  radios(root)[1].props.onChange(); root.render()
  button(root, 'Проверить ответ').props.onClick(); await settle(root)
  const order = optionOrder(practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === scope.exerciseId)!.quiz.options)
  assert.deepEqual(store().read(scope).history.map(entry => entry.answer), order.slice(0, 2), 'the record keeps the original option index')

  const steps = () => all(root, node => node.type === 'button' && text(node).startsWith('Шаг')).map(node => [text(node), node.props.disabled])
  assert.deepEqual(steps(), [['Шаг 1. Намёк', false], ['Шаг 2. Ещё намёк', true], ['Шаг 3. Разбор', true], ['Шаг 4. Готовый код', true]], 'each step waits for the previous one')
  button(root, 'Шаг 1').props.onClick(); await settle(root)
  assert.equal(button(root, 'Шаг 1').props['aria-disabled'], true)
  assert.deepEqual(steps().slice(0, 3), [['Шаг 1. Намёк · открыт', false], ['Шаг 2. Ещё намёк', false], ['Шаг 3. Разбор', true]])
  assert.match(text(root.tree), /Шаг 1\. Намёк: текст открыт ниже кнопки\./)
  assert.equal(code(root).props.open, false, 'opened help moves nothing above it')
  for (const step of ['Шаг 2', 'Шаг 3']) { button(root, step).props.onClick(); await settle(root) }
  full = true
  button(root, 'Шаг 4').props.onClick(); await settle(root)
  assert.match(text(root.tree), /Помощь не открыта/)
  assert.equal(all(root, node => node.type === 'textarea').length, 1, 'no solution without a stored record')
  full = false
  button(root, 'Шаг 4').props.onClick(); await settle(root)
  assert.equal(all(root, node => node.type === 'textarea').length, 2)
  assert.deepEqual(store().read(scope).help.map(receipt => receipt.kind), ['hint-0', 'hint-1', 'explanation', 'solution'], 'the stored names of the steps stay')
  assert.match(summary(root), /Помощь открывалась: намёк, разбор, готовый код\./)
  root.unmount()
  const transfer = open({ lessonId: 'neuron', topicId: 'unit.neuron.dense', initialSelection: { topicId: 'unit.neuron.dense', scope: { ...scope, exerciseId: 'unit.neuron.dense.transfer-a' } } })
  assert.match(text(transfer.tree), /Такое же решение уже открывали в другом задании/)
  assert.ok(button(transfer, 'Шаг 1') && all(transfer, node => node.type === 'textarea').length === 1, 'only its own record opens the solution here')
  transfer.unmount()
  // Before the ladder the solution could be opened first.
  values.set(practiceStorageKey(scope), JSON.stringify({ ...work, help: [{ kind: 'solution', openedAt: at }] }))
  const old = show(scope.exerciseId)
  assert.equal(help(old).props.open, true)
  assert.ok(['Шаг 1', 'Шаг 2', 'Шаг 3'].every(step => !button(old, step).props.disabled && !button(old, step).props['aria-disabled']))
  assert.match(text(button(old, 'Шаг 4')), /открыт/)
  old.unmount()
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
  const cells = all(extra.root, node => node.type === 'td' && text(node).includes('ещё пример'))
  assert.equal(cells.length, extra.exercise.extraFixtures!.length)
  for (const fixture of gradedFixtures(extra.exercise)) assert.ok(all(extra.root, node => node.type === 'code').some(node => text(node) === given(fixture.input)), fixture.input)

  const transfer = show((_exercise, original) => Boolean(original))
  assert.ok(text(transfer.root.tree).includes(originalExercise(transfer.topic, transfer.exercise)!.formula))
  assert.ok(!text(show(exercise => exercise.id === 'unit.gnn.depth.transfer-a').root.tree).includes('Исходное условие'))

  const repeated = show(exercise => exercise.hints.includes(exercise.formula))
  assert.equal(all(repeated.root, node => node.type === 'button' && /^Шаг \d\. (?:Н|Ещё н)амёк/.test(text(node))).length, repeated.exercise.hints.length - 1)
})

test('the panel shows short numbers, a true name for every exercise and no outdated note about the server check', async () => {
  const show = (exerciseId: string) => {
    const topic = practiceTopics.find(topic => topic.exercises.some(exercise => exercise.id === exerciseId))!
    return open({ lessonId: topic.lessonId, topicId: topic.id, initialSelection: { topicId: topic.id, scope: { releaseId: practiceRelease, exerciseId, language: 'python' } } })
  }
  for (const id of ['unit.advanced.ssm.guided', 'concept.gaussian.guided']) {
    const root = show(id), explanation = practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === id)!.explanation
    while (!text(root.tree).includes('Разбор · открыт')) { all(root, node => node.type === 'button' && text(node).startsWith('Шаг') && !node.props['aria-disabled'])[0].props.onClick(); await settle(root) }
    assert.ok(text(root.tree).includes(explanation.slice(0, 40)))
    assert.doesNotMatch(text(root.tree), /server pass|серверным зачётом/)
    root.unmount()
  }
  const outputs = (root: Root) => { for (let next; next = button(root, 'Показать результат');) { next.props.onClick(); root.render() } return all(root, node => node.type === 'code').map(text) }
  const ssm = show('unit.advanced.ssm.guided')
  assert.ok(outputs(ssm).includes('[0.48, 0.33, 1.14]')); assert.ok(!text(ssm.tree).includes('0.33000000000000007'))
  ssm.unmount()
  const entropy = show('concept.entropy.guided'), field = all(entropy, node => node.type === 'input' && node.props.type === 'text')[0]
  field.props.onChange({ target: { value: '0,69' } }); entropy.render(); all(entropy, node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} }); entropy.render()
  assert.match(text(entropy.tree), /Совпало: 0\.69314718056\./, 'only the noise after twelve digits is hidden')
  entropy.unmount()
  const names = (id: string) => { const root = show(id), found = all(root, node => node.type === 'button' && node.props['aria-pressed'] !== undefined).map(text), line = text(all(root, node => node.props.className === 'practice-mode')); root.unmount(); return [found, line] as const }
  const same = /^Функция та же, что в задании 1\. Новое здесь — пример\./
  assert.deepEqual(names('unit.loss.mse.transfer-b'), [['1 · С разбором', '2 · Новый пример', '3 · Новая функция'], ''], 'the gradient is another function')
  assert.match(names('unit.loss.mse.transfer-a')[1], same)
  assert.equal(names('unit.backprop.shared.transfer-a')[0][1], '2 · Новая функция', 'the starter is the same, the formula is not')
  const shared = practiceTopics.find(topic => topic.exercises[0].evidenceScope === 'repeat')!, repeat = names(shared.exercises[1].id)
  assert.deepEqual(repeat[0], ['1 · С разбором', '2 · Повторение', '3 · Повторение'])
  assert.match(repeat[1], /^Задания 2 и 3 — повторение: примеры в них те же, что в задании 1\./)
})

/** The one to six numbers of a result that have a field each; no other result has fields. */
const answerNumbers = (output: string): number[] => { const result = JSON.parse(output), numbers = typeof result === 'number' ? [result] : Object.values(result); return numbers.length < 7 && numbers.every(number => typeof number === 'number') ? numbers as number[] : [] }
/** «x = [1, 2]», one key per line. */
const given = (input: string) => Object.entries(JSON.parse(input)).map(([key, value]) => `${key} = ${JSON.stringify(value).replaceAll(',', ', ').replaceAll('-', '−')}`).join('\n')

const show = (exerciseId: string, props: object = {}, autoFocus = false) => {
  const topic = practiceTopics.find(topic => topic.exercises.some(exercise => exercise.id === exerciseId))!
  const root = open({ lessonId: topic.lessonId, topicId: topic.id, ...props, ...autoFocus && { initialSelection: { topicId: topic.id, scope: { releaseId: practiceRelease, exerciseId, language: 'python' } } } })
  if (!autoFocus) pick(root, exerciseId)
  return root
}
const work = { version: 1, draft: null, help: [], history: [] }, at = '2026-12-25T08:00:00.000Z'

test('the task and the question come before the code, which is closed until there is work in it', () => {
  const id = 'unit.neuron.dense.transfer-a', key = practiceStorageKey({ releaseId: practiceRelease, exerciseId: id, language: 'python' })
  const { starter: { python: starter }, formula, fixtures } = practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === id)!
  const root = show(id), order = all(root, () => true), at0 = (match: (node: Node) => boolean) => order.findIndex(match)
  assert.ok(at0(node => node.props.className === 'practice-statement') < at0(node => node.props.className === 'practice-quiz'))
  assert.ok(at0(node => node.props.className === 'practice-quiz') < at0(node => node.type === 'textarea'))
  assert.equal(code(root).props.open, false)
  assert.equal(text(order[at0(node => node.props.className === 'practice-statement') + 1]), formula, 'the formula stands right under the title of the task')
  const above = all({ ...root, tree: code(root) } as Root, node => node.props.className === 'formula' || node.type === 'code' || node.type === 'textarea').map(node => node.type === 'textarea' ? 'editor' : text(node))
  assert.deepEqual(above, [formula, given(fixtures[0].input), 'editor'], 'the formula and the first example stand again right above the code')
  button(root, 'К условию ↑').props.onClick(); assert.equal(root.focused, 'h3')
  root.unmount()
  for (const [record, expected] of [
    [{ ...work, draft: { code: starter, revision: 1, updatedAt: at } }, false], [{ ...work, draft: { code: 'mine', revision: 1, updatedAt: at } }, true],
    [{ ...work, help: [{ kind: 'hint-0', openedAt: at }] }, false], [{ ...work, history: [{ answer: 0, correct: false, at, draftRevision: 0 }] }, false],
  ] as const) {
    values.set(key, JSON.stringify(record))
    const root = show(id)
    assert.equal(code(root).props.open, expected, JSON.stringify(record))
    assert.equal(help(root).props.open, record.help.length > 0, 'opened help stands open in its own block')
    root.unmount()
  }
  values.clear()
  const rust = practiceStorageKey({ releaseId: practiceRelease, exerciseId: id, language: 'rust' }), rustStarter = practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === id)!.starter.rust
  for (const [record, expected] of [[JSON.stringify({ ...work, draft: { code: rustStarter, revision: 1, updatedAt: at } }), false], [JSON.stringify({ ...work, draft: { code: 'fn mine() {}', revision: 1, updatedAt: at } }), true], ['{broken', true]] as const) {
    values.set(rust, record)
    const root = show(id)
    assert.equal(editor(root).props.value, starter); assert.equal(code(root).props.open, expected, `another language: ${record}`)
    root.unmount()
  }
  values.clear()
  const pending = show(id, { ownerId: 'user-a', hasPendingGrade: () => true })
  assert.equal(code(pending).props.open, true, 'the result of a pending check appears there')
  pending.unmount()
})

test('the language is chosen inside the code, which stays open and keeps the focus in the list', async () => {
  const root = show('unit.neuron.dense.guided'), languages = () => all({ ...root, tree: code(root) } as Root, node => node.type === 'select')[0]
  assert.match(text(help(root)), /^Нужна помощьСначала посмотрите: [^.]+\./)
  code(root).props.onToggle({ currentTarget: { open: true } }); root.render()
  document.scrollingElement.scrollTop = 1000
  languages().props.onChange({ target: { value: 'rust', getBoundingClientRect: () => ({ top: 150 }) } }); root.render()
  assert.deepEqual([languages().props.value, code(root).props.open, root.focused], ['rust', true, 'select'])
  assert.equal(document.scrollingElement.scrollTop, 850, 'the new list stands 150 px higher, so the page follows it')
  button(root, 'Сделать Rust основным').props.onClick(); await settle(root)
  assert.match(text(languages()), /Rust · основной/)
  root.focused = undefined; pick(root, 'unit.neuron.dense.transfer-a')
  assert.deepEqual([code(root).props.open, root.focused], [false, undefined], 'another exercise starts with closed code')
  root.unmount()
  const first = show('concept.vector.guided'); assert.match(text(help(first)), /^Нужна помощьКаждый/, 'a topic without prerequisites names none'); first.unmount()
})

test('work that another place adds opens the code, an answer given here does not', async () => {
  const id = 'unit.neuron.dense.guided', rust: PracticeScope = { releaseId: practiceRelease, exerciseId: id, language: 'rust' }
  let root = show(id)
  await answerWith(root, id, false)
  assert.match(visible(root.tree), /↻ Пока не совпало.+ Попробуйте ещё раз\./); assert.equal(code(root).props.open, false)
  root.unmount(); root = show(id); assert.equal(code(root).props.open, false, 'nor does it on return')
  await store().saveDraft(rust, 'fn mine() {}', 0); await settle(root)
  assert.equal(code(root).props.open, true); assert.match(visible(root.tree), /Rustверсия 1/)
  code(root).props.onToggle({ currentTarget: { open: false } }); root.render()
  await store().saveDraft(rust, 'fn mine() { }', 1); await settle(root)
  assert.equal(code(root).props.open, false, 'the reader closed it')
  root.unmount()
})

test('closing the code hides no error, no conflict and no way to repair a damaged record', async () => {
  const id = 'unit.neuron.dense.transfer-b', scope: PracticeScope = { releaseId: practiceRelease, exerciseId: id, language: 'python' }
  const close = (root: Root) => { code(root).props.onToggle({ currentTarget: { open: false } }); root.render(); assert.equal(code(root).props.open, false) }
  const once = (root: Root) => assert.equal(all(root, node => node.props.className === 'practice-save').length, 1, 'one live region holds the message')
  values.set(practiceStorageKey(scope), '{broken')
  const damaged = show(id)
  assert.equal(code(damaged).props.open, true)
  for (const step of [() => {}, () => close(damaged)]) { step(); assert.match(visible(damaged.tree), /Локальная запись повреждена.*Скачать повреждённую запись и начать заново/); once(damaged) }
  button(damaged, 'Скачать повреждённую запись').props.onClick(); await settle(damaged)
  assert.match(visible(damaged.tree), /Код сохранён на этом устройстве/); once(damaged)
  const field = { open: false, focus: () => { assert.ok(field.open, 'the code opens before it takes the focus'); focused.code++ } }, getElementById = document.getElementById
  document.getElementById = () => field
  try {
    values.set(practiceStorageKey(scope), '{broken'); type(damaged, 'damaged again'); await settle(damaged)
    focused.code = 0; button(damaged, 'Скачать повреждённую запись').props.onClick(); await settle(damaged)
    assert.equal(focused.code, 1)
  } finally { document.getElementById = getElementById }
  full = true; type(damaged, 'mine'); await settle(damaged); full = false
  await store().saveDraft(scope, 'other tab', 1)
  type(damaged, 'mine, continued'); await settle(damaged)
  assert.equal(code(damaged).props.open, false)
  assert.match(visible(damaged.tree), /Другая сохранённая версия · 2/, 'a conflict stays outside the closed code')
  damaged.unmount()
})

test('an open example shows its result only on request, and not before a question that it answers', async () => {
  const outputs = (root: Root) => all(root, node => node.type === 'td').map(text)
  const dense = show('unit.neuron.dense.transfer-a')
  assert.ok(outputs(dense).filter((_, i) => i % 2).slice(0, 2).every(cell => cell === 'Показать результат'))
  button(dense, 'Показать результат').props.onClick(); dense.render()
  assert.match(outputs(dense)[1], /^Скрыть результат\[/, 'the pressed button stays, so the focus stays')
  assert.equal(outputs(dense)[3], 'Показать результат', 'the next example is still a task')
  dense.unmount()

  const ids = new Set(practiceTopics.flatMap(topic => topic.exercises).map(exercise => exercise.id))
  for (const id of hideExamplesUntilQuiz) {
    assert.ok(ids.has(id), id)
    const root = show(id)
    assert.match(text(root.tree), /Посчитайте самиПримеры откроются после верного ответа или кнопки «Показать разбор» \(она появляется после второй ошибки\)/)
    assert.ok(!all(root, node => node.type === 'caption').some(node => text(node).startsWith('Посчитайте пример')), id)
    assert.doesNotMatch(text(code(root)), /Дано/, `${id}: the example above the code waits too`)
    root.unmount()
  }
  const quadratic = show('concept.function.guided'), shown = () => all(quadratic, node => node.type === 'caption').some(node => text(node).startsWith('Посчитайте пример'))
  await answerWith(quadratic, 'concept.function.guided', false); assert.ok(!button(quadratic, 'Показать разбор'))
  await answerWith(quadratic, 'concept.function.guided', false, 1); assert.ok(!shown())
  button(quadratic, 'Показать разбор').props.onClick(); quadratic.render(); assert.ok(shown())
  quadratic.unmount()
  const affine = show('unit.neuron.affine.transfer-a')
  full = true
  await answerWith(affine, 'unit.neuron.affine.transfer-a', false)
  assert.doesNotMatch(text(affine.tree), /b = 8/, 'a wrong answer does not open the example that contains the right one')
  await answerWith(affine, 'unit.neuron.affine.transfer-a', true)
  assert.match(text(quiz(affine)), /Ответ не записан/)
  radios(affine)[1].props.onChange(); affine.render()
  assert.equal(outputs(affine)[0], 'x = [2, −1]\nw = [3, 4]\nb = 8', 'the right answer opens the example even when it cannot be stored')
  const order = all(affine, node => node.props.className === 'practice-quiz' || node.props.className === 'practice-examples').map(node => node.props.className)
  assert.deepEqual(order, ['practice-quiz', 'practice-examples'], 'the opened example does not move the answer off the screen')
  affine.unmount()
})

test('a reader sees only the buttons that can work, one line that says why, and texts for every description', () => {
  const id = 'unit.neuron.dense.guided', cloud = /Сохранить в аккаунте|Открыть облачный черновик|Проверить код на сервере/, action = async () => ''
  const off = 'Проверка кода на этом сайте пока выключена\\. Вопрос и «Посчитайте сами» работают без неё\\.$'
  const lines = [
    [{ signInAvailable: false }, RegExp('^Вход сейчас недоступен\\. ' + off)],
    [{ signInAvailable: true }, RegExp('^Войдите, чтобы сохранять код в аккаунте\\. ' + off)], [{ ownerId: 'user-a' }, RegExp('^' + off)],
    // The provider passes hasPendingGrade only to a build with a grader.
    [{ signInAvailable: true, hasPendingGrade: () => false }, /^Проверка кода работает после входа в аккаунт\. Вопрос и «Посчитайте сами» работают без входа\.$/],
    [{ ownerId: 'user-a', onSaveCloudDraft: action, onLoadCloudDraft: action, onGradeCode: action }, /^Сервер сверяет код с открытыми примерами/],
  ] as const
  for (const [props, line] of lines) {
    const root = show(id, props), buttons = all(root, node => node.type === 'button').map(text).join('|')
    assert.match(text(all(root, node => String(node.props.id).endsWith('-execution'))[0]), line)
    assert.ok((text(root.tree).match(/освоени/g) ?? []).length === 0, 'the panel never speaks of mastery')
    assert.equal(cloud.test(buttons), 'onGradeCode' in props)
    assert.match(text(code(root)), 'ownerId' in props ? /история помощи сохраняются в аккаунте/ : /Без входа ответы и код не отправляются на сервер\./)
    const known = new Set(all(root, node => node.props.id).filter(node => text(node)).map(node => node.props.id))
    for (const node of all(root, node => node.props['aria-describedby'])) for (const described of node.props['aria-describedby'].split(' ')) assert.ok(known.has(described), described)
    root.unmount()
  }
})

test('the headings of the panel start at the rank that its place needs', () => {
  const ranks = (props: object) => { const root = show('unit.neuron.dense.guided', props), found = all(root, node => /^h\d$/.test(node.type)); root.unmount(); return found.map(node => `${node.type} ${text(node)}`) }
  const [topic, title, task, rules] = ranks({}).map(heading => heading.slice(3))
  assert.deepEqual([task, rules], ['Посчитайте сами', 'Точные требования к коду'])
  assert.deepEqual(ranks({}), [`h2 ${topic}`, `h3 ${title}`, `h4 ${task}`, `h4 ${rules}`])
  assert.deepEqual(ranks({ headingLevel: 3 }), [`h3 ${topic}`, `h4 ${title}`, `h5 ${task}`, `h5 ${rules}`])
})

test('a hand answer is compared before the result is in the page', () => {
  const root = show('unit.neuron.affine.guided'), row = () => all(root, node => node.type === 'tr')[1], cell = () => text(all({ ...root, tree: row() } as Root, node => node.props.role === 'status')[0])
  const enter = (value: string) => { all(root, node => node.props.type === 'text')[0].props.onChange({ target: { value } }); root.render(); assert.equal(cell(), '', 'a verdict never stands next to another number'); send() }
  const send = () => { all(root, node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} }); root.render() }
  assert.equal(text(row()), 'x = [1, 2]\nw = [2, −1]\nb = 3Сверить')
  const field = all(root, node => node.props.type === 'text')[0]
  assert.deepEqual(field.props['aria-labelledby'].split(' ').map((id: string) => text(all(root, node => node.props.id === id)[0])), ['Ваш ответ', given('{"x":[1,2],"w":[2,-1],"b":3}')])
  assert.equal(field.props['aria-describedby'], undefined)
  for (const unread of ['', 'abc']) { enter(unread); assert.equal(cell(), 'Введите число, например 13 или −0,7.') }
  const samples = cell().match(/−?\d+(?:,\d+)?/g)!.map(sample => Number(sample.replace('−', '-').replace(',', '.')))
  for (const exercise of practiceTopics.flatMap(topic => topic.exercises)) for (const { output } of gradedFixtures(exercise)) assert.ok(!answerNumbers(output).some(number => samples.includes(number)), `${exercise.id}: the sample gives the result away`)
  enter('5'); assert.equal(cell(), 'Пока не совпало. У вас 5. Пересчитайте по формуле выше и сверьте ещё раз.')
  const wrong = all(root, node => node.props.type === 'text')[0], verdict = all(root, node => node.props.id === wrong.props['aria-describedby'])[0]
  assert.equal(text(verdict), cell(), 'the field is described by its verdict'); assert.equal(verdict.props.className, 'feedback-retry')
  send(); assert.match(cell(), /У вас 5/, 'the same number twice is one mistake')
  enter('5,0 '); assert.match(cell(), /^Пока не совпало\. У вас 5,0\./, 'and in another spelling too')
  enter('−3'); assert.equal(cell(), 'Снова не совпало. Ожидается 3. Найдите шаг, где числа разошлись.')
  for (const right of ['3', '3,0', '+3.00']) { enter(right); assert.equal(cell(), 'Совпало: 3.', right) }
  root.unmount()
  const loss = show('unit.loss.mse.guided')
  const judge = (value: string) => { all(loss, node => node.props.type === 'text')[0].props.onChange({ target: { value } }); loss.render(); all(loss, node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} }); loss.render(); return text(all({ ...loss, tree: all(loss, node => node.type === 'table')[0] } as Root, node => node.props.role === 'status')[0]) }
  assert.match(judge('2,6'), /^Пока не совпало/); assert.match(judge('2,51'), /^Снова не совпало/); assert.equal(judge('2,5'), 'Совпало: 2.5.')
  loss.unmount()
  for (const [id, value, mark] of [['unit.neuron.activation.relu.transfer-b', '0', '↻ Пока не совпало'], ['unit.neuron.activation.relu.transfer-b', '0,000001', '✓ Совпало'], ['unit.network.representations.transfer-a', '1', '✓ Совпало']]) {
    const small = show(id), first = () => ({ ...small, tree: all(small, node => node.type === 'tr')[1] }) as Root
    all(first(), node => node.type === 'input')[0].props.onChange({ target: { value } }); small.render()
    all(first(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} }); small.render()
    assert.equal(text(all(first(), node => String(node.props.id).endsWith('-mark-0'))[0]), mark, `${id}: ${value}`)
    small.unmount()
  }
})

test('several numbers of one result are marked one by one, and an empty field is not a miss', () => {
  const root = show('unit.backprop.shared.guided'), row = () => ({ ...root, tree: all(root, node => node.type === 'tr')[1] }) as Root
  const fields = () => all(row(), node => node.type === 'input'), line = () => all(row(), node => node.props.role === 'status')[0]
  const enter = (index: number, value: string) => { fields()[index].props.onChange({ target: { value } }); root.render() }
  const send = () => { all(row(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} }); root.render(); return text(line()) }
  const marks = () => fields().map(field => text(all(row(), node => node.props.id && node.props.id === field.props['aria-describedby'])[0]))
  assert.deepEqual(marks(), ['', '', '', '', ''])
  assert.equal(send(), 'Введите число, например 13 или −0,7.')
  assert.deepEqual(marks(), Array(5).fill('не заполнено')); assert.equal(line().props.className, undefined)
  enter(0, '7'); assert.deepEqual(marks().slice(0, 2), ['', 'не заполнено'], 'only the changed field loses its mark'); assert.equal(text(line()), '')
  assert.equal(send(), 'Совпало 1 из 5. Не заполнено 4.')
  enter(1, '−56'); enter(2, 'abc')
  assert.equal(send(), 'Совпало 1 из 5. Проверьте второе число. Не заполнено 2. Введите число, например 13 или −0,7.')
  assert.deepEqual(marks(), ['✓ Совпало', '↻ Пока не совпало', 'не число', 'не заполнено', 'не заполнено']); assert.equal(line().props.className, 'feedback-retry')
  enter(2, '45.0'); send()
  assert.equal(marks()[1], '↻ Пока не совпало', 'a wrong number that nobody changed is not a second mistake')
  enter(3, '3'); assert.equal(send(), 'Совпало 2 из 5. Проверьте второе и четвёртое число: ожидаемое стоит под полем. Не заполнено 1.')
  assert.deepEqual(marks(), ['✓ Совпало', '↻ Пока не совпало. Ожидается 56', '✓ Совпало', '↻ Пока не совпало. Ожидается 30', 'не заполнено'])
  enter(1, '56,00'); enter(3, '+30'); enter(4, '15'); assert.equal(send(), 'Совпало.'); assert.equal(line().props.className, 'feedback-correct')
  root.unmount()
})

test('every example with one to six numbers has a field for each, and the check finds the one that is wrong', async () => {
  const ordinals = ['первое', 'второе', 'третье', 'четвёртое', 'пятое', 'шестое'], typed = (number: number) => String(Number(number.toPrecision(12))).replace('-', '−').replace('.', ',')
  let withFields = 0
  for (const exercise of practiceTopics.flatMap(topic => topic.exercises)) {
    const root = show(exercise.id, {}, true), fixtures = gradedFixtures(exercise)
    if (hideExamplesUntilQuiz.has(exercise.id)) await answerWith(root, exercise.id, true)
    const table = () => ({ ...root, tree: all(root, node => node.type === 'table' && text(node).startsWith('Посчитайте пример'))[0] }) as Root
    const some = fixtures.some(({ output }) => answerNumbers(output).length)
    if (some) withFields++
    assert.equal(text(all(table(), node => node.type === 'th')[1]), some ? 'Ваш ответ' : 'Результат', exercise.id)
    fixtures.forEach(({ input, output }, index) => {
      const cell = () => ({ ...root, tree: all(table(), node => node.type === 'td')[index * 2 + 1] }) as Root, name = `${exercise.id}, example ${index + 1}`
      const result = JSON.parse(output), numbers = answerNumbers(output), several = numbers.length > 1
      const names = !several ? [] : Array.isArray(result) ? numbers.map((_, place) => `${place + 1}-е число`) : Object.keys(result)
      assert.equal(text(cell().tree), `${names.join('')}${numbers.length ? 'Сверить' : ''}${typeof result === 'number' ? '' : 'Показать результат'}`, `${name}: the result is not in the page`)
      const fields = () => all(cell(), node => node.type === 'input')
      assert.deepEqual(fields().map(field => field.props.value), numbers.map(() => ''))
      fields().forEach((field, place) => assert.deepEqual(field.props['aria-labelledby'].split(' ').map((id: string) => text(all(table(), node => node.props.id === id)[0]).replace('ещё пример', '')), [names[place] ?? 'Ваш ответ', given(input)], name))
      const check = (values: number[]) => {
        fields().forEach((field, place) => field.props.onChange({ target: { value: typed(values[place]) } })); root.render()
        all(cell(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} }); root.render()
        return text(all(cell(), node => node.props.role === 'status')[0])
      }
      numbers.forEach((_, changed) => {
        const line = check(numbers.map((number, place) => place === changed ? number + 1 : number))
        assert.ok(line.startsWith(several ? `Совпало ${numbers.length - 1} из ${numbers.length}. Проверьте ${ordinals[changed]} число` : 'Пока не совпало. '), `${name}: ${line}`)
        if (several) assert.deepEqual(fields().map(field => text(all(cell(), node => node.props.id === field.props['aria-describedby'])[0])), numbers.map((number, place) => place !== changed ? '✓ Совпало' : `↻ Пока не совпало${changed ? `. Ожидается ${typed(number).replace(',', '.')}` : ''}`), name)
      })
      if (numbers.length) assert.match(check(numbers), several ? /^Совпало\.$/ : /^Совпало: /, name)
    })
    root.unmount()
  }
  assert.equal(withFields, 367)
})

test('a miss shows no answer, and only the first answer counts as the first try', async () => {
  const id = 'unit.neuron.affine.guided', { quiz: { options, correctIndex, explanation } } = affine.exercises[0], answer = options[correctIndex], reasons = optionOrder(options).filter(index => index !== correctIndex).map(index => quizMistakes[id][index])
  const verdict = (root: Root) => text(all(root, node => node.props.role === 'status' && node.props['aria-live'] === 'polite' && !node.props.className)[0])
  let root = show(id)
  await answerWith(root, id, true)
  assert.equal(verdict(root), `✓ Верно с первой попытки${explanation}`)
  assert.deepEqual([text(quiz(root)).match(/[✓✗↻]/g), all(root, node => node.props.className === 'practice-verdict feedback-correct').length], [['✓'], 1], 'one mark'); assert.equal(summary(root), 'Вопросы: 1 из 3 с первой попытки. Код не проверялся. Все следующие темы открыты.')
  await answerWith(root, id, true); assert.equal(verdict(root), `✓ Верно${explanation}`)
  root.unmount(); values.clear()

  root = show(id)
  assert.equal(summary(root), 'В этой теме пока нет записанных ответов. Код не проверялся. Все следующие темы открыты.')
  await answerWith(root, id, false)
  assert.equal(verdict(root), `↻ Пока не совпало${reasons[0]} Попробуйте ещё раз.`)
  assert.deepEqual([text(quiz(root)).match(/[✓✗↻]/g), all(root, node => node.props.className === 'practice-verdict feedback-retry').length], [['↻'], 1], 'one mark')
  assert.ok(!button(root, 'Показать разбор') && !button(root, 'Следующее задание') && !text(root.tree).includes(explanation))
  await answerWith(root, id, true)
  assert.equal(verdict(root), `✓ Верно со второй попытки${explanation}`); assert.match(summary(root), /^Вопросы: 0 из 3/)
  root.unmount()
  const lesson = show(affine.exercises[2].id), workspace = show(affine.exercises[2].id)
  await answerWith(workspace, affine.exercises[2].id, false); await settle(lesson)
  await answerWith(lesson, affine.exercises[2].id, true); assert.match(verdict(lesson), /^✓ Верно со второй попытки/, 'the answer in the other section counts')
  lesson.unmount(); workspace.unmount()
  // The question is the same in another language of the code.
  const rust = open({ lessonId: 'neuron', topicId: affine.id, initialSelection: { topicId: affine.id, scope: { releaseId: practiceRelease, exerciseId: id, language: 'rust' } } })
  await answerWith(rust, id, true); assert.equal(verdict(rust), `✓ Верно${explanation}`); assert.match(summary(rust), /^Вопросы: 0 из 3/)
  rust.unmount(); values.clear()

  root = show(id)
  await answerWith(root, id, false); await answerWith(root, id, false, 1)
  assert.equal(verdict(root), `↻ Снова не совпало${reasons[1]}`); assert.ok(!text(root.tree).includes(explanation))
  button(root, 'Показать разбор').props.onClick(); root.render()
  assert.equal(verdict(root), `Правильный ответ: «${answer}». ${explanation}`)
  assert.ok(button(root, 'Показать разбор'), 'the pressed button stays, so the focus stays'); assert.ok(button(root, 'Следующее задание'))
  await answerWith(root, id, true)
  assert.equal(verdict(root), `✓ Верно, но уже после разбораЭто не считается ответом без помощи. ${explanation}`)
  root.unmount()

  const discussion = practiceTopics.flatMap(topic => topic.exercises).find(guessableQuiz)!
  root = show(discussion.id)
  assert.match(text(quiz(root)), /^Вопрос для обсуждения/)
  // No text for the chosen option: the common one. Here the panel stands inside its own explanation, so it has no link.
  const common = 'Сверьте свой ответ с формулой или объяснением и выберите снова'
  await answerWith(root, discussion.id, false); assert.equal(verdict(root), `↻ Пока не совпало${common}.`)
  await answerWith(root, discussion.id, false, 1); assert.equal(verdict(root), `↻ Снова не совпало${common}.`)
  await answerWith(root, discussion.id, true)
  assert.match(verdict(root), /^✓ Верно[^ ].*объясните вслух, почему/); assert.match(summary(root), /^Вопросы: 0 из [12] с первой попытки\. Вопросы для обсуждения в счёт не входят\./)
  root.unmount()
  const plain = 'unit.vae.generate.guided'
  root = show(plain); await answerWith(root, plain, false)
  assert.equal(verdict(root), `↻ Пока не совпало${common}: ← К объяснению`)
  root.unmount()
})

test('a returning reader finds the last answer in one sentence and on the button of the exercise', async () => {
  const ordinary = 'unit.neuron.dense.transfer-b', yesNo = 'concept.dot-product.transfer-a', right = '✓ответ верный', retry = '↻можно вернуться'
  const reminder = (root: Root) => text(quiz(root)).match(/Вы уже отвечали: .* Можно ответить ещё раз\./)?.[0]
  for (const [id, answers, said, mark] of [
    [ordinary, [true], 'верно с первой попытки', right], [ordinary, [false, true], 'верно, но не с первой попытки', right], [ordinary, [false], 'пока не совпало', retry], [ordinary, [true, false], 'пока не совпало', retry],
    [yesNo, [true], 'верно', right], [yesNo, [false], 'пока не совпало', retry],
  ] as const) {
    values.clear()
    const root = show(id), bare = buttons(root), { exercises } = practiceTopics.find(topic => topic.exercises.some(exercise => exercise.id === id))!
    assert.equal(guessableQuiz(exercises.find(exercise => exercise.id === id)!), id === yesNo)
    assert.equal(reminder(root), undefined); assert.doesNotMatch(bare.join(), /[✓↻]/)
    for (const answer of answers) await answerWith(root, id, answer)
    const marked = bare.map((name, index) => exercises[index].id === id ? `${name} ${mark}` : name), remembered = `Вы уже отвечали: ${said}. Можно ответить ещё раз.`
    assert.deepEqual(buttons(root), marked, 'the mark appears with the answer'); assert.equal(reminder(root), undefined, 'the card says it')
    root.unmount()
    const again = show(id)
    assert.deepEqual([buttons(again), reminder(again)], [marked, remembered]); assert.ok(radios(again).every(radio => !radio.props.checked))
    all({ ...again, tree: code(again) } as Root, node => node.type === 'select')[0].props.onChange({ target: { value: 'rust', getBoundingClientRect: () => ({ top: 0 }) } }); again.render()
    assert.deepEqual([buttons(again), reminder(again)], [marked, remembered], 'the question is the same in another language of the code')
    again.unmount()
  }
  values.set(practiceStorageKey({ releaseId: practiceRelease, exerciseId: yesNo, language: 'rust' }), '{broken')
  const damaged = show(yesNo); assert.equal(reminder(damaged), undefined, 'an unreadable record may hold a later answer'); assert.doesNotMatch(buttons(damaged).join(), /[✓↻]/); damaged.unmount()
})

test('the exact requirements stand right above the editor, and only when the statement has them', () => {
  const inside = (root: Root, tree: unknown) => all({ ...root, tree } as Root, node => ['h4', 'h5', 'p', 'textarea'].includes(node.type)).map(node => node.type === 'textarea' ? 'editor' : text(node))
  const statement = (root: Root) => all(root, node => node.props.className === 'practice-statement')[0]
  const [whole, parted] = ['concept.probability.guided', 'concept.dot-product.guided'].map(id => { const root = show(id); return { root, ...practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === id)! } })
  assert.ok(inside(whole.root, statement(whole.root)).includes(whole.prompt)); assert.doesNotMatch(text(whole.root.tree), /Точные требования/); whole.root.unmount()
  const task = 'Напишите dot(x,w). В [1,2]·[3,4] не складывайте элементы перед умножением.', above = inside(parted.root, code(parted.root)), editor = above.indexOf('editor')
  assert.ok(inside(parted.root, statement(parted.root)).includes(task)); assert.doesNotMatch(text(statement(parted.root)), /ValueError|atol/)
  assert.deepEqual(above.slice(editor - 2, editor), ['Точные требования к коду', parted.prompt.slice(task.length + 1)])
  parted.root.unmount()
})

test('one step follows the answer, and its exercise takes the focus on the title', async () => {
  const { exercises } = practiceTopics.find(topic => topic.id === 'unit.architecture.gru')!
  const root = show(exercises[1].id)
  await answerWith(root, exercises[1].id, true)
  root.focused = undefined
  button(root, 'Следующее задание →').props.onClick(); root.render()
  assert.equal(root.focused, 'h3'); assert.equal(text(all(root, node => node.type === 'h3')[0]), exercises[2].title)
  assert.equal(code(root).props.open, false)
  await answerWith(root, exercises[2].id, true)
  assert.doesNotMatch(text(quiz(root)), /на все вопросы/)
  button(root, 'Ответить на вопрос задания 1 →').props.onClick(); root.render()
  await answerWith(root, exercises[0].id, true); pick(root, exercises[2].id)
  await answerWith(root, exercises[2].id, true)
  assert.match(text(quiz(root)), /В этой теме вы ответили на все вопросы\.← К объяснению$/)
  root.unmount()
})

test('answers that storage refused count until the page is closed', async () => {
  const { getItem } = storage, blocked = () => { throw new Error('SecurityError') }
  for (const [topicId, read] of [['unit.optimizer.momentum', getItem], ['unit.optimizer.adam', blocked]] as const) {
    const { exercises } = practiceTopics.find(topic => topic.id === topicId)!
    full = true; storage.getItem = read
    try {
      const root = show(exercises[0].id), lesson = show(exercises[0].id)
      await answerWith(root, exercises[0].id, false); await answerWith(root, exercises[0].id, false)
      await settle(lesson); assert.ok(button(lesson, 'Показать разбор'), 'the same question in another open place knows both misses'); lesson.unmount()
      const scope = { releaseId: practiceRelease, exerciseId: exercises[0].id, language: 'python' as const }
      assert.deepEqual([knownAnswers(scope, []), knownAnswers({ ...scope, ownerId: 'ann' }, [])], [[false, false], []], 'the answers of a guest are not the answers of an account')
      pick(root, exercises[1].id); await answerWith(root, exercises[1].id, false); await answerWith(root, exercises[1].id, false); pick(root, exercises[0].id)
      await answerWith(root, exercises[0].id, true)
      assert.match(text(quiz(root)), /Верно с 3-й попытки.*Ответ не записан/)
      button(root, 'Следующее задание →').props.onClick(); root.render(); button(root, '3 · ').props.onClick(); root.render()
      await answerWith(root, exercises[2].id, true)
      assert.match(text(quiz(root)), /В этой теме вы ответили на все вопросы\./); assert.ok(!button(root, 'Ответить на вопрос задания'))
      root.unmount()
      if (read === getItem) { const progress = mount({ type: Progress, key: null, props: {} }); assert.match(all(progress, node => node.type === 'li').map(text).join('\n'), /Momentum и история движения.*✓ответ верный/, 'a topic without one stored answer has its row too'); progress.unmount() }
      full = false; storage.getItem = getItem
      const freed = show(exercises[1].id); await answerWith(freed, exercises[1].id, true); assert.match(text(quiz(freed)), /Верно с 3-й попытки/)
      assert.match(summary(freed), /Вопросы: 0 из 3 с первой попытки/, 'the count agrees with the message'); freed.unmount()
      const again = show(exercises[1].id); await answerWith(again, exercises[1].id, true)
      assert.match(text(quiz(again)), /✓ Верно(?! с)/, 'a stored answer after refused ones is the fourth, not the first'); again.unmount()
      const view = mount({ type: Progress, key: null, props: {} })
      assert.match(text(view.tree), /(✓ответ верный){3}/, '«Мой прогресс» has the marks of the exercise buttons'); view.unmount()
    } finally { full = false; storage.getItem = getItem }
  }
})

test('a question about the numbers of the first example shows them, but not its result', () => {
  for (const id of quizNeedsExample) {
    const exercise = practiceTopics.flatMap(topic => topic.exercises).find(exercise => exercise.id === id)!, root = show(id)
    assert.ok(!guessableQuiz(exercise), id)
    assert.ok(text(quiz(root)).includes(`${exercise.quiz.question}Дано: ${given(exercise.fixtures[0].input).replaceAll(' ', '\u00a0').replaceAll('\n', ', ')}`), id)
    root.unmount()
  }
})

test('the last line names what the server checked and hides an unreadable count', async () => {
  const id = 'unit.neuron.dense.guided', result = { verdict: 'pass', passed_tests: 2, expected_tests: 2, draft_revision: 3 }
  for (const [assistance, line] of [['none', 'Отправленный код прошёл 2 из 2 открытых примеров без помощи.'], ['solution', 'Отправленный код прошёл открытые примеры, но после открытой помощи, поэтому зачёт «сам» не выдан.']]) {
    const root = show(id, { ownerId: 'user-a', onGradeCode: async () => ({ ...result, assistance }) })
    assert.match(summary(root), /Итоги проверок кода хранит аккаунт/)
    button(root, 'Проверить код на сервере').props.onClick(); await settle(root)
    assert.ok(summary(root).includes(line)); assert.match(text(root.tree), /Последняя проверка: версия 3 из аккаунта\./)
    root.unmount()
  }
  values.set(practiceStorageKey({ releaseId: practiceRelease, exerciseId: 'unit.neuron.dense.transfer-b', language: 'rust' }), '{broken')
  const root = show(id)
  assert.match(summary(root), /^Записи этой темы не удалось прочитать/)
  root.unmount()
})

test('the panel texts hold for the whole catalogue', () => {
  const exercises = practiceTopics.flatMap(topic => topic.exercises)
  assert.equal(exercises.filter(guessableQuiz).length, 67)
  for (const topic of practiceTopics) {
    assert.ok(!topic.exercises.every(guessableQuiz), `${topic.id}: no question is left to count`)
    assert.equal(new Set(topic.exercises.map(exercise => exercise.quiz.question)).size, topic.exercises.length, `${topic.id}: «в нём другой вопрос»`)
    if (topic.exercises[0].evidenceScope === 'repeat') assert.equal(topic.exercises.length, 3, `${topic.id}: «Задания 2 и 3 — повторение»`)
  }
  for (const exercise of exercises) {
    for (const [language, guard] of [['python', /raise /], ['javascript', /throw /], ['rust', /Err\(/]] as const) assert.match(exercise.solution[language], guard, `${exercise.id}: «Сначала этот код проверяет входные данные»`)
  }
})

test('a section gives its panel the heading rank of the place and says whether this build offers sign-in', context => {
  const panel = (props: object) => {
    const root = mount({ type: Provider, key: null, props: { children: { type: Section, key: null, props: { lessonId: 'neuron', topicId: affine.id, ...props } } } })
    context.after(root.unmount)
    button(root, 'Открыть практику')?.props.onClick(); root.render()
    const { headingLevel, signInAvailable } = all(root, node => node.type === 'lazy')[0].props
    return [headingLevel, signInAvailable]
  }
  assert.deepEqual([{}, { defaultOpen: true }, { initialSelection: {} }, { defaultOpen: true, headingLevel: 3 }].map(panel), [[3, true], [2, true], [2, true], [3, true]])
  page.practiceCloudUrl = undefined
  try { assert.deepEqual(panel({}), [3, false]) } finally { page.practiceCloudUrl = cloudUrl }
})

test('a closed card opens when work on its topic appears, unless the reader closed it', async context => {
  const card = (topicId: string) => { const root = mount({ type: Provider, key: null, props: { children: { type: Section, key: null, props: { lessonId: 'neuron', topicId } } } }); context.after(root.unmount); return root }
  const lesson = card(affine.id), collapsed = card(affine.id), otherTab = card('unit.neuron.activation'), untouched = card('unit.neuron.dense')
  for (const name of ['Открыть практику', 'Свернуть практику']) { button(collapsed, name).props.onClick(); collapsed.render() }
  const cards = [lesson, collapsed, otherTab, untouched], open = () => cards.map(root => all(root, node => node.type === 'lazy').length)
  assert.deepEqual(open(), [0, 0, 0, 0])
  await store().saveDraft({ releaseId: practiceRelease, exerciseId: affine.exercises[0].id, language: 'rust' }, 'mine', 0)
  await settle(...cards)
  assert.deepEqual(open(), [1, 0, 0, 0]); assert.doesNotMatch(text(lesson.tree), /Практика открыта/, 'the focus stays where the reader is')
  values.set(practiceStorageKey({ releaseId: practiceRelease, exerciseId: 'unit.neuron.activation.guided', language: 'python' }), JSON.stringify(work))
  window.dispatchEvent(new Event('storage')); await settle(...cards)
  assert.deepEqual(open(), [1, 0, 1, 0])
})

const topicRows = (root: Root) => all(root, node => node.type === 'summary').map(text)

test('an empty course does not hide that other courses have records', async () => {
  await store().saveDraft({ releaseId: practiceRelease, exerciseId: affine.exercises[0].id, language: 'python' }, 'code', 0)
  const root = mount({ type: Progress, key: null, props: {} })
  const choose = (lesson: string) => { all(root, node => node.type === 'select')[0].props.onChange({ target: { value: lesson } }); root.render() }
  assert.doesNotMatch(text(root.tree), /пока нет/)
  choose('gan')
  assert.match(text(root.tree), /Записей о практике этого курса пока нет\./)
  root.unmount()
})

test('the progress view lists started topics, newest first, and folds the rest', async () => {
  // An account of its own: earlier tests left refused answers of the guest.
  const ownerId = 'reader', opened: object[] = [], openProgress = () => mount({ type: Progress, key: null, props: { ownerId, onOpenExercise: (next: object) => opened.push(next) } })
  const empty = openProgress()
  assert.match(text(empty.tree), /Записей о практике пока нет\. Откройте любую тему: порядок свободный\./); assert.deepEqual(topicRows(empty), [])
  const toggle = button(empty, 'Показать все 136 тем')
  assert.equal(toggle.props['aria-expanded'], false); toggle.props.onClick(); empty.render()
  assert.equal(topicRows(empty).length, 136); assert.ok(button(empty, 'Скрыть все 136 тем').props['aria-expanded'])
  empty.unmount()

  const put = (exerciseId: string, language: string, record: object) => values.set(practiceStorageKey({ releaseId: practiceRelease, ownerId, exerciseId, language: language as 'rust' }), JSON.stringify({ ...work, ...record }))
  put(affine.exercises[0].id, 'python', { history: [{ answer: 0, correct: false, at: '2026-12-01T08:00:00.000Z', draftRevision: 0 }, { answer: 1, correct: true, at, draftRevision: 0 }] })
  put('unit.loss.mse.guided', 'rust', { draft: { code: 'mine', revision: 1, updatedAt: '2026-12-26T08:00:00.000Z' }, help: [{ kind: 'hint-0', openedAt: at }] })
  const root = openProgress()
  assert.deepEqual(all(root, node => node.props.className === 'practice-progress-map').map(text), ['MSE и средняя ошибка–нет ответа–нет ответа–нет ответакод: черновик (Rust)Продолжить: Квадраты ошибок и mean reduction', 'Взвешенная сумма и bias✓ответ верный–нет ответа–нет ответакод: нетПродолжить: Контроль A · подобрать bias под новый target'])
  assert.match(text(root.tree), /Вопросы: 0 из 1 отвеченных верно с первой попытки\.Python: темы с кодом — 0; помощь открывалась в 0 заданиях\.Rust: темы с кодом — 1; помощь открывалась в 1 задании\.«/)
  assert.ok(button(root, 'Показать не начатые темы: 134')); assert.doesNotMatch(text(root.tree), /[Сс]амопроверк|%/)
  all(root, node => node.type === 'li')[0].props.children.at(-1).props.onClick()
  assert.deepEqual(opened, [{ topicId: 'unit.loss.mse', scope: { releaseId: practiceRelease, exerciseId: 'unit.loss.mse.guided', language: 'rust', ownerId } }], 'the button opens the language that holds the work')
  root.unmount()

  const blocked = mount({ type: Progress, key: null, props: { store: new LocalPracticeStore({ getItem() { throw new Error('blocked') }, setItem() {} }) } })
  assert.match(text(blocked.tree), /Браузер не даёт прочитать записи практики/); assert.doesNotMatch(text(blocked.tree), /пока нет|Начатые темы/); assert.ok(button(blocked, 'Показать все 136 тем'))
  blocked.unmount()
})

test('a chapter opens on the exercise that holds the work, in whatever language, and else on the first one', async () => {
  const started = (topicId: string, lessonId = 'optimizers') => { const root = open({ lessonId, topicId }), found = [text(all(root, node => node.type === 'button' && node.props['aria-pressed'])[0]).slice(0, 1), all(root, node => node.type === 'select').map(node => node.props.value)]; assert.equal(root.focused, undefined); root.unmount(); return found.flat() }
  const rust = (exerciseId: string) => practiceStorageKey({ releaseId: practiceRelease, exerciseId, language: 'rust' }), sgd = 'unit.optimizer.sgd', softmax = 'unit.transformer.attention.softmax'
  assert.deepEqual(started(sgd), ['1', 'python'], 'one topic needs no list of topics')
  values.set(rust(`${sgd}.transfer-b`), '{broken'); assert.deepEqual(started(sgd), ['3', 'python'], 'an unreadable record is work')
  await store().recordHelp({ releaseId: practiceRelease, exerciseId: `${sgd}.transfer-a`, language: 'rust' }, 'hint-0'); assert.deepEqual(started(sgd), ['2', 'python'], 'the first one of several')
  values.set(rust(`${softmax}.transfer-a`), JSON.stringify({ ...work, draft: { code: 'mine', revision: 1, updatedAt: at } }))
  assert.deepEqual(started('unit.transformer.attention', 'transformer'), ['2', softmax, 'python'], 'a chapter with two topics')
  const lesson = open({ lessonId: 'neuron' }); assert.equal(all(lesson, node => node.type === 'select')[0].props.value, practiceTopics.find(topic => topic.lessonId === 'neuron')!.id, 'the practice page has no chapter'); lesson.unmount()
})

test('code that storage refused opens the card of its own topic, and the chapter shows that code', async context => {
  const card = (topicId: string) => { const root = mount({ type: Provider, key: null, props: { children: { type: Section, key: null, props: { lessonId: 'neuron', topicId } } } }); context.after(root.unmount); return root }
  const own = card('unit.neuron.activation'), other = card('unit.neuron.dense'), shown = () => [own, other].map(root => all(root, node => node.type === 'lazy').length)
  const scope: PracticeScope = { releaseId: practiceRelease, exerciseId: 'unit.neuron.activation.transfer-b', language: 'rust' }
  const workspace = openScope(scope, { topicId: 'unit.neuron.activation', initialSelection: { topicId: 'unit.neuron.activation', scope } })
  full = true
  type(workspace, 'fn mine() {}'); await settle(workspace, own, other)
  assert.equal(values.size, 0); assert.deepEqual(shown(), [1, 0]); assert.doesNotMatch(text(own.tree), /Практика открыта/)
  const account = (ownerId: string) => window.dispatchEvent(new CustomEvent('rustml-practice-change', { detail: { exerciseId: 'unit.neuron.dense.guided', ownerId } }))
  account('user-a'); await settle(own, other); assert.deepEqual(shown(), [1, 0], 'the code of an account does not open the card of a guest')
  const lesson = open({ lessonId: 'neuron', topicId: 'unit.neuron.activation' })
  assert.equal(editor(lesson).props.value, 'fn mine() {}')
  full = false; type(lesson, 'fn mine() { }'); await settle(lesson, workspace)
  assert.equal(store().read(scope).draft!.code, 'fn mine() { }')
  lesson.unmount(); workspace.unmount()
})

test('the review asks three met questions, stores one answer for each and takes the focus along', async () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, n)).toISOString(), scopeOf = (exerciseId: string): PracticeScope => ({ releaseId: practiceRelease, exerciseId, language: 'rust' })
  const met = ['unit.neuron.affine.guided', 'concept.dot-product.guided', 'unit.loss.mse.guided'], put = (id: string, n: number) => values.set(practiceStorageKey(scopeOf(id)), JSON.stringify({ ...work, history: [{ answer: 0, correct: true, at: day(n), draftRevision: 0 }] }))
  const openReview = () => mount({ type: Review, key: null, props: { topics: readLearningProgress(store(), practiceTopics, practiceRelease).topics, store: store() } })
  put(met[0], 1); put(met[1], 2)
  const waiting = openReview(); assert.equal(text(waiting.tree), '', 'two met topics are not enough'); waiting.unmount()
  put(met[2], 3)
  const root = openReview(), title = () => text(all(root, node => node.type === 'h3')[0]), press = async (name: string) => { root.focused = undefined; button(root, name).props.onClick(); await settle(root) }
  assert.match(text(root.tree), /^Повторить знакомое3 вопроса из тем, где вы уже отвечали\./); assert.equal(root.focused, undefined)
  await press('Начать'); assert.equal(title(), 'Вопрос 1 из 3 · Взвешенная сумма и bias'); assert.equal(root.focused, 'h3')
  assert.equal(text(all(root, node => node.type === 'details')[0]), 'Условие заданияРеализуйте affine(x,w,b). bias добавляется к полной сумме, не к каждому произведению.z=Σᵢxᵢwᵢ+bТочные требования к коду: Векторы — непустые, длина 1–64, формы совпадают, числа конечны в ±10000; исходные данные не менять. Невалидный вход: ValueError/RangeError/InputError (Python wrong types может дать TypeError). Сравнение atol=1e−12, rtol=1e−10.')
  assert.ok(!button(root, 'К объяснению') && !all(root, node => node.type === 'a').length)
  assert.doesNotMatch(text(root.tree), /Вы уже отвечали:/)
  await answerWith(root, met[0], false)
  await answerWith(root, met[0], true)
  assert.match(text(quiz(root)), /✓ Верно(?! с)/); assert.equal(all(root, node => node.type === 'a').length, 1)
  assert.deepEqual(store().read(scopeOf(met[0])).history.map(entry => entry.correct), [true, false, true], 'the first answer stays the first')
  await press('Следующий вопрос →'); assert.equal(root.focused, 'h3'); await press('Пропустить вопрос →')
  await answerWith(root, met[2], true); await press('Закончить повторение')
  assert.equal(root.focused, 'h3'); assert.match(text(root.tree), /Повторение законченоСразу верно: 1 из 2\.Взвешенная сумма и bias — к объяснениюНачать ещё раз$/)
  assert.equal(values.size, 3); assert.deepEqual(met.map(id => store().read(scopeOf(id)).history.length), [3, 1, 2])
  root.unmount()
  put(met[0], 4); values.set(practiceStorageKey(scopeOf(met[1])), JSON.stringify({ ...work, history: [1, 2].map(n => ({ answer: 1, correct: false, at: day(n), draftRevision: 0 })) }))
  const missed = openReview()
  for (const step of ['Начать', 'Показать разбор']) { button(missed, step).props.onClick(); await settle(missed) }
  await answerWith(missed, met[1], true); assert.match(text(quiz(missed)), /Верно, но уже после разбора/)
  for (const step of ['Следующий вопрос →', 'Пропустить вопрос →', 'Закончить повторение']) { button(missed, step).props.onClick(); await settle(missed) }
  assert.match(text(missed.tree), /Сразу верно: 0 из 1\..+ — к объяснениюНачать ещё раз$/, 'an answer after the explanation is not right at once'); missed.unmount()
  values.set(practiceStorageKey(scopeOf(met[1])), JSON.stringify({ ...work, history: [1, 2].map(n => ({ answer: 1, correct: false, at: day(n), draftRevision: 0 })) }))
  const read = openReview()
  for (const step of ['Начать', 'Показать разбор', 'Следующий вопрос →', 'Пропустить вопрос →', 'Закончить повторение']) { button(read, step).props.onClick(); await settle(read) }
  assert.match(text(read.tree), /Сразу верно: 0 из 1\..+ — к объяснениюНачать ещё раз$/, 'an explanation opened without an answer is not a skip'); read.unmount()
  put(met[0], 4); put(met[2], 5); values.set(practiceStorageKey(scopeOf(met[1])), JSON.stringify({ ...work, history: [{ answer: 1, correct: false, at: day(1), draftRevision: 0 }] }))
  full = true
  for (const [right, said] of [[false, /Снова не совпало.*выберите снова: К объяснению/], [true, /Верно с 3-й попытки/]] as const) {
    const round = openReview(); button(round, 'Начать').props.onClick(); await settle(round)
    await answerWith(round, met[1], right); assert.match(text(quiz(round)), said, 'a refused answer of an earlier round counts'); round.unmount()
  }
  full = false
  const blocked = mount({ type: Review, key: null, props: { topics: readLearningProgress(new LocalPracticeStore({ getItem() { throw new Error('blocked') }, setItem() {} }), practiceTopics, practiceRelease).topics, store: store() } })
  assert.equal(text(blocked.tree), '', 'nothing is promised where no answer can be kept'); blocked.unmount()
})

test('signing out ends as a guest and keeps the keyboard focus in the account panel', async context => {
  for (const moved of [false, true]) {
    values.set(sessionKey, JSON.stringify(auth)); requests = []
    const root = openAccount(context)
    let headings = 0
    all(root, node => node.type === 'h2')[0].props.ref.current = { focus: () => { headings++ } }
    await settle(root)
    assert.deepEqual(requests, ['user']); assert.equal(headings, 0, 'restoring a session on load moves no focus')
    document.activeElement = moved ? {} : body
    button(root, 'Выйти из аккаунта').props.onClick(); root.render(); await settle(root)
    assert.deepEqual(requests, ['user', 'logout?scope=local'])
    assert.ok(!values.has(sessionKey)); assert.match(text(root.tree), /Вы вышли из аккаунта в этом браузере/)
    assert.equal(headings, moved ? 0 : 1)
    root.unmount()
  }
})

test('signing up, asking for the letter again and signing in keep the keyboard focus in the account panel', { timeout: 10_000 }, async context => {
  const root = openAccount(context)
  let headings = 0
  all(root, node => node.type === 'h2')[0].props.ref.current = { focus: () => { headings++ } }
  await settle(root)
  const submit = () => all(root, node => node.type === 'form')[0].props.onSubmit({ preventDefault() {}, currentTarget: { elements: { namedItem: () => ({}) } } })
  const act = async (run: () => void) => { requests = []; headings = 0; run(); root.render(); do await settle(root); while (all(root, node => node.props.className === 'practice-account-auth')[0].props['aria-busy']); return [requests.map(request => request.split('?')[0]), headings] }
  button(root, 'Создать аккаунт').props.onClick(); root.render()
  assert.deepEqual(await act(submit), [['signup'], 1])
  assert.deepEqual(await act(() => button(root, 'Запросить письмо повторно').props.onClick()), [['resend'], 1])
  button(root, 'Вернуться ко входу').props.onClick(); root.render()
  assert.deepEqual(await act(submit), [['token'], 1])
  assert.match(text(root.tree), /Вы вошли: a@example\.com/)
})

test('returning to the page offline is silent, and the session is checked when the network is back', async context => {
  values.set(sessionKey, JSON.stringify(auth))
  const root = openAccount(context), alerts = () => all(root, node => node.props.role === 'alert' && node.props.className === 'practice-account-error').length
  await settle(root)
  requests = []; network.onLine = false
  values.set(sessionKey, JSON.stringify({ ...auth, expires_at: 1 }))
  window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); tick(); await settle(root)
  assert.deepEqual(requests, []); assert.equal(alerts(), 0)
  network.onLine = true
  window.dispatchEvent(new Event('online')); await settle(root)
  assert.deepEqual(requests, ['token?grant_type=refresh_token', 'user']); assert.equal(alerts(), 0)
})

test('a login callback is exchanged once and its code leaves the address', async context => {
  values.set(`${sessionKey}:pkce`, 'verifier')
  window.location.search = '?code=code-a'
  try {
    const root = openAccount(context); await settle(root)
    assert.deepEqual(requests, ['token?grant_type=pkce'])
    assert.equal(address, '/learning/#practice')
    assert.match(text(root.tree), /Вы вошли: a@example\.com/)
  } finally { window.location.search = '' }
})

test('a click inside a number field keeps the typed draft, and a spinner step applies its number', async () => {
  const { Range } = await server.ssrLoadModule('/src/ui.tsx'), sent: number[] = []
  const root = mount({ type: Range, key: null, props: { label: 'x', value: -1, min: -3, max: 3, onChange: (next: number) => sent.push(next) } })
  const input = { value: '-1', validity: { valid: true }, get valueAsNumber() { return Number(this.value) } }, event = { target: input, currentTarget: input }
  const fire = (name: string) => { all(root, node => node.props.type === 'number')[0].props[name]?.(event); root.render() }
  const enter = (value: string) => { input.value = value; fire('onChange') }
  enter('2'); fire('onPointerDown'); fire('onPointerUp')
  assert.deepEqual(sent, [], 'the click only places the caret')
  fire('onPointerDown'); enter('2.1'); fire('onPointerUp')
  assert.deepEqual(sent, [2.1])
})

test('the name of the minimum stays on the other side of the gradient plot than the step', async () => {
  const { ConceptLesson } = await server.ssrLoadModule('/src/ConceptLesson.tsx')
  const root = mount({ type: ConceptLesson, key: null, props: { id: 'gradient' } })
  const label = (name: string) => all(root, node => node.type === 'text' && text(node) === name)[0].props
  assert.ok(label('шаг').x > 170 && label('минимум').x < 170 && label('минимум').textAnchor === 'end')
  all(root, node => node.type === 'input' && node.props.type === 'range')[0].props.onChange({ target: { value: '-2' } }); root.render()
  assert.ok(label('шаг').x < 170 && label('минимум').x > 170 && label('минимум').textAnchor === 'start')
})

test('∇L and the step never cover the names of the minimum and the contours, and a zero step has no arrow', async () => {
  const { ConceptLesson } = await server.ssrLoadModule('/src/ConceptLesson.tsx')
  const root = mount({ type: ConceptLesson, key: null, props: { id: 'gradient' } })
  const set = (index: number, value: number) => { all(root, node => node.type === 'input' && node.props.type === 'range')[index].props.onChange({ target: { value: String(value) } }); root.render() }
  // Widths in the 16 px font of narrow screens, measured in Chrome.
  const widths: Record<string, number> = { '∇L': 18, 'шаг': 28, 'минимум': 70, 'L=3': 28, 'L=6': 28, 'L=12': 36, 'L=24': 36 }, covered: string[] = []
  for (const eta of [.1, .2, .3]) for (const x of [-2.5, -.6, -.1, 0, .1, .6, 2.5]) for (let y = -20; y <= 20; y++) {
    set(0, x); set(1, y / 10); set(2, eta)
    const names = all(root, node => node.type === 'text' && text(node) in widths).map(node => {
      const width = widths[text(node)], centre = node.props.x + (node.props.textAnchor === 'middle' ? 0 : node.props.textAnchor === 'end' ? -width / 2 : width / 2)
      // The name of the minimum stands on its baseline, the others are centred.
      return { name: text(node), width, x: centre, y: Number(node.props.y) - (node.props.dominantBaseline ? 0 : 5) }
    })
    for (const moving of names.filter(item => ['∇L', 'шаг'].includes(item.name))) for (const fixed of names.filter(item => !['∇L', 'шаг'].includes(item.name))) {
      if (Math.abs(moving.x - fixed.x) < (moving.width + fixed.width) / 2 && Math.abs(moving.y - fixed.y) < 13) covered.push(`${moving.name} on ${fixed.name} at ${[x, y / 10, eta]}`)
    }
  }
  assert.deepEqual(covered, [])
  const arrows = () => all(root, node => node.type === 'line' && node.props.markerEnd).length
  assert.equal(arrows(), 3); set(2, 0); assert.equal(arrows(), 2)
  set(2, .1); set(0, 0); set(1, 0); assert.equal(arrows(), 1, 'only u is left at the minimum')
})

test('a concept dialog has no link to itself, while the practice page keeps the link', () => {
  const link = 'К объяснению'
  const dialog = open({ lessonId: 'math', topicId: 'concept.gradient' }), workspace = open({ lessonId: 'math' })
  assert.ok(!text(dialog.tree).includes(link))
  assert.ok(text(workspace.tree).includes(link))
  dialog.unmount(); workspace.unmount()
})
