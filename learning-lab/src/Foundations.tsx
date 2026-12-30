import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { activate, activationDerivative, linear, mse, bceProbability, bceLogit, sharedGraph, finiteDifference } from './math'
import type { Activation } from './math'
import { Range, Chart, Exercise, fmt, fmtPlain } from './ui'
import { AnalyzeNumbers, ConceptLink } from './learning-context'
import { Scene3D } from './ThreeD'
import { functionSurface, neuronHeight, mseHeight, snapToGrid } from './lessonSceneMath'
import { LessonOutline, focusLessonSection } from './LessonOutline'
import { ActionExercise } from './ActionExercise'
import { LabStage } from './LabStage'
import { PredictionExperiment } from './PredictionExperiment'
import { readFirstSteps } from './firstStepsRecord'
import { PracticeSection } from './practice/PracticeCloudProvider'
import { NEURON_PRACTICE_START, MSE_PRACTICE_START, BACKPROP_PRACTICE_START, checkNeuronPractice, checkMsePractice, checkBackpropPractice } from './actionExerciseMath'
import { BackpropAnimation } from './BackpropAnimation'
import { NeuronAnimation } from './NeuronAnimation'
import { LiveNeuron, NeuronFigure } from './LiveNeuron'
import { BackpropOpener, LossOpener, MseSquares } from './LessonOpener'
import { useAnimationExample } from './useAnimationExample'
import { TopicAnimation } from './TopicAnimation'
import activationFilm from '../animations/activations/fixture.json'
import mseFilm from '../animations/mse/fixture.json'
import bceFilm from '../animations/bce/fixture.json'

const activationNames: Record<Activation, string> = { relu: 'ReLU', sigmoid: 'Сигмоида', tanh: 'tanh' }
// Heading of a lesson part: larger than the headings of the panels below it.
const partHeading = { className: 'lesson-anchor lesson-part', tabIndex: -1 }
// styles.css sets the size of a level 3 heading inside a panel, but not of a level 2 heading.
const summaryHeading = { className: 'lesson-anchor', tabIndex: -1, style: { fontSize: 'var(--t4)', lineHeight: 1.4, marginBottom: 14 } }
// A short formula inside a sentence moves to the next line as a whole.
const unbroken = { display: 'inline-block' }

/** The end of a part: what a reader may skip. */
function Shelf({ children }: { children: ReactNode }) {
  return <div>
    <h3 style={{ margin: 'var(--s5) 0 var(--s3)' }}>По желанию</h3>
    {children}
  </div>
}

const openedMissions = () => Object.keys(readFirstSteps().record.missions).length > 0

function MissionsGreeting({ onBasket }: { onBasket: () => void }) {
  const [open, setOpen] = useState(openedMissions)
  // Closed, it is one line at 390 px, so the lesson itself stays on the first screen of other readers.
  return <details className="panel" style={{ padding: '4px clamp(10px, 2vw, 26px)' }} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary style={{ fontSize: 'clamp(.8125rem, 2vw, .9375rem)' }}>Пришли из «Первых шагов»? Здесь новая корзина</summary>
    <p>Это тот же расчёт: штуки — входы, баллы — веса, добавка — смещение.</p>
    <table className="data-table" style={{ overflowWrap: 'break-word' }}><caption>Тот же расчёт, другие слова</caption><thead><tr><th scope="col">В миссиях</th><th scope="col">Здесь</th><th scope="col">Короткая запись</th><th scope="col">Наша корзина</th></tr></thead><tbody>
      <tr><th scope="row">сколько штук</th><td>вход</td><td>x₁, x₂</td><td>2 и 3</td></tr>
      <tr><th scope="row">баллы за одну штуку</th><td>вес</td><td>w₁, w₂</td><td>2 и 1</td></tr>
      <tr><th scope="row">добавка</th><td>смещение</td><td>b</td><td>1</td></tr>
      <tr><th scope="row">итог</th><td>взвешенная сумма</td><td>z</td><td>8</td></tr>
    </tbody></table>
    <p><strong>Корзина для этого урока:</strong> 2 яблока по 2 балла, 3 груши по 1 баллу, добавка 1. Итог: <span style={unbroken}>2 × 2 + 3 × 1 + 1 = 8.</span></p>
    <div className="button-row"><button type="button" onClick={onBasket}>Поставить числа корзины в лабораторию ↓</button></div>
    <details><summary>Что здесь новое</summary>
    <p>Добавка — это число, которое прибавляют один раз ко всему итогу.</p>
    <p>Маленькая цифра внизу — это номер: x₁ — первый вход, x₂ — второй. Буква — просто короткое имя числа.</p>
    <ol>
      <li>Числа бывают дробными (0,8) и меньше нуля (−0,4). Если вход больше нуля, вес меньше нуля уменьшает итог, а не увеличивает.</li>
      <li>После суммы стоит ещё один шаг — активация. ReLU оставляет число как есть, если оно больше нуля, и превращает в ноль, если меньше. Для нашей корзины: было 8 — осталось 8.</li>
      <li>Слова «вектор», «скалярное произведение» и «производная» можно пока пропустить. Блок «Практика кодом — по желанию» — про код; его можно пропустить.</li>
    </ol>
    <p><a href="#start" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>Вернуться к «Первым шагам»</a></p>
    </details>
  </details>
}

export function NeuronLesson() {
  const animationVideo = useRef<HTMLVideoElement>(null)
  const activationVideo = useRef<HTMLVideoElement>(null)
  const [sceneOpened, setSceneOpened] = useState(false)
  const [x1, setX1] = useState(1)
  const [x2, setX2] = useState(2)
  const [w1, setW1] = useState(0.8)
  const [w2, setW2] = useState(-0.4)
  const [bias, setBias] = useState(0.5)
  const [kind, setKind] = useState<Activation>('relu')
  const filmExample = useAnimationExample({ x1, x2, w1, w2, bias, kind }, value => {
    setX1(value.x1); setX2(value.x2); setW1(value.w1); setW2(value.w2); setBias(value.bias); setKind(value.kind)
  }, { x1: 1, x2: 2, w1: 1, w2: -1, bias: 0, kind: 'relu' })
  // Both films change the same six values, so they share one snapshot of the learner's settings.
  const activationExample = { ...filmExample, onApply: () => filmExample.apply({ ...activationFilm.example, kind: 'sigmoid' }) }
  const z = snapToGrid(x1 * w1 + x2 * w2 + bias)
  const output = activate(z, kind)
  const derivative = activationDerivative(z, kind)
  const samples = Array.from({ length: 121 }, (_, i) => -6 + i / 10)
  const batch = [[x1, x2], [-1, 0.5]]
  const weights = [[w1, w2], [0.5, -1]]
  const batchZ = linear(batch, weights, [bias, 0.25]).map(row => row.map(snapToGrid))
  // Without w1: the basket task asks to move it.
  const basketTask = x1 === 2 && x2 === 3 && w2 === 1 && bias === 1 && kind === 'relu'
  // The bias slider ends at ±2, so it can switch the output only for these sums.
  const weighted = snapToGrid(x1 * w1 + x2 * w2), biasSwitches = weighted > -2 && weighted <= 2
  const biasControl = <Range label="Смещение b" value={bias} min={-2} max={2} step={0.1} tone={3} onChange={setBias} />
  const activationControl = <label>Активация <select value={kind} onChange={event => setKind(event.target.value as Activation)}>
    <option value="relu">ReLU — оставить положительную часть</option>
    <option value="sigmoid">Сигмоида — выход от 0 до 1</option>
    <option value="tanh">tanh — выход от −1 до 1</option>
  </select></label>

  return <>
    <MissionsGreeting onBasket={() => { filmExample.apply({ x1: 2, x2: 3, w1: 2, w2: 1, bias: 1, kind: 'relu' }); focusLessonSection('neuron-task') }} />
    <p className="lesson-intro">Нейрон — это маленький расчёт. Он умножает каждое входное число на свой вес, складывает результаты и прибавляет ещё одно число — смещение. Последний шаг — активация ReLU: число больше нуля она пропускает, а остальные заменяет нулём.</p>
    <LiveNeuron task="Сделайте сумму равной 8. Есть два способа. Какие веса подошли?" caption="Это новый пример: входы 3 и 2. Бирюзовый — первый вход, оранжевый — второй, фиолетовый — смещение 1. В ролике те же цвета." />
    <p className="note" style={{ marginTop: 'var(--s4)' }}>Точные названия, когда понадобятся: <ConceptLink concept="vector">вектор</ConceptLink>, <ConceptLink concept="dot-product">скалярное произведение</ConceptLink>, <ConceptLink concept="derivative">производная</ConceptLink>.</p>
    <LessonOutline items={[{ id: 'neuron-part-1', label: '1. Один нейрон' }, { id: 'neuron-part-2', label: '2. Активация' }, { id: 'neuron-batch', label: '3. Несколько нейронов' }, { id: 'neuron-summary', label: 'Итог' }]} />
    <h2 id="neuron-part-1" {...partHeading}>Часть 1. Один нейрон</h2>
    <NeuronAnimation videoRef={animationVideo} z={z} output={output} activation={activationNames[kind]} example={filmExample} onPlayback={()=>activationVideo.current?.pause()} />
    <div onFocusCapture={() => {animationVideo.current?.pause();activationVideo.current?.pause()}} onPointerDownCapture={() => {animationVideo.current?.pause();activationVideo.current?.pause()}}>
    <PredictionExperiment headingLevel={3} unsure="Пока не знаю"
      question="Опыт поставит входы 3 и 1, веса 1 и −2 и активацию ReLU. Смещение b вырастет с −2 до 1. Каким станет выход (его обозначают a)?"
      options={['Останется 0', 'Станет 1', 'Станет 2', 'Станет 3']}
      run={prediction => {
        const fixed = { x1: 3, x2: 1, w1: 1, w2: -2, kind: 'relu' as const }
        const show = (b: number) => {
          const [[sum]] = linear([[fixed.x1, fixed.x2]], [[fixed.w1, fixed.w2]], [b])
          return `b = ${fmt(b)}: z = 3 − 2 ${b < 0 ? '−' : '+'} ${fmt(Math.abs(b))} = ${fmt(sum)}, a = ${fmt(activate(sum, fixed.kind))}`.replaceAll('-', '−')
        }
        filmExample.apply({ ...fixed, bias: 1 })
        return { correct: prediction === 2, right: 2, before: show(-2), after: show(1), explanation: [
          'При b = 1 сумма уже больше нуля: z = 2. ReLU обнуляет только отрицательные суммы.',
          '1 — это само смещение. К нему прибавляется сумма входов с весами: 3·1 + 1·(−2) = 1. Вместе 2.',
          'Сумма z выросла с −1 до 2. ReLU пропускает положительную сумму без изменений.',
          'b вырос на 3, но первая единица ушла на путь от −1 до 0: там выход ещё 0. Выше нуля осталось 2.',
        ][prediction] ?? 'При b = −2 сумма 3 − 2 − 2 = −1, выход 0. При b = 1 сумма 3 − 2 + 1 = 2, и ReLU пропускает 2.' }
      }} />
    <ActionExercise title="Включите ReLU одним смещением"
      goal="Изменяя только b, получите выход a > 0. Сохраните входы, веса и ReLU из начальных условий."
      startingConditions="x₁ = 2, x₂ = 1, w₁ = −1, w₂ = 1, b = 0; активация ReLU. Начальный выход a = 0."
      hint="Сумма без смещения равна 2·(−1) + 1·1 = −1. Выход станет положительным, когда −1 + b > 0."
      task="меняйте только b, нужен выход a&nbsp;>&nbsp;0."
      onStart={() => { const start = NEURON_PRACTICE_START; setX1(start.x1); setX2(start.x2); setW1(start.w1); setW2(start.w2); setBias(start.bias); setKind(start.kind) }}
      check={() => checkNeuronPractice({ x1, x2, w1, w2, bias, kind })}
      stateKey={JSON.stringify([x1, x2, w1, w2, bias, kind])}>
    <p id="neuron-task" className="lesson-intro lesson-anchor" tabIndex={-1}><strong>Попробуйте.</strong> {basketTask ? 'Корзина даёт 8. Двигайте вес w₁ влево. При каком w₁ выход станет нулём?' : kind !== 'relu' ? 'Эта активация меняет выход плавно и не держит его на нуле. Двигайте только смещение b и следите за выходом a. Чтобы найти место включения, выберите ReLU.' : biasSwitches ? 'Двигайте только смещение b и найдите место, где выход a меняется с нуля на число больше нуля.' : `Сейчас x₁w₁ + x₂w₂ = ${fmt(weighted)}. Смещения от −2 до 2 мало, чтобы переключить выход: сначала измените вес или вход.`}</p>
    <div className="lab-grid">
      <section className="panel">
        <h3 id="neuron-controls" className="lesson-anchor" tabIndex={-1}>Соберите один нейрон</h3>
        <div className="controls">
          <Range label="Вход x₁" value={x1} min={-3} max={3} step={0.1} tone={1} onChange={setX1} />
          <Range label="Вход x₂" value={x2} min={-3} max={3} step={0.1} tone={2} onChange={setX2} />
          <Range label="Вес w₁" value={w1} min={-2} max={2} step={0.1} tone={1} onChange={setW1} />
          <Range label="Вес w₂" value={w2} min={-2} max={2} step={0.1} tone={2} onChange={setW2} />
          {biasControl}
          {activationControl}
        </div>
        <div className="neuron-live-result"><p>Сейчас: z = <strong>{fmt(z)}</strong> → a = <strong>{fmtPlain(output)}</strong></p><button type="button" onClick={() => focusLessonSection('neuron-result')}>К подробному расчёту ↓</button></div>
      </section>
      <LabStage now={`Сейчас: z = ${fmt(z)} → a = ${fmtPlain(output)}`}>
        <NeuronFigure x1={x1} x2={x2} w1={w1} w2={w2} b={bias} output={output} activation={activationNames[kind]} />
      </LabStage>
      <section className="panel">
        <h3 id="neuron-result" className="lesson-anchor" tabIndex={-1}>Из входов в выход</h3>
        <div className="formula">z = x₁w₁ + x₂w₂ + b<br />z = ({fmt(x1)})·({fmt(w1)}) + ({fmt(x2)})·({fmt(w2)}) + ({fmt(bias)}) = {fmt(z)}</div>
        <details><summary>Тот же расчёт таблицей</summary><table className="data-table"><caption>Вклад каждого входа до активации</caption><thead><tr><th scope="col">Операция</th><th scope="col">Значение</th></tr></thead><tbody>
          <tr><th scope="row">x₁ · w₁</th><td>{fmt(x1 * w1)}</td></tr>
          <tr><th scope="row">x₂ · w₂</th><td>{fmt(x2 * w2)}</td></tr>
          <tr><th scope="row">Сумма произведений</th><td>{fmt(snapToGrid(x1 * w1 + x2 * w2))}</td></tr>
          <tr><th scope="row">Сумма + смещение: z</th><td>{fmt(z)}</td></tr>
        </tbody></table></details>
        <p className="result">a = {activationNames[kind]}({fmt(z)}) = <strong>{fmtPlain(output)}</strong></p>
        <AnalyzeNumbers snapshot={{ kind: 'dot-product', origin: 'Нейрон и слои', detail: `Один нейрон: входы → взвешенная сумма → ${activationNames[kind]}`, inputs: [x1, x2], weights: [w1, w2], bias, activation: kind, grid: true }} />
      </section>
    </div>
    </ActionExercise>
    <Shelf>
    <details className="panel" onToggle={event => { if (event.currentTarget.open) setSceneOpened(true); }}><summary>3D: два входа и высота ответа нейрона</summary>
      <p>Выберите место по двум входам. Высота показывает, что ответит нейрон именно там. Меняйте веса и смещение выше: наклон и граница реакции меняются. ReLU делает сгиб, а sigmoid и tanh плавно выходят на плато.</p>
      {sceneOpened && <Scene3D title="Поверхность ответа одного нейрона" description="Каждая точка имеет координаты x₁, x₂ и вычисленный выход a=activation(w₁x₁+w₂x₂+b). Третья ось — выход, а не новый вход." axes={[{label:'Вход x₁',min:-3,max:3},{label:'Вход x₂',min:-3,max:3},{label:'Выход a',min:kind==='tanh'?-1:0,max:kind==='relu'?14:1}]} axisNames={['x₁','x₂','a']} surfaces={[{name:activationNames[kind],rows:functionSurface([-3,3],[-3,3],(a,b)=>neuronHeight(a,b,w1,w2,bias,kind))}]} points={[{name:'Текущие входы',position:[x1,x2,output]}]} />}
      {kind === 'relu' && <p className="note">Высота оси a всегда 14, чтобы большие веса выглядели круче.</p>}
      <p className="note">Рядом остаются точные числа и плоский график активации. <ConceptLink concept="derivative">Производная</ConceptLink> объясняет местный наклон, а <ConceptLink concept="gradient">градиент</ConceptLink> собирает наклоны по обоим входам.</p>
    </details>
    <PracticeSection lessonId="neuron" topicId="unit.neuron.affine" label="сумма и смещение" />
    </Shelf>
    <h2 id="neuron-part-2" {...partHeading}>Часть 2. Активация: что выдать наружу</h2>
    <TopicAnimation film={activationFilm.lesson} videoRef={activationVideo} example={activationExample} onPlayback={()=>animationVideo.current?.pause()} />
    <section className="panel">
      <h3 id="neuron-activation" className="lesson-anchor" tabIndex={-1}>Форма активации и её наклон</h3>
      <div className="controls">
        {biasControl}
        {activationControl}
      </div>
      <div className="neuron-live-result" style={{ marginBottom: 16 }}><p>Сейчас: z = <strong>{fmt(z)}</strong> → a = <strong>{fmtPlain(output)}</strong>, наклон <strong>{fmtPlain(derivative)}</strong></p></div>
      <Chart series={[
        { name: `${activationNames[kind]}(z)`, points: samples.map(x => ({ x, y: activate(x, kind) })), color: 'var(--c-teal)' },
        { name: 'Производная da/dz', points: samples.map(x => ({ x, y: activationDerivative(x, kind) })), color: 'var(--c-orange)', dashed: true },
        ...(z >= -6 && z <= 6 ? [{ name: 'Текущий выход', points: [{ x: z, y: output }], color: 'var(--c-violet)' }] : []),
      ]} xLabel="Взвешенная сумма z" yLabel="Выход / производная" xDomain={[-6, 6]} />
      <p className="note">{Math.abs(z) > 6 ? `Сейчас z = ${fmt(z)}: точка за краем графика, но числа над ним верны.` : 'Двигайте смещение b: точка «Текущий выход» идёт по сплошной линии.'} Пунктир — производная da/dz, то есть наклон сплошной линии: насколько быстро меняется выход, когда меняется z.</p>
      <details><summary>Формулы активаций и производных</summary>
        <p>ReLU(z) = max(0, z). Производная равна 1 при z &gt; 0 и 0 при z &lt; 0. В нуле она не определена; здесь, как часто в автодифференцировании, выбрана 0.</p>
        <p>Сигмоида σ(z) = 1 / (1 + exp(−z)); σ′(z) = σ(z)(1 − σ(z)). tanh′(z) = 1 − tanh²(z). exp — экспонента. У сигмоиды и tanh большие по модулю входы дают маленькие производные.</p>
      </details>
    </section>
    <Shelf><PracticeSection lessonId="neuron" topicId="unit.neuron.activation" label="активация" /></Shelf>
    <h2 id="neuron-batch" {...partHeading}>Часть 3. Несколько нейронов сразу</h2>
    <section className="panel">
      <p>Тот же расчёт для пакета и двух нейронов. Пакет (batch) — несколько примеров, обработанных вместе. Строки X — примеры; строки W — нейроны. Второй пример и второй нейрон фиксированы, первый использует ползунки.</p>
      <div className="formula">X = [[{fmt(x1)}; {fmt(x2)}]; [−1; 0,5]]<br />W = [[{fmt(w1)}; {fmt(w2)}]; [0,5; −1]]<br />b = [{fmt(bias)}; 0,25]<br />Z = X · Wᵀ + b → A = {activationNames[kind]}(Z)</div>
      <table className="data-table"><caption>Матрица выхода 2 × 2: активация применяется к каждому элементу</caption><thead><tr><th scope="col">Пример</th><th scope="col">Нейрон 1: z → a</th><th scope="col">Нейрон 2: z → a</th></tr></thead><tbody>
        {batchZ.map((row, i) => <tr key={i}><th scope="row">{i + 1}</th>{row.map((value, j) => <td key={j}>{fmt(value)} → {fmtPlain(activate(value, kind))}</td>)}</tr>)}
      </tbody></table>
      <details><summary>Почему W транспонирована?</summary><p>У X размер [пакет, входы], у W — [выходы, входы]. Транспонирование Wᵀ меняет строки и столбцы, поэтому [2, 2] · [2, 2] даёт [пакет, выходы]. b прибавляется к каждой строке. Это соглашение о хранении весов нужно проверять при работе с API.</p></details>
    </section>
    <Shelf><PracticeSection lessonId="neuron" topicId="unit.neuron.dense" label="слой для пакета примеров" /></Shelf>
    <Exercise eyebrow="Проверьте себя" question="При z = −2 какой выход даёт ReLU?" options={['−2', '0', '2']} correct={1} explanation="ReLU оставляет положительную часть: max(0, −2) = 0. На отрицательной стороне её производная тоже равна 0." />
    <section className="panel lesson-summary">
      <h2 id="neuron-summary" {...summaryHeading}>Итог урока</h2>
      <ul>
        <li>Нейрон считает так: каждый вход умножить на вес, всё сложить, прибавить смещение.</li>
        <li>Активация решает, что выйдет наружу. ReLU пропускает число больше нуля, остальное заменяет нулём.</li>
        <li>Слой — это несколько нейронов. Считают они одинаково, но у каждого свои веса.</li>
      </ul>
    </section>
    </div>
  </>
}

export function LossLesson() {
  const mseVideo = useRef<HTMLVideoElement>(null), bceVideo = useRef<HTMLVideoElement>(null)
  const [sceneOpened, setSceneOpened] = useState(false)
  const [predictions, setPredictions] = useState([0.5, 2.5, 2])
  const [mode, setMode] = useState<'probability' | 'logit'>('probability')
  const [probability, setProbability] = useState(0.7)
  const [logit, setLogit] = useState(1)
  const [target, setTarget] = useState(1)
  const mseExample = useAnimationExample(predictions,setPredictions,mseFilm.before)
  const bceExample = useAnimationExample({mode,probability,logit,target},value=>{
    setMode(value.mode);setProbability(value.probability);setLogit(value.logit);setTarget(value.target)
  },{mode:'probability',probability:.2,logit:bceFilm.logits[0],target:1})
  const pauseFilms=()=>{mseVideo.current?.pause();bceVideo.current?.pause()}
  const targets = [1, 2, 3]
  const squared = mse(predictions, targets), loss = snapToGrid(squared.loss)
  // The same sign as in the formula of MseSquares: the text shows three decimals.
  const equals = loss === Number(loss.toFixed(3)) ? '=' : '≈'
  const p = mode === 'probability' ? probability : activate(logit, 'sigmoid')
  const binary = mode === 'probability' ? bceProbability(p, target) : bceLogit(logit, target)
  const binarySamples = mode === 'probability'
    ? Array.from({ length: 99 }, (_, i) => (i + 1) / 100)
    : Array.from({ length: 161 }, (_, i) => -20 + i / 4)

  return <>
    <p className="lesson-intro">Потеря — это одно число. Оно говорит, насколько ответ модели далёк от правильного. Чем оно больше, тем хуже. Пример: правильный ответ 3, модель сказала 5. Промах равен <span style={unbroken}>5 − 3 = 2.</span> Способ MSE возводит промах в квадрат: 2·2 = 4. Если промахов два, 4 и 2, то MSE — среднее их квадратов: <span style={unbroken}>(16 + 4) : 2 = 10.</span> В первой части урока — MSE для чисел. Во второй — BCE для ответов «да или нет».</p>
    <LossOpener />
    <p className="note" style={{ marginTop: 'var(--s4)' }}>Точные названия, когда понадобятся: <ConceptLink concept="loss">функция потерь</ConceptLink>, <ConceptLink concept="cross-entropy">бинарная кросс-энтропия</ConceptLink>.</p>
    <LessonOutline items={[{ id: 'loss-part-1', label: '1. MSE для чисел' }, { id: 'loss-part-2', label: '2. BCE для «да или нет»' }, { id: 'loss-summary', label: 'Итог' }]} />
    <h2 id="loss-part-1" {...partHeading}>Часть 1. MSE — потеря для чисел</h2>
    <TopicAnimation film={mseFilm.lesson} videoRef={mseVideo} example={mseExample} onPlayback={()=>bceVideo.current?.pause()} />
    <div onFocusCapture={pauseFilms} onPointerDownCapture={pauseFilms}>
    <PredictionExperiment headingLevel={3} unsure="Пока не знаю"
      question="Цели y = [1; 2; 3]. Что даст большую MSE: один промах на 2 или три промаха на 1?"
      options={['Один промах на 2', 'Три промаха на 1', 'Одинаково']}
      run={prediction => {
        const oneMiss = [1, 2, 1], small = mse([0, 3, 2], targets), big = mse(oneMiss, targets)
        const sum = (terms: number[]) => terms.map(term => fmt(term)).join(' + ')
        mseExample.apply(oneMiss)
        return { correct: prediction === 0, right: 0,
          before: `ŷ = [0; 3; 2]: (${sum(small.terms)}) / 3 = ${fmt(small.loss)}`,
          after: `ŷ = [1; 2; 1]: (${sum(big.terms)}) / 3 ≈ ${fmt(big.loss)}`,
          explanation: [
            'Квадрат делает большой промах дороже: 2² = 4 больше, чем 1 + 1 + 1 = 3.',
            'Сумма промахов больше у трёх (3 против 2), но MSE складывает квадраты: 4 против 3.',
            'Квадраты разные: 4 против 1 + 1 + 1 = 3.',
          ][prediction] ?? 'Один промах на 2: 4 / 3 ≈ 1,333. Три промаха на 1: 3 / 3 = 1. Один большой промах дороже.' }
      }} />
    <ActionExercise title="Снизьте MSE одним предсказанием"
      goal="Измените только ŷ₃, чтобы MSE стала меньше 0,2. Сохраните ŷ₁ = 1,5 и ŷ₂ = 1,5."
      startingConditions="ŷ = [1,5; 1,5; 4], цели y = [1; 2; 3]. Начальная MSE = 0,5."
      hint="У первых двух предсказаний квадраты ошибок по 0,25. Чтобы их сумма вместе с третьим вкладом была меньше 0,6, третий квадрат ошибки должен стать меньше 0,1."
      task="меняйте только ŷ₃, нужна MSE меньше&nbsp;0,2."
      onStart={() => setPredictions([...MSE_PRACTICE_START])}
      check={() => checkMsePractice(predictions)} stateKey={JSON.stringify(predictions)}>
    <div className="lab-grid">
      <section className="panel">
        <h3 id="loss-mse-controls" className="lesson-anchor" tabIndex={-1}>MSE: насколько промахнулись числа</h3>
        <p><strong>Попробуйте.</strong> Двигайте только ŷ₃. Насколько вырастет MSE, если промах вырастет с 1 до 2?</p>
        <p>Средняя квадратичная ошибка (mean squared error, MSE) усредняет квадраты отклонений. Цели y = [1; 2; 3].</p>
        <div className="controls">{predictions.map((value, i) => <Range key={i} label={`Предсказание ŷ${i + 1}, цель ${targets[i]}`} value={value} min={-1} max={5} step={0.1} tone={2} onChange={next => setPredictions(current => current.map((item, index) => index === i ? next : item))} />)}</div>
        <p className="lab-now">Сейчас: MSE {equals} <strong>{fmt(loss)}</strong></p>
        <div className="formula">L = (1/3) Σ(ŷᵢ − yᵢ)²<br />L = ({squared.terms.map(term => fmt(term)).join(' + ')}) / 3 {equals} {fmt(loss)}</div>
        <details><summary>Что означает знак градиента?</summary><p><ConceptLink concept="gradient">Градиент</ConceptLink> — набор <ConceptLink concept="partial-derivative">частных производных</ConceptLink> функции по её входам. Здесь ∂L/∂ŷᵢ = 2(ŷᵢ − yᵢ)/3. Шаг ŷᵢ ← ŷᵢ − η·∂L/∂ŷᵢ при небольшом η приближает предсказание к цели. В сети обычно меняют веса, а градиент по предсказанию передают дальше назад.</p></details>
      </section>
      <LabStage now={`Сейчас: MSE ${equals} ${fmt(loss)}`}><MseSquares targets={targets} predictions={predictions} /></LabStage>
      <section className="panel">
        <h3>Итог MSE</h3>
        <p className="result">MSE {equals} <strong>{fmt(loss)}</strong></p>
        <table className="data-table"><caption>Каждый вклад и градиент по предсказанию</caption><thead><tr><th scope="col">i</th><th scope="col">ŷ − y</th><th scope="col">(ŷ − y)²</th><th scope="col">∂L/∂ŷ</th></tr></thead><tbody>
          {predictions.map((value, i) => <tr key={i}><th scope="row">{i + 1}</th><td>{fmt(value - targets[i])}</td><td>{fmt(squared.terms[i])}</td><td>{fmt(squared.grad[i])}</td></tr>)}
        </tbody></table>
        <p className="note">Большой промах штрафуется сильнее: ошибка 2 даёт квадрат 4, ошибка 1 — квадрат 1.</p>
      </section>
    </div>
    </ActionExercise>
    </div>
    <Shelf>
    <details className="panel" onToggle={event => { if (event.currentTarget.open) setSceneOpened(true); }}><summary>3D: чаша MSE для двух предсказаний</summary>
      <p>Двигаем первые два предсказания, третье удерживаем на его текущем значении. Внизу чаши первые два попали в цели 1 и 2. Если третье всё ещё ошибается, высота внизу останется больше нуля.</p>
      {sceneOpened && <Scene3D title="Срез MSE по двум предсказаниям" description="Высота ((ŷ₁−1)²+(ŷ₂−2)²+(ŷ₃−3)²)/3. ŷ₃ берётся из ползунка выше и фиксируется во всём срезе. Это два предсказания и потеря, не поверхность всех весов сети." axes={[{label:'Предсказание ŷ₁',min:-1,max:5},{label:'Предсказание ŷ₂',min:-1,max:5},{label:'MSE',min:0,max:mseHeight(5,-1,predictions[2])}]} axisNames={['ŷ₁','ŷ₂','L']} surfaces={[{name:'MSE · третье предсказание фиксировано',rows:functionSurface([-1,5],[-1,5],(a,b)=>mseHeight(a,b,predictions[2]))}]} points={[{name:'Текущие предсказания',position:[predictions[0],predictions[1],squared.loss]},{name:'Минимум этого среза',position:[1,2,mseHeight(1,2,predictions[2])]}]} />}
      <p className="note">Минимальная высота этого среза: {fmt(mseHeight(1,2,predictions[2]))}. Ползунки и таблица выше позволяют проверить числа без 3D.</p>
    </details>
    <PracticeSection lessonId="loss" topicId="unit.loss.mse" label="MSE" />
    </Shelf>
    <h2 id="loss-part-2" {...partHeading}>Часть 2. BCE — потеря для ответов «да или нет»</h2>
    <TopicAnimation film={bceFilm.lesson} videoRef={bceVideo} example={bceExample} onPlayback={()=>mseVideo.current?.pause()} />
    <section className="panel" onFocusCapture={pauseFilms} onPointerDownCapture={pauseFilms}>
      <h3 id="loss-bce-controls" className="lesson-anchor" tabIndex={-1}>BCE: насколько уверенно выбран класс</h3>
      <p>Бинарная кросс-энтропия (binary cross-entropy, BCE) сравнивает вероятность класса 1 с меткой y. Логит — любое вещественное число до сигмоиды; вероятность получается как p = σ(z).</p>
      <div className="button-row" role="group" aria-label="Формат входа BCE">
        <button type="button" aria-pressed={mode === 'probability'} onClick={() => setMode('probability')}>Вероятность p</button>
        <button type="button" aria-pressed={mode === 'logit'} onClick={() => setMode('logit')}>Логит z</button>
      </div>
      <div className="lab-grid">
        <div>
          <div className="controls">
            {mode === 'probability'
              ? <Range label="Вероятность класса 1: p" value={probability} min={0.01} max={0.99} step={0.01} onChange={setProbability} />
              : <Range label="Логит z (до сигмоиды)" value={logit} min={-20} max={20} step={0.25} onChange={setLogit} />}
            <label>Истинный класс y <select value={target} onChange={event => setTarget(Number(event.target.value))}><option value={0}>0</option><option value={1}>1</option></select></label>
          </div>
          <p className="lab-now">Сейчас: BCE = <strong>{fmtPlain(binary.loss, 6)}</strong></p>
          <div className="formula">{mode === 'probability'
            ? <>L = −[y·ln(p) + (1 − y)·ln(1 − p)]<br />L = −[{target}·ln({fmt(p, 4)}) + {1 - target}·ln({fmt(1 - p, 4)})] = {fmtPlain(binary.loss, 4)}<br />∂L/∂p = (p − y) / [p(1 − p)] = {fmt(binary.grad, 4)}</>
            : <>L = max(z, 0) − zy + ln(1 + exp(−|z|))<br />L = max({fmt(logit)}, 0) − ({fmt(logit)})·{target} + ln(1 + exp(−{fmt(Math.abs(logit))})) = {fmtPlain(binary.loss, 4)}<br />∂L/∂z = σ(z) − y = {fmtPlain(binary.grad, 6)}</>}
          </div>
          <p className="result">p = {fmtPlain(p, 6)} · BCE = <strong>{fmtPlain(binary.loss, 6)}</strong></p>
          <p className="note">Класс при пороге 0,5: {p >= 0.5 ? 1 : 0} · {Number(p >= 0.5) === target ? 'предсказан верно' : 'ошибка класса'}. Потеря учитывает уверенность даже при верном классе.</p>
        </div>
        <LabStage loose now={`Сейчас: BCE = ${fmtPlain(binary.loss, 6)}`}><Chart series={[
          { name: `BCE при y = ${target}`, points: binarySamples.map(x => ({ x, y: mode === 'probability' ? bceProbability(x, target).loss : bceLogit(x, target).loss })), color: 'var(--c-violet)' },
          { name: 'Текущая потеря', points: [{ x: mode === 'probability' ? p : logit, y: binary.loss }], color: 'var(--c-orange)' },
        ]} xLabel={mode === 'probability' ? 'Вероятность p' : 'Логит z'} yLabel="Потеря L" xDomain={mode === 'probability' ? [0, 1] : [-20, 20]} /></LabStage>
      </div>
      <details><summary>Область определения, устойчивость и точность</summary>
        <p>ln — натуральный <ConceptLink concept="logarithm">логарифм</ConceptLink>. Формула через <ConceptLink concept="probability">вероятности</ConceptLink> требует 0 &lt; p &lt; 1: ln(0) не является конечным числом. Поэтому ползунок оставляет 0,01…0,99. Формула через логит не вычисляет логарифм округлённой вероятности: exp(−|z|) не переполняется, а log1p сохраняет точность ln(1 + маленькое число).</p>
        <p>Не применяйте сигмоиду перед BCE, которая уже принимает логиты. Производная по p отличается от производной по z: правило цепочки даёт ∂L/∂z = (∂L/∂p)·p(1 − p) = p − y.</p>
        <p>Точность классификации (accuracy) — доля верных классов при выбранном пороге. Для y = 1 вероятности 0,51 и 0,99 обе дают правильный класс, но BCE ≈ 0,673 и 0,010. По одному верному классу нельзя заключить, что сеть уверенно обучилась.</p>
      </details>
    </section>
    <Shelf><PracticeSection lessonId="loss" topicId="unit.loss.bce" label="BCE" /></Shelf>
    <Exercise eyebrow="Проверьте себя" question="Почему BCE от логита удобна при большом |z|?" options={['Она всегда равна accuracy', 'Она считает устойчивую формулу без ln округлённой вероятности', 'Она не зависит от истинного класса']} correct={1} explanation="Формула через логит избегает ln(0) из-за округления сигмоиды. Она всё равно зависит от метки и уверенности предсказания." />
    <section className="panel lesson-summary">
      <h2 id="loss-summary" {...summaryHeading}>Итог урока</h2>
      <ul>
        <li>Потеря — одно число: насколько ответы далеки от правильных. Меньше — лучше.</li>
        <li>MSE: каждый промах возвести в квадрат, потом взять среднее. Промах 2 даёт 4, промах 4 даёт 16.</li>
        <li>BCE — для ответов «да или нет». Уверенная ошибка стоит дорого: поставить на верный ответ 1 % — потеря около 4,6; поставить 49 % — около 0,71.</li>
      </ul>
    </section>
  </>
}

export function BackpropLesson() {
  const animationVideo = useRef<HTMLVideoElement>(null)
  const [x, setX] = useState(1.2)
  const [w, setW] = useState(0.8)
  const [target, setTarget] = useState(1)
  const [step, setStep] = useState(0)
  const [epsilonPower, setEpsilonPower] = useState(-5)
  const filmExample = useAnimationExample({ x, w, target, step, epsilonPower }, value => {
    setX(value.x); setW(value.w); setTarget(value.target); setStep(value.step); setEpsilonPower(value.epsilonPower)
  }, { x: 2, w: 3, target: 2, step: 0, epsilonPower: -5 })
  const graphRef = useRef<HTMLDivElement>(null)
  const [graphWidth, setGraphWidth] = useState(300)
  useEffect(() => {
    const element = graphRef.current
    if (!element) return
    const observer = new ResizeObserver(entries => setGraphWidth(entries[0].contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  // The steps of the sliders are 0.1, so only rounding errors lie below ten decimals. Five decimals show both contributions to ∂L/∂q in full.
  const show = (value: number, digits = 3) => fmtPlain(snapToGrid(value), digits)
  const vertical = graphWidth < 500
  const graphHeight = vertical ? 346 : 260
  const center = graphWidth / 2
  const nodes = vertical
    ? [
      { x: center, y: 30, label: 'x · w' }, { x: center, y: 100, label: 'q' },
      { x: graphWidth * 0.25, y: 173, label: 'q²' }, { x: graphWidth * 0.75, y: 173, label: 'q' },
      { x: center, y: 246, label: 'p: сумма' }, { x: center, y: 316, label: 'L' },
    ]
    : [
      { x: graphWidth * 0.075, y: 115, label: 'x · w' }, { x: graphWidth * 0.305, y: 115, label: 'q' },
      { x: graphWidth * 0.505, y: 57, label: 'q²' }, { x: graphWidth * 0.505, y: 178, label: 'q' },
      { x: graphWidth * 0.705, y: 117, label: 'p: сумма' }, { x: graphWidth * 0.915, y: 117, label: 'L' },
    ]
  const edges = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5]]
  const graph = sharedGraph(x, w, target)
  const { q, p, loss } = graph.values
  const gradients = graph.gradients
  const parts = graph.qContributions
  const epsilon = 10 ** epsilonPower
  const numerical = finiteDifference(params => sharedGraph(params[0], params[1], target).values.loss, [x, w], epsilon)
  const nodeValues = [`${show(x)}·${w < 0 ? `(${show(w)})` : show(w)}`, show(q), show(q * q), show(q), show(p), show(loss)]
  const branches = [{ node: 2, color: 'var(--green)', value: show(parts.square, 5) }, { node: 3, color: 'var(--orange)', value: show(parts.identity, 5) }]
  const steps = ['Прямой проход', 'Локальные производные', 'Назад: две ветви к q', 'Сумма вкладов и градиенты весов']
  function resetOnChange(setter: (value: number) => void, value: number) { setter(value); setStep(0) }

  return <>
    <p className="lesson-intro">Обратный проход отвечает на вопрос: если чуть изменить одно число внутри расчёта, насколько изменится ошибка? Пример: <span style={unbroken}>p = q·q + q.</span> Число q участвует в расчёте дважды. При <span style={unbroken}>q = 3</span> получаем <span style={unbroken}>p = 3·3 + 3 = 12.</span> Увеличим q до 3,1: <span style={unbroken}>p = 3,1·3,1 + 3,1 = 12,71.</span> Число q выросло на 0,1, а p — на 0,71, примерно в 7 раз больше. Эта семёрка складывается из двух путей: 6 даёт q·q и 1 даёт q. Главное правило урока: влияния по разным путям складываются.</p>
    <BackpropOpener />
    <p className="note" style={{ marginTop: 'var(--s4)' }}>Точные названия, когда понадобятся: <ConceptLink concept="backpropagation">обратное распространение</ConceptLink>, <ConceptLink concept="gradient">градиент</ConceptLink>, <ConceptLink concept="chain-rule">правило цепочки</ConceptLink>.</p>
    <LessonOutline items={[{ id: 'backprop-part-1', label: '1. Два пути' }, { id: 'backprop-check', label: '2. Проверка' }, { id: 'backprop-summary', label: 'Итог' }]} />
    <h2 id="backprop-part-1" {...partHeading}>Часть 1. Два пути к одной ошибке</h2>
    <BackpropAnimation videoRef={animationVideo} x={x} w={w} target={target} example={filmExample} />
    <div onFocusCapture={() => animationVideo.current?.pause()} onPointerDownCapture={() => animationVideo.current?.pause()}>
    <PredictionExperiment headingLevel={3} unsure="Пока не знаю"
      question="Здесь q = x·w, p = q·q + q, а потеря L растёт, когда p уходит от цели y. Опыт поставит x = 1,2, y = 1 и уменьшит вес w с 0,8 до 0,7. Что будет с потерей L?"
      options={['Уменьшится', 'Увеличится', 'Не изменится']}
      run={prediction => {
        const show = (weight: number) => {
          const { values } = sharedGraph(1.2, weight, 1)
          return `w = ${fmt(weight)}: p = ${fmt(values.p)}, L = ${fmt(values.loss)}`
        }
        filmExample.apply({ x: 1.2, w: 0.7, target: 1, step: 0, epsilonPower })
        return { correct: prediction === 0, right: 0, before: show(0.8), after: show(0.7), explanation: [
          'Градиент ∂L/∂w ≈ 3,09 положительный: меньше w — меньше L.',
          'Знак градиента показывает, куда L растёт. Здесь он положительный (≈ 3,09), значит L растёт при росте w, а мы w уменьшили.',
          'w входит в q = x·w, а q входит в оба пути к p. Изменение w доходит до L.',
        ][prediction] ?? 'При w = 0,8 потеря 0,389, при w = 0,7 — 0,149. Она уменьшилась.' }
      }} />
    <ActionExercise title="Уменьшите потерю и разберите оба пути"
      goal="Подберите только вес w так, чтобы L < 0,05 при x = 1,2 и y = 1. После изменения веса дойдите до шага 4 разбора графа."
      startingConditions="x = 1,2, w = 0,8, y = 1 и шаг 1. Начальная L ≈ 0,3886."
      hint="В начальной точке ∂L/∂w ≈ 3,0891 > 0: небольшой шаг против градиента уменьшает w. Затем используйте «Следующий шаг», чтобы увидеть сумму двух вкладов."
      task="меняйте только w, нужна L&nbsp;<&nbsp;0,05. Потом пройдите до шага&nbsp;4."
      onStart={() => { const start = BACKPROP_PRACTICE_START; setX(start.x); setW(start.w); setTarget(start.target); setStep(start.step) }}
      check={() => checkBackpropPractice({ x, w, target, step })} stateKey={JSON.stringify([x, w, target, step])}>
    <div className="lab-grid">
      <section className="panel">
        <h3>Один промежуточный узел, два пути</h3>
        <p><strong>Попробуйте.</strong> Поставьте x = 1 и y = 2. Двигайте только вес w и найдите два места, где потеря L равна нулю.</p>
        <div className="controls">
          <Range label="Вход x" value={x} min={-2} max={2} step={0.1} onChange={value => resetOnChange(setX, value)} />
          <Range label="Вес w" value={w} min={-3} max={3} step={0.1} onChange={value => resetOnChange(setW, value)} />
          <Range label="Цель y" value={target} min={-2} max={4} step={0.1} onChange={value => resetOnChange(setTarget, value)} />
        </div>
        <p className="lab-now">Сейчас: L = <strong>{show(loss)}</strong></p>
        <div className="formula">q = xw = ({show(x)})·({show(w)}) = {show(q)}<br />p = q² + q = {show(q * q)} + ({show(q)}) = {show(p)}<br />L = ½(p − y)² = ½({show(p)} − ({show(target)}))² = {show(loss)}</div>
        <p className="note">q — общий узел графа, p — предсказание, y — цель. Здесь потеря с коэффициентом ½: он сокращает двойку в производной квадрата.</p>
      </section>
      <LabStage loose now={`Сейчас: L = ${show(loss)}`}>
        <div ref={graphRef} style={{ width: '100%', minWidth: 0 }}>
        <svg className="chart" viewBox={`0 0 ${graphWidth} ${graphHeight}`} width={graphWidth} height={graphHeight} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label={`Вход x = ${show(x)} и вес w = ${show(w)} образуют q = ${show(q)}. От q идут две ветви: q в квадрате = ${show(q * q)} и q без изменения = ${show(q)}. Их сумма p = ${show(p)} сравнивается с целью y = ${show(target)} в потере L = ${show(loss)}.${step < 2 ? '' : ` Назад к q приходят вклады: ${branches[0].value} по ветви квадрата и ${branches[1].value} по ветви тождества.`}`}>
          <defs><marker id="backprop-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" /></marker></defs>
          <g fill="none" stroke="currentColor" strokeWidth="1.6" markerEnd="url(#backprop-arrow)">
            {edges.map(([from, to]) => {
              const start = nodes[from], end = nodes[to]
              const dx = end.x - start.x, dy = end.y - start.y
              const boundary = Math.min(38 / Math.abs(dx), 22 / Math.abs(dy))
              return <path key={`${from}-${to}`} stroke={step < 2 || from !== 1 ? undefined : branches.find(branch => branch.node === to)!.color} d={`M ${start.x + dx * boundary} ${start.y + dy * boundary} L ${end.x - dx * boundary} ${end.y - dy * boundary}`} />
            })}
          </g>
          <g fill="var(--card)" stroke="currentColor">
            {nodes.map((node, i) => <rect key={i} x={node.x - 38} y={node.y - 22} width="76" height="44" rx="12" />)}
          </g>
          <g fill="currentColor" textAnchor="middle" fontSize="12">{nodes.map((node, i) => <text key={i} x={node.x} y={node.y - 4}>{node.label}<tspan x={node.x} dy="16" fontWeight="600">{nodeValues[i]}</tspan></text>)}</g>
          {step >= 2 && <g fontSize="12" fontWeight="600">{branches.map(({ node, color, value }) => vertical
            ? <text key={node} x={center + (nodes[node].x - center) * 0.6 + (node === 2 ? -6 : 6)} y={141} fill={color} textAnchor={node === 2 ? 'end' : 'start'}>↑ {value}</text>
            : <text key={node} x={nodes[node].x - 46} y={nodes[node].y + 4} fill={color} textAnchor="end">← {value}</text>)}</g>}
          <g fill="currentColor" textAnchor="middle" fontSize="12"><text x={nodes[2].x - (vertical ? 8 : 0)} y={vertical ? 209 : 104}>{vertical ? 'квадрат' : 'ветвь квадрата'}</text><text x={nodes[3].x + (vertical ? 8 : 0)} y={vertical ? 209 : 225}>{vertical ? 'тождество' : 'ветвь тождества'}</text></g>
        </svg>
        </div>
        <p className="note">Обе стрелки из q несут одно и то же число. На шагах 3 и 4 разбора рядом с ними стоят вклады двух ветвей в ∂L/∂q. Это ориентированный ациклический граф (DAG): стрелки не образуют цикл.</p>
      </LabStage>
    <section className="panel">
      <h3 id="backprop-walkthrough" className="lesson-anchor" tabIndex={-1}>Пройдите вычисление по шагам</h3>
      <div className="button-row">
        <button type="button" onClick={() => setStep(Math.max(0, step - 1))} aria-disabled={step === 0}>← Назад</button>
        <button type="button" onClick={() => setStep(Math.min(3, step + 1))} aria-disabled={step === 3}>Следующий шаг →</button>
        <button type="button" onClick={() => setStep(0)}>Сначала</button>
        <button type="button" className="to-picture" onClick={() => graphRef.current?.scrollIntoView({ block: 'center' })}>К графу ↑</button>
      </div>
      <p className="result" aria-live="polite">Шаг {step + 1} из 4 · <strong>{steps[step]}</strong></p>
      <ol>{steps.map((label, i) => <li key={label}>{label} {i === step ? '— сейчас' : i < step ? '— пройден' : '— впереди'}</li>)}</ol>
      {step === 0 && <div className="formula">x,w → q = {show(q)} → (q² = {show(q * q)}, q = {show(q)}) → p = {show(p)} → L = {show(loss)}</div>}
      {step >= 1 && <div className="formula">∂L/∂p = p − y = {show(p, 4)} − ({show(target)}) = {show(gradients.p, 5)}<br />∂(q²)/∂q = 2q = {show(2 * q)}; ∂q/∂q = 1<br />∂q/∂x = w = {show(w)}; ∂q/∂w = x = {show(x)}</div>}
      {step >= 2 && <table className="data-table"><caption>Вклады в градиент общего q</caption><thead><tr><th scope="col">Путь</th><th scope="col">Правило цепочки</th><th scope="col">Вклад</th></tr></thead><tbody>
        <tr><th scope="row">L → p → q² → q</th><td>({show(gradients.p, 5)}) · ({show(2 * q)})</td><td><strong style={{ color: branches[0].color }}>{branches[0].value}</strong></td></tr>
        <tr><th scope="row">L → p → q → q</th><td>({show(gradients.p, 5)}) · 1</td><td><strong style={{ color: branches[1].color }}>{branches[1].value}</strong></td></tr>
      </tbody></table>}
      {step === 3 && <div className="formula">∂L/∂q = вклад квадрата + вклад тождества<br />= <strong style={{ color: branches[0].color }}>{branches[0].value}</strong> + (<strong style={{ color: branches[1].color }}>{branches[1].value}</strong>) = {show(gradients.q, 5)}<br />∂L/∂w = (∂L/∂q)·x = ({show(gradients.q, 5)})·({show(x)}) = {show(gradients.w, 5)}<br />∂L/∂x = (∂L/∂q)·w = ({show(gradients.q, 5)})·({show(w)}) = {show(gradients.x, 5)}</div>}
      <details><summary>Почему складываем, а не перезаписываем?</summary><p>Для суммы p = u + v обе локальные производные равны 1. Изменение q меняет и u = q², и v = q. Правило цепочки для двух путей даёт dL/dq = (dL/dp)·(2q + 1). Если записать последний вклад вместо накопления, одна ветвь исчезнет и вычисление станет неверным.</p><p>Обратный проход начинается с ∂L/∂L = 1 и идёт от результата к входам. До передачи градиента дальше все зависимые узлы должны внести свой вклад.</p></details>
    </section>
    </div>
    </ActionExercise>
    </div>
    <Shelf><PracticeSection lessonId="backprop" topicId="unit.backprop.shared" label="два пути к одной ошибке" /></Shelf>
    <h2 id="backprop-check" {...partHeading}>Часть 2. Проверка: чуть изменить и сравнить</h2>
    <section className="panel">
      <p>Проверка конечной разностью независимо оценивает наклон: немного увеличим и уменьшим параметр, каждый раз пересчитаем весь прямой проход. Остальные параметры остаются фиксированными.</p>
      <Range label="Показатель ε в 10ⁿ" value={epsilonPower} min={-6} max={-1} step={1} onChange={setEpsilonPower} />
      <div className="formula">ε = {fmtPlain(epsilon)}<br />∂L/∂θ ≈ [L(θ + ε) − L(θ − ε)] / (2ε)</div>
      <table className="data-table"><caption>Аналитический и численный градиенты</caption><thead><tr><th scope="col">θ</th><th scope="col">Обратный проход</th><th scope="col">Конечная разность</th><th scope="col">Абсолютная разница</th></tr></thead><tbody>
        {(['x', 'w'] as const).map((key, i) => <tr key={key}><th scope="row">{key}</th><td>{fmt(gradients[key], 6)}</td><td>{fmt(numerical[i], 6)}</td><td>{fmt(Math.abs(gradients[key] - numerical[i]))}</td></tr>)}
      </tbody></table>
      <p className="note">Маленькая разница подтверждает градиент в этой точке. Большое ε искажает наклон, слишком маленькое усиливает округление. Нулевой градиент в особой точке сам по себе не проверяет все ветви — сравните несколько x и w.</p>
    </section>
    <Shelf><PracticeSection lessonId="backprop" topicId="unit.backprop.check" label="проверка градиента" /></Shelf>
    <Exercise eyebrow="Проверьте себя" question="У q две исходящие ветви. Что делать с градиентами, пришедшими назад?" options={['Оставить последний', 'Сложить вклады обеих ветвей', 'Всегда перемножить вклады']} correct={1} explanation="Градиенты складываются в общем узле. Для p = q² + q получаем ∂L/∂q = (p − y)·(2q + 1)." />
    <section className="panel lesson-summary">
      <h2 id="backprop-summary" {...summaryHeading}>Итог урока</h2>
      <ul>
        <li>Обратный проход идёт от ошибки назад и для каждого числа находит его влияние на ошибку.</li>
        <li>Вдоль одного пути влияния перемножаются.</li>
        <li>Если число участвует в нескольких путях, влияния складываются. Для q·q + q при q = 3 это 6 + 1 = 7.</li>
        <li>Проверка без формул: чуть изменить число и посмотреть, насколько изменилась ошибка.</li>
      </ul>
    </section>
  </>
}
