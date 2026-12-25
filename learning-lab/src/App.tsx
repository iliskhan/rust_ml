import { useExplanationAnchor } from './useCourseSection';
import { explanationHref, lastPlace, lessonRoute, rememberPlace } from './lesson-routing';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { ConceptLink, LearningActivity, LearningProvider, useLearning } from './learning-context';
import { ConceptSearch } from './ConceptSearch';
import { PracticeCloudProvider } from './practice/PracticeCloudProvider';
import { ExplorerLoading, SectionBoundary, SectionLoadError } from './SectionBoundary';
import { lessonList, lessonTitle } from './lessonList';
import { parseRoute, routeSteps, studyRoutes } from './curriculum';
import { practiceChapterIds } from './practice/placement';
import { plural } from './format';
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
const storedNote = 'Если браузер разрешает хранение, в нём остаются отметки миссий и проекта, ответы и напоминания в карточках, ответы на вопросы в разборах понятий, последний раздел, выбранный маршрут, лаборатория границ и черновики практики. Числа в остальных опытах живут до перезагрузки страницы.';

function navigate(id: string) { window.location.hash = id; }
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
  // A step without a lesson opens from the list of steps, so no card leads to it.
  const unseen = steps.findIndex((step, i) => i > mine[0] && i < next && !step.lesson);
  return {
    line: `Маршрут «${studyRoutes.find(route => route.id === id)!.label}»: ${mine.length === 1 ? `шаг ${last + 1}` : `шаги ${last - mine[0] < mine.length ? `${mine[0] + 1}–${last + 1}` : new Intl.ListFormat('ru').format(mine.map(i => String(i + 1)))}`} из ${steps.length}`,
    label: step ? `Следующий шаг маршрута${unseen < 0 ? '' : `. Шаг ${unseen + 1} — в списке «Все шаги маршрута».`}` : 'Это последний шаг маршрута',
    next: step && { href: step.chapter ? explanationHref(step.lesson!, step.chapter) : `#${step.lesson}`, title: lessonTitle(step.lesson!) },
  };
}

/** Remembers the reading place by the last heading above it: practice that opens in a hidden lesson makes the text above longer. */
function readingPlace(main: HTMLElement | null) {
  const y = window.scrollY, topOf = (heading: Element) => heading.getClientRects()[0]?.top;
  const heading = [...main?.querySelectorAll('h1, h2, h3') ?? []].filter(e => !e.closest('details') && topOf(e) <= 100).at(-1);
  const offset = heading && topOf(heading);
  return () => { const top = heading && topOf(heading); return top === undefined ? y : window.scrollY + top - offset!; };
}

export function App() {
  return <LearningProvider><PracticeCloudProvider><LearningShell /></PracticeCloudProvider></LearningProvider>;
}

function LearningShell() {
  useExplanationAnchor();
  const [searchOpen, setSearchOpen] = useState(false);
  const [lesson, setLesson] = useState(getLesson);
  const info = lessonInfo.get(lesson.id)!;
  const [visited, setVisited] = useState(() => [getLesson().id]);
  const main = useRef<HTMLElement>(null);
  const routePositions = useRef(new Map<string, () => number>());
  const previousRoute = useRef(lesson.id);
  const routeChanged = useRef(false);
  const [navOpen, setNavOpen] = useState(false);
  const navButton = useRef<HTMLButtonElement>(null);
  const navOpenedAt = useRef(0);
  // The open list of a phone moves the lesson down. The page returns to where the list was opened, and handle() below stores that position for the lesson.
  function closeNav() {
    if (!navOpen) return;
    flushSync(() => setNavOpen(false));
    navButton.current?.focus({ preventScroll: true });
    window.scrollTo({ top: navOpenedAt.current, behavior: 'instant' });
  }
  const { navigation, close, returnFocus } = useLearning();
  const closeExplorer = useRef(close);
  closeExplorer.current = close;
  useEffect(() => {
    const originalScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    // The cards are not a place in the course: «Продолжить» must still lead to the lesson that was open before them.
    const remember = () => { const id = lessonRoute(window.location.hash).lessonId; if (id !== 'refresh' && lessonInfo.has(id)) rememberPlace(browserStorage, window.location.hash); };
    remember();
    const handle = () => {
      remember();
      const next = getLesson();
      if (next.id === previousRoute.current) return;
      routePositions.current.set(previousRoute.current, readingPlace(main.current));
      previousRoute.current = next.id;
      routeChanged.current = true;
      closeExplorer.current();
      setSearchOpen(false);
      setNavOpen(false);
      setLesson(next);
      setVisited(ids => ids.includes(next.id) ? ids : [...ids, next.id]);
    };
    window.addEventListener('hashchange', handle);
    return () => { window.removeEventListener('hashchange', handle); window.history.scrollRestoration = originalScrollRestoration; };
  }, []);
  // Before the page itself is scrolled below. The link is not displayed while the list of a phone is closed.
  useLayoutEffect(() => {
    // The browser keeps the lesson in place when the list opens above it, and so moves the list out of the window.
    if (navOpen) window.scrollTo({ top: navOpenedAt.current, behavior: 'instant' });
    document.querySelector('#lesson-nav [aria-current=page]')?.scrollIntoView({ block: 'nearest' });
  }, [lesson.id, navOpen]);
  useLayoutEffect(() => {
    if (!routeChanged.current) return;
    if (lessonRoute(window.location.hash).topicId && history.state?.tab !== true) { routeChanged.current = false; return; }
    main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    const restorePlace = () => window.scrollTo({ top: routePositions.current.get(lesson.id)?.() ?? 0, behavior: 'instant' });
    restorePlace();
    let afterResize = 0;
    const restore = requestAnimationFrame(() => { afterResize = requestAnimationFrame(restorePlace); });
    routeChanged.current = false;
    return () => { cancelAnimationFrame(restore); cancelAnimationFrame(afterResize); };
  }, [lesson.id]);
  useEffect(() => { document.title = `${info.title} · RustML`; }, [info]);
  const index = lessons.indexOf(lesson), topics = practiceChapterIds[lesson.id]?.length ?? 0;
  const place = routePlace(lesson.id), neighbour = lessonList.slice(index + 1).find(item => item.id !== 'refresh');
  const next = place ? place.next : neighbour && { href: `#${neighbour.id}`, title: neighbour.title };
  return <>
    <a className="skip-link" href="#content" onClick={e => { e.preventDefault(); main.current?.focus(); }}>Перейти к уроку</a>
    <header className="site-header"><a className="brand" href="#map" aria-label="RustML: начало"><span className="brand-mark">r<span>·</span></span><span>RustML<small>Лаборатория нейросетей</small></span></a><span className="header-note">Сначала понять. Затем посчитать.</span><div className="header-actions"><ConceptSearch open={searchOpen} onOpenChange={setSearchOpen} lessonId={lesson.id} /><a className="header-link" href="#sources">О проекте ↗</a></div></header>
    <div className="app-layout"><aside className="sidebar" onKeyDown={event => { if (event.key === 'Escape' && navOpen) closeNav(); }}><span className="eyebrow sidebar-label">Учебник / навигация</span><button ref={navButton} type="button" className="mobile-lesson-nav" aria-expanded={navOpen} aria-controls="lesson-nav" onClick={() => { navOpenedAt.current = window.scrollY; setNavOpen(open => !open); }}>Разделы: {info.title}<span aria-hidden="true">{navOpen ? '▴' : '▾'}</span></button><nav id="lesson-nav" className={`desktop-lesson-nav${navOpen ? ' open' : ''}`} aria-label="Уроки">{lessonGroups.map(group => <div className="nav-group" key={group}><span className="nav-group-title">{group}</span>{lessonList.filter(item => item.group === group).map(l => <a key={l.id} href={`#${l.id}`} aria-current={lesson.id === l.id ? 'page' : undefined} onClick={event => {
      closeNav();
      // The page would not change, but the address would lose its open chapter and the history would get one more entry.
      if (l.id === lesson.id && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) event.preventDefault();
    }}><span className="nav-number" aria-hidden="true">{String(lessonList.indexOf(l) + 1).padStart(2, '0')}</span><span>{l.title}</span>{lesson.id === l.id && <span className="nav-arrow" aria-hidden="true">→</span>}</a>)}</div>)}</nav><div className="sidebar-note"><span className="status-dot" />Что запоминается<p>{storedNote}</p><a href="#curriculum">Выбрать маршрут →</a></div></aside>
    <main id="content" className="main-content" ref={main} tabIndex={-1}>
      <div className="lesson-header"><span className="eyebrow">{index === 0 ? 'От первого нейрона до внимания' : info.group}</span><h1 tabIndex={-1}>{info.title}</h1><p className="lesson-subtitle">{info.hint}</p>
        {place && <p className="lesson-route">{place.line}</p>}
        {(info.need || info.gain) && <details className="lesson-meta" key={lesson.id}><summary>Что нужно знать и чему научитесь{info.level && ` · ${info.level}`}</summary><dl><dt>Нужно знать</dt><dd>{info.need}</dd><dt>Научитесь</dt><dd>{info.gain}</dd>{topics > 0 && <><dt>В уроке</dt><dd>{topics} {plural(topics, 'тема', 'темы', 'тем')} с практикой</dd></>}</dl></details>}
      </div>
      {visited.map(id => { const title = lessonTitle(id); const Component: ComponentType<{ openSearch: () => void }> = lessons.find(entry => entry.id === id)!.component; return <div key={id} className="lesson-body" data-lesson={id} hidden={id !== lesson.id}><LearningActivity active={id === lesson.id && !navigation.path.length && !searchOpen}><SectionBoundary title={title}><Suspense fallback={<section className="panel" role="status"><p>Загружаем раздел «{title}»…</p></section>}><Component openSearch={() => setSearchOpen(true)} /></Suspense></SectionBoundary></LearningActivity></div>; })}
      {index > 0 && info.group !== 'Справка' && lesson.id !== 'refresh' && <nav className="lesson-next" aria-label="Что дальше"><span>{place?.label ?? 'Следующий раздел'}</span>{next && <a className="lesson-next-step" href={next.href}>{next.title} →</a>}{place && <a href="#curriculum">Все шаги маршрута</a>}</nav>}
      <footer>RustML Learning Lab · расчёты в вашем браузере<p>{storedNote}</p></footer>
    </main></div>
    {!!navigation.visited.length && <SectionBoundary title="Разбор понятия" fallback={navigation.path.length ? <ExplorerLoading close={close} returnFocus={returnFocus}><SectionLoadError title="Разбор понятия" /></ExplorerLoading> : null}>
      <Suspense fallback={navigation.path.length ? <ExplorerLoading close={close} returnFocus={returnFocus}><p role="status">Загружаем разбор понятия…</p></ExplorerLoading> : null}><KnowledgeExplorer lessonTitle={info.title} /></Suspense>
    </SectionBoundary>}
  </>;
}

const pipeline = [
  { label: 'Данные', symbol: 'x, y', id: 'network', text: 'x — признаки примера, y — известная цель. В задаче XOR два бита идут в сеть, а правильный ответ равен 1, если они различаются.', detail: 'Обычно данные делят на обучение и проверку. Здесь четыре фиксированных примера показывают механизм; отдельной оценки обобщения нет.' },
  { label: 'Слои', symbol: 'W, b, a', id: 'neuron', text: 'Слой превращает входы в новое представление: сначала взвешенная сумма, затем активация. Из нескольких слоёв складывается сеть.', detail: 'Матрица W хранит веса, b — смещения. Нелинейная активация позволяет решать задачи, для которых одной прямой границы недостаточно.' },
  { label: 'Предсказание', symbol: 'ŷ', id: 'network', text: 'Последний слой выдаёт предсказание. Это может быть число для регрессии или логит, который сигмоида переводит в вероятность класса.', detail: 'Ни вероятность, ни логит сами по себе не говорят, насколько ответ верен: их нужно сравнить с целью y.' },
  { label: 'Потеря', symbol: 'L(ŷ, y)', id: 'loss', text: 'Функция потерь выражает ошибку числом. Чем меньше потеря на выбранных данных, тем лучше сеть выполняет этот критерий.', detail: 'MSE штрафует числовое отклонение. BCE учитывает уверенность бинарной классификации. Accuracy считает верные классы и отвечает на другой вопрос.' },
  { label: 'Назад', symbol: '∂L/∂W', id: 'backprop', text: 'Правило цепочки передаёт производные от потери к весам. Если узел участвует в нескольких путях, вклады в его градиент складываются.', detail: 'Прямой проход сохраняет нужные значения. Обратный проход применяет локальные производные в обратном порядке связей графа.' },
  { label: 'Шаг веса', symbol: 'W ← W + ΔW', id: 'optimizers', text: 'Оптимизатор использует градиент, чтобы изменить параметры. Потом сеть делает новый прямой проход, и цикл повторяется.', detail: 'Скорость обучения задаёт масштаб шага. Momentum хранит инерцию, Adam — средние градиента и его квадрата. Слишком крупный шаг может увеличить потерю.' },
];

function Overview({ openSearch }: { openSearch: () => void }) {
  const [selected, setSelected] = useState(1);
  const block = pipeline[selected];
  const place = lastPlace(browserStorage, lessons.map(lesson => lesson.id));
  return <>
    <section className="overview-hero"><div><span className="hero-kicker">Одна идея. Шесть связанных шагов.</span><h2>Нейросеть становится понятнее,<br />когда числа можно менять.</h2><p>Посмотрите, как вход превращается в предсказание, ошибка — в <ConceptLink concept="gradient">градиент</ConceptLink>, а градиент — в новый вес. Каждый график строится по настоящим вычислениям.</p></div><div className="hero-equation" role="img" aria-label="Пример: входы 1 и 2, веса 0,8 и минус 0,4, смещение 0,5 дают взвешенную сумму 0,5"><span className="equation-label">Заглянем внутрь</span><div className="hero-inputs"><span>1 <small>× 0,8</small></span><span>2 <small>× −0,4</small></span></div><span className="equation-arrow">↓ сумма + 0,5</span><strong>0,5</strong><span className="equation-caption">Первый нейрон уже посчитан</span></div></section>
    <nav className="landing-entries" aria-label="С чего начать">
      <a href="#start"><strong>С нуля</strong><span>Восемь коротких миссий на целых числах, потом один нейрон.</span></a>
      <button type="button" aria-haspopup="dialog" onClick={openSearch}><strong>Одна тема</strong><span>Найти раздел, главу или понятие по слову.</span></button>
      {place && <a href={place}><strong>Продолжить</strong><span>Последний открытый раздел: {lessonTitle(lessonRoute(place).lessonId)}</span></a>}
      <a href="#refresh"><strong>Вспомнить</strong><span>Десять коротких карточек: сначала вопрос, потом правило.</span></a>
    </nav>
    <a className="hero-secondary" href="#curriculum">Все маршруты и карта тем →</a>
    <div className="learning-hint"><span aria-hidden="true">↳</span><p><strong>Незнакомое слово — точка входа.</strong> Нажмите на подчёркнутый термин, разберите его основы на любом уровне и вернитесь к тем же числам и месту в уроке.</p></div>
    <section className="pipeline-section"><div className="section-heading"><h2>Как проходит один шаг обучения</h2><span>Выберите блок для разбора</span></div><div className="pipeline" role="group" aria-label="Блоки цикла обучения">{pipeline.map((p, i) => <button key={p.label} aria-pressed={selected === i} onClick={() => setSelected(i)}><span className="pipeline-index">0{i + 1}</span><strong>{p.label}</strong></button>)}</div><div className="pipeline-detail" aria-live="polite"><div><span className="eyebrow">Блок 0{selected + 1} · {block.label}</span><p>{block.text}</p><details><summary>Чуть подробнее</summary><p>Обозначение: <code>{block.symbol}</code></p><p>{block.detail}</p></details></div><button onClick={() => navigate(block.id)}>Открыть эксперимент →</button></div><p className="cycle-note">После шага веса возвращаемся к прямому проходу ↺</p></section>
    <section className="routes"><div className="section-heading"><h2>Выберите глубину исследования</h2></div><div className="route-grid">{[
      { id: 'backprop', tag: 'Понять математику', title: 'Одна ошибка, несколько путей', text: 'Пошаговый граф, правило цепочки и проверка производной конечной разностью.' },
      { id: 'network', tag: 'Собрать всё вместе', title: 'Обучите сеть на XOR', text: 'Фиксированный seed, реальный обратный проход и карта предсказаний.' },
      { id: 'transformer', tag: 'Разобрать по шагам', title: 'Как работает Transformer', text: 'Токены, векторы, внимание и обучение. Для каждого нового понятия можно открыть его основы.' },
      { id: 'frontiers', tag: 'Связать свежие идеи', title: 'От CLIP до нейронных полей', text: 'Представления, геометрия, генерация и обучение малых ViT, MoE, SSM, U-Net и DiT.' },
    ].map(r => <a key={r.id} href={`#${r.id}`} className="route-card"><span className="eyebrow">{r.tag}</span><h3>{r.title}</h3><p>{r.text}</p><span className="route-arrow">Исследовать ↗</span></a>)}</div></section>
    <p className="local-note">Учебник считает на TypeScript в вашем браузере. Он помогает понять математику RustML; подключения к незавершённому Rust API здесь пока нет.</p>
  </>;
}

function Sources() {
  return <>
    <p className="lesson-intro">Здесь маленькие модели раскрывают механизм. TypeScript использует числа IEEE 754 двойной точности; расчёты не заменяют реализацию и проверку промышленного ML-фреймворка.</p>
    <section className="panel"><h3>Как учиться и возвращаться к основам</h3><p>Раздел <a href="#curriculum">«{lessonTitle('curriculum')}»</a> связывает предпосылки и разделы учебника. Незнакомый термин открывается поверх текущего урока: например, <ConceptLink concept="gradient">градиент</ConceptLink> ведёт к <ConceptLink concept="derivative">производной</ConceptLink> и её основам. Внутри разбора можно идти глубже и возвращаться по пути.</p><p>{storedNote} При том же условии лаборатория границ хранит текущий опыт и сравнение A/B, а практика, кроме черновиков, — открытую помощь, историю самопроверок и основной язык. Опыт и сравнение можно перенести JSON-файлом. При настроенном Supabase после входа история ответов в практике, открытая помощь, время работы и основной язык отправляются в аккаунт автоматически; код сохраняется в облако только по кнопке. Отметки миссий и проекта, ответы в карточках и в разборах понятий в аккаунт не отправляются. После входа код можно отправить на серверную проверку, если она включена в этой сборке. Автоматические эксперименты при уходе из урока ставятся на паузу.</p></section>
    <section className="panel"><h3>Первичные источники</h3><ul className="source-list">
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
    <section className="panel"><h3>Что реализовано и где границы</h3><p>Нейрон, Linear, активации, MSE, BCE, граф с общим узлом, SGD, momentum и Adam считают настоящие формулы. XOR выполняет полный forward/backward/update; Boundary добавляет mini-batch, L2 и воспроизводимые опыты. Урок <a href="#architectures">«{lessonTitle('architectures')}»</a> показывает прямые проходы и обучает общий CNN-фильтр и скалярную RNN через BPTT. <a href="#word2vec">Word2Vec</a> обучает двумерные векторы слов на двух маленьких корпусах: Skip-gram и CBOW, полный softmax и negative sampling. Урок <a href="#transformer">«{lessonTitle('transformer')}»</a> раскрывает внимание, позиции и варианты, а также отдельное обучение выходного слоя при фиксированных признаках. В разделе <a href="#advanced">«{lessonTitle('advanced')}»</a> целиком обучается tiny Transformer; раздел <a href="#frontiers">«{lessonTitle('frontiers')}»</a> добавляет CLIP, flow matching, neural fields, DPO, JEPA, KAN и обучение ViT/MoE/SSM/U-Net/DiT. <a href="#vae">VAE</a>, <a href="#gan">GAN</a>, <a href="#diffusion">diffusion</a> и <a href="#gnn">GCN</a> обучают небольшие модели; <a href="#rl">RL</a> содержит настоящие эпизоды Q-learning и точное обновление маленькой политики. Раздел <a href="#curriculum">«{lessonTitle('curriculum')}»</a> помогает разобрать математику.</p><p>Нет обучения больших архитектур, GPU, загрузки произвольных моделей или интеграции с Rust. Генеративные опыты используют малые одномерные, двумерные и пространственные задачи; результаты раскрывают механизм и не обещают качество промышленной генерации. Варианты с работающими вычислениями и варианты с объяснением явно разделены внутри глав.</p><p>Успех на игрушечной задаче не гарантирует сходимость или обобщение. Первичные статьи и точные ограничения находятся в каждой главе; команды проверок — в README учебника.</p></section>
  </>;
}
