import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { cloneElement, createElement as h, isValidElement, useState, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer, type ViteDevServer } from 'vite'
import { practiceRelease, practiceTopics } from '../src/practice/all-catalog.ts'
import { hasStoredPractice, LocalPracticeStore, practiceStorageKey } from '../src/practice/local-progress.ts'

const started = 'unit.neuron.affine', untouched = 'unit.neuron.dense'
const key = (exerciseId: string, ownerId?: string) => practiceStorageKey({ releaseId: practiceRelease, exerciseId, language: 'rust', ownerId })
const storage = (records: Record<string, string>) => ({ length: Object.keys(records).length, key: (index: number) => Object.keys(records)[index] ?? null, getItem: (name: string) => records[name] ?? null, setItem: (name: string, value: string) => { records[name] = value } })

test('stored work is found by topic and owner, and only in keys of practice records', () => {
  const guest = storage({ [key(started + '.guided')]: '' }), owner = storage({ [key(started + '.guided', 'user-a')]: '' })
  assert.deepEqual([undefined, 'user-a', 'user-b'].map(id => hasStoredPractice(guest, started, id)), [true, false, false])
  assert.deepEqual([undefined, 'user-a', 'user-b'].map(id => hasStoredPractice(owner, started, id)), [false, true, false])
  assert.equal(hasStoredPractice(guest, untouched), false)
  assert.equal(hasStoredPractice(storage({ [key('unit.neuron.affine2.guided')]: '' }), started), false)
  assert.equal(hasStoredPractice(storage({ 'rustml-practice:v1:{broken': '', 'rustml-practice:v1:null': '', 'rustml-practice:v1:[1,2,3]': '', [`rustml-practice:language:${practiceRelease}`]: 'rust' }), started), false)
  assert.equal(hasStoredPractice(guest, undefined), false); assert.equal(hasStoredPractice(undefined, started), false)
  for (const topic of practiceTopics) for (const exercise of topic.exercises) assert.ok(hasStoredPractice(storage({ [key(exercise.id)]: '' }), topic.id), exercise.id)
})

test('a damaged record still counts as stored work', () => {
  const damaged = storage({ [key(started + '.guided')]: '{damaged' })
  assert.throws(() => new LocalPracticeStore(damaged).read({ releaseId: practiceRelease, exerciseId: started + '.guided', language: 'rust' }), { kind: 'corrupt' })
  assert.equal(hasStoredPractice(damaged, started), true)
})

type View = (props: object) => ReactElement<any>
let server: ViteDevServer, PracticeSection: View, PracticeCloudProvider: View, PracticeWorkspace: View
const originalWindow = globalThis.window
const useStorage = (window: object) => { globalThis.window = window as Window & typeof globalThis }
before(async () => {
  server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  ({ PracticeSection, PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx'));
  ({ PracticeWorkspace } = await server.ssrLoadModule('/src/practice/PracticeWorkspace.tsx'))
})
after(async () => { globalThis.window = originalWindow; await server.close() })

type Act = (section: ReactElement<any>, go: (topicId: string) => void) => void
/** The section that stays mounted while the acts run; React keeps its state between the passes of one render. */
function shown(topicId: string, ...acts: Act[]) {
  let section!: ReactElement<any>
  renderToStaticMarkup(h(() => {
    const [topic, go] = useState(topicId)
    section = PracticeSection({ lessonId: 'neuron', topicId: topic })
    acts.shift()?.(section, go)
    return section
  }))
  return section
}
/** The card or the practice, without the parent that both share. */
const content = (section: ReactElement<any>): ReactElement<any> => section.type === 'div' ? section.props.children : section
const isClosed = (section: ReactElement<any>) => content(section).type === 'section'
const openButton = (section: ReactElement<any>) => content(section).props.children[2].props.children
const opened = (section: ReactElement<any>) => { const [message, collapse] = content(section).props.children.props.children; return { message, collapse } }

test('the state of one mounted section follows the chapter', () => {
  useStorage({ localStorage: storage({ [key(started + '.transfer-a')]: '{damaged' }) })
  assert.ok(isClosed(shown(untouched))); assert.ok(!isClosed(shown(started)))
  assert.ok(isClosed(shown(started, (_, go) => go(untouched))))
  assert.ok(isClosed(shown(untouched, section => openButton(section).props.onClick(), (_, go) => go('unit.neuron.activation'))))
  const reopened = shown(untouched, section => openButton(section).props.onClick(), (_, go) => go(started))
  assert.ok(!isClosed(reopened)); assert.ok(!opened(reopened).message, 'a change of the chapter does not take the focus')
})

test('the card and the opened practice share one parent, so the browser has something on the screen to hold in place', () => {
  useStorage({ localStorage: storage({}) })
  const card = shown(untouched), practice = shown(untouched, section => openButton(section).props.onClick())
  assert.ok(isClosed(card) && !isClosed(practice))
  assert.deepEqual([card, practice].map(section => section.type), ['div', 'div'])
})

test('opening and collapsing move the focus, and a section that is always open has no collapse button', () => {
  useStorage({ localStorage: storage({ [key(started + '.guided')]: '' }) })
  const focusOptions = (element: ReactElement<any>) => { const calls: unknown[] = []; element.props.ref({ focus: (options: unknown) => calls.push(options) }); return calls }
  assert.ok(!openButton(shown(untouched)).props.ref)
  const byClick = opened(shown(untouched, section => openButton(section).props.onClick()))
  assert.equal(byClick.message.props.children, 'Практика открыта.'); assert.equal(byClick.message.props.tabIndex, -1)
  assert.deepEqual(focusOptions(byClick.message), [{ preventScroll: true }])
  assert.ok(!opened(shown(started)).message)
  const collapsed = shown(started, section => opened(section).collapse.props.children.props.onClick())
  assert.ok(isClosed(collapsed)); assert.deepEqual(focusOptions(openButton(collapsed)), [undefined], 'the button may be below the screen')
  for (const props of [{ defaultOpen: true }, { initialSelection: {} }]) {
    let section!: ReactElement<any>
    renderToStaticMarkup(h(() => section = PracticeSection({ lessonId: 'neuron', topicId: untouched, ...props })))
    assert.ok(!isClosed(section)); assert.ok(!opened(section).collapse)
  }
})

test('a label names the topic in the heading and in the button, and without it the card keeps its text', () => {
  useStorage({ localStorage: storage({}) })
  const names = (props: object) => {
    const card = renderToStaticMarkup(h(() => PracticeSection({ lessonId: 'neuron', topicId: untouched, ...props })))
    return ['h3', 'button'].map(tag => card.match(new RegExp(`<${tag}[^>]*>(.*?)</${tag}>`))![1].replace(/<[^>]*>/g, ''))
  }
  assert.deepEqual(names({ label: 'активация' }), ['Практика кодом — по желанию: активация', 'Открыть практику: активация'])
  assert.deepEqual(names({}), ['Практика кодом — по желанию', 'Открыть практику'])
})

test('blocked storage leaves the closed card usable', () => {
  useStorage({ get localStorage() { throw new Error('blocked') } })
  assert.ok(isClosed(shown(started)))
  assert.ok(!isClosed(shown(started, section => openButton(section).props.onClick())))
})

/** A window for the whole #practice page, and a store that writes to the same records. */
function practicePage() {
  const records = storage({})
  useStorage({ localStorage: records, location: { origin: 'http://localhost', pathname: '/', search: '', hash: '#practice' }, addEventListener() {}, removeEventListener() {}, dispatchEvent() {} })
  return new LocalPracticeStore(records, async (_name, action) => action())
}
const work = (exerciseId: string, ownerId?: string) => ({ releaseId: practiceRelease, exerciseId, language: 'rust' as const, ownerId })

test('the practice page starts with the last work and the chooser, and the account stands last', async () => {
  const store = practicePage()
  const blocks = () => renderToStaticMarkup(h(PracticeCloudProvider, null, h(PracticeWorkspace)))
    .match(/practice-resume|Аккаунт и черновики ↓|practice-navigation|Загружаем практику|practice-review|Ваши черновики и аккаунт/g)
  const page = ['Аккаунт и черновики ↓', 'practice-navigation', 'Загружаем практику', 'Ваши черновики и аккаунт']
  assert.deepEqual(blocks(), page)
  await store.saveDraft(work(started + '.guided'), 'fn main() {}', 0)
  assert.deepEqual(blocks(), ['practice-resume', ...page])
  const [first, second, third] = [started, 'unit.loss.mse', 'concept.dot-product'].map(topic => work(topic + '.guided'))
  await store.recordQuiz(first, 0, false); await store.recordQuiz(second, 0, false)
  assert.deepEqual(blocks(), ['practice-resume', ...page], 'two met topics are not enough for a review, so nothing is shown')
  await store.recordQuiz(third, 0, false)
  assert.deepEqual(blocks(), ['practice-resume', ...page.slice(0, 3), 'practice-review', ...page.slice(3)])
})

test('the result of a login stands above the chooser, and an error wins over the status', async () => {
  const store = practicePage()
  await store.saveDraft(work(started + '.guided', 'user-a'), 'fn main() {}', 0)
  const page = (account: object) => renderToStaticMarkup(h(() => {
    const provider = PracticeCloudProvider({ children: h(PracticeWorkspace) })
    return cloneElement(provider, { value: { ...provider.props.value, cloud: {}, ...account } })
  }))
  const order = (html: string, ...texts: string[]) => { const at = texts.map(text => html.indexOf(text)); assert.ok(at[0] >= 0); assert.deepEqual(at, [...at].sort((a, b) => a - b), texts.join(', ')) }
  const signedIn = { user: { id: 'user-a', email: 'a@example.com' }, status: 'Аккаунт подключён.' }
  order(page(signedIn), 'Последняя работа этого аккаунта', '<span role="status">Аккаунт подключён.</span>', 'Практика по темам', 'Вы вошли: a@example.com')
  order(page({ status: 'Аккаунт подключён.', error: 'Вход через GitHub не завершён. Повторите вход.' }), '<span role="status">Вход через GitHub не завершён. Повторите вход.</span>', 'Практика по темам')
})

test('one click on a search result opens its exercise', () => {
  practicePage()
  const all = (node: ReactNode, match: (element: ReactElement<any>) => boolean): ReactElement<any>[] => Array.isArray(node) ? node.flatMap(child => all(child, match))
    : isValidElement<{ children?: ReactNode }>(node) ? [...match(node) ? [node] : [], ...all(node.props.children, match)] : []
  const results = () => all(page, element => element.type === 'li').map(row => row.props.children as ReactElement<any>)
  let page!: ReactElement<any>
  const acts = [
    () => all(page, element => element.props.type === 'search')[0].props.onChange({ target: { value: 'градиент' } }),
    () => {
      assert.ok(results().length > 1); assert.ok(results().every(button => button.type === 'button' && button.props.type === 'button'))
      assert.equal(renderToStaticMarkup(results()[1].props.children[0]) + renderToStaticMarkup(results()[1].props.children[1]), '<strong>Один шаг SGD</strong><span>Оптимизаторы</span>')
      results()[1].props.onClick()
    },
  ]
  renderToStaticMarkup(h(PracticeCloudProvider, null, h(() => { page = PracticeWorkspace({}); acts.shift()?.(); return page })))
  const { lessonId, initialSelection } = all(page, element => element.type === PracticeSection)[0].props
  assert.deepEqual([lessonId, initialSelection.topicId, initialSelection.scope.exerciseId], ['optimizers', 'unit.optimizer.sgd', 'unit.optimizer.sgd.guided'])
})
