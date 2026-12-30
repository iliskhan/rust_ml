import { useExplanationAnchor } from './useCourseSection';
import { explanationHref, lastPlace, lessonRoute, networkChapters, reloadHash, rememberPlace, updateEntry } from './lesson-routing';
import { focusReadingPlace } from './LessonOutline';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { ConceptLink, LearningActivity, LearningProvider, useLearning } from './learning-context';
import { getConcept } from './concepts';
import { ConceptSearch } from './ConceptSearch';
import { LessonPicture } from './LessonPicture';
import { Overview } from './Overview';
import { PracticeCloudProvider } from './practice/PracticeCloudProvider';
import { ExplorerLoading, SectionBoundary, SectionLoadError } from './SectionBoundary';
import { lessonList, lessonTitle } from './lessonList';
import { parseRoute, routeSteps, studyRoutes } from './curriculum';
import { practiceChapterIds } from './practice/placement';
import { plural } from './format';
import { rememberOpened } from './section-facts';
import { browserStorage } from './practice/local-progress';
import './landing.css';

const FirstSteps = lazy(() => import('./FirstSteps').then(module => ({ default: module.FirstSteps })));
const NeuronLesson = lazy(() => import('./Foundations').then(module => ({ default: module.NeuronLesson })));
const LossLesson = lazy(() => import('./Foundations').then(module => ({ default: module.LossLesson })));
const BackpropLesson = lazy(() => import('./Foundations').then(module => ({ default: module.BackpropLesson })));
const NetworkLesson = lazy(() => import('./Experiments').then(module => ({ default: module.NetworkLesson })));
const OptimizerLesson = lazy(() => import('./Experiments').then(module => ({ default: module.OptimizerLesson })));
const CurriculumView = lazy(() => import('./CurriculumView').then(module => ({ default: module.CurriculumView })));
const RefreshCards = lazy(() => import('./RefreshCards').then(module => ({ default: module.RefreshCards })));
const KnowledgeExplorer = lazy(() => import('./KnowledgeExplorer').then(module => ({ default: module.KnowledgeExplorer })));
const PracticeWorkspace = lazy(() => import('./practice/PracticeWorkspace').then(module => ({ default: module.PracticeWorkspace })));

const ArchitectureLesson = lazy(() => import('./ArchitectureLesson').then(module => ({ default: module.ArchitectureLesson })));
const Word2vecLab = lazy(() => import('./Word2vecLab').then(module => ({ default: module.Word2vecLab })));
const TransformerCourse = lazy(() => import('./TransformerCourse').then(module => ({ default: module.TransformerCourse })));
const AdvancedArchitecturesCourse = lazy(() => import('./AdvancedArchitecturesCourse').then(module => ({ default: module.AdvancedArchitecturesCourse })));
const FrontierCourse = lazy(() => import('./FrontierCourse').then(module => ({ default: module.FrontierCourse })));
const VAECourse = lazy(() => import('./VAECourse').then(module => ({ default: module.VAECourse })));
const GANCourse = lazy(() => import('./GANCourse').then(module => ({ default: module.GANCourse })));
const DiffusionCourse = lazy(() => import('./DiffusionCourse').then(module => ({ default: module.DiffusionCourse })));
const GNNCourse = lazy(() => import('./GNNCourse').then(module => ({ default: module.GNNCourse })));
const RLCourse = lazy(() => import('./RLCourse').then(module => ({ default: module.RLCourse })));

// Names and groups are in lessonList.ts, in the same order.
const lessons = [
  { id: 'map', component: Overview },
  { id: 'curriculum', component: CurriculumView },
  { id: 'start', component: FirstSteps },
  { id: 'refresh', component: RefreshCards },
  { id: 'neuron', component: NeuronLesson },
  { id: 'loss', component: LossLesson },
  { id: 'backprop', component: BackpropLesson },
  { id: 'optimizers', component: OptimizerLesson },
  { id: 'network', component: NetworkLesson },
  { id: 'architectures', component: ArchitectureLesson },
  { id: 'word2vec', component: Word2vecLab },
  { id: 'transformer', component: TransformerCourse },
  { id: 'advanced', component: AdvancedArchitecturesCourse },
  { id: 'vae', component: VAECourse },
  { id: 'gan', component: GANCourse },
  { id: 'diffusion', component: DiffusionCourse },
  { id: 'gnn', component: GNNCourse },
  { id: 'rl', component: RLCourse },
  { id: 'frontiers', component: FrontierCourse },
  { id: 'practice', component: PracticeWorkspace },
  { id: 'sources', component: Sources },
];
const lessonInfo = new Map(lessonList.map(lesson => [lesson.id, lesson]));
const lessonGroups = [...new Set(lessonList.map(lesson => lesson.group))];
const storedNote = 'Если браузер разрешает хранение, в нём остаются отметки миссий и проекта, ответы и напоминания в карточках, ответы на вопросы в разборах понятий, последний раздел, список открытых разделов, выбранный маршрут, лаборатория границ и черновики практики. Числа в остальных опытах живут до перезагрузки страницы.';

function getLesson() { return lessons.find(l => l.id === lessonRoute(window.location.hash).lessonId) ?? lessons[0]; }

/** The steps of the stored route that this lesson holds, and the step that comes after them. */
function routePlace(lessonId: string) {
  let stored: string | null = null;
  try { stored = browserStorage.getItem('rustml-study-route'); } catch { /* Without storage no route is known. */ }
  // parseRoute(null) is the beginner route, but nobody has chosen it yet.
  if (!stored) return null;
  const id = parseRoute(stored), steps = routeSteps(id), mine = steps.flatMap((step, i) => step.lesson === lessonId ? [i] : []);
  if (!mine.length) return null;
  const last = mine.at(-1)!, next = steps.findIndex((step, i) => i > mine[0] && step.lesson && step.lesson !== lessonId), step = steps[next];
  // A step without a lesson is a concept, which opens over this lesson.
  const between = steps.findIndex((step, i) => i > mine[0] && i < next && !step.lesson), concept = steps[between]?.concept;
  return {
    line: `Маршрут «${studyRoutes.find(route => route.id === id)!.label}»: ${mine.length === 1 ? `шаг ${last + 1}` : `шаги ${last - mine[0] < mine.length ? `${mine[0] + 1}–${last + 1}` : new Intl.ListFormat('ru').format(mine.map(i => String(i + 1)))}`} из ${steps.length}`,
    label: step ? 'Следующий шаг маршрута' : mine.length > 1 ? 'Маршрут заканчивается в этом уроке' : 'Это последний шаг маршрута',
    concept: concept ? { id: concept, title: `Шаг ${between + 1}: ${getConcept(concept)!.title.split(':')[0].toLowerCase()}` } : undefined,
    next: step && { href: step.chapter ? explanationHref(step.lesson!, step.chapter) : `#${step.lesson}`, title: lessonTitle(step.lesson!) },
  };
}

/** `nth`: a page can repeat a heading, such as «По желанию». */
type Place = { heading?: string; nth?: number; offset: number; y: number };
const headings = (main: HTMLElement, text?: string) => [...main.querySelectorAll('h1, h2, h3')].filter(e => !e.closest('details') && e.getClientRects().length && (text === undefined || e.textContent === text));

/** The reading place by the last heading above it: practice that opens in a hidden lesson makes the text above longer, and a reload loads blocks late. */
function readingPlace(main: HTMLElement): Place {
  const heading = headings(main).filter(e => e.getBoundingClientRect().top <= 140).at(-1);
  if (!heading) return { offset: 0, y: window.scrollY };
  // Open practice is closed after a reload and its headings are gone: `y` then puts its card in the middle of the window.
  const panel = heading.closest('.practice-panel');
  return { heading: heading.textContent, nth: headings(main, heading.textContent).indexOf(heading), offset: heading.getBoundingClientRect().top, y: window.scrollY + (panel ? panel.getBoundingClientRect().top - .5 * window.innerHeight : 0) };
}

/** Moves the page to the place and holds it there while lazy blocks and the jump to a chapter can still move it, or until the reader acts in the loaded lesson. Returns the stop. */
function holdPlace(main: HTMLElement, place: Place) {
  const held = new AbortController(), stop = () => held.abort(), start = performance.now();
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(type, () => { if (!main.querySelector('.lesson-body:not([hidden]) > .lesson-loading')) stop(); }, { signal: held.signal, capture: true, passive: true });
  let missed = start;
  const step = () => {
    if (held.signal.aborted) return;
    const heading = headings(main, place.heading ?? '')[place.nth ?? 0], now = performance.now();
    const top = heading ? window.scrollY + heading.getBoundingClientRect().top - place.offset : place.y;
    window.scrollTo({ top, behavior: 'instant' });
    if (place.heading !== undefined && !heading || Math.abs(window.scrollY - top) > 1) missed = now;
    if (now - missed < 500 && now - start < 10_000) requestAnimationFrame(step);
    else {
      stop();
      // The jump to a chapter has left the focus on its heading, far from the place: the next Tab would throw the page there.
      const focused = document.activeElement?.getBoundingClientRect();
      if (focused && document.activeElement !== main && main.contains(document.activeElement) && (focused.bottom < 0 || focused.top > window.innerHeight)) focusReadingPlace();
    }
  };
  step();
  return stop;
}

/** Keeps the reading place in the entry of the history, for a reload and for Back. `undefined`: a link has just made the entry. `null`: the reader has not scrolled in it. */
const entryPlace = (): Place | null | undefined => window.history.state?.place;
const setEntryPlace = (place: Place | null) => updateEntry({ place });

/** The first lesson of the page. After a reload its address names the part that was open. */
function firstLesson() {
  const { hash } = window.location, [visit] = (window.performance?.getEntriesByType('navigation') ?? []) as PerformanceNavigationTiming[];
  const next = visit?.type === 'reload' ? reloadHash(hash, lastPlace(browserStorage, lessonList.map(item => item.id))) : hash;
  // `tab`: the page wrote this address itself, so Back to it keeps the scroll position.
  if (next !== hash) updateEntry({ tab: true }, next);
  return getLesson();
}

export function App() {
  return <LearningProvider><PracticeCloudProvider><LearningShell /></PracticeCloudProvider></LearningProvider>;
}

function LearningShell() {
  useExplanationAnchor();
  const [searchOpen, setSearchOpen] = useState(false);
  const [lesson, setLesson] = useState(firstLesson);
  const info = lessonInfo.get(lesson.id)!;
  const [visited, setVisited] = useState(() => [lesson.id]);
  const main = useRef<HTMLElement>(null);
  const left = useRef(new Map<string, { place: Place; focus: Element | null }>());
  const releasePlace = useRef(() => {});
  const previousRoute = useRef(lesson.id);
  const routeChanged = useRef(false);
  const [navOpen, setNavOpen] = useState(false);
  const navButton = useRef<HTMLButtonElement>(null);
  function closeNav() {
    if (!navOpen) return;
    setNavOpen(false);
    navButton.current?.focus({ preventScroll: true });
  }
  const { navigation, close, openConcept, returnFocus } = useLearning();
  const closeExplorer = useRef(close);
  closeExplorer.current = close;
  useEffect(() => {
    const originalScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    // The cards are not a place in the course: «Продолжить» must still lead to the lesson that was open before them.
    const remember = () => {
      const id = lessonRoute(window.location.hash).lessonId;
      if (id !== 'refresh' && lessonInfo.has(id)) rememberPlace(browserStorage, window.location.hash);
      if (lessonInfo.has(id)) rememberOpened(browserStorage, id);
    };
    remember();
    // A link can make a new entry between a scroll and its scrollend. That place belongs to the entry before.
    const save = () => {
      if (entryPlace() === undefined) return;
      setEntryPlace(readingPlace(main.current!));
      // #network has no outline. Its plain address shows the first chapter, which becomes the last place when the reader has come to its heading.
      const [{ heading, places }] = networkChapters, top = window.location.hash === '#network' && document.getElementById(heading)?.getBoundingClientRect().top;
      if (typeof top === 'number' && top <= .4 * window.innerHeight) rememberPlace(browserStorage, explanationHref('network', places[0]));
    };
    /** Within one lesson only an entry with a place moves the page. */
    const enter = () => {
      const place = entryPlace();
      if (place) releasePlace.current = holdPlace(main.current!, place);
      else setEntryPlace(null);
    };
    enter();
    const handle = (event: HashChangeEvent) => {
      remember();
      releasePlace.current();
      setNavOpen(false);
      const next = getLesson();
      if (next.id === previousRoute.current) {
        // openExplanation sends its own event for a link to the open chapter: that is a click, so it moves to the heading.
        if (event.isTrusted) enter();
        return;
      }
      left.current.set(previousRoute.current, { place: readingPlace(main.current!), focus: main.current!.contains(document.activeElement) ? document.activeElement : null });
      previousRoute.current = next.id;
      routeChanged.current = true;
      closeExplorer.current();
      setSearchOpen(false);
      setLesson(next);
      setVisited(ids => ids.includes(next.id) ? ids : [...ids, next.id]);
    };
    window.addEventListener('hashchange', handle);
    window.addEventListener('scrollend', save);
    return () => { window.removeEventListener('hashchange', handle); window.removeEventListener('scrollend', save); releasePlace.current(); window.history.scrollRestoration = originalScrollRestoration; };
  }, []);
  // Before the page itself is scrolled below. The link is not displayed while the list of a phone is closed.
  useLayoutEffect(() => {
    const row = document.querySelector('#lesson-nav [aria-current=page]');
    // The next lesson of the same group leaves `open` true, so React does not open a group that the reader folded.
    row?.closest('details')?.setAttribute('open', '');
    row?.scrollIntoView({ block: 'nearest' });
  }, [lesson.id, navOpen]);
  useLayoutEffect(() => {
    if (!routeChanged.current) return;
    routeChanged.current = false;
    const place = entryPlace(), last = left.current.get(lesson.id);
    if (!place) setEntryPlace(null);
    if (lessonRoute(window.location.hash).topicId && history.state?.tab !== true && !place) return;
    // Back returns the focus to the link that was used; a link moves it to the title.
    if (place !== undefined && last?.focus instanceof HTMLElement) last.focus.focus({ preventScroll: true });
    if (place === undefined || document.activeElement !== last?.focus) main.current!.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    releasePlace.current = holdPlace(main.current!, place ?? last?.place ?? { offset: 0, y: 0 });
  }, [lesson.id]);
  // Before the effect of useCourseSection, which adds the chapter.
  useLayoutEffect(() => { document.title = `${info.title} · RustML`; }, [info]);
  const index = lessons.indexOf(lesson), topics = practiceChapterIds[lesson.id]?.length ?? 0;
  const place = routePlace(lesson.id), neighbour = lessonList.slice(index + 1).find(item => item.id !== 'refresh');
  const next = place ? place.next : neighbour && { href: `#${neighbour.id}`, title: neighbour.title };
  return <>
    <a className="skip-link" href="#content" onClick={e => { e.preventDefault(); main.current?.focus(); }}>Перейти к уроку</a>
    <header className="site-header"><a className="brand" href="#map" aria-label="RustML: начало"><span className="brand-mark">r<span>·</span></span><span>RustML<small>Лаборатория нейросетей</small></span></a><span className="header-note">Сначала понять. Затем посчитать.</span><div className="header-actions"><ConceptSearch open={searchOpen} onOpenChange={setSearchOpen} lessonId={lesson.id} /><a className="header-link" href="#sources">Источники</a></div></header>
    <div className="app-layout"><aside className="sidebar" onKeyDown={event => { if (event.key === 'Escape' && navOpen) closeNav(); }} onClick={event => { if (event.target === event.currentTarget) closeNav(); }}><button ref={navButton} type="button" className="mobile-lesson-nav" aria-expanded={navOpen} aria-controls="lesson-nav" onClick={() => setNavOpen(open => !open)}>Разделы: {info.title}<span aria-hidden="true">{navOpen ? '▴' : '▾'}</span></button><nav id="lesson-nav" className={`desktop-lesson-nav${navOpen ? ' open' : ''}`} aria-label="Уроки">{lessonGroups.map((group, i) => {
      const links = lessonList.filter(item => item.group === group).map(l => <a key={l.id} href={`#${l.id}`} aria-current={lesson.id === l.id ? 'page' : undefined} onClick={event => {
        closeNav();
        // The page would not change, but the address would lose its open chapter and the history would get one more entry.
        if (l.id === lesson.id && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) event.preventDefault();
      }}><span>{l.title}</span></a>);
      // «Старт» and «Основы» never fold. The key folds the other groups anew when the reader enters another group.
      return i < 2 ? <div className="nav-group" key={group}><p className="nav-group-title">{group}</p>{links}</div>
        : <details className="nav-group" key={`${group}/${info.group}`} open={group === info.group}><summary className="nav-group-title">{group} · {links.length}</summary>{links}</details>;
    })}</nav></aside>
    <main id="content" className="main-content" ref={main} tabIndex={-1} onFocus={event => { if (event.target.matches(':focus-visible')) setNavOpen(false); }}>
      {index > 0 && <div className="lesson-header"><LessonPicture id={lesson.id} /><span className="eyebrow">{info.group}</span><h1 tabIndex={-1}>{info.title}</h1><p className="lesson-subtitle">{info.hint}</p>
        {place && <p className="lesson-route">{place.line}</p>}
        {(info.need || info.gain) && <details className="lesson-meta" key={lesson.id}><summary>Что нужно знать и чему научитесь{info.level && ` · ${info.level}`}</summary><dl><dt>Нужно знать</dt><dd>{info.need}</dd><dt>Научитесь</dt><dd>{info.gain}</dd>{topics > 0 && <><dt>В уроке</dt><dd>{topics} {plural(topics, 'тема', 'темы', 'тем')} с практикой</dd></>}</dl></details>}
      </div>}
      {visited.map(id => { const title = lessonTitle(id); const Component: ComponentType<{ openSearch: () => void }> = lessons.find(entry => entry.id === id)!.component; return <div key={id} className="lesson-body" data-lesson={id} hidden={id !== lesson.id}><LearningActivity active={id === lesson.id && !navigation.path.length && !searchOpen}><SectionBoundary title={title}><Suspense fallback={<section className="panel lesson-loading" role="status"><p>Загружаем раздел «{title}»…</p></section>}><Component openSearch={() => setSearchOpen(true)} /></Suspense></SectionBoundary></LearningActivity></div>; })}
      {index > 0 && info.group !== 'Справка' && lesson.id !== 'refresh' && <nav className="lesson-next" aria-label="Что дальше"><span>{lesson.id === 'start' ? 'Другой раздел' : place?.label ?? 'Следующий раздел'}</span>{place?.concept && <a href={`#${lesson.id}?concept=${place.concept.id}`} aria-haspopup="dialog" onClick={event => {
        // Without a new entry of the history the dialog gives the focus back to this link.
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openConcept(place.concept!.id, event.currentTarget);
      }}>{place.concept.title} →</a>}{next && (lesson.id === 'start' ? <a className="lesson-next-step lesson-next-quiet" href={next.href}>Сразу к уроку «{next.title}» →</a> : <a className="lesson-next-step" href={next.href}>{next.title} →</a>)}{place && <a href="#curriculum">Все шаги маршрута</a>}</nav>}
      <footer>RustML Learning Lab · расчёты в вашем браузере<p>{storedNote}</p></footer>
    </main></div>
    {!!navigation.visited.length && <SectionBoundary title="Разбор понятия" fallback={navigation.path.length ? <ExplorerLoading close={close} returnFocus={returnFocus}><SectionLoadError title="Разбор понятия" /></ExplorerLoading> : null}>
      <Suspense fallback={navigation.path.length ? <ExplorerLoading close={close} returnFocus={returnFocus}><p role="status">Загружаем разбор понятия…</p></ExplorerLoading> : null}><KnowledgeExplorer lessonTitle={info.title} /></Suspense>
    </SectionBoundary>}
  </>;
}

function Sources() {
  return <>
    <p className="lesson-intro">Здесь маленькие модели раскрывают механизм. TypeScript использует числа IEEE 754 двойной точности; расчёты не заменяют реализацию и проверку промышленного ML-фреймворка.</p>
    <section className="panel"><h2>Как учиться и возвращаться к основам</h2><p>Раздел <a href="#curriculum">«{lessonTitle('curriculum')}»</a> связывает предпосылки и разделы учебника. Незнакомый термин открывается поверх текущего урока: например, <ConceptLink concept="gradient">градиент</ConceptLink> ведёт к <ConceptLink concept="derivative">производной</ConceptLink> и её основам. Внутри разбора можно идти глубже и возвращаться по пути.</p><p>{storedNote} При том же условии лаборатория границ хранит текущий опыт и сравнение A/B, а практика, кроме черновиков, — открытую помощь, историю самопроверок и основной язык. Опыт и сравнение можно перенести JSON-файлом. При настроенном Supabase после входа история ответов в практике, открытая помощь, время работы и основной язык отправляются в аккаунт автоматически; код сохраняется в облако только по кнопке. Отметки миссий и проекта, ответы в карточках и в разборах понятий в аккаунт не отправляются. После входа код можно отправить на серверную проверку, если она включена в этой сборке. Автоматические эксперименты при уходе из урока ставятся на паузу.</p></section>
    <section className="panel"><h2>Первичные источники</h2><ul className="source-list">
      <li><a href="https://docs.pytorch.org/docs/stable/notes/autograd.html" target="_blank" rel="noreferrer">PyTorch: Autograd mechanics ↗</a><p>Граф операций, накопление градиентов и соглашения в недифференцируемых точках.</p></li>
      <li><a href="https://docs.pytorch.org/docs/stable/notes/gradcheck.html" target="_blank" rel="noreferrer">PyTorch: Gradcheck mechanics ↗</a><p>Сравнение аналитической производной с численной оценкой.</p></li>
      <li><a href="https://docs.pytorch.org/docs/stable/generated/torch.nn.MSELoss.html" target="_blank" rel="noreferrer">PyTorch: MSELoss ↗</a> · <a href="https://docs.pytorch.org/docs/stable/generated/torch.nn.BCEWithLogitsLoss.html" target="_blank" rel="noreferrer">BCEWithLogitsLoss ↗</a><p>Редукция mean и устойчивая формула бинарной потери от логитов.</p></li>
      <li><a href="https://docs.pytorch.org/docs/stable/generated/torch.optim.SGD.html" target="_blank" rel="noreferrer">PyTorch: SGD ↗</a> · <a href="https://docs.pytorch.org/docs/stable/generated/torch.optim.Adam.html" target="_blank" rel="noreferrer">Adam ↗</a><p>Уравнения обновления параметров и роль состояния оптимизатора.</p></li>
      <li><a href="https://arxiv.org/abs/1412.6980" target="_blank" rel="noreferrer">Kingma & Ba: Adam (2014/2015) ↗</a><p>Оценки первого и второго моментов и поправка их начального смещения.</p></li>
      <li><a href="https://arxiv.org/abs/1706.03762" target="_blank" rel="noreferrer">Vaswani и др.: Attention Is All You Need (2017) ↗</a><p>Масштабированное скалярное внимание, несколько голов, encoder и decoder.</p></li>
      <li><a href="https://docs.pytorch.org/docs/stable/generated/torch.nn.functional.scaled_dot_product_attention.html" target="_blank" rel="noreferrer">PyTorch: scaled dot product attention ↗</a> · <a href="https://docs.pytorch.org/docs/stable/generated/torch.nn.LayerNorm.html" target="_blank" rel="noreferrer">LayerNorm ↗</a><p>Численное внимание, маска и нормализация в отдельном пошаговом курсе Transformer. Учебные примеры явно отделены от большой обученной языковой модели.</p></li>
      <li><a href="https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/" target="_blank" rel="noreferrer">W3C WAI: доступный модальный диалог ↗</a> · <a href="https://www.w3.org/WAI/people-use-web/tools-techniques/presentation/" target="_blank" rel="noreferrer">Представление и постепенное раскрытие ↗</a><p>Основа навигации по понятиям: фокус, возврат, инертный фон и доступ к подробностям по запросу.</p></li>
      <li><a href="https://docs.pytorch.org/docs/stable/generated/torch.nn.LSTM.html" target="_blank" rel="noreferrer">PyTorch: LSTM ↗</a> · <a href="https://docs.pytorch.org/docs/stable/generated/torch.nn.GRU.html" target="_blank" rel="noreferrer">GRU ↗</a> · <a href="https://docs.pytorch.org/docs/stable/generated/torch.nn.Conv2d.html" target="_blank" rel="noreferrer">Conv2d ↗</a><p>Современные соглашения для затворов, свёрток и форм данных.</p></li>
    </ul></section>
    <section className="panel"><h2>Что реализовано и где границы</h2><p>Учебник считает на TypeScript в вашем браузере. Он помогает понять математику RustML; подключения к незавершённому Rust API здесь пока нет.</p><p>Нейрон, Linear, активации, MSE, BCE, граф с общим узлом, SGD, momentum и Adam считают настоящие формулы. XOR выполняет полный forward/backward/update; Boundary добавляет mini-batch, L2 и воспроизводимые опыты. Урок <a href="#architectures">«{lessonTitle('architectures')}»</a> показывает прямые проходы и обучает общий CNN-фильтр и скалярную RNN через BPTT. <a href="#word2vec">Word2Vec</a> обучает двумерные векторы слов на двух маленьких корпусах: Skip-gram и CBOW, полный softmax и negative sampling. Урок <a href="#transformer">«{lessonTitle('transformer')}»</a> раскрывает внимание, позиции и варианты, а также отдельное обучение выходного слоя при фиксированных признаках. В разделе <a href="#advanced?topic=unit.advanced.full-transformer">«{lessonTitle('advanced')}»</a> целиком обучается tiny Transformer; раздел <a href="#frontiers">«{lessonTitle('frontiers')}»</a> добавляет CLIP, flow matching, neural fields, DPO, JEPA, KAN и обучение ViT/MoE/SSM/U-Net/DiT. <a href="#vae">VAE</a>, <a href="#gan">GAN</a>, <a href="#diffusion">diffusion</a> и <a href="#gnn">GCN</a> обучают небольшие модели; <a href="#rl">RL</a> содержит настоящие эпизоды Q-learning и точное обновление маленькой политики. Раздел <a href="#curriculum">«{lessonTitle('curriculum')}»</a> помогает разобрать математику.</p><p>Нет обучения больших архитектур, GPU, загрузки произвольных моделей или интеграции с Rust. Генеративные опыты используют малые одномерные, двумерные и пространственные задачи; результаты раскрывают механизм и не обещают качество промышленной генерации. Варианты с работающими вычислениями и варианты с объяснением явно разделены внутри глав.</p><p>Успех на игрушечной задаче не гарантирует сходимость или обобщение. Первичные статьи и точные ограничения находятся в каждой главе; команды проверок — в README учебника.</p></section>
  </>;
}
