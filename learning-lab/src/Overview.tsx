import { useState } from 'react';
import { ConceptLink } from './learning-context';
import { lastPlace, lessonRoute } from './lesson-routing';
import { lessonList, lessonTitle } from './lessonList';
import { browserStorage } from './practice/local-progress';

function navigate(id: string) { window.location.hash = id; }

const pipeline = [
  { label: 'Данные', symbol: 'x, y', id: 'network', text: 'x — признаки примера, y — известная цель. В задаче XOR два бита идут в сеть, а правильный ответ равен 1, если они различаются.', detail: 'Обычно данные делят на обучение и проверку. Здесь четыре фиксированных примера показывают механизм; отдельной оценки обобщения нет.' },
  { label: 'Слои', symbol: 'W, b, a', id: 'neuron', text: 'Слой превращает входы в новое представление: сначала взвешенная сумма, затем активация. Из нескольких слоёв складывается сеть.', detail: 'Матрица W хранит веса, b — смещения. Нелинейная активация позволяет решать задачи, для которых одной прямой границы недостаточно.' },
  { label: 'Предсказание', symbol: 'ŷ', id: 'network', text: 'Последний слой выдаёт предсказание. Это может быть число для регрессии или логит, который сигмоида переводит в вероятность класса.', detail: 'Ни вероятность, ни логит сами по себе не говорят, насколько ответ верен: их нужно сравнить с целью y.' },
  { label: 'Потеря', symbol: 'L(ŷ, y)', id: 'loss', text: 'Функция потерь выражает ошибку числом. Чем меньше потеря на выбранных данных, тем лучше сеть выполняет этот критерий.', detail: 'MSE штрафует числовое отклонение. BCE учитывает уверенность бинарной классификации. Accuracy считает верные классы и отвечает на другой вопрос.' },
  { label: 'Назад', symbol: '∂L/∂W', id: 'backprop', text: 'Правило цепочки передаёт производные от потери к весам. Если узел участвует в нескольких путях, вклады в его градиент складываются.', detail: 'Прямой проход сохраняет нужные значения. Обратный проход применяет локальные производные в обратном порядке связей графа.' },
  { label: 'Шаг веса', symbol: 'W ← W + ΔW', id: 'optimizers', text: 'Оптимизатор использует градиент, чтобы изменить параметры. Потом сеть делает новый прямой проход, и цикл повторяется.', detail: 'Скорость обучения задаёт масштаб шага. Momentum хранит инерцию, Adam — средние градиента и его квадрата. Слишком крупный шаг может увеличить потерю.' },
];

export function Overview({ openSearch }: { openSearch: () => void }) {
  const [selected, setSelected] = useState(1);
  const block = pipeline[selected];
  const place = lastPlace(browserStorage, lessonList.map(lesson => lesson.id));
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
