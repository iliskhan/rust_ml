import { useCourseSection } from './useCourseSection';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createNetwork, createOptimizerState, networkLossGradient, optimizerStep, quadratic, XOR_DATA, type OptimizerKind, type OptimizerOptions, type OptimizerState } from './math';
import { Chart, Exercise, Range, fmt, fmtPlain } from './ui';
import { ConceptLink, LearningActivity, useLearningActive } from './learning-context';
import { Scene3D } from './ThreeD';
import { functionSurface, quadraticHeight, networkHeight } from './lessonSceneMath';
import { focusLessonSection, LessonOutline } from './LessonOutline';
import { chapterTopic, networkChapter, networkChapters, topicChapter } from './lesson-routing';
import { PracticeSection } from './practice/PracticeCloudProvider';
import { DescentAnimation, XorAnimation } from './FilmExamples';
import { useAnimationExample } from './useAnimationExample';
import { PredictionExperiment } from './PredictionExperiment';
import { LabStage } from './LabStage';
import { OptimizerOpener } from './LessonOpener';

const NetworkFlow3D = lazy(() => import('./NetworkFlow3D').then(module => ({ default: module.NetworkFlow3D })));
const DecisionBoundaryLesson = lazy(() => import('./DecisionBoundaryLesson').then(module => ({ default: module.DecisionBoundaryLesson })));
const BoundaryPlayground = lazy(() => import('./BoundaryPlayground').then(module => ({ default: module.BoundaryPlayground })));

const kinds: OptimizerKind[] = ['sgd', 'momentum', 'adam'];
const names = { sgd: 'SGD', momentum: 'Momentum', adam: 'Adam' };
const colors = { sgd: '#0b6e8f', momentum: '#8f5a00', adam: '#6a52a0' };
type Track = { state: OptimizerState; path: { x: number; y: number }[]; grad: number[]; delta: number[]; stopped: boolean };
function makeTracks(): Record<OptimizerKind, Track> {
  return Object.fromEntries(kinds.map(kind => [kind, { state: createOptimizerState([-3, 1.5]), path: [{ x: -3, y: 1.5 }], grad: [-3, 12], delta: [0, 0], stopped: false }])) as Record<OptimizerKind, Track>;
}
function nextTracks(tracks: Record<OptimizerKind, Track>, options: OptimizerOptions) {
  return Object.fromEntries(kinds.map(kind => {
    const t = tracks[kind];
    if (t.stopped || t.state.step >= 160) return [kind, t];
    const grad = quadratic(t.state.params).grad;
    const next = optimizerStep(t.state, grad, kind, options);
    const [x, y] = next.params;
    return [kind, { state: next, path: [...t.path, { x, y }], grad, delta: next.params.map((p, i) => p - t.state.params[i]), stopped: Math.abs(x) > 50 || Math.abs(y) > 50 }];
  })) as Record<OptimizerKind, Track>;
}

export function OptimizerLesson() {
  const animationVideo = useRef<HTMLVideoElement>(null);
  const active = useLearningActive();
  const [sceneOpened, setSceneOpened] = useState(false);
  const [lr, setLr] = useState(.12), [momentum, setMomentum] = useState(.9);
  const [beta1, setBeta1] = useState(.9), [beta2, setBeta2] = useState(.999);
  const [tracks, setTracks] = useState(makeTracks), [running, setRunning] = useState(false);
  const [methodIndex, setMethodIndex, methodHeading] = useCourseSection('optimizers', 0);
  const selected = kinds[methodIndex];
  const setSelected = (next: OptimizerKind) => setMethodIndex(kinds.indexOf(next));
  const filmExample = useAnimationExample({ lr, momentum, beta1, beta2, tracks, selected }, value => {
    setRunning(false); setLr(value.lr); setMomentum(value.momentum); setBeta1(value.beta1); setBeta2(value.beta2); setTracks(value.tracks); setSelected(value.selected);
  }, { lr: .12, momentum: .9, beta1: .9, beta2: .999, tracks: makeTracks(), selected: 'sgd' });
  function step() { setTracks(previous => nextTracks(previous, { lr, momentum, beta1, beta2 })); }
  useEffect(() => {
    if (!running || !active) return;
    const timer = window.setInterval(step, 180);
    return () => clearInterval(timer);
  }, [running, active, lr, momentum, beta1, beta2]);
  useEffect(() => { if (!active) setRunning(false); }, [active]);
  useEffect(() => { if (kinds.every(k => tracks[k].stopped || tracks[k].state.step >= 160)) setRunning(false); }, [tracks]);
  const t = tracks[selected], n = t.state.step, finished = kinds.every(k => tracks[k].stopped || tracks[k].state.step >= 160);
  const now = `Сейчас: шаг ${Math.max(...kinds.map(k => tracks[k].state.step))}. L: ${kinds.map(k => `${k === 'momentum' ? k : names[k]} ${fmtPlain(quadratic(tracks[k].state.params).loss)}`).join(' · ')}`;
  function reset() { setRunning(false); setTracks(makeTracks()); }
  function change(setter: (n: number) => void, value: number) { setter(value); reset(); }
  return <>
    <p className="lesson-intro">Градиент показывает, в какую сторону ошибка растёт. Оптимизатор делает шаг в обратную сторону. Длину шага задаёт скорость обучения. Пример: число равно 2, градиент равен 4, скорость обучения 0,1. Шаг: 0,1 · 4 = 0,4. Новое число: 2 − 0,4 = 1,6. В уроке три способа шагать — SGD, momentum и Adam — стартуют из одной точки на одной поверхности.</p>
    <OptimizerOpener />
    <p className="note" style={{ marginTop: 'var(--s4)' }}>Точные названия, когда понадобятся: <ConceptLink concept="gradient">градиент</ConceptLink>, <ConceptLink concept="learning-rate">скорость обучения</ConceptLink>, <ConceptLink concept="adamw">Adam и AdamW</ConceptLink>. SGD — стохастический градиентный спуск, momentum — инерция.</p>
    <LessonOutline items={[{ id: 'optimizer-example', label: 'Пример' }, { id: 'optimizer-controls', label: 'Опыт' }, { id: 'optimizer-method', label: 'Градиент и шаг' }, { id: 'optimizer-summary', label: 'Итог' }]} />
    <div id="optimizer-example" className="lesson-anchor" tabIndex={-1} role="group" aria-label="Пример"><DescentAnimation videoRef={animationVideo} example={filmExample} onPlayback={() => setRunning(false)} /></div>
    <div onFocusCapture={() => animationVideo.current?.pause()} onPointerDownCapture={() => animationVideo.current?.pause()}>
    <PredictionExperiment headingLevel={3} unsure="Пока не знаю"
      question="Опыт поставит скорость обучения η = 0,30 и сделает один шаг SGD из точки (−3; 1,5). В этой точке потеря L = 13,5. Что будет с потерей?"
      options={['Вырастет', 'Уменьшится', 'Не изменится']}
      run={prediction => {
        const settings = { lr: .3, momentum, beta1, beta2 }, before = makeTracks(), after = nextTracks(before, settings);
        const show = ({ sgd: { state } }: Record<OptimizerKind, Track>) => `Шаг ${state.step}: x = ${fmt(state.params[0])}, y = ${fmt(state.params[1])}, L = ${fmt(quadratic(state.params).loss)}`.replaceAll('-', '−');
        filmExample.apply({ ...settings, tracks: after, selected: 'sgd' });
        return { correct: prediction === 0, right: 0, before: show(before), after: show(after), explanation: prediction < 0
          ? 'По оси y шаг 0,30 · 12 = 3,6, а до минимума 1,5. Точка перелетела: y = −2,1, L выросла с 13,5 до 19,845.'
          : 'По оси y шаг равен 0,30 · 12 = 3,6. До минимума было только 1,5. Точка перелетела минимум: y = 1,5 − 3,6 = −2,1, и оказалась дальше, чем была.' };
      }} />
    <p className="lesson-intro"><strong>Попробуйте.</strong> Нажмите «Один шаг» три раза и сравните столбец L у трёх методов.</p>
    <div className="lab-grid">
      <section className="panel"><h3 id="optimizer-controls" className="lesson-anchor" tabIndex={-1}>Общий эксперимент</h3>
        <Range label="Скорость обучения η" value={lr} min={.01} max={.4} step={.01} onChange={v => change(setLr, v)} />
        <details><summary>Инерция и оценки Adam</summary><div className="controls">
          <Range label="Momentum μ" value={momentum} min={0} max={.99} step={.01} onChange={v => change(setMomentum, v)} />
          <Range label="Adam β₁" value={beta1} min={0} max={.99} step={.01} onChange={v => change(setBeta1, v)} />
          <Range label="Adam β₂" value={beta2} min={.8} max={.999} step={.001} onChange={v => change(setBeta2, v)} />
        </div></details>
        <div className="button-row"><button className="primary" onClick={() => { if (!running && !finished) step(); }} aria-disabled={running || finished}>Один шаг</button><button onClick={() => { if (running || !finished) setRunning(v => !v); }} aria-disabled={!running && finished}>{running ? 'Пауза' : 'Авто'}</button><button onClick={reset}>Сброс</button></div>
        <p className="note">Когда вы открываете понятие или другой урок, автоматические шаги останавливаются. Продолжить можно кнопкой «Авто».</p>
        <p className="note">Изменение настройки перезапускает все траектории. Максимум 160 шагов.</p>
        <table className="data-table"><caption>Реальные координаты и потери</caption><thead><tr><th scope="col">Метод</th><th scope="col">Шаг</th><th scope="col">x; y</th><th scope="col">L</th></tr></thead><tbody>{kinds.map(k => <tr key={k}><th scope="row">{names[k]}</th><td>{tracks[k].state.step}</td><td>{tracks[k].state.params.map(v => fmtPlain(v)).join('; ')}</td><td>{fmtPlain(quadratic(tracks[k].state.params).loss)}{tracks[k].stopped && ' · остановлен: уход за |50|'}</td></tr>)}</tbody></table>
        <p className="lab-now">{now}</p>
      </section>
      <LabStage loose now={now}>
        <div className="surface-plot"><svg viewBox="0 0 440 290" role="img" aria-label="Траектории SGD, momentum и Adam на эллиптических линиях уровня L. Общий старт: x минус 3, y 1,5.">
          <defs><clipPath id="surface-clip"><rect x="45" y="15" width="365" height="225" /></clipPath></defs>
          <g clipPath="url(#surface-clip)">
            {[1, 3, 6, 10, 16].map(level => <ellipse key={level} cx="227.5" cy="127.5" rx={Math.sqrt(2 * level) * 45.625} ry={Math.sqrt(level / 4) * 56.25} fill="none" stroke="#7d9072" />)}
            <line x1="45" x2="410" y1="127.5" y2="127.5" stroke="#7d9072" /><line x1="227.5" x2="227.5" y1="15" y2="240" stroke="#7d9072" />
            {kinds.map(k => <g key={k} stroke={colors[k]} fill={colors[k]}><path d={tracks[k].path.map((p, i) => `${i ? 'L' : 'M'}${227.5 + p.x * 45.625},${127.5 - p.y * 56.25}`).join(' ')} fill="none" strokeWidth="2.2" strokeDasharray={k === 'momentum' ? '5 3' : k === 'adam' ? '2 3' : undefined} /><circle cx={227.5 + tracks[k].state.params[0] * 45.625} cy={127.5 - tracks[k].state.params[1] * 56.25} r="4" /></g>)}
          </g><text x="45" y="259">−4</text><text x="223" y="259">0</text><text x="402" y="259">4</text><text x="7" y="21">2</text><text x="4" y="240">−2</text><text x="225" y="282">Вес x</text><text transform="translate(18 152) rotate(-90)">Вес y</text><text x="235" y="119">минимум</text>
        </svg></div>
        <div className="chart-legend">{kinds.map(k => <span key={k}><i style={{ background: colors[k] }} />{names[k]} · {k === 'sgd' ? 'сплошная' : k === 'momentum' ? 'штрихи' : 'точки'}</span>)}</div>
      </LabStage>
      <section className="panel"><h3>Траектории на поверхности потерь</h3>
        <p className="note">Потеря здесь — L = ½(x² + 8y²). Её градиент вычисляется точно, без случайных мини-пакетов. Эллипсы — одинаковые значения L; центр — минимум (0, 0). График ограничен x ∈ [−4, 4], y ∈ [−2, 2]; таблица сохраняет координаты вне окна.</p>
      </section>
    </div>
    <details className="panel" onToggle={event => { if (event.currentTarget.open) setSceneOpened(true); }}><summary>3D: высота потери и пути трёх оптимизаторов</summary>
      <p>Представьте чашу. Два веса задают место на её основании, а высота — величину ошибки. Все три метода шагают по одной чаше. Поверните её: вдоль y склон круче, поэтому большой шаг легко переносит нас на другую сторону.</p>
      {sceneOpened && <Scene3D title="Оптимизаторы на поверхности L" description="Настоящая функция L=½(x²+8y²) и координаты всех выполненных шагов. Это два веса и значение потери, а не три веса. Координаты за пределами окна остаются в таблице расчётов." axes={[{label:'Вес x',min:-4,max:4},{label:'Вес y',min:-2,max:2},{label:'Потеря L',min:0,max:24}]} axisNames={['x','y','L']} surfaces={[{name:'L = ½(x² + 8y²)',rows:functionSurface([-4,4],[-2,2],quadraticHeight),opacity:.28}]} lines={kinds.map(k=>({name:names[k],color:colors[k],dashed:k!=='sgd',points:tracks[k].path.map(point=>[point.x,point.y,quadraticHeight(point.x,point.y)] as const)}))} points={kinds.map(k=>({name:`${names[k]} · текущий шаг`,color:colors[k],position:[tracks[k].state.params[0],tracks[k].state.params[1],quadraticHeight(tracks[k].state.params[0],tracks[k].state.params[1])] as const}))} />}
      <p className="note">Плоские контуры выше — взгляд на эту же функцию сверху. Масштабы весов и высоты различаются; угол на экране не измеряет величину градиента. <ConceptLink concept="gradient">Как высота связана с градиентом?</ConceptLink></p>
    </details>
    <section className="panel"><h3 ref={methodHeading} id="optimizer-method" className="lesson-anchor" tabIndex={-1}>Градиент и шаг — разные числа</h3>
      <label>Разберите метод <select value={selected} onChange={e => setSelected(e.target.value as OptimizerKind)}>{kinds.map(k => <option key={k} value={k}>{names[k]}</option>)}</select></label>
      <div className="formula">{n === 0 ? 'Градиент в начальной точке' : 'Градиент перед последним шагом'} g = [{t.grad.map(v => fmt(v)).join('; ')}]<br />{n === 0 ? 'Шагов ещё не было.' : `Изменение параметров Δθ = [${t.delta.map(v => fmt(v)).join('; ')}]`}<br />{selected === 'sgd' ? 'θₜ = θₜ₋₁ − ηgₜ' : selected === 'momentum' ? 'vₜ = μvₜ₋₁ + gₜ; θₜ = θₜ₋₁ − ηvₜ' : 'mₜ = β₁mₜ₋₁ + (1−β₁)gₜ; vₜ = β₂vₜ₋₁ + (1−β₂)gₜ²'}</div>
      {selected === 'adam' && <div className="formula">{n > 0 ? <>Шаг t = {n}: m̂ₓ = {fmt(t.state.m[0])} / {fmt(1 - beta1 ** n, 6)} = {fmt(t.state.m[0] / (1 - beta1 ** n))}<br />v̂ₓ = {fmt(t.state.v[0])} / {fmt(1 - beta2 ** n, 6)} = {fmt(t.state.v[0] / (1 - beta2 ** n))}</> : 'Сделайте шаг, чтобы увидеть поправку смещения оценок.'}<br />θₜ = θₜ₋₁ − η·m̂ₜ / (√v̂ₜ + 10⁻⁸)</div>}
      <details><summary>Зачем Adam исправляет смещение оценок?</summary><p>Adam хранит экспоненциальные средние градиента m и его квадрата v. Они начинают с нуля; ранние оценки занижены. Деление на 1−β₁ᵗ и 1−β₂ᵗ исправляет это начальное смещение. Это «bias correction» оценок, отдельное понятие от bias нейрона.</p><p>Инерция здесь использует v = μv + g, как SGD без dampening и Nesterov. Здесь v — накопленная скорость; у Adam той же буквой обозначен средний квадрат градиента. Adam — без weight decay и AMSGrad. Быстрый прогресс на этом примере не гарантирует сходимость на любой задаче. Для этой поверхности SGD сходится при 0 &lt; η &lt; 0,25; это следует из множителя 1−8η по оси y.</p></details>
    </section>
    <PracticeSection lessonId="optimizers" topicId={`unit.optimizer.${selected}`} />
    <Exercise eyebrow="Проверьте себя" question="У SGD градиент gₓ = −3, η = 0,1. Как изменится x?" options={['На −3', 'На +0,3', 'На −0,3']} correct={1} explanation="Обновление Δx = −ηgₓ = +0,3. Градиент указывает рост потери, шаг идёт в обратную сторону." />
    <section className="panel lesson-summary">
      <h3 id="optimizer-summary" className="lesson-anchor" tabIndex={-1}>Итог урока</h3>
      <ul>
        <li>У SGD шаг равен скорости обучения, умноженной на градиент, и направлен против градиента.</li>
        <li>Слишком большая скорость — перескакиваем через лучшее место. Слишком маленькая — идём долго.</li>
        <li>Momentum помнит прошлые шаги. Adam ещё и подбирает длину шага отдельно для каждого числа.</li>
      </ul>
    </section>
    </div>
  </>;
}

function initialExperiment(seed: number) {
  const state = createOptimizerState(createNetwork(seed));
  return { state, history: [{ x: 0, y: networkLossGradient(state.params).loss }] };
}

const networkTopic = (chapter: number) => topicChapter('network', networkChapters[chapter].places[0]);

export function NetworkLesson() {
  const animationVideo = useRef<HTMLVideoElement>(null);
  const [topic, setTopic] = useCourseSection('network', networkTopic(0));
  const chapter = networkChapter(chapterTopic('network', topic)!);
  const active = useLearningActive() && chapter === 0;
  function openNext() {
    flushSync(() => setTopic(networkTopic(chapter + 1)));
    focusLessonSection(networkChapters[chapter + 1].heading);
  }
  // Back from a chapter to the address without one, which showed chapter 1. The hook takes that address for a link of the menu and keeps the open chapter.
  useEffect(() => {
    const back = ({ oldURL, newURL }: HashChangeEvent) => { if (oldURL.includes('#network?topic=') && newURL.endsWith('#network')) setTopic(networkTopic(0)); };
    window.addEventListener('hashchange', back);
    return () => window.removeEventListener('hashchange', back);
  }, []);
  const [sceneOpened, setSceneOpened] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false), [flowVisited, setFlowVisited] = useState(false);
  const [seed, setSeed] = useState(42), [lr, setLr] = useState(.03), [kind, setKind] = useState<OptimizerKind>('adam');
  const [experiment, setExperiment] = useState(() => initialExperiment(42)), [running, setRunning] = useState(false);
  const [sample, setSample] = useState(1), [hiddenNode, setHiddenNode] = useState(0);
  const filmExample = useAnimationExample({ seed, lr, kind, experiment, sample, hiddenNode }, value => {
    setRunning(false); setSeed(value.seed); setLr(value.lr); setKind(value.kind); setExperiment(value.experiment); setSample(value.sample); setHiddenNode(value.hiddenNode);
  }, { seed: 42, lr: .03, kind: 'adam', experiment: initialExperiment(42), sample: 1, hiddenNode: 0 });
  const pauseTraining = useCallback(() => setRunning(false), []);
  const { state, history } = experiment, result = networkLossGradient(state.params);
  function train(count: number) {
    setExperiment(old => {
      let next = old.state;
      const history = [...old.history];
      for (let i = 0; i < count && next.step < 4000; i++) {
        next = optimizerStep(next, networkLossGradient(next.params).grad, kind, { lr });
        if (next.step % 10 === 0 || count === 1) history.push({ x: next.step, y: networkLossGradient(next.params).loss });
      }
      if (history.at(-1)?.x !== next.step) history.push({ x: next.step, y: networkLossGradient(next.params).loss });
      return { state: next, history };
    });
  }
  useEffect(() => {
    if (!running || !active) return;
    const timer = setInterval(() => train(20), 120);
    return () => clearInterval(timer);
  }, [running, active, kind, lr]);
  useEffect(() => { if (!active) setRunning(false); }, [active]);
  useEffect(() => { if (state.step >= 4000) setRunning(false); }, [state.step]);
  const finished = state.step >= 4000, blocked = running || finished;
  function reset(newSeed = seed) { setRunning(false); setExperiment(initialExperiment(newSeed)); }
  const right = result.predictions.filter((v, i) => Number(v >= .5) === XOR_DATA[i].target).length;
  const input = XOR_DATA[sample].input;
  const j = hiddenNode, p = state.params;
  const z = p[2 * j] * input[0] + p[2 * j + 1] * input[1] + p[8 + j];
  const hidden = Array.from({ length: 4 }, (_, i) => Math.tanh(p[2 * i] * input[0] + p[2 * i + 1] * input[1] + p[8 + i]));
  const logit = hidden.reduce((sum, h, i) => sum + p[12 + i] * h, p[16]);
  return <>
    <p className="lesson-intro">Сеть — это несколько нейронов, которые вместе проводят границу между двумя группами точек. В уроке два отдельных опыта, у каждого свои веса. Первый: маленькая сеть учится правилу XOR. Ответ 1, когда два входа разные (0 и 1 или 1 и 0). Ответ 0, когда они одинаковые. Второй: лаборатория границ. Там вы выбираете данные и размер сети и смотрите, как линия между группами меняется при обучении. Урок разделён на четыре главы.</p>
    <p className="note">Один шаг обучения: сеть считает ответы, измеряет ошибку, проходит от ошибки назад и меняет свои числа. У сети XOR таких чисел 17. Точные названия, когда понадобятся: <ConceptLink concept="cross-entropy">бинарная кросс-энтропия</ConceptLink>, <ConceptLink concept="backpropagation">обратное распространение</ConceptLink>.</p>
    <nav className="vg-chapters button-row" aria-label="Главы урока">{networkChapters.map(({ title }, i) => <button key={title} type="button" aria-pressed={chapter === i} aria-current={chapter === i ? 'step' : undefined} onClick={() => setTopic(networkTopic(i))}>{`${i + 1}. ${title}`}</button>)}</nav>
    <LearningActivity active={chapter === 0}><div hidden={chapter !== 0}>
    <h2 id="network-xor" className="lesson-anchor lesson-part" tabIndex={-1}>1. {networkChapters[0].title}</h2>
    <p className="note">Сеть 2 → 4 → 1 — это два входа, четыре нейрона посередине (скрытый слой) и один выход. Здесь все четыре примера участвуют в обучении. Для новой задачи нужны <ConceptLink concept="train-validation-test">раздельные выборки</ConceptLink> и <ConceptLink concept="evaluation">проверка качества</ConceptLink>. Когда вы открываете понятие, автообучение останавливается, а веса сохраняются.</p>
    <XorAnimation videoRef={animationVideo} example={filmExample} onPlayback={pauseTraining} />
    <div onFocusCapture={() => animationVideo.current?.pause()} onPointerDownCapture={() => animationVideo.current?.pause()}>
    <div className="lab-grid xor-lab"><section className="panel"><h3 id="xor-controls" className="lesson-anchor" tabIndex={-1}>Обучите маленькую сеть</h3>
      <div className="controls"><label>Начальное состояние (seed)<select value={seed} onChange={e => { const v = Number(e.target.value); setSeed(v); reset(v); }}>{[42, 7, 1, 1337].map(v => <option value={v} key={v}>{v}</option>)}</select></label>
      <label>Оптимизатор<select value={kind} onChange={e => { setKind(e.target.value as OptimizerKind); reset(); }}>{kinds.map(k => <option value={k} key={k}>{names[k]}</option>)}</select></label>
      <Range label="Скорость обучения η" value={lr} min={.005} max={.1} step={.005} onChange={v => { setLr(v); reset(); }} /></div>
      <p className="note">Одинаковый seed, метод и скорость дают тот же эксперимент после сброса. При Adam, η = 0,03 все предложенные seed решают XOR за 3000 шагов. Другие настройки могут обучаться медленнее.</p>
      <div className="button-row"><button className="primary" aria-disabled={blocked} onClick={() => { if (!blocked) train(100); }}>100 шагов</button><button aria-disabled={blocked} onClick={() => { if (!blocked) train(1); }}>Один шаг</button><button aria-disabled={!running && finished} onClick={() => { if (running || !finished) setRunning(v => !v); }}>{running ? 'Пауза' : 'Автообучение'}</button><button onClick={() => reset()}>Сброс</button></div>
      <p className="result">Шаг {state.step} · BCE <strong>{fmtPlain(result.loss, 5)}</strong> · верных классов {right}/4</p>
      <p className={finished ? 'note' : 'visually-hidden'} role="status">{finished ? 'Достигнут предел: 4000 шагов. Сброс начинает новый опыт.' : running ? 'Автообучение XOR идёт.' : `Обучение XOR на паузе. Шаг ${state.step}. BCE ${fmtPlain(result.loss, 5)}. Верных классов ${right} из 4.`}</p>
    </section>
    <Suspense fallback={<section className="panel"><p role="status">Загружается граница решений…</p></section>}>
      <DecisionBoundaryLesson parameters={p} onPause={pauseTraining} table={<table className="data-table"><caption>Предсказания четырёх примеров · порог 0,5</caption><thead><tr><th scope="col">Вход</th><th scope="col">Цель</th><th scope="col">p(класс 1)</th><th scope="col">Класс</th></tr></thead><tbody>{XOR_DATA.map((d, i) => <tr key={i}><th scope="row">{d.input.join('; ')}</th><td>{d.target}</td><td>{fmt(result.predictions[i], 4)}</td><td>{Number(result.predictions[i] >= .5)} {Number(result.predictions[i] >= .5) === d.target ? '✓' : '×'}</td></tr>)}</tbody></table>}>
        <section className="panel"><h3>Потеря по мере обучения</h3><Chart series={[{ name: 'Средняя BCE', points: history }]} xLabel="Шаг оптимизатора" yLabel="Потеря L" xDomain={[0, Math.max(1, state.step)]} yDomain={[0, Math.max(...history.map(p => p.y)) * 1.05]} emptyText="Нажмите «100 шагов» — здесь появится кривая." /></section>
      </DecisionBoundaryLesson>
    </Suspense></div>
    <details className="panel"><summary>Как устроен проход сети?</summary><p>Для каждого примера h = tanh(W₁x + b₁), z = W₂h + b₂, p = σ(z). Потеря берёт z непосредственно. Производная по z — (p−y)/4. Затем ∂L/∂W₂ⱼ = (∂L/∂z)hⱼ, а через tanh назад идёт множитель 1−hⱼ². Вклады четырёх примеров суммируются перед одним шагом.</p><p>Псевдослучайный генератор задаёт начальные веса, данные и порядок фиксированы. Здесь нет dropout, мини-пакетов, автоматического графа, GPU или интеграции с Rust API.</p></details>
    <section className="panel"><h3>Разберите текущий прямой проход</h3><div className="controls inline-controls"><label>Пример<select value={sample} onChange={e => setSample(Number(e.target.value))}>{XOR_DATA.map((d, i) => <option value={i} key={i}>[{d.input.join('; ')}], y = {d.target}</option>)}</select></label><label>Скрытый нейрон<select value={hiddenNode} onChange={e => setHiddenNode(Number(e.target.value))}>{[0, 1, 2, 3].map(i => <option key={i} value={i}>h{i + 1}</option>)}</select></label></div><div className="formula">z{j + 1} = ({fmt(p[2 * j])})·{input[0]} + ({fmt(p[2 * j + 1])})·{input[1]} + ({fmt(p[8 + j])}) = {fmt(z)}<br />h{j + 1} = tanh({fmt(z)}) = {fmt(Math.tanh(z))}<br />z выхода = {hidden.map((h, i) => `(${fmt(p[12 + i])})·(${fmt(h)})`).join(' + ')} + ({fmt(p[16])}) = {fmt(logit)}<br />p = σ({fmt(logit)}) = {fmt(result.predictions[sample], 5)}</div></section>
    <Exercise eyebrow="Проверьте себя" question="После сброса с тем же seed и настройками что произойдёт?" options={['Другие начальные веса', 'Те же веса и траектория обучения', 'Потеря сразу станет нулевой']} correct={1} explanation="Seed воспроизводит начальные параметры. Данные, порядок и вычисления здесь тоже фиксированы, поэтому повторяется весь эксперимент." />
    <h3 className="chapter-shelf">По желанию</h3>
    <details className="panel" onToggle={event => { if (event.currentTarget.open) setSceneOpened(true); }}><summary>3D: как обученная сеть изгибает свой ответ</summary>
      <p>У двух входов есть место на плоскости. Поднимем каждое место на высоту ответа сети. После обучения противоположные углы должны оказаться внизу, два других — наверху: именно этого требует XOR.</p>
      {sceneOpened && <Scene3D title="Поверхность ответа XOR" description="Два входа и настоящая вероятность класса 1 из текущих 17 параметров сети. Высота является выходом, а не третьим входом. Сеть обучается только на четырёх углах." axes={[{label:'Вход x₁',min:0,max:1},{label:'Вход x₂',min:0,max:1},{label:'Вероятность класса 1',min:0,max:1}]} axisNames={['x₁','x₂','p']} surfaces={[{name:'Текущий ответ сети',rows:functionSurface([0,1],[0,1],(a,b)=>networkHeight(a,b,p))}]} points={XOR_DATA.map(d=>({name:`[${d.input.join('; ')}] · цель ${d.target}`,position:[d.input[0],d.input[1],networkHeight(...d.input,p)] as const}))} />}
      <p className="note">Нажмите «100 шагов» выше — поверхность изменится вместе с весами. Карта цветов и таблица дают те же значения без вращения.</p>
    </details>
    <details className="panel" onToggle={event => {
      const open = event.currentTarget.open;
      setFlowOpen(open);
      if (open) { setFlowVisited(true); pauseTraining(); }
    }}><summary>3D: нейроны, связи и обучение по шагам</summary>
      {flowVisited && <LearningActivity active={flowOpen}><Suspense fallback={<p role="status">Загружается пошаговая схема сети…</p>}>
        <NetworkFlow3D state={state} kind={kind} lr={lr} sample={sample} onSample={setSample} onTrainStep={() => train(1)} onPause={pauseTraining} />
      </Suspense></LearningActivity>}
    </details>
    <PracticeSection lessonId="network" topicId="unit.network.xor" label="сеть XOR" />
    </div>
    </div></LearningActivity>
    <h2 id="boundary-example" className="lesson-anchor lesson-part" tabIndex={-1} hidden={chapter !== 1}>2. {networkChapters[1].title}</h2>
    <Suspense fallback={<section className="panel" hidden={chapter === 0}><p role="status">Загружается лаборатория границ…</p></section>}><BoundaryPlayground chapter={chapter} /></Suspense>
    {chapter < networkChapters.length - 1 && <div className="vg-chapter-actions button-row"><button type="button" className="primary" onClick={openNext}>Дальше: {networkChapters[chapter + 1].title} →</button></div>}
    <section className="panel lesson-summary" hidden={chapter !== networkChapters.length - 1}>
      <h2 id="network-summary" className="lesson-anchor" tabIndex={-1} style={{ fontSize: 'var(--t4)', lineHeight: 1.4, marginBottom: 14 }}>Итог урока</h2>
      <ul>
        <li>Один нейрон проводит прямую линию. Правило XOR прямой линией не разделить.</li>
        <li>Скрытый слой сначала пересчитывает точки в новые числа. В новых числах хватает одной ровной границы.</li>
        <li>Хороший результат на обучающих примерах ещё не значит, что сеть справится с новыми. Поэтому часть примеров откладывают для проверки.</li>
      </ul>
    </section>
  </>;
}
