import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react';
import { practiceRelease, practiceTopics } from './all-catalog';
import { PracticeAccount, PracticeSection, usePracticeAccount } from './PracticeCloudProvider';
import { formerPracticeLabels, practiceLessonLabels } from './placement';
import type { PracticeSelection } from './PracticePanel';
import { focusLessonSection } from '../LessonOutline';
import { SectionBoundary } from '../SectionBoundary';
import { browserPracticeStore } from './local-progress';
import { progressLanguageLabels, readLearningProgress } from './progress/learning-progress';
import { findPracticeTopics, latestPracticeWork } from './progress/practice-navigation';
import { PracticeReview } from './progress/PracticeReview';
import '../concept-search.css';
import './practice.css';
const PracticeLearningProgress = lazy(() => import('./PracticeLearningProgress').then(module => ({ default: module.PracticeLearningProgress })));

export function PracticeWorkspace() {
  const lessons = [...new Set(practiceTopics.map(topic => topic.lessonId))];
  const [lessonId, setLessonId] = useState(lessons[0] || 'neuron');
  const account = usePracticeAccount();
  const id = useId();
  const [showProgress, setShowProgress] = useState(false);
  const [query, setQuery] = useState('');
  const [store] = useState(browserPracticeStore);
  const [revision, refresh] = useState(0);
  const ownerId = account?.user?.id;
  const progress = useMemo(() => readLearningProgress(store, practiceTopics, practiceRelease, ownerId), [store, ownerId, revision]);
  const recent = latestPracticeWork(progress);
  const results = findPracticeTopics(practiceTopics, query, formerPracticeLabels, practiceLessonLabels);
  const openResult = ({ topic, exercise }: typeof results[number]) => openExercise({ topicId: topic.id, scope: { releaseId: practiceRelease, exerciseId: exercise.id, language: progress.primaryLanguage, ownerId } });
  useEffect(() => {
    let timer = 0;
    // Every keystroke saves a draft; reading all records once after a pause is enough for this summary.
    const update = () => { window.clearTimeout(timer); timer = window.setTimeout(() => refresh(n => n + 1), 300); };
    window.addEventListener('rustml-practice-change', update);
    window.addEventListener('storage', update);
    window.addEventListener('focus', update);
    return () => { window.clearTimeout(timer); window.removeEventListener('rustml-practice-change', update); window.removeEventListener('storage', update); window.removeEventListener('focus', update); };
  }, []);
  const [navigation, setNavigation] = useState<{ selection: PracticeSelection; revision: number } | null>(null);
  const selection = navigation?.selection.scope.ownerId === account?.user?.id ? navigation?.selection : undefined;
  function openExercise(next: PracticeSelection) {
    if (next.scope.ownerId !== account?.user?.id || next.scope.releaseId !== practiceRelease) return;
    const topic = practiceTopics.find(topic => topic.id === next.topicId && topic.exercises.some(exercise => exercise.id === next.scope.exerciseId));
    if (!topic) return;
    setLessonId(topic.lessonId); setShowProgress(false);
    setNavigation(previous => ({ selection: next, revision: (previous?.revision ?? 0) + 1 }));
  }
  return <>
    {recent && <section className="panel practice-closed practice-resume">
      <p>Последняя работа {ownerId ? 'этого аккаунта' : 'гостя'}: <strong>{recent.title}</strong> · {progressLanguageLabels[recent.scope.language]}.</p>
      <p className="note">По записям на этом устройстве. Это не подтверждение освоения.</p>
      <div className="button-row"><button type="button" onClick={() => openExercise(recent)}>Продолжить последнюю работу</button></div>
    </section>}
    {account && <p className="note"><span role="status">{account.error || account.status}</span> <button type="button" className="quiet" onClick={() => focusLessonSection('practice-account-title')}>Аккаунт и черновики ↓</button></p>}
    <section className="panel practice-navigation">
      <h2>Практика по темам</h2>
      {progress.primaryError && <p role="alert">{progress.primaryError}</p>}
      {progress.languages.some(row => row.counts.unreadable > 0) && <p role="alert">Часть записей недоступна. Сведения о последней работе могут быть неполными; подробности — в «Мой прогресс».</p>}
      <form className="practice-search" onSubmit={event => {
        event.preventDefault();
        if (results.length) openResult(results[0]);
      }}>
        <label htmlFor={`${id}-search`}>Найти тему или задание</label>
        <input id={`${id}-search`} type="search" value={query} placeholder="Например, softmax или градиент" onChange={event => setQuery(event.target.value)} />
        {query.trim() && <>
          <p className="note"><span role="status">{results.length ? `Найдено тем: ${results.length}.` : 'Ничего не найдено. Попробуйте другое слово или выберите раздел ниже.'}</span>{results.length > 0 && ` Открывается черновик на основном языке: ${progressLanguageLabels[progress.primaryLanguage]}.`}</p>
          {results.length > 0 && <ul className="concept-search-results" aria-label="Результаты поиска">{results.map(row => <li key={row.topic.id}><button type="button" onClick={() => openResult(row)}><strong>{row.topic.title}</strong><span>{practiceLessonLabels[row.topic.lessonId] ?? row.topic.lessonId}</span></button></li>)}</ul>}
        </>}
      </form>
      <label htmlFor="practice-route">Раздел практики</label>
      <select id="practice-route" value={lessonId} onChange={event => { setLessonId(event.target.value); setNavigation(null) }}>{lessons.map(id => <option key={id} value={id}>{practiceLessonLabels[id] || id}</option>)}</select>
      <button type="button" aria-expanded={showProgress} aria-controls={`${id}-progress`} onClick={() => setShowProgress(value => !value)}>{showProgress ? 'Скрыть мой прогресс' : 'Показать мой прогресс'}</button>
    </section>
    <div id={`${id}-progress`} hidden={!showProgress}>{showProgress && <SectionBoundary title="Мой прогресс"><Suspense fallback={<p role="status">Загружаем прогресс…</p>}><PracticeLearningProgress onOpenExercise={openExercise} /></Suspense></SectionBoundary>}</div>
    <PracticeSection key={`${lessonId}/${navigation?.revision ?? 0}`} lessonId={lessonId} initialSelection={selection} defaultOpen />
    <PracticeReview key={ownerId ?? 'guest'} topics={progress.topics} store={store} />
    <PracticeAccount />
  </>;
}
