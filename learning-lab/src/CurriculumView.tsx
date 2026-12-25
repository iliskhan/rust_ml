import { useId, useState } from 'react';
import { getConcept } from './concepts';
import { ConceptLink } from './learning-context';
import { curriculum, curriculumGroups, parseRoute, routeSteps, studyRoutes, topicsForRoute, type CurriculumTopic, type StudyRoute } from './curriculum';
import { searchList } from './ConceptSearch';
import { explanationHref, openExplanation } from './lesson-routing';
import { lessonList, lessonTitle } from './lessonList';
import './concept-lessons.css';
import './learning-ux.css';

const firstExperiments: Record<StudyRoute, { lesson: string; task: string }> = {
  all: { lesson: 'neuron', task: 'Начните с одного изменяемого веса. Затем выбирайте любую тему на карте ниже.' },
  beginner: { lesson: 'start', task: 'Две миссии на целых числах. Затем: нейрон → потеря → обратный проход → оптимизаторы → сеть.' },
  training: { lesson: 'backprop', task: 'Проследите влияние одного веса на ошибку. Дальше сравните оптимизаторы и обучите сеть.' },
  transformer: { lesson: 'transformer', task: 'Если нейрон и потеря вам знакомы, начните с токенов и векторов. Если нет, начните с шага 1 ниже.' },
  beyond: { lesson: 'vae', task: 'Исследуйте реконструкцию и случайный скрытый код. Затем выбирайте GAN, diffusion, графы или обучение с подкреплением.' },
};

const routeKey = 'rustml-study-route';
// Browsers can refuse storage; the page then starts on the beginner route.
function savedRoute() { try { return parseRoute(window.localStorage.getItem(routeKey)); } catch { return parseRoute(null); } }
function saveRoute(route: StudyRoute) { try { window.localStorage.setItem(routeKey, route); } catch { /* The choice still works until the page is reloaded. */ } }

const topicHref = (topic: CurriculumTopic) => topic.chapter ? explanationHref(topic.lesson!, topic.chapter) : `#${topic.lesson}`;

export function CurriculumView() {
  const [route, setRoute] = useState(savedRoute), [query, setQuery] = useState('');
  const current = studyRoutes.find(item => item.id === route)!, topics = topicsForRoute(route), steps = routeSteps(route);
  const inputId = useId(), { hits, status } = searchList(query), first = firstExperiments[route];
  const named = (ids: string[]) => ids.map(id => curriculum.find(topic => topic.id === id)!), before = named(current.before), optional = named(current.optional);
  const maths = route === 'beginner' ? topics.filter(topic => topic.group === 'math') : [];
  const groups = curriculumGroups.map(group => ({ ...group, topics: topics.filter(topic => topic.group === group.id) })).filter(group => group.topics.length);
  function chooseRoute(next: StudyRoute) { setRoute(next); saveRoute(next); }
  // The beginner route is shown before anyone chose it. Following it is the choice.
  const follow = () => saveRoute(route);
  const card = (topic: CurriculumTopic, onFollow?: () => void) => <article key={topic.id} className="curriculum-topic">
    <h3>{topic.title}</h3><p>{topic.summary}</p>
    {route === 'beyond' && <p className="curriculum-topic-need"><strong>Нужно знать перед уроком:</strong> {lessonList.find(lesson => lesson.id === topic.lesson)!.need}</p>}
    <div className="curriculum-topic-example"><strong>Попробуйте</strong><p>{topic.example}</p></div>
    <div className="curriculum-concept-links">{topic.concepts.map(id => <ConceptLink key={id} concept={id}>{getConcept(id)!.title.split(':')[0]}</ConceptLink>)}</div>
    {topic.lesson && <a className="curriculum-open" href={topicHref(topic)} onClick={event => { onFollow?.(); openExplanation(event); }}>{topic.lessonLabel} →</a>}
    {topic.concept && <div className="curriculum-open" onClick={onFollow}><ConceptLink concept={topic.concept}>Открыть опыт: {getConcept(topic.concept)!.title.split(':')[0]}</ConceptLink></div>}
    {topic.source && <a className="curriculum-open" href={topic.source.url} target="_blank" rel="noreferrer">{topic.source.title} ↗</a>}
    <details><summary>Точный охват</summary><p>{topic.limit}</p></details>
  </article>;
  const cards = (list: CurriculumTopic[]) => <div className="curriculum-topics">{list.map(topic => card(topic))}</div>;
  return <div className="curriculum-view">
    <section className="curriculum-intro"><h2>Выберите точку входа</h2><p>Начните с опыта. Незнакомый термин откроет его основы; возврат сохранит ваши числа и место в уроке.</p></section>
    <section className="curriculum-route-selector" aria-label="Выбор учебного маршрута"><div className="button-row">{studyRoutes.map(item => <button key={item.id} aria-pressed={route === item.id} onClick={() => chooseRoute(item.id)}>{item.label}</button>)}</div><p role="status">{current.description}</p></section>
    <section className="route-start" aria-label="Первый опыт выбранного маршрута"><div><span className="eyebrow">Первый опыт · {current.label}</span><h2>{lessonTitle(first.lesson)}</h2><p>{first.task}</p></div><a className="route-start-link" href={`#${first.lesson}`} onClick={follow}>Открыть опыт →</a></section>
    <details className="curriculum-search"><summary>Найти понятие в словаре</summary><section className="curriculum-dictionary" aria-label="Словарь понятий"><p>Ищите по названию или смыслу. Каждый разбор ведёт к своим основам.</p><label htmlFor={inputId}>Слово, название или смысл<input id={inputId} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Например, производная, batch, логарифм" /></label><p className="curriculum-search-status" role="status">{status}</p><div className="curriculum-dictionary-links">{hits.map(hit => <div key={`${hit.kind}-${hit.id}`}>{hit.conceptId
      ? <><ConceptLink concept={hit.conceptId}>{hit.title}</ConceptLink><span>{getConcept(hit.conceptId)!.demo ? 'с экспериментом' : 'численный разбор'}</span></>
      : <><a href={hit.href} onClick={openExplanation}>{hit.title}</a><span>{hit.kind === 'lesson' && 'Раздел · '}{hit.note}</span></>}</div>)}</div></section></details>
    {steps.length > 0 ? <section className="route-path" key={route}><h2>Шаги маршрута</h2>
      {before.length > 0 && <p className="route-before">Нужно до начала: {before.map((topic, i) => <span key={topic.id}>{i > 0 && ', '}<a href={topicHref(topic)}>{lessonTitle(topic.lesson!)}</a></span>)}</p>}
      <ol className="route-steps">{steps.map((topic, i) => <li key={topic.id}><p className="route-step">Шаг {i + 1} из {steps.length}</p>{card(topic, follow)}</li>)}</ol>
      {optional.length > 0 && <details><summary>По выбору ({optional.length})</summary>{cards(optional)}</details>}
      {maths.length > 0 && <details><summary>Математика по требованию</summary>{cards(maths)}</details>}
    </section> : <div className="curriculum-stages">
      {route === 'beyond' && <p>Порядка нет. Выбирайте по интересу: у каждой темы написано, что нужно знать.</p>}
      {groups.map((group, index) => route === 'all'
        ? <details className="curriculum-stage" key={group.id} open={group.id === 'learning'}><summary><h2>{group.title} ({group.topics.length})</h2></summary><p>{group.description}</p>{cards(group.topics)}</details>
        : <section className="curriculum-stage" key={group.id} aria-labelledby={`curriculum-${group.id}`}>
          <div className="curriculum-stage-heading"><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><div><h2 id={`curriculum-${group.id}`}>{group.title}</h2><p>{group.description}</p></div></div>
          {cards(group.topics)}
        </section>)}</div>}
    <aside className="curriculum-boundary"><h2>Масштаб этой лаборатории</h2><p>Разделов с экспериментами: {curriculum.length}. Это карта входа в тему, а не обещание реализовать все нейросети.</p><p>Все локальные расчёты выполняются на TypeScript в браузере. XOR, VAE, GAN, denoiser и GCN обучают маленькие модели; RL меняет Q-таблицу и простую политику. В уроке «{lessonTitle('architectures')}» также обучаются общий CNN-фильтр и скалярная RNN через BPTT. В базовом Transformer отдельно обучается выходная голова, а в уроке «{lessonTitle('advanced')}» — целый tiny-блок. Раздел «{lessonTitle('frontiers')}» добавляет контрастивные модели, поля, предпочтения и обучение ViT/MoE/SSM/U-Net/DiT; Boundary поддерживает mini-batch и L2. GPU, обучение больших моделей и подключение к RustML API пока отсутствуют.</p><p><a href="https://cs231n.stanford.edu/2025/schedule.html" target="_blank" rel="noreferrer">Сопоставить с программой Stanford CS231n 2025 ↗</a></p></aside>
  </div>;
}
