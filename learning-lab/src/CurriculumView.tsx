import { useState } from 'react';
import { getConcept } from './concepts';
import { ConceptLink } from './learning-context';
import { curriculum, curriculumGroups, parseRoute, routeSteps, studyRoutes, topicsForRoute, type CurriculumTopic, type StudyRoute } from './curriculum';
import { explanationHref, lastPlace, lessonRoute, networkChapter, openExplanation, placeTitle } from './lesson-routing';
import { lessonList, lessonTitle } from './lessonList';
import { browserStorage } from './practice/local-progress';
import { usePracticeAccount } from './practice/PracticeCloudProvider';
import { factLine } from './section-facts';
import './concept-lessons.css';
import './learning-ux.css';

const routeKey = 'rustml-study-route';
// Browsers can refuse storage; the page then starts on the beginner route.
function storedRoute() { try { return window.localStorage.getItem(routeKey); } catch { return null; } }
function saveRoute(route: StudyRoute) { try { window.localStorage.setItem(routeKey, route); } catch { /* Without storage the lessons do not name the route. */ } }

const topicHref = (topic: CurriculumTopic) => topic.chapter ? explanationHref(topic.lesson!, topic.chapter) : `#${topic.lesson}`;
const conceptName = (id: string) => getConcept(id)!.title.split(':')[0];

export function CurriculumView() {
  const [followed, setFollowed] = useState(storedRoute), [route, setRoute] = useState(() => parseRoute(followed));
  const current = studyRoutes.find(item => item.id === route)!, topics = topicsForRoute(route), steps = routeSteps(route);
  const named = (ids: string[]) => ids.map(id => curriculum.find(topic => topic.id === id)!), before = named(current.before), optional = named(current.optional);
  const maths = route === 'beginner' ? topics.filter(topic => topic.group === 'math') : [];
  const groups = curriculumGroups.map(group => ({ ...group, topics: topics.filter(topic => topic.group === group.id) })).filter(group => group.topics.length);
  const follow = () => { saveRoute(route); setFollowed(route); };
  const place = lastPlace(browserStorage, lessonList.map(lesson => lesson.id)), ownerId = usePracticeAccount()?.user?.id;
  // Several steps can open one section, but the reader stopped at one of them.
  const stopped = lessonRoute(place ?? ''), chapter = networkChapter(stopped.topicId ?? '');
  const here = steps.find(step => topicHref(step) === place) ?? steps.find(step => chapter >= 0 && networkChapter(step.chapter ?? '') === chapter) ?? steps.find(step => step.lesson === stopped.lessonId);
  const facts = (id: string, last: string | null) => {
    const text = factLine(id, last, ownerId);
    return text && <p className="route-fact">{text}</p>;
  };
  /** A step has a number and the name of its section. Steps of one section, like topics outside the order, keep their own names. */
  const row = (topic: CurriculumTopic, number?: number) => {
    const sameSection = number && topic.lesson ? steps.filter(step => step.lesson === topic.lesson) : [], shared = sameSection.length > 1;
    return <li key={topic.id} className="route-row">
    {number && <span className="route-number">{number}</span>}
    <h3>{!number || shared ? topic.title : topic.lesson ? placeTitle(topic.lesson, topic.chapter) : conceptName(topic.concept!)}</h3><p>{topic.summary}</p>
    {route === 'beyond' && <p className="route-need"><strong>Нужно знать перед уроком:</strong> {lessonList.find(lesson => lesson.id === topic.lesson)!.need}</p>}
    {shared && <p>Раздел «{placeTitle(topic.lesson!, topic.chapter)}»</p>}
    {(topic === sameSection[0] || topic === here) && facts(topic.lesson!, topic === here ? place : null)}
    {topic.lesson ? <a className="curriculum-open" href={topicHref(topic)} title={topic.lessonLabel} onClick={event => { if (number) follow(); openExplanation(event); }}>Открыть<span className="visually-hidden">: {topic.title}</span></a>
      : <div className="curriculum-open" onClick={number ? follow : undefined}><ConceptLink concept={topic.concept!}>Открыть<span className="visually-hidden">: {topic.title}</span></ConceptLink></div>}
    <details><summary>Подробнее<span className="visually-hidden">: {topic.title}</span></summary>
      {number && !shared && <p><strong>{topic.title}</strong></p>}
      <p><strong>Попробуйте.</strong> {topic.example}</p>
      <div className="curriculum-concept-links">{topic.concepts.map(id => <ConceptLink key={id} concept={id}>{conceptName(id)}</ConceptLink>)}</div>
      <p><strong>Что здесь упрощено.</strong> {topic.limit}</p>
      {topic.source && <p><a href={topic.source.url} target="_blank" rel="noreferrer">{topic.source.title} ↗</a></p>}
    </details>
  </li>;
  };
  const rows = (list: CurriculumTopic[]) => <ul className="route-rows">{list.map(topic => row(topic))}</ul>;
  return <div className="curriculum-view">
    <section className="curriculum-route-selector" aria-label="Выбор учебного маршрута"><div className="button-row">{studyRoutes.map(item => <button key={item.id} aria-pressed={route === item.id} onClick={() => setRoute(item.id)}>{item.label}</button>)}</div>
      <div className="route-about"><p role="status">{current.description}</p><button className="route-follow" aria-pressed={followed === route} onClick={follow}>Идти по этому маршруту</button></div></section>
    {steps.length > 0 ? <section className="route-path" key={route}><h2 className="visually-hidden">Шаги маршрута</h2>
      {before.length > 0 && <p className="route-before">Нужно до начала: {before.map((topic, i) => <span key={topic.id}>{i > 0 && ', '}<a href={topicHref(topic)}>{lessonTitle(topic.lesson!)}</a></span>)}</p>}
      {route === 'beginner' && <div className="route-row"><h3>{lessonTitle('start')}</h3><p>{lessonList.find(lesson => lesson.id === 'start')!.hint}.</p>{facts('start', place)}<a className="route-start-link" href="#start" onClick={follow}>Открыть<span className="visually-hidden">: {lessonTitle('start')}</span></a></div>}
      <ol className="route-rows">{steps.map((topic, i) => row(topic, i + 1))}</ol>
      {optional.length > 0 && <details><summary>По выбору ({optional.length})</summary>{rows(optional)}</details>}
      {maths.length > 0 && <details><summary>Математика по требованию</summary>{rows(maths)}</details>}
    </section> : <div className="curriculum-stages">
      {route === 'beyond' && <p>Порядка нет. Выбирайте по интересу: у каждой темы написано, что нужно знать.</p>}
      {groups.map((group, index) => route === 'all'
        ? <details className="curriculum-stage" key={group.id} open={group.id === 'learning'}><summary><h2>{group.title} ({group.topics.length})</h2></summary><p>{group.description}</p>{rows(group.topics)}</details>
        : <section className="curriculum-stage" key={group.id} aria-labelledby={`curriculum-${group.id}`}>
          <div className="curriculum-stage-heading"><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><div><h2 id={`curriculum-${group.id}`}>{group.title}</h2><p>{group.description}</p></div></div>
          {rows(group.topics)}
        </section>)}</div>}
    <aside className="curriculum-boundary"><h2>Масштаб этой лаборатории</h2><p>Разделов с экспериментами: {curriculum.length}. Это карта входа в тему, а не обещание реализовать все нейросети.</p><p>Все локальные расчёты выполняются на TypeScript в браузере. XOR, VAE, GAN, denoiser и GCN обучают маленькие модели; RL меняет Q-таблицу и простую политику. В уроке «{lessonTitle('architectures')}» также обучаются общий CNN-фильтр и скалярная RNN через BPTT. В базовом Transformer отдельно обучается выходная голова, а в уроке «{lessonTitle('advanced')}» — целый tiny-блок. Раздел «{lessonTitle('frontiers')}» добавляет контрастивные модели, поля, предпочтения и обучение ViT/MoE/SSM/U-Net/DiT; Boundary поддерживает mini-batch и L2. GPU, обучение больших моделей и подключение к RustML API пока отсутствуют.</p><p><a href="https://cs231n.stanford.edu/2025/schedule.html" target="_blank" rel="noreferrer">Сопоставить с программой Stanford CS231n 2025 ↗</a></p></aside>
  </div>;
}
