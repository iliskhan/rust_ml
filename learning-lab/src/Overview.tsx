import { useState } from 'react';
import { LessonPicture } from './LessonPicture';
import { lastPlace, lessonRoute } from './lesson-routing';
import { lessonList, lessonTitle, missionTitles, projectTitle } from './lessonList';
import { LiveNeuron } from './LiveNeuron';
import { browserStorage } from './practice/local-progress';
import { usePracticeAccount } from './practice/PracticeCloudProvider';
import { factStorage, sectionFacts } from './section-facts';
import './home.css';

function navigate(id: string) { window.location.hash = id; }

const pipeline = [
  { label: 'Данные', symbol: 'x, y', id: 'network', text: 'x — признаки примера, y — известная цель. В задаче XOR два бита идут в сеть, а правильный ответ равен 1, если они различаются.', detail: 'Обычно данные делят на обучение и проверку. Здесь четыре фиксированных примера показывают механизм; отдельной оценки обобщения нет.' },
  { label: 'Слои', symbol: 'W, b, a', id: 'neuron', text: 'Слой превращает входы в новое представление: сначала взвешенная сумма, затем активация. Из нескольких слоёв складывается сеть.', detail: 'Матрица W хранит веса, b — смещения. Нелинейная активация позволяет решать задачи, для которых одной прямой границы недостаточно.' },
  { label: 'Предсказание', symbol: 'ŷ', id: 'network', text: 'Последний слой выдаёт предсказание. Это может быть число для регрессии или логит, который сигмоида переводит в вероятность класса.', detail: 'Ни вероятность, ни логит сами по себе не говорят, насколько ответ верен: их нужно сравнить с целью y.' },
  { label: 'Потеря', symbol: 'L(ŷ, y)', id: 'loss', text: 'Функция потерь выражает ошибку числом. Чем меньше потеря на выбранных данных, тем лучше сеть выполняет этот критерий.', detail: 'MSE штрафует числовое отклонение. BCE учитывает уверенность бинарной классификации. Accuracy считает верные классы и отвечает на другой вопрос.' },
  { label: 'Назад', symbol: '∂L/∂W', id: 'backprop', text: 'Правило цепочки передаёт производные от потери к весам. Если узел участвует в нескольких путях, вклады в его градиент складываются.', detail: 'Прямой проход сохраняет нужные значения. Обратный проход применяет локальные производные в обратном порядке связей графа.' },
  { label: 'Шаг веса', symbol: 'W ← W + ΔW', id: 'optimizers', text: 'Оптимизатор использует градиент, чтобы изменить параметры. Потом сеть делает новый прямой проход, и цикл повторяется.', detail: 'Скорость обучения задаёт масштаб шага. Momentum хранит инерцию, Adam — средние градиента и его квадрата. Слишком крупный шаг может увеличить потерю.' },
];

/** The headings of the home page. The sidebar keeps the groups of lessonList. */
const contents = [
  { title: 'Основы: как сеть учится', ids: ['neuron', 'loss', 'backprop', 'optimizers', 'network'] },
  { title: 'После основ: виды сетей, текст, свежие идеи', ids: ['architectures', 'word2vec', 'transformer', 'advanced', 'frontiers'] },
  { title: 'Генерация, графы и действия', ids: ['vae', 'gan', 'diffusion', 'gnn', 'rl'] },
];

/** This word is wider than a narrow tile, and with `hyphens: auto` alone headless Chrome cut it without a hyphen. */
const tileTitle = (id: string) => lessonTitle(id).replace('последовательности', 'последова\u00ADтель\u00ADности');

function placeName(place: string) {
  const { lessonId, topicId } = lessonRoute(place), missions = Object.entries(missionTitles);
  if (lessonId === 'start' && topicId === 'p1') return `${lessonTitle(lessonId)}: ${projectTitle.replace('Проект: ', 'проект «')}»`;
  const mission = lessonId === 'start' ? missions.findIndex(([id]) => id === topicId) : -1;
  return `${lessonTitle(lessonId)}${mission < 0 ? '' : `: миссия ${mission + 1} из ${missions.length}, «${missions[mission][1]}»`}`;
}

export function Overview({ openSearch }: { openSearch: () => void }) {
  const [selected, setSelected] = useState(1);
  const block = pipeline[selected];
  const place = lastPlace(browserStorage, lessonList.map(lesson => lesson.id));
  const ownerId = usePracticeAccount()?.user?.id;
  /** «открыт» stands alone or not at all: every other fact says more. */
  const facts = (id: string) => sectionFacts(factStorage, id, place, ownerId).filter((fact, _, all) => fact !== 'открыт' || all.length === 1).join(' · ');
  return <>
    <section className="stage home-stage">
      <div>
        <h1 tabIndex={-1}>Нейросеть становится понятнее, когда числа можно менять.</h1>
        <p>Интерактивный учебник: как устроены и как учатся нейросети. Начать можно без алгебры и кода.</p>
        <nav className="landing-entries" aria-label="С чего начать">
          {place && <a className="primary" href={place}><strong>Продолжить</strong><span>{placeName(place)}</span></a>}
          <a className={place ? undefined : 'primary'} href={place ? '#start?topic=m1' : '#start'}><strong>Начать с нуля</strong>{!place && <span>Восемь миссий, в каждой четыре коротких шага</span>}</a>
          <button type="button" aria-haspopup="dialog" onClick={openSearch}><strong>Найти тему</strong></button>
        </nav>
      </div>
      <LiveNeuron caption="Это один нейрон. Он умножает каждое входное число на его вес и складывает. Подвиньте вес: сумма изменится." />
      <p>Вес изменился — изменилась сумма, а от неё зависит выход — ответ нейрона. Нейросеть учится, подбирая такие числа.</p>
    </section>
    <ul className="home-ways"><li><a href="#refresh">Быстро вспомнить →</a></li><li><a href="#curriculum">Маршруты по темам →</a></li><li><a href="#practice">Практика кодом →</a></li></ul>
    <section className="home-contents">
      <h2>Что есть в учебнике</h2>
      {contents.map(({ title, ids }) => <div key={title}><h3>{title}</h3><ul className="home-tiles">{ids.map(id => {
        const fact = facts(id);
        return <li key={id}><a href={`#${id}`}><LessonPicture id={id} /><span><strong>{tileTitle(id)}</strong>{fact && <small>{fact}</small>}</span></a></li>;
      })}</ul></div>)}
      <p className="home-more">Ещё: {['start', 'curriculum', 'refresh', 'practice', 'sources'].map(id => <a key={id} href={`#${id}`}>{lessonTitle(id)}{id === 'start' && facts(id).split(' · ').filter(fact => fact.startsWith('решено')).map(fact => ` · ${fact}`)}</a>)}</p>
    </section>
    <div className="learning-hint"><span aria-hidden="true">↳</span><p><strong>Незнакомое слово — точка входа.</strong> В уроках термины подчёркнуты пунктиром. Нажмите на термин, разберите его основы на любом уровне и вернитесь к тем же числам и месту в уроке.</p></div>
    <section className="pipeline-section"><div className="section-heading"><h2>Как проходит один шаг обучения</h2><span>Выберите блок для разбора</span></div><div className="pipeline" role="group" aria-label="Блоки цикла обучения">{pipeline.map((p, i) => <button key={p.label} aria-pressed={selected === i} onClick={() => setSelected(i)}><span className="pipeline-index">0{i + 1}</span><strong>{p.label}</strong></button>)}</div><div className="pipeline-detail" aria-live="polite"><div><span className="eyebrow">Блок 0{selected + 1} · {block.label}</span><p>{block.text}</p><details><summary>Чуть подробнее</summary><p>Обозначение: <code>{block.symbol}</code></p><p>{block.detail}</p></details></div><button onClick={() => navigate(block.id)}>Открыть эксперимент →</button></div><p className="cycle-note">После шага веса возвращаемся к прямому проходу ↺</p></section>
  </>;
}
