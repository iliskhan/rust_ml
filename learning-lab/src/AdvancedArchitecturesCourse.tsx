import { useCourseSection } from './useCourseSection';
import { practiceChapter } from './practice/placement';
import { ChapterMain, ChapterOpening } from './ChapterOpening';
import { ChapterShell } from './ChapterShell';
import { lessonTitle } from './lessonList';
import { lazy, Suspense, useState } from 'react';
import './transformer-course.css';
import './advanced-architectures.css';

const Tiny = lazy(() => import('./TinyTransformerLab').then(m => ({ default: m.TinyTransformerLab })));
const Bpe = lazy(() => import('./TokenAdaptationLabs').then(m => ({ default: m.BpeLab })));
const Ffn = lazy(() => import('./TokenAdaptationLabs').then(m => ({ default: m.GatedFfnLab })));
const Lora = lazy(() => import('./TokenAdaptationLabs').then(m => ({ default: m.LoraLab })));
const Vit = lazy(() => import('./VisionRoutingLabs').then(m => ({ default: m.VisionTransformerLab })));
const Moe = lazy(() => import('./VisionRoutingLabs').then(m => ({ default: m.MixtureExpertsLab })));
const Image = lazy(() => import('./VisionRoutingLabs').then(m => ({ default: m.ImageDenoiserLab })));
const Mla = lazy(() => import('./EfficientSequenceLabs').then(m => ({ default: m.LatentAttentionLab })));
const Online = lazy(() => import('./EfficientSequenceLabs').then(m => ({ default: m.OnlineAttentionLab })));
const Ssm = lazy(() => import('./EfficientSequenceLabs').then(m => ({ default: m.StateSpaceLab })));

const chapters = [
  { title: 'Полный Transformer', subtitle: 'градиенты и обучение всего блока', component: Tiny },
  { title: 'BPE', subtitle: 'выучить правила и разбить новый текст', component: Bpe },
  { title: 'SwiGLU', subtitle: 'ReLU, GELU и управляемый FFN', component: Ffn },
  { title: 'LoRA', subtitle: 'адаптация матрицы малым рангом', component: Lora },
  { title: 'ViT', subtitle: 'из пикселей в последовательность патчей', component: Vit },
  { title: 'MoE', subtitle: 'маршрутизация к экспертам', component: Moe },
  { title: 'MLA', subtitle: 'латентный KV-cache', component: Mla },
  { title: 'Блочное внимание', subtitle: 'точный online softmax', component: Online },
  { title: 'SSM и DeltaNet', subtitle: 'память, адресная запись и гибрид', component: Ssm },
  { title: 'U-Net и DiT', subtitle: 'два предиктора шума на сетке', component: Image },
];

export function AdvancedArchitecturesCourse() {
  const [chapter, setChapter, heading] = useCourseSection('advanced', 1), [visited, setVisited] = useState(() => [chapter]);
  if (!visited.includes(chapter)) setVisited(current => [...current, chapter]);
  return <section className="transformer-course advanced-architectures" aria-label={lessonTitle('advanced')}><p className="tc-course-intro">Десять отдельных опытов о том, как устроены современные модели. Пригодится урок «<a href="#transformer">{lessonTitle('transformer')}</a>». Опыты не зависят друг от друга: начните с любого. Числа и настройки сохраняются до перезагрузки страницы. Такие модели, как в опытах 5, 6, 9 и 10, можно обучить в уроке «<a href="#frontiers">{lessonTitle('frontiers')}</a>».</p>
    <ChapterShell lessonId="advanced" titles={chapters.map(item => item.title)} subtitles={chapters.map(item => item.subtitle)} experiments={[{ from: 0, to: chapters.length }]} chapter={chapter} onChange={setChapter} heading={heading}>{chapters.map(({ component: Lab }, i) => {
      const topic = practiceChapter('advanced', i);
      return visited.includes(i) && <><ChapterOpening topic={topic} /><Suspense fallback={<p role="status">Загружается лаборатория…</p>}><Lab /></Suspense><ChapterMain topic={topic} /></>;
    })}</ChapterShell>
  </section>;
}
