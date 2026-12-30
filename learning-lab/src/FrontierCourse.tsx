import { useCourseSection } from './useCourseSection';
import { practiceChapter } from './practice/placement';
import { ChapterMain, ChapterOpening } from './ChapterOpening';
import { ChapterShell } from './ChapterShell';
import { lessonTitle } from './lessonList';
import { lazy, Suspense, useState } from 'react';
import './transformer-course.css';
import './advanced-architectures.css';

const Clip = lazy(() => import('./RepresentationFrontierLabs').then(m => ({ default: m.ClipLab })));
const Interpret = lazy(() => import('./RepresentationFrontierLabs').then(m => ({ default: m.InterpretabilityLab })));
const Jepa = lazy(() => import('./RepresentationFrontierLabs').then(m => ({ default: m.JepaLab })));
const Kan = lazy(() => import('./RepresentationFrontierLabs').then(m => ({ default: m.KanLab })));
const Flow = lazy(() => import('./FlowGeometryLabs').then(m => ({ default: m.FlowMatchingLab })));
const Egnn = lazy(() => import('./FlowGeometryLabs').then(m => ({ default: m.EquivariantLab })));
const Field = lazy(() => import('./FlowGeometryLabs').then(m => ({ default: m.NeuralFieldLab })));
const Preference = lazy(() => import('./InferenceFrontierLabs').then(m => ({ default: m.PreferenceLab })));
const Quant = lazy(() => import('./InferenceFrontierLabs').then(m => ({ default: m.QuantizationLab })));
const Spec = lazy(() => import('./InferenceFrontierLabs').then(m => ({ default: m.SpeculativeLab })));
const Context = lazy(() => import('./InferenceFrontierLabs').then(m => ({ default: m.LongContextLab })));
const Masked = lazy(() => import('./InferenceFrontierLabs').then(m => ({ default: m.MaskedTextLab })));
const Vit = lazy(() => import('./ArchitectureTrainingLabs').then(m => ({ default: m.VitTrainingLab })));
const Moe = lazy(() => import('./ArchitectureTrainingLabs').then(m => ({ default: m.MoeTrainingLab })));
const Ssm = lazy(() => import('./ArchitectureTrainingLabs').then(m => ({ default: m.SsmTrainingLab })));
const Denoisers = lazy(() => import('./ArchitectureTrainingLabs').then(m => ({ default: m.DenoiserTrainingLab })));

const chapters = [
  { title: 'CLIP', subtitle: 'связать изображение и описание', component: Clip },
  { title: 'Flow matching', subtitle: 'обучить движение от шума к данным', component: Flow },
  { title: 'Интерпретируемость', subtitle: 'что означают числа внутри сети', component: Interpret },
  { title: 'EGNN', subtitle: 'симметрии физических координат', component: Egnn },
  { title: 'Neural fields', subtitle: 'от поля плотности к пикселю камеры', component: Field },
  { title: 'DPO', subtitle: 'обучиться по парам предпочтений', component: Preference },
  { title: 'Квантизация', subtitle: 'округлить веса и уменьшить ошибку', component: Quant },
  { title: 'Speculative decoding', subtitle: 'проверить черновик без изменения распределения', component: Spec },
  { title: 'Длинный контекст', subtitle: 'обучить коротко и проверить длиннее', component: Context },
  { title: 'I-JEPA', subtitle: 'предсказывать скрытые представления', component: Jepa },
  { title: 'Диффузионный текст', subtitle: 'восстановить закрытые токены', component: Masked },
  { title: 'KAN', subtitle: 'обучить функции на связях', component: Kan },
  { title: 'Обучение ViT', subtitle: 'научить малый ViT различать узоры', component: Vit },
  { title: 'Обучение MoE', subtitle: 'обучить экспертов и маршрутизатор', component: Moe },
  { title: 'Обучение SSM', subtitle: 'выучить память последовательности', component: Ssm },
  { title: 'Обучение U-Net / DiT', subtitle: 'обучить предсказание шума и запустить генерацию', component: Denoisers },
];
/** Runs of the chapters above: practice places are bound to the index, so the order stays. */
const groups = [
  { title: 'Признаки, движение и пространство', from: 0, to: 5 },
  { title: 'Приёмы больших языковых моделей', from: 5, to: 9 },
  { title: 'Другие способы учиться', from: 9, to: 12 },
  { title: 'Обучить малую модель целиком', from: 12, to: 16 },
];

export function FrontierCourse() {
  const [chapter, setChapter, heading] = useCourseSection('frontiers'), [visited, setVisited] = useState(() => [chapter]);
  if (!visited.includes(chapter)) setVisited(current => [...current, chapter]);
  return <section className="transformer-course advanced-architectures frontier-course" aria-label={lessonTitle('frontiers')}><p className="tc-course-intro">Шестнадцать отдельных опытов: двенадцать о новых идеях и четыре последних, где вы обучаете малые модели. Как эти модели устроены, показано в уроке «<a href="#advanced">{lessonTitle('advanced')}</a>». Опыты не зависят друг от друга: начните с любого. Числа и настройки сохраняются до перезагрузки страницы.</p>
    <ChapterShell lessonId="frontiers" titles={chapters.map(item => item.title)} subtitles={chapters.map(item => item.subtitle)} experiments={groups} chapter={chapter} onChange={setChapter} heading={heading}>{chapters.map(({ component: Lab }, i) => {
      const topic = practiceChapter('frontiers', i);
      return visited.includes(i) && <><ChapterOpening topic={topic} /><Suspense fallback={<p role="status">Загружается лаборатория…</p>}><Lab /></Suspense><ChapterMain topic={topic} /></>;
    })}</ChapterShell>
  </section>;
}
