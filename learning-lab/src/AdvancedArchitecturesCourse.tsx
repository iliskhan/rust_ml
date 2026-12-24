import { useCourseSection } from './useCourseSection';
import { PracticeSection } from './practice/PracticeCloudProvider';
import { practiceChapter } from './practice/placement';
import { chapterOpenings } from './chapterOpenings';
import { lessonTitle } from './lessonList';
import { lazy, Suspense, useId, useState } from 'react';
import { LearningActivity } from './learning-context';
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
  const [chapter, setChapter, heading] = useCourseSection('advanced'), [visited, setVisited] = useState(() => [chapter]);
  const selectId = useId(), opening = chapterOpenings[practiceChapter('advanced', chapter)];
  if (!visited.includes(chapter)) setVisited(current => [...current, chapter]);
  function choose(index: number, move = false) {
    setChapter(index); setVisited(old => old.includes(index) ? old : [...old, index]);
    if (move) requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start' }); });
  }
  return <section className="transformer-course advanced-architectures" aria-label={lessonTitle('advanced')}><p className="tc-course-intro">Десять отдельных опытов о том, как устроены современные модели. Пригодится урок «<a href="#transformer">{lessonTitle('transformer')}</a>». Опыты не зависят друг от друга: начните с любого. Числа и настройки сохраняются до перезагрузки страницы. Такие модели, как в опытах 5, 6, 9 и 10, можно обучить в уроке «<a href="#frontiers">{lessonTitle('frontiers')}</a>».</p>
    <nav className="tc-chapters" aria-label="Десять лабораторий">{chapters.map((item, i) => <button key={item.title} aria-label={`${i + 1}. ${item.title}`} aria-pressed={chapter === i} aria-current={chapter === i ? 'step' : undefined} onClick={() => choose(i)}><span>{i + 1}</span><strong>{item.title}</strong></button>)}</nav>
    <label className="tc-mobile-navigation" htmlFor={selectId}>Лаборатория<select id={selectId} value={chapter} onChange={e => choose(Number(e.target.value))}>{chapters.map((item, i) => <option key={item.title} value={i}>{i + 1}. {item.title}</option>)}</select></label>
    <div className="tc-chapter-heading"><span>Лаборатория {chapter + 1} из {chapters.length}</span><h2 ref={heading} tabIndex={-1}>{chapters[chapter].title}: {chapters[chapter].subtitle}</h2></div>
    {opening && <section className="panel chapter-opening"><p>{opening.why}</p><p><strong>Пример.</strong> {opening.example}</p><p><strong>Сначала.</strong> {opening.first}</p></section>}
    {visited.map(i => { const Component = chapters[i].component; return <div key={i} hidden={chapter !== i} data-advanced-lab={i}><LearningActivity active={chapter === i}><Suspense fallback={<p role="status">Загружается лаборатория…</p>}><Component /></Suspense></LearningActivity></div>; })}
    {opening && <p className="chapter-main"><strong>Главное.</strong> {opening.main}</p>}
    <PracticeSection lessonId="advanced" topicId={practiceChapter('advanced', chapter)} /><div className="tc-chapter-actions"><button disabled={chapter === 0} onClick={() => choose(chapter - 1, true)}>← {chapter === 0 ? 'Предыдущая лаборатория' : chapters[chapter - 1].title}</button><button disabled={chapter === chapters.length - 1} onClick={() => choose(chapter + 1, true)}>{chapter === chapters.length - 1 ? 'Следующая лаборатория' : `Дальше: ${chapters[chapter + 1].title}`} →</button></div>
  </section>;
}
