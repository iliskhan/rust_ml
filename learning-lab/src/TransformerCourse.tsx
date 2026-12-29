import { useCourseSection } from './useCourseSection';
import { CoreTopicFilm } from './CoreTopicFilms';
import { PracticeSection } from './practice/PracticeCloudProvider';
import { practiceChapter } from './practice/placement';
import { lazy, memo, Suspense, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnalyzeNumbers, ConceptLink, LearningActivity } from './learning-context';
import { Exercise, NumberCell, Range, TableScroll, fmt, percent, plural } from './ui';
import {
  attentionTrace, projectTokens, SMALL_INPUT, SMALL_PROJECTIONS, rope, sinusoidalPosition,
  dotProduct, normalizationTrace, residualFfn, FFN_WEIGHTS, groupedAttention, HEAD_INPUT,
  QUERY_PROJECTIONS, KEY_PROJECTIONS, VALUE_PROJECTIONS, OUTPUT_PROJECTION, kvCacheBytes,
  cachedAttentionStep, fullCausalAttention, toyLanguageForward, TOY_VOCAB, TOY_EMBEDDINGS,
  TOY_OUTPUT_WEIGHTS, samplingDistribution, sampleToken,
} from './transformerMath';
import type { Matrix, NormKind, KvCache } from './transformerMath';
import { lessonTitle } from './lessonList';
import { signColor, signLegend, signScale } from './sign-color';
import { transformerOpenings } from './transformerOpenings';
import './advanced-architectures.css';
import './transformer-course.css';
import { Scene3D } from './ThreeD';
import { ropePairPath, ropePairPoint } from './spatialSceneMath';
import { AttentionGeometry } from './AttentionGeometry';
import { selfAttentionChallenge } from './attentionGeometryMath';
import { AttentionAnimation } from './AttentionAnimation';
import { useAnimationExample } from './useAnimationExample';
import { HeadsAnimation, RopeAnimation, GenerationAnimation } from './FilmExamples';

const NormalizationGeometryLab = lazy(() => import('./NormalizationGeometryLab').then(module => ({ default: module.NormalizationGeometryLab })));
const ResidualGradientLab = lazy(() => import('./ResidualGradientLab').then(module => ({ default: module.ResidualGradientLab })));

const vec = (values: number[], digits = 2) => `[${values.map(x => fmt(x, digits)).join('; ')}]`;
const TOKEN_LABELS = ['кот', 'ест', 'рыбу'];

function Grid({ values, label, rows, rowHeader = rows ? 'Позиция' : 'Строка', columns, selectedRow, onSelectRow, onChange }: {
  values: Matrix; label: string; rows?: string[]; rowHeader?: string; columns?: string[]; selectedRow?: number;
  onSelectRow?: (row: number) => void; onChange?: (values: Matrix) => void;
}) {
  const scale = signScale(values);
  return <TableScroll label={label} className="tc-table-scroll"><table className="tc-matrix"><caption>{label}{onChange && ' · можно ввести от −4 до 4'}</caption>
    <thead><tr><th scope="col">{rowHeader}</th>{values[0]?.map((_, j) => <th scope="col" key={j}>{columns?.[j] ?? `c${j}`}</th>)}</tr></thead>
    <tbody>{values.map((row, i) => <tr key={i} className={selectedRow === i ? 'tc-selected-row' : undefined}>
      <th scope="row">{onSelectRow ? <button aria-pressed={selectedRow === i} onClick={() => onSelectRow(i)}>{rows?.[i] ?? i}</button> : rows?.[i] ?? i}</th>
      {row.map((value, j) => <td key={j} className={!Number.isFinite(value) ? 'tc-masked' : undefined} style={{ backgroundColor: signColor(value, scale) }}>
        {onChange ? <NumberCell label={`${label}, ${rows?.[i] ?? `строка ${i}`}, ${columns?.[j] ?? `столбец ${j}`}`} value={value} min={-4} max={4} step={0.25}
          onChange={number => onChange(values.map((r, ri) => r.map((v, ci) => ri === i && ci === j ? number : v)))} /> : fmt(value, 3)}
      </td>)}
    </tr>)}</tbody>
  </table></TableScroll>;
}

function ProbabilityBars({ values, labels, selected }: { values: number[]; labels: string[]; selected?: number }) {
  return <div className="tc-probabilities">{values.map((value, i) => <div key={i} className={selected === i ? 'tc-probability tc-probability-selected' : 'tc-probability'}>
    <span>{labels[i]}</span><div className="tc-bar-track"><div className="tc-bar-fill" style={{ width: `${value * 100}%` }} /></div><strong>{percent(value)}</strong>
  </div>)}</div>;
}

function LessonLead({ idea, experiment }: { idea: ReactNode; experiment: ReactNode }) {
  return <><p className="tc-idea">{idea}</p><p className="tc-prompt"><strong>Попробуйте.</strong> {experiment}</p></>;
}

function EmbeddingLesson() {
  const [ids, setIds] = useState([1, 2, 1]);
  const [embeddings, setEmbeddings] = useState<Matrix>(TOY_EMBEDDINGS.map(row => [...row]));
  const [position, setPosition] = useState(false);
  const selected = ids.map(id => embeddings[id]);
  const positions = ids.map((_, i) => sinusoidalPosition(i, 2));
  const input = selected.map((row, i) => row.map((x, d) => x + (position ? positions[i][d] : 0)));
  return <CoreTopicFilm slug="embeddings" current={{ ids, embeddings, position }} example={{ ids: [1,2,1], embeddings: TOY_EMBEDDINGS.map(row=>[...row]), position: false }} restore={value => { setIds(value.ids);setEmbeddings(value.embeddings);setPosition(value.position); }}><>
    <LessonLead idea={<>Номер токена — адрес карточки, а embedding — числа на ней, то есть <ConceptLink concept="vector">вектор</ConceptLink>. Номер нужен для поиска; сами числа становятся входом сети.</>} experiment={<>Токен «кот» стоит в последовательности дважды. Измените его карточку: обе позиции изменятся вместе. Затем включите позиции: одинаковые токены получат разные входы.</>} />
    <div className="tc-columns"><section className="panel"><h4>1. Маленький словарь</h4><p>Здесь токены заданы заранее, а карточки содержат всего два числа. Редактируйте любое число.</p>
      <Grid label="Таблица embeddings E: 6 токенов × 2 признака" values={embeddings} rows={TOY_VOCAB.map((token, i) => `${i}: ${token}`)} rowHeader="Токен" onChange={setEmbeddings} />
      <p className="note">{signLegend}</p>
      <p className="note">В реальной модели таблица обучается. Координаты обычно не имеют простых названий вроде «животное» или «действие». Здесь все числа учебные. <a href="#word2vec">Обучите векторы по соседним словам в Word2Vec →</a></p>
    </section><section className="panel"><h4>2. Соберите последовательность</h4>
      <div className="tc-token-selects">{ids.map((id, i) => <label key={i}>Позиция {i}<select aria-label={`Токен позиции ${i}`} value={id} onChange={e => setIds(ids.map((old, j) => i === j ? Number(e.target.value) : old))}>{TOY_VOCAB.map((token, j) => <option key={j} value={j}>{token} · ID {j}</option>)}</select></label>)}</div>
      <div className="tc-flow" role="group" aria-label="Преобразование текста в признаки"><span>Токены</span><b aria-hidden="true">→</b><span>ID {vec(ids, 0)}</span><b aria-hidden="true">→</b><span>Строки таблицы E</span></div>
      <label className="tc-check"><input type="checkbox" checked={position} onChange={e => setPosition(e.target.checked)} />Добавить синусоидальные позиции</label>
      <Grid label={position ? 'Вход X = E[token] + PE(position)' : 'Вход X = E[token]'} values={input} rows={ids.map((id, i) => `${i}: ${TOY_VOCAB[id]}`)} />
      <p className="tc-observation"><strong>Что видно:</strong> ID {ids[0]} выбирает строку {ids[0]} таблицы. {position ? 'Позиционный сигнал меняет вход по месту токена в строке.' : 'Без позиций одинаковые ID дают одинаковые начальные векторы.'}</p>
    </section></div>
    <details><summary>Чуть точнее: tokenizer, embedding и контекст</summary><p>Tokenizer (токенизатор) разбивает текст по правилам своего словаря. Токеном может быть слово, часть слова, знак или байтовый фрагмент. Например, «котёнок» можно условно разбить на «кот» и «ёнок» — это иллюстрация, не результат конкретного токенизатора. Этот экран показывает lookup. Обучение символьного BPE есть в уроке <a href="#advanced">«{lessonTitle('advanced')}»</a>; WordPiece не реализован.</p><p>Lookup записывают как xᵢ = E[tokenᵢ]. Это эквивалентно произведению one-hot-вектора (одна единица по ID, остальные нули) на <ConceptLink concept="matrix">матрицу</ConceptLink> E. После attention вектор зависит уже от окружения: одинаковые слова могут получить разные контекстные представления.</p><p className="formula">E ∈ ℝ^(|V|×d_model), X ∈ ℝ^(n×d_model).<br />Для d_model=2: PE(p) = [sin(p); cos(p)], p начинается с 0.</p><Grid label="Текущие позиционные векторы PE" values={positions} /></details>
    <Exercise question="У двух одинаковых токенов обязательно одинаковые векторы после всех блоков?" options={['Да: ID одинаковый', 'Нет: позиции и окружение могут различаться', 'Да, если в словаре мало токенов']} correct={1} explanation="Lookup начинает с одной строки таблицы. Позиции и attention затем добавляют сведения о конкретном месте и окружении." />
  </></CoreTopicFilm>;
}

const ATTENTION_STEPS = ['Q, K, V', 'Сходство', 'Маска', 'Softmax', 'Смесь V'];
function AttentionLesson() {
  const animationVideo = useRef<HTMLVideoElement>(null);
  const [input, setInput] = useState<Matrix>(SMALL_INPUT.map(row => [...row]));
  const [wq, setWq] = useState<Matrix>(SMALL_PROJECTIONS.q.map(row => [...row]));
  const [wk, setWk] = useState<Matrix>(SMALL_PROJECTIONS.k.map(row => [...row]));
  const [wv, setWv] = useState<Matrix>(SMALL_PROJECTIONS.v.map(row => [...row]));
  const [step, setStep] = useState(0), [query, setQuery] = useState(2), [key, setKey] = useState(0);
  const [causal, setCausal] = useState(true), [scale, setScale] = useState(true), [temperature, setTemperature] = useState(1), [padding, setPadding] = useState(false);
  const [practiceStarted, setPracticeStarted] = useState(false);
  const [practiceResult, setPracticeResult] = useState<{ signature: string; passed: boolean; message: string } | null>(null);
  const filmExample = useAnimationExample({ input, wq, wk, wv, step, query, key, causal, scale, temperature, padding, practiceStarted, practiceResult }, value => {
    setInput(value.input); setWq(value.wq); setWk(value.wk); setWv(value.wv); setStep(value.step); setQuery(value.query); setKey(value.key);
    setCausal(value.causal); setScale(value.scale); setTemperature(value.temperature); setPadding(value.padding);
    setPracticeStarted(value.practiceStarted); setPracticeResult(value.practiceResult);
  }, { input: SMALL_INPUT, wq: SMALL_PROJECTIONS.q, wk: SMALL_PROJECTIONS.k, wv: SMALL_PROJECTIONS.v, step: 0, query: 1, key: 0, causal: true, scale: true, temperature: 1, padding: false, practiceStarted: false, practiceResult: null });
  const trace = attentionTrace(projectTokens(input, wq), projectTokens(input, wk), projectTokens(input, wv), { causal, scale, temperature, allowedKeys: [true, true, !padding] });
  const practiceSignature = JSON.stringify([input, wq, wk, wv, query, causal, scale, temperature, padding]);
  const maximum = Math.max(...trace.scores[query]);
  const exponentials = trace.scores[query].map(score => Math.exp((score - maximum) / temperature));
  const entropy = -trace.weights[query].reduce((sum, p) => sum + (p ? p * Math.log(p) : 0), 0);
  return <>
    <AttentionAnimation videoRef={animationVideo} query={query} causal={causal} temperature={temperature} example={filmExample} />
    <div onFocusCapture={() => animationVideo.current?.pause()} onPointerDownCapture={() => animationVideo.current?.pause()}>
    <h4 id="attention-controls" className="lesson-anchor" tabIndex={-1}>Пять шагов на своих числах</h4>
    <LessonLead idea={<>Attention — смешивание сообщений. Запрос Q (query) сравнивают с каждым доступным ключом K (key): чем лучше совпадение, тем больше доля. По этим долям складывают значения V (value). Q, K и V получаются из входа с помощью разных обучаемых матриц.</>} experiment={<>Выберите запрос позиции 0 («кот»): причинная маска уже включена, поэтому этой позиции доступно только собственное сообщение. Выключите Causal и сравните. У последней позиции меняйте температуру, чтобы сравнить мягкую смесь и почти единственный выбор.</>} />
    <div className="tc-columns"><section className="panel"><h4>Вход и настройки</h4><Grid label="X: три позиции × два признака" rows={TOKEN_LABELS} values={input} onChange={setInput} />
      <p className="note">{signLegend}</p>
      <label>Чей запрос разбираем<select value={query} onChange={e => setQuery(Number(e.target.value))}>{TOKEN_LABELS.map((token, i) => <option key={i} value={i}>{i}: {token}</option>)}</select></label>
      <label className="tc-check"><input type="checkbox" checked={causal} onChange={e => setCausal(e.target.checked)} />Causal: скрыть будущие позиции</label>
      <label className="tc-check"><input type="checkbox" checked={padding} onChange={e => setPadding(e.target.checked)} />Скрыть третий ключ как padding</label>
      <label className="tc-check"><input type="checkbox" checked={scale} onChange={e => setScale(e.target.checked)} />Делить scores на √dₖ = √2</label>
      <Range label="Температура attention T" value={temperature} min={0.2} max={3} step={0.1} onChange={setTemperature} />
      <p className="note">Обычно в attention T=1. Здесь T — учебный регулятор; отдельная температура выбора следующего токена появится в разделе генерации.</p>
      <details><summary>Редактировать матрицы WQ, WK и WV</summary><p>Строки W — входные признаки, столбцы — выходные.</p><Grid label="WQ" values={wq} onChange={setWq} /><Grid label="WK" values={wk} onChange={setWk} /><Grid label="WV" values={wv} onChange={setWv} /></details>
    </section><section className="panel tc-attention-stage"><h4>Одна операция за раз</h4><div className="button-row" role="group" aria-label="Этап attention">{ATTENTION_STEPS.map((name, i) => <button key={name} aria-pressed={i === step} onClick={() => setStep(i)}>{i + 1}. {name}</button>)}</div>
      {step === 0 && <><p>Один вход получает три роли. «Ищу», «подхожу по признакам» и «передаю» — полезная аналогия, но сеть вычисляет обычные числа.</p><div className="tc-three"><Grid label="Q = XWQ" values={trace.q} selectedRow={query} rows={TOKEN_LABELS} /><Grid label="K = XWK" values={trace.k} rows={TOKEN_LABELS} /><Grid label="V = XWV" values={trace.v} rows={TOKEN_LABELS} /></div><p className="formula">q[{query}, 0] = {input[query].map((x, i) => `${fmt(x)} × ${fmt(wq[i][0])}`).join(' + ')} = {fmt(trace.q[query][0])}</p><p>Матрицы W общие для всех позиций. Именно их параметры меняются при обучении; Q/K/V пересчитываются для нового входа.</p></>}
      {step === 1 && <><p>Сравниваем запрос с каждым ключом через <ConceptLink concept="dot-product">скалярное произведение</ConceptLink>. Больший score даст больший вес после softmax, если связь разрешена.</p><label>Ключ для подробного расчёта<select value={key} onChange={e => setKey(Number(e.target.value))}>{TOKEN_LABELS.map((token, i) => <option key={i} value={i}>{i}: {token}</option>)}</select></label><p className="formula">q{query} · k{key} = {trace.q[query].map((x, d) => `(${fmt(x)} × ${fmt(trace.k[key][d])})`).join(' + ')} = {fmt(trace.rawScores[query][key])}<br />score = {fmt(trace.rawScores[query][key])} / {fmt(trace.divisor)} = {fmt(trace.scaledScores[query][key])}</p><Grid label={scale ? 'QKᵀ / √2: строки — запросы, столбцы — ключи' : 'QKᵀ: масштабирование выключено'} values={trace.scaledScores} rows={TOKEN_LABELS} columns={TOKEN_LABELS} selectedRow={query} onSelectRow={setQuery} /><p className="note">√dₖ сдерживает типичный рост dot product при увеличении числа координат. Это не нормирование вектора к единичной длине.</p></>}
      {step === 2 && <><p>Маска решает, куда разрешено смотреть. Перед softmax запрещённый score заменяем на −∞. Тогда его <ConceptLink concept="exponential">экспонента</ConceptLink> и вес равны нулю.</p><Grid label="Scores после маски: −∞ = запрещённая связь" values={trace.scores} rows={TOKEN_LABELS} columns={TOKEN_LABELS} selectedRow={query} onSelectRow={setQuery} /><p className="tc-observation">Запрос «{TOKEN_LABELS[query]}» может использовать {TOKEN_LABELS.filter((_, j) => Number.isFinite(trace.scores[query][j])).map(x => `«${x}»`).join(', ')}.</p><p>Causal-маска скрывает будущее относительно запроса. Padding-маска скрывает искусственные пустые места независимо от номера запроса. Это разные причины запрета.</p></>}
      {step === 3 && <><p><ConceptLink concept="softmax">Softmax</ConceptLink> переводит scores в неотрицательные доли с суммой 1. Максимум вычитаем ради устойчивого расчёта: распределение от этого не меняется.</p><Grid label="Одна строка: exp → деление на общую сумму" values={[trace.scores[query], exponentials, trace.weights[query]]} rows={['score', 'exp((score−max)/T)', 'доля']} rowHeader="Величина" columns={TOKEN_LABELS} /><ProbabilityBars values={trace.weights[query]} labels={TOKEN_LABELS} /><p className="formula">aⱼ = exp((sⱼ−max(s))/T) / Σₗ exp((sₗ−max(s))/T)<br />Сумма долей = {fmt(trace.weights[query].reduce((a, b) => a + b, 0), 6)}; энтропия = {fmt(entropy)} нат.</p><p>Меньшее T усиливает предпочтение большего score. При равных scores разрешённые позиции всё равно получают равные доли.</p></>}
      {step === 4 && <><p>Умножаем каждое сообщение V на его долю и складываем по координатам. Берём значения, а не ключи.</p><div className="tc-mixing">{trace.v.map((value, j) => <div key={j} className="tc-mix-row"><span className="tc-token">{TOKEN_LABELS[j]}</span><strong>{percent(trace.weights[query][j])}</strong><span>× {vec(value)}</span><b>→</b><span>{vec(value.map(x => x * trace.weights[query][j]))}</span></div>)}</div><p className="tc-answer">Сумма → <strong>{vec(trace.output[query], 3)}</strong></p><p className="formula">output[{query}, 0] = {trace.v.map((value, j) => `${fmt(trace.weights[query][j])} × ${fmt(value[0])}`).join(' + ')} = {fmt(trace.output[query][0])}</p><p>Это выпуклая смесь V: каждая координата лежит между минимумом и максимумом доступных значений. После следующих проекций и residual это ограничение уже не обязано сохраняться.</p></>}
      {(step === 1 || step === 3 || step === 4) && <AttentionGeometry trace={trace} query={query} selectedKey={key} onSelectKey={setKey} labels={TOKEN_LABELS} mode={step === 1 ? 'qk' : 'mixture'} temperature={temperature} />}
      <div className="tc-step-actions"><button onClick={() => setStep(Math.max(0, step - 1))} aria-disabled={step === 0}>← Назад</button><span>Шаг {step + 1} из 5</span><button onClick={() => setStep(Math.min(4, step + 1))} aria-disabled={step === 4}>Далее →</button></div>
      {step === 1 && <AnalyzeNumbers snapshot={{ kind: 'dot-product', origin: 'Transformer · Attention', detail: `Шаг 2: сходство. Запрос ${query}: «${TOKEN_LABELS[query]}», ключ ${key}: «${TOKEN_LABELS[key]}». Здесь q·k ${scale ? 'до деления на √2 ≈ 1,414' : 'без масштабирования'}; смещения нет.`, inputs: trace.q[query], weights: trace.k[key], bias: 0 }} />}
      {step === 3 && <AnalyzeNumbers snapshot={{ kind: 'softmax', origin: 'Transformer · Attention', detail: `Шаг 4: softmax. Запрос ${query}: «${TOKEN_LABELS[query]}». Scores ${scale ? 'после деления на √2' : 'без масштабирования'}; causal ${causal ? 'включён' : 'выключен'}, padding ${padding ? 'включён' : 'выключен'}.`, scores: trace.scaledScores[query], temperature, mask: trace.scores[query].map(Number.isFinite) }} />}
    </section></div>
    <section className="tc-action-practice" aria-label="Практика с настройками attention"><h4>Практика: оставить только своё сообщение</h4><p>Для запроса позиции 0 («кот») запретите будущие связи с помощью Causal. Добейтесь долей [1; 0; 0] и выхода, равного V₀. Меняйте настройки опыта выше, затем проверьте результат.</p><p className="note">«Начать» выбирает запрос и ключ 0, отключает Causal и padding, задаёт T=1 и открывает шаг «Смесь V». Матрицы X/W и переключатель √dₖ сохраняются. Без нажатия «Начать» задание не засчитывается.</p><div className="button-row"><button onClick={() => { setPracticeStarted(true); setPracticeResult(null); setQuery(0); setKey(0); setCausal(false); setPadding(false); setTemperature(1); setStep(4); }}>{practiceStarted ? 'Начать заново' : 'Начать практику attention'}</button><button disabled={!practiceStarted} onClick={() => setPracticeResult({ signature: practiceSignature, ...selfAttentionChallenge(trace, query, causal) })}>Проверить настройку attention</button></div><p role="status">{!practiceStarted ? 'Ожидает старта.' : !practiceResult ? 'Практика начата: теперь измените настройки и нажмите «Проверить».' : practiceResult.signature !== practiceSignature ? 'Настройки изменились после проверки. Проверьте новый результат.' : practiceResult.message}</p></section>
    <details><summary>Весь attention одной формулой и границы примера</summary><p className="formula">Q=XWQ, K=XWK, V=XWV<br />A=softmax((QKᵀ/√dₖ + M)/T), Y=AV<br />X: 3×2, WQ/WK/WV: 2×2, A: 3×3, Y: 3×2.</p><p>Softmax применяется отдельно к каждой строке. M равна 0 для разрешённых связей и −∞ для запрещённых. Не следует заменять −∞ на 0: нулевой score обычно даёт ненулевой вес. Все строки здесь имеют хотя бы один доступный ключ. Это одна голова без bias, dropout и обучения. Слова — подписи учебных векторов; веса не доказывают языковое понимание или причинную важность токена.</p></details>
    </div>
  </>;
}

function HeadsLesson() {
  const animationVideo = useRef<HTMLVideoElement>(null);
  const [kvHeads, setKvHeads] = useState<1 | 2 | 4>(4), [head, setHead] = useState(0), [tokens, setTokens] = useState(4096);
  const [input, setInput] = useState<Matrix>(HEAD_INPUT.map(row => [...row]));
  const filmExample = useAnimationExample({ kvHeads, head, tokens, input }, value => {
    setKvHeads(value.kvHeads); setHead(value.head); setTokens(value.tokens); setInput(value.input);
  }, { kvHeads: 4, head: 0, tokens: 4096, input: HEAD_INPUT });
  const trace = groupedAttention(input, kvHeads);
  const selected = trace.heads[head];
  const memoryMiB = kvCacheBytes(tokens, 32, kvHeads, 128) / 1024 ** 2;
  return <>
    <HeadsAnimation videoRef={animationVideo} example={filmExample} />
    <div onFocusCapture={() => animationVideo.current?.pause()} onPointerDownCapture={() => animationVideo.current?.pause()}>
    <h4 id="heads-controls" className="lesson-anchor" tabIndex={-1}>Головы и группы K/V</h4>
    <LessonLead idea={<>Каждая голова умножает вход на свою матрицу запросов и строит свою смесь. MQA и GQA сохраняют много запросов, но дают нескольким головам общие K и V, чтобы хранить меньше данных при генерации.</>} experiment={<>Переключите MHA → GQA → MQA. Число запросов остаётся 4. Выберите две головы одной группы: K/V одинаковы, но распределения внимания могут различаться.</>} />
    <div className="button-row" role="group" aria-label="Вариант multi-head attention">{([{ count: 4, name: 'MHA · 4 KV' }, { count: 2, name: 'GQA · 2 KV' }, { count: 1, name: 'MQA · 1 KV' }] as const).map(item => <button key={item.count} aria-pressed={kvHeads === item.count} onClick={() => setKvHeads(item.count)}>{item.name}</button>)}</div>
    <div className="tc-head-routes" role="group" aria-label="Как Q-головы используют группы K и V">{trace.heads.map((item, i) => <button key={i} className="tc-head-route" aria-pressed={head === i} onClick={() => setHead(i)} style={{ '--tc-group': ['#297f80', '#b75d24', '#6a52a0', '#2a7293'][item.group] } as CSSProperties}><strong>Q-голова {i + 1}</strong><span className="tc-route-line">↓</span><span>K/V-группа {item.group + 1}</span><small>Выход: {vec(item.output[2])}</small></button>)}</div>
    <div className="tc-columns"><section className="panel"><h4>Голова {head + 1}: запрос последней позиции</h4><ProbabilityBars values={selected.weights[2]} labels={TOKEN_LABELS} /><p>Q = {vec(selected.q[2])}; выход головы = {vec(selected.output[2])}.</p><Grid label={`K: общая группа ${selected.group + 1}`} values={selected.k} rows={TOKEN_LABELS} /><p className="note">{signLegend}</p><Grid label={`V: общая группа ${selected.group + 1}`} values={selected.v} rows={TOKEN_LABELS} /><details><summary>Вход и матрицы выбранной головы</summary><Grid label="X: редактируемый вход 3×4" values={input} onChange={setInput} /><Grid label={`WQ головы ${head + 1}`} values={QUERY_PROJECTIONS[head]} /><Grid label={`WK группы ${selected.group + 1}`} values={KEY_PROJECTIONS[selected.group]} /><Grid label={`WV группы ${selected.group + 1}`} values={VALUE_PROJECTIONS[selected.group]} /></details></section>
    <section className="panel"><h4>Склеить → спроецировать</h4><p>Четыре ответа по 2 числа склеиваем в 8 чисел. Матрица Wᴼ переводит их в исходную ширину 4.</p><p className="formula">Concat = {vec(trace.concatenated[2])}<br />Concat × Wᴼ = {vec(trace.output[2])}</p><details><summary>Проекция выхода Wᴼ: 8×4</summary><Grid label="Wᴼ" values={OUTPUT_PROJECTION} /></details><p className="tc-observation">Общие K/V не заставляют головы выдавать один ответ: каждая по-прежнему вычисляет собственные Q и softmax.</p>
      <h4>Оценка памяти KV-cache</h4><p>Отдельный пример размеров: 32 слоя, ширина головы 128, batch=1, по 2 байта на число. Число KV-голов взято из переключателя.</p><Range label="Токенов в контексте" value={tokens} min={512} max={32768} step={512} onChange={setTokens} /><p className="tc-answer">K и V: <strong>{fmt(memoryMiB, 1)} MiB</strong></p><p className="formula">2 × 32 × {tokens} × {kvHeads} × 128 × 2 байта</p><p className="note">Это только полезные данные K/V; веса, служебные буферы и накладные расходы не включены. {kvHeads === 4 ? 'Сейчас выбран сам режим MHA.' : `Здесь MHA требует в ${4 / kvHeads} раза больше KV-памяти, чем выбранный режим.`}</p>
    </section></div>
    <details><summary>Различия вариантов и честные ограничения</summary><table className="data-table"><caption>Как варианты делят ключи и значения между Q-головами</caption><thead><tr><th scope="col">Вариант</th><th scope="col">Ключи и значения</th><th scope="col">Что остаётся</th></tr></thead><tbody><tr><th scope="row">MHA</th><td>Свои K/V у каждой Q-головы</td><td>Максимум отдельных KV-проекций</td></tr><tr><th scope="row">GQA</th><td>Одна K/V-пара на группу Q-голов</td><td>Отдельные запросы и веса внимания</td></tr><tr><th scope="row">MQA</th><td>Одна K/V-пара для всех Q-голов</td><td>Все Q-головы сохраняются</td></tr></tbody></table><p>Модель здесь имеет d_model=4, четыре головы ширины 2 и Wᴼ:8×4. Такая размерность допустима; распространённый выбор d_model=h×d_head здесь намеренно не используется, чтобы показать итоговую проекцию. При переключении берутся первые 1, 2 или 4 фиксированные KV-проекции. Это демонстрация механизма, не преобразование обученного MHA-чекпойнта и не эксперимент по качеству. Сокращение памяти не означает равное сокращение всего времени расчёта.</p></details>
    </div>
  </>;
}

const RopePositionScene = memo(function RopePositionScene({ q, k, pair, queryPosition, keyPosition, open: _open }: { q: number[]; k: number[]; pair: number; queryPosition: number; keyPosition: number; open: boolean }) {
  const start = Math.min(queryPosition, keyPosition) - 2, end = Math.max(queryPosition, keyPosition) + 2;
  const radius = Math.max(.25, Math.hypot(q[2 * pair], q[2 * pair + 1]), Math.hypot(k[2 * pair], k[2 * pair + 1])) * 1.15;
  return <>
    <Scene3D title={`RoPE: пара ${2 * pair}–${2 * pair + 1} по позициям`} description="Каждая линия вращает одну фиксированную исходную пару Q или K при изменении позиции. Точки отмечают нынешние позиции запроса и ключа. Позиция — отдельная ось графика, а не ещё одна координата embedding."
      axes={[{ label: 'Позиция p', min: start, max: end, integer: true }, { label: `Координата ${2 * pair} после RoPE`, min: -radius, max: radius }, { label: `Координата ${2 * pair + 1} после RoPE`, min: -radius, max: radius }]}
      lines={[{ name: 'Фиксированная пара Q по позициям', points: ropePairPath(q, pair, start, end), color: '#287f80' }, { name: 'Фиксированная пара K по позициям', points: ropePairPath(k, pair, start, end), color: '#b75d24', dashed: true }]}
      points={[{ name: `Q: позиция ${queryPosition}`, position: ropePairPoint(q, pair, queryPosition), color: '#287f80' }, { name: `K: позиция ${keyPosition}`, position: ropePairPoint(k, pair, keyPosition), color: '#b75d24' }]} />
    <p>Для этой пары угол = позиция / {pair === 0 ? '1' : '100'}. Линия показывает, как вращался бы один и тот же исходный вектор; у разных настоящих токенов исходные Q и K могут различаться. Между целыми позициями показано непрерывное математическое вращение.</p>
    <p className="note">Полные длины Q/K и Q′·K′ выше вычисляются по четырём настоящим координатам. Координата позиции из 3D-графика в эти вычисления не входит. Плоские стрелки и численные значения остаются точным разбором выбранных позиций.</p>
  </>;
}, (_previous, next) => !next.open);

function RopeLesson() {
  const animationVideo = useRef<HTMLVideoElement>(null);
  const [p, setP] = useState(1), [distance, setDistance] = useState(2), [shift, setShift] = useState(0), [pair, setPair] = useState(0);
  const [sceneOpen, setSceneOpen] = useState(false), [sceneVisited, setSceneVisited] = useState(false);
  const [q, setQ] = useState<Matrix>([[1, 0.5, 0.8, -0.4]]), [k, setK] = useState<Matrix>([[0.5, 1, -0.3, 0.9]]);
  const filmExample = useAnimationExample({ p, distance, shift, pair, q, k }, value => {
    setP(value.p); setDistance(value.distance); setShift(value.shift); setPair(value.pair); setQ(value.q); setK(value.k);
  }, { p: 1, distance: 2, shift: 0, pair: 0, q: [[1, .5, .8, -.4]], k: [[.5, 1, -.3, .9]] });
  const rotatedQ = rope(q[0], p + shift), rotatedK = rope(k[0], p + distance + shift);
  const score = dotProduct(rotatedQ, rotatedK), baseScore = dotProduct(rope(q[0], p), rope(k[0], p + distance));
  const shown = [rotatedQ.slice(2 * pair, 2 * pair + 2), rotatedK.slice(2 * pair, 2 * pair + 2)];
  const magnitude = Math.max(1.5, ...shown.map(v => Math.hypot(...v)));
  const scale = 105 / magnitude, center = 150;
  const id = useId().replace(/:/g, '');
  return <>
    <RopeAnimation videoRef={animationVideo} example={filmExample} />
    <div onFocusCapture={() => animationVideo.current?.pause()} onPointerDownCapture={() => animationVideo.current?.pause()}>
    <h4 id="rope-controls" className="lesson-anchor" tabIndex={-1}>Позиции и исходные векторы</h4>
    <LessonLead idea={<>RoPE поворачивает пары координат Q и K, а V не трогает. Взаимный угол двух стрелок меняется с расстоянием между позициями.</>} experiment={<>Двигайте общий сдвиг: обе стрелки поворачиваются, а их скалярное произведение сохраняется. Измените расстояние — число изменится. Сравните быструю и медленную пару координат.</>} />
    <div className="tc-columns"><section className="panel"><h4>Две позиции и две скорости вращения</h4><Range label="Базовая позиция запроса p" value={p} min={0} max={10} step={1} onChange={setP} /><Range label="Расстояние ключа Δ = m−p" value={distance} min={-10} max={10} step={1} onChange={setDistance} /><Range label="Общий сдвиг обеих позиций" value={shift} min={0} max={30} step={1} onChange={setShift} /><label>Пара координат<select value={pair} onChange={e => setPair(Number(e.target.value))}><option value={0}>0–1: угол = позиция</option><option value={1}>2–3: угол = позиция / 100</option></select></label><p>Позиции: Q={p + shift}, K={p + distance + shift}. Углы измеряются в радианах. Отрицательные позиции допустимы для этой математической демонстрации.</p><details><summary>Изменить исходные Q и K</summary><Grid label="Q до RoPE" values={q} onChange={setQ} /><p className="note">{signLegend}</p><Grid label="K до RoPE" values={k} onChange={setK} /></details></section>
    <section className="panel"><h4>Вращение пары {2 * pair}–{2 * pair + 1}</h4><svg className="tc-rope" viewBox="0 0 300 300" role="img" aria-label={`RoPE: Q ${vec(shown[0])}, K ${vec(shown[1])}. Полное скалярное произведение ${fmt(score)}.`}><defs>{['#287f80', '#b75d24'].map((color, i) => <marker key={color} id={`${id}-${i}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill={color} /></marker>)}</defs><circle cx={center} cy={center} r={105} fill="none" stroke="currentColor" opacity="0.15" /><line x1="18" y1={center} x2="282" y2={center} stroke="currentColor" opacity="0.35" /><line x1={center} y1="18" x2={center} y2="282" stroke="currentColor" opacity="0.35" /><text x="280" y="171" textAnchor="end">x</text><text x="161" y="24">y</text>{shown.map((value, i) => <g key={i}><line x1={center} y1={center} x2={center + value[0] * scale} y2={center - value[1] * scale} stroke={i ? '#b75d24' : '#287f80'} strokeWidth="3" markerEnd={`url(#${id}-${i})`} /><circle cx={center + value[0] * scale} cy={center - value[1] * scale} r="3" fill={i ? '#b75d24' : '#287f80'} /><text x={center + value[0] * scale + (value[0] < 0 ? -10 : 10)} y={center - value[1] * scale - 8} textAnchor={value[0] < 0 ? 'end' : 'start'}>{i ? 'K' : 'Q'}</text></g>)}<text x="18" y="295">Радиус окружности {fmt(magnitude, 2)}</text></svg><p className="tc-legend"><span>● Q — бирюзовая стрелка {vec(shown[0])}</span><span>● K — оранжевая стрелка {vec(shown[1])}</span></p><p className="tc-answer">Полный Q′·K′ = <strong>{fmt(score, 5)}</strong></p><p>Без общего сдвига: {fmt(baseScore, 5)}. Разница: {Math.abs(score - baseScore) < 1e-12 ? '0 с точностью до округления чисел в компьютере' : fmt(Math.abs(score - baseScore), 8)}.</p><p>Длина Q: {fmt(Math.hypot(...q[0]))} → {fmt(Math.hypot(...rotatedQ))}; длина K: {fmt(Math.hypot(...k[0]))} → {fmt(Math.hypot(...rotatedK))}.</p></section></div>
    <details onToggle={event => { setSceneOpen(event.currentTarget.open); if (event.currentTarget.open) setSceneVisited(true); }}><summary>3D: как пара RoPE вращается вдоль позиции</summary>{sceneVisited && <RopePositionScene q={q[0]} k={k[0]} pair={pair} queryPosition={p + shift} keyPosition={p + distance + shift} open={sceneOpen} />}</details>
    <details><summary>Точные формулы и отличие от добавления PE</summary><p className="formula">[x′; y′] = [x cos θ − y sin θ; x sin θ + y cos θ]<br />θᵢ(p)=p / 10000^(2i/d), d=4, i=0 или 1.<br />(Rₚq)ᵀ(Rₘk) = qᵀR₍ₘ₋ₚ₎k.</p><p>Для фиксированных исходных q и k общий сдвиг сокращается: остаётся относительное расстояние. Это не обещание, что вся модель с любыми масками и границами контекста инвариантна к сдвигу. В обычном варианте RoPE вращаются Q и K, а V не вращается. Вращение не делает score монотонно убывающим с расстоянием: даже одна пара даёт периодические значения.</p><Grid label={`Обычный добавляемый PE для позиций ${p + shift}, ${p + distance + shift}`} values={[sinusoidalPosition(p + shift), sinusoidalPosition(p + distance + shift)]} /><p>Синусоидальный PE складывают с embedding до Q/K/V-проекций. RoPE применяется к спроецированным Q/K внутри attention. Обучаемые абсолютные позиции и относительные bias, например в T5, — другие варианты; они здесь описаны, но не вычисляются.</p></details>
    </div>
  </>;
}

function BlockLesson() {
  const [input, setInput] = useState<Matrix>([[1, 2, -1, 0.5]]), [kind, setKind] = useState<NormKind>('layer'), [placement, setPlacement] = useState<'pre' | 'post'>('pre'), [skip, setSkip] = useState(true), [offset, setOffset] = useState(0);
  const x = input[0].map(v => v + offset), trace = residualFfn(x, kind, placement, skip);
  const layer = normalizationTrace(x, 'layer'), rms = normalizationTrace(x, 'rms');
  const normName = kind === 'layer' ? 'LayerNorm' : 'RMSNorm';
  return <CoreTopicFilm slug="transformerblock" current={{ input, kind, placement, skip, offset }} example={{ input: [[1,2,-1,.5]], kind: 'layer', placement: 'pre', skip: true, offset: 0 }} restore={value => { setInput(value.input);setKind(value.kind);setPlacement(value.placement);setSkip(value.skip);setOffset(value.offset); }}><>
    <LessonLead idea={<>Здесь считается часть блока с FFN: сама сеть, residual и <ConceptLink concept="normalization">нормализация</ConceptLink>. Её ставят перед FFN (Pre) или после сложения (Post). LayerNorm и RMSNorm — два её вида.</>} experiment={<>Двигайте «Общий сдвиг всех координат» и сравните строки LayerNorm(x) и RMSNorm(x): какая из них меняется? Затем смените «Место нормализации» с Pre на Post и сравните строку «выход подслоя».</>} />
    <div className="tc-columns"><section className="panel"><h4>Одна позиция, четыре признака</h4><Grid label="Вектор x до общего сдвига" values={input} onChange={setInput} /><p className="note">{signLegend}</p><Range label="Общий сдвиг всех координат" value={offset} min={-3} max={3} step={0.25} onChange={setOffset} /><label>Тип нормализации<select value={kind} onChange={e => setKind(e.target.value as NormKind)}><option value="layer">LayerNorm: вычесть среднее</option><option value="rms">RMSNorm: не вычитать среднее</option></select></label><label>Место нормализации<select value={placement} onChange={e => setPlacement(e.target.value as 'pre' | 'post')}><option value="pre">Pre: x + FFN(Norm(x))</option><option value="post">Post: Norm(x + FFN(x))</option></select></label><label className="tc-check"><input type="checkbox" checked={skip} onChange={e => setSkip(e.target.checked)} />Residual: прибавить исходный x</label><Grid label="Два способа нормировать один и тот же x" values={[x, layer.output, rms.output]} rows={['x со сдвигом', 'LayerNorm(x)', 'RMSNorm(x)']} rowHeader="Величина" /><p>Среднее x: {fmt(layer.mean)}. Знаменатель LN: {fmt(layer.denominator)}; RMS: {fmt(rms.denominator)}.</p></section>
    <section className="panel"><h4>Проследите именно этот FFN-подслой</h4><div className="tc-flow" role="group" aria-label="Порядок операций FFN-подслоя"><span>x</span><b aria-hidden="true">→</b>{placement === 'pre' && <><span>{normName}</span><b aria-hidden="true">→</b></>}<span>Linear 4→6</span><b aria-hidden="true">→</b><span>ReLU</span><b aria-hidden="true">→</b><span>Linear 6→4</span><b aria-hidden="true">→</b><span>{skip ? '+ x' : '+ 0'}</span>{placement === 'post' && <><b aria-hidden="true">→</b><span>{normName}</span></>}</div>
      <Grid label="Четырёхмерные шаги" values={[x, trace.branchInput, trace.ffn.output, trace.sum, trace.output]} rows={['исходный x', 'вход FFN', 'выход FFN', skip ? 'x + FFN' : 'FFN без residual', 'выход подслоя']} rowHeader="Величина" /><Grid label="Внутри FFN: шесть скрытых признаков" values={[trace.ffn.beforeActivation, trace.ffn.hidden]} rows={['xW₁ + b₁', 'после ReLU']} rowHeader="Величина" /><p className="tc-observation">{placement === 'pre' ? 'Нормализованный вектор входит только в ветку FFN; прямой residual несёт исходный x.' : 'FFN получает исходный x; после сложения нормализуется весь результат.'}</p><p className="note">Это численный FFN-подслой, без attention. В полном блоке свой residual обычно окружает и attention, и FFN; нельзя заменить эти два сложения одним в конце блока.</p>
    </section></div>
    <details><summary>Формулы, матрицы и варианты FFN</summary><p className="formula">LN(x)ᵢ = γᵢ(xᵢ−μ) / √(mean((x−μ)²)+ε) + βᵢ<br />RMSNorm(x)ᵢ = γᵢ xᵢ / √(mean(x²)+ε)<br />Здесь γ=1, β=0, ε=10⁻⁵; средние считаются по 4 признакам одной позиции.</p><p>Pre/Post задаёт место операции, а LayerNorm/RMSNorm — саму операцию. Это независимые решения. Pre-norm часто используют вместе с отдельной финальной нормализацией после всех блоков; её здесь нет. Реальные γ и β обучаются. RMSNorm не центрирует вектор.</p><p className="formula">FFN(x)=ReLU(xW₁ + 0,1)W₂; W₁:4×6, W₂:6×4, b₂=0.</p><Grid label="W₁" values={FFN_WEIGHTS.first} /><Grid label="W₂" values={FFN_WEIGHTS.second} /><p>ReLU обнуляет отрицательные числа. В моделях встречаются GELU и SwiGLU. Вариант SwiGLU умножает ветку SiLU(xW_gate) на другую ветку xW_up, затем проецирует вниз. В этом опыте остаётся ReLU; исполняемые GELU/SwiGLU с производными есть в <a href="#advanced">новых лабораториях</a>. Все позиции в одном FFN используют общие веса.</p></details>
    <Suspense fallback={<p role="status">Загружаются опыты нормы и residual…</p>}><NormalizationGeometryLab /><ResidualGradientLab /></Suspense>
    <Exercise question="По чему считается LayerNorm в этом блоке?" options={['По четырём признакам одной позиции', 'По всем токенам сразу', 'Только по максимальному значению']} correct={0} explanation="Обычный Transformer нормирует последнюю ось признаков отдельно для каждой позиции, а не смешивает её статистику со всеми токенами." />
  </></CoreTopicFilm>;
}

function FamiliesLesson() {
  const [mode, setMode] = useState<'encoder' | 'decoder' | 'cross'>('encoder');
  const [query, setQuery] = useState(0), [request, setRequest] = useState(1);
  const encoder = [[1, 0], [0, 1], [1, 1]];
  const decoder = [[request, 0.5], [0.5, 1]];
  const queryInput = mode === 'cross' ? decoder : encoder;
  const trace = attentionTrace(projectTokens(queryInput, SMALL_PROJECTIONS.q), projectTokens(encoder, SMALL_PROJECTIONS.k), projectTokens(encoder, SMALL_PROJECTIONS.v), { causal: mode === 'decoder' });
  const current = Math.min(query, queryInput.length - 1);
  const rowLabels = mode === 'cross' ? ['decoder 0', 'decoder 1'] : ['позиция 0', 'позиция 1', 'позиция 2'];
  return <CoreTopicFilm slug="crossmask" current={{ mode, query, request }} example={{ mode: 'encoder', query: 0, request: 1 }} restore={value => { setMode(value.mode);setQuery(value.query);setRequest(value.request); }}><>
    <LessonLead idea={<>Кнопки ниже переключают три вида внимания. В первых двух Q, K и V приходят из одной последовательности: это self-attention. В третьем Q даёт decoder, а K и V — уже обработанный вход encoder. Causal означает, что будущие позиции закрыты.</>} experiment={<>Выберите одну и ту же строку в encoder и decoder. Затем включите cross-attention и измените запрос decoder: память K/V останется прежней, а доли чтения изменятся.</>} />
    <div className="button-row" role="group" aria-label="Тип attention"><button aria-pressed={mode === 'encoder'} onClick={() => setMode('encoder')}>Encoder · двусторонний self</button><button aria-pressed={mode === 'decoder'} onClick={() => setMode('decoder')}>Decoder · causal self</button><button aria-pressed={mode === 'cross'} onClick={() => setMode('cross')}>Encoder–decoder · cross</button></div>
    <div className="tc-columns"><section className="panel"><h4>Откуда приходят данные</h4><div className="tc-flow" role="group" aria-label="Источники Q, K и V"><span>{mode === 'cross' ? 'Состояния decoder → Q' : 'Одна последовательность → Q'}</span><b>+</b><span>{mode === 'cross' ? 'Память encoder → K, V' : 'Та же последовательность → K, V'}</span><b aria-hidden="true">→</b><span>Attention</span></div><p>{mode === 'encoder' ? 'Все реальные позиции входа доступны друг другу. «Будущее» здесь уже дано как часть входного текста.' : mode === 'decoder' ? 'Позиция i видит только позиции j ≤ i. Когда её выход предсказывает следующий токен, правильного ответа на входе этой позиции ещё нет.' : 'Длина источника и длина decoder могут различаться: здесь 3 и 2. Все три реальных позиции источника доступны каждому запросу decoder.'}</p>{mode === 'cross' && <Range label="Первый признак decoder 0" value={request} min={-2} max={2} step={0.1} onChange={setRequest} />}<p className="note">В этой миниатюре входные состояния заданы числами; полноценный encoder и его обучение не запускаются. Вычисляются Q/K/V, выбранная маска, softmax и результат attention.</p><Grid label={mode === 'cross' ? 'Условный выход encoder: память 3×2' : 'Входные состояния 3×2'} values={encoder} /><p className="note">{signLegend}</p><Grid label="Результат attention" values={trace.output} rows={rowLabels} /></section>
    <section className="panel"><h4>Карта доступа и реальные доли</h4><Grid label="Строки — запросы; выберите строку" values={trace.weights} rows={rowLabels} columns={['ключ 0', 'ключ 1', 'ключ 2']} selectedRow={current} onSelectRow={setQuery} /><ProbabilityBars values={trace.weights[current]} labels={['ключ 0', 'ключ 1', 'ключ 2']} /><p className="tc-observation">{mode === 'decoder' ? `Запрос ${current}: будущие ключи имеют вес ровно 0.` : mode === 'cross' ? 'Q из decoder, K/V из encoder. Causal-треугольник к этой прямоугольной карте не применяется.' : 'Двусторонний доступ разрешён, но доли зависят от чисел; разрешённая связь не обязана иметь большой вес.'}</p></section></div>
    <TableScroll label="Классические примеры семейств" className="tc-table-scroll"><table className="data-table"><caption>Классические примеры семейств; это описание моделей, не их запуск</caption><thead><tr><th scope="col">Семейство</th><th scope="col">Как смотрит</th><th scope="col">Типичная задача предобучения</th><th scope="col">Пример</th></tr></thead><tbody><tr><th scope="row">Encoder-only</th><td>Двусторонний self-attention</td><td>Восстановить скрытые токены</td><td><a href="https://arxiv.org/abs/1810.04805" target="_blank" rel="noreferrer">BERT</a>: MLM; в исходной работе также NSP</td></tr><tr><th scope="row">Decoder-only</th><td>Причинный self-attention</td><td>Предсказать следующий токен</td><td><a href="https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf" target="_blank" rel="noreferrer">GPT</a></td></tr><tr><th scope="row">Encoder–decoder</th><td>Encoder self + decoder causal self + cross</td><td>Выдать целевой текст по исходному</td><td><a href="https://arxiv.org/abs/1910.10683" target="_blank" rel="noreferrer">T5</a>: восстановление испорченных фрагментов в формате text-to-text</td></tr></tbody></table></TableScroll>
    <p>Encoder-only не означает «только классификация», а decoder-only — «только продолжение рассказа»: задачи задаются обучением и выходной частью. Cross-attention не нужен обычному decoder-only GPT. Маска скрытого токена BERT <code>[MASK]</code> — замена токена во входе, а causal attention mask — запрет связей внутри вычисления.</p>
  </></CoreTopicFilm>;
}

const CACHE_INPUT = [[1, 0], [0, 1], [1, 1], [-1, 0.5], [0.25, -0.5], [0.5, 0.75]];
function CacheLesson() {
  const animationVideo = useRef<HTMLVideoElement>(null);
  const [length, setLength] = useState(3), [useCache, setUseCache] = useState(true), [rotary, setRotary] = useState(true);
  const filmExample = useAnimationExample({ length, useCache, rotary }, value => {
    setLength(value.length); setUseCache(value.useCache); setRotary(value.rotary);
  }, { length: 3, useCache: true, rotary: true });
  const input = CACHE_INPUT.slice(0, length);
  let cached = cachedAttentionStep(input[0], undefined, rotary);
  let cache: KvCache = cached.cache;
  for (const row of input.slice(1)) { cached = cachedAttentionStep(row, cache, rotary); cache = cached.cache; }
  const full = fullCausalAttention(input, rotary);
  const selected = useCache ? cached.output : full.output[length - 1];
  const error = Math.max(...selected.map((x, i) => Math.abs(x - (useCache ? full.output[length - 1][i] : cached.output[i]))));
  return <>
    <GenerationAnimation videoRef={animationVideo} example={filmExample} />
    <div onFocusCapture={() => animationVideo.current?.pause()} onPointerDownCapture={() => animationVideo.current?.pause()}>
    <h4 id="cache-controls" className="lesson-anchor" tabIndex={-1}>Префикс и настройки кэша</h4>
    <LessonLead idea={<>Старые K и V уже вычислены, и новые позиции их не меняют. KV-cache — сохранённая таблица этих чисел для каждого слоя. Новая позиция дописывает одну строку и читает всю таблицу.</>} experiment={<>Добавляйте позиции по одной и переключайте кэш. Ответ последней позиции совпадёт. Посмотрите, сколько строк K/V пришлось бы заново вычислить без сохранения.</>} />
    <div className="tc-columns"><section className="panel"><h4>Шаг генерации в одной голове</h4><Range label="Префикс: сколько позиций уже поступило" value={length} min={1} max={6} step={1} onChange={setLength} /><div className="button-row"><button aria-disabled={length === 1} onClick={() => setLength(Math.max(1, length - 1))}>← Убрать позицию</button><button aria-disabled={length === 6} onClick={() => setLength(Math.min(6, length + 1))}>Добавить позицию →</button></div><label className="tc-check"><input type="checkbox" checked={useCache} onChange={e => setUseCache(e.target.checked)} />Использовать сохранённые K/V</label><label className="tc-check"><input type="checkbox" checked={rotary} onChange={e => setRotary(e.target.checked)} />RoPE с абсолютной позицией токена</label><Grid label="Входные векторы; последняя строка новая" values={input} selectedRow={length - 1} /><p className="note">{signLegend}</p><p className="tc-answer">Ответ новой позиции: <strong>{vec(selected, 5)}</strong></p><p>Максимальная разница cached/full: {fmt(error, 10)}.</p><ProbabilityBars values={cached.attention.weights[0]} labels={input.map((_, i) => `позиция ${i}`)} /></section>
    <section className="panel"><h4>{useCache ? 'Сохранить прошлое и дописать строку' : 'Заново спроецировать весь префикс'}</h4><div className="tc-cache-rows">{cache.keys.map((key, i) => <div className={i === length - 1 ? 'tc-cache-row tc-cache-new' : 'tc-cache-row'} key={i}><strong>t={i}</strong><span>K {vec(key)}</span><span>V {vec(cache.values[i])}</span><em>{i === length - 1 ? 'новая строка' : useCache ? 'сохранено' : 'пересчитано'}</em></div>)}</div><div className="tc-stat-pair"><div><span>K/V-пары для проекции на этом шаге</span><strong>{useCache ? 1 : length}</strong></div><div><span>Всего K/V-пар за {length} {plural(length, 'шаг', 'шага', 'шагов')}</span><strong>{useCache ? length : length * (length + 1) / 2}</strong></div></div><p className="tc-observation">Даже с кэшем новый Q сравнивается {length === 1 ? 'с единственным ключом' : `со всеми ${length} ключами`}. Кэш экономит пересчёт прошлого, а не отменяет чтение контекста.</p><p className="note">Счётчики — количество пар строк K/V, не миллисекунды и не полный FLOP-бюджет. Для проверки браузер вычисляет оба пути. Демонстрация содержит одну голову одного attention-подслоя без FFN и обучения.</p></section></div>
    <details><summary>Почему это работает и где перестаёт работать</summary><p>При causal attention старые позиции не зависят от новых. Поэтому при неизменных весах и префиксе их K/V на каждом слое остаются прежними. На первом проходе по длинному prompt (prefill) обрабатывают весь префикс; затем decode дописывает новые позиции. Здесь шаги начинаются с одного токена, чтобы видеть каждое добавление.</p><p>Если изменить уже обработанный токен, кэш зависимых последующих состояний нужно пересчитать. Обычный двусторонний encoder не допускает такого простого append-only-кэша: новый токен меняет доступный контекст старых позиций. Dropout при сравнении должен быть выключен; в настоящих вычислениях разные kernels могут давать малую погрешность округления.</p><p>При RoPE новый Q/K вращаются по настоящему номеру позиции {length - 1}, а старые ключи сохраняются уже повёрнутыми. Нельзя на каждом шаге начинать позицию с нуля. Для новой строки causal-маска должна учитывать длину кэша: ключи j ≤ past_length разрешены. Старые Q для обычного decode хранить не требуется.</p><p className="formula">Память K/V ≈ 2 × batch × layers × tokens × KV_heads × head_dim × bytes_per_value.</p></details>
    </div>
  </>;
}

const TransformerHeadLab = lazy(() => import('./TransformerHeadLab').then(module => ({ default: module.TransformerHeadLab })));

function GenerationLesson() {
  const [ids, setIds] = useState([0, 1]), [temperature, setTemperature] = useState(1), [topK, setTopK] = useState(6), [topP, setTopP] = useState(1), [uniform, setUniform] = useState(0.42), [greedy, setGreedy] = useState(false), [logitOffset, setLogitOffset] = useState(0);
  const forward = toyLanguageForward(ids), logits = forward.logits.at(-1)!.map((x, i) => x + (i === 2 ? logitOffset : 0));
  const distribution = samplingDistribution(logits, temperature, topK, topP);
  const greedyId = logits.indexOf(Math.max(...logits));
  const chosen = greedy ? greedyId : sampleToken(distribution.filtered, uniform);
  const teacherInput = [0, 1, 2, 4], teacherTargets = [1, 2, 4, 5], teacher = toyLanguageForward(teacherInput);
  const losses = teacherTargets.map((target, i) => -Math.log(teacher.probabilities[i][target]));
  const finished = ids.at(-1) === 5;
  return <CoreTopicFilm slug="sampling" current={{ ids, temperature, topK, topP, uniform, greedy, logitOffset }} example={{ ids: [0,1], temperature: 1, topK: 6, topP: 1, uniform: .42, greedy: false, logitOffset: 0 }} restore={value => { setIds(value.ids);setTemperature(value.temperature);setTopK(value.topK);setTopP(value.topP);setUniform(value.uniform);setGreedy(value.greedy);setLogitOffset(value.logitOffset); }}><>
    <LessonLead idea={<>Attention ещё не выбирает слово. Выходная матрица переводит последнее состояние в logits — оценки всех токенов словаря. Softmax даёт <ConceptLink concept="probability">вероятности</ConceptLink>, а правило выбора превращает их в один новый токен.</>} experiment={<>Меняйте T, top-k и top-p. Затем двигайте число u: оно выбирает участок вероятностной «ленты». Добавьте выбранный токен — следующий расчёт уже использует обновлённый префикс.</>} />
    <p className="note">Это маленькая необученная модель: embedding → causal attention с RoPE → residual → выходная проекция на 6 токенов. Матрицы заданы вручную. Она показывает вычисление, но не умеет осмысленно продолжать текст. FFN и нормализация здесь опущены.</p>
    <div className="tc-columns"><section className="panel"><h4>От logits к следующему токену</h4><div className="tc-generated" role="group" aria-label="Текущий префикс">{ids.map((id, i) => <span className="tc-token" key={i}>{TOY_VOCAB[id]}</span>)}</div><Range label="Добавка к logit токена «спит»" value={logitOffset} min={-3} max={3} step={0.1} onChange={setLogitOffset} /><Range label="Температура генерации T" value={temperature} min={0.2} max={3} step={0.1} onChange={setTemperature} /><Range label="Top-k: максимум кандидатов" value={topK} min={1} max={6} step={1} onChange={setTopK} /><Range label="Top-p: покрываемая доля вероятности" value={topP} min={0.1} max={1} step={0.05} onChange={setTopP} /><label className="tc-check"><input type="checkbox" checked={greedy} onChange={e => setGreedy(e.target.checked)} />Greedy: брать максимальный logit</label><Range label="Число u для sampling (0 ≤ u < 1)" value={uniform} min={0} max={0.999} step={0.001} onChange={setUniform} /><div className="button-row"><button onClick={() => setUniform(Math.floor(Math.random() * 1000) / 1000)}>Новое случайное u</button><button aria-disabled={finished || ids.length >= 12} onClick={() => { if (!finished && ids.length < 12) setIds([...ids, chosen]); }}>Добавить «{TOY_VOCAB[chosen]}»</button><button onClick={() => setIds([0, 1])}>Сбросить префикс</button></div>{(finished || ids.length >= 12) && <p role="status">{finished ? 'Получен токен <кон>: генерация завершена.' : 'Достигнут учебный предел: 12 токенов. Сбросьте префикс, чтобы начать снова.'}</p>}</section>
    <section className="panel"><h4>{greedy ? 'Выбор максимума' : 'Распределение после фильтров'}</h4><ProbabilityBars values={greedy ? logits.map((_, i) => i === greedyId ? 1 : 0) : distribution.filtered} labels={TOY_VOCAB} selected={finished ? undefined : chosen} />{finished ? <p className="tc-observation">{'После <кон> новый токен не выбирают. Выше показано, что модель выдала бы формально.'}</p> : <><p className="tc-answer">Следующий токен: <strong>{TOY_VOCAB[chosen]}</strong></p>{greedy ? <p>T, top-k, top-p и u не влияют на greedy-выбор. При равенстве logits выбирается первый ID.</p> : <><div className="tc-probability-ribbon" role="img" aria-label="Интервалы накопленной вероятности">{distribution.filtered.map((p, i) => p > 0 && <span key={i} style={{ width: `${100 * p}%`, background: ['#506d81', '#287f80', '#9d5d38', '#7259a0', '#557142', '#a23f60'][i] }} title={`${TOY_VOCAB[i]}: ${percent(p)}`}>{p > 0.11 ? TOY_VOCAB[i] : ''}</span>)}<i className="tc-sample-pointer" style={{ left: `${uniform * 100}%` }} /></div><p>Маркер u={fmt(uniform)} попал в интервал токена «{TOY_VOCAB[chosen]}». Интервалы идут по ID словаря; их длины равны итоговым вероятностям.</p></>}</>}
      <Grid label="Logits → softmax(T) → фильтры" values={[logits, distribution.probabilities, distribution.filtered]} rows={['logits', 'до фильтров', 'после фильтров']} rowHeader="Величина" columns={TOY_VOCAB} /><p className="note">{signLegend}</p><p className="note">Порядок здесь: температура → top-k → перенормировать → top-p → перенормировать. Top-p оставляет минимальный набор самых вероятных кандидатов, покрывающий заданную массу; пороговый токен включается. Всегда остаётся хотя бы один кандидат.</p><details><summary>Числа маленькой модели до sampling</summary><Grid label="Embeddings: строки по ID словаря" values={TOY_EMBEDDINGS} rows={TOY_VOCAB} rowHeader="Токен" /><Grid label="W_vocab: 2×6" values={TOY_OUTPUT_WEIGHTS} columns={TOY_VOCAB} /><p className="formula">h_last = x_last + attention_last = {vec(forward.hidden.at(-1)!)}<br />logits = h_last × W_vocab; затем добавка {fmt(logitOffset)} к «спит».</p><p>Добавка к logit — ручной эксперимент после проекции. Она не обучает матрицу и не используется в таблице teacher forcing ниже.</p></details>
    </section></div>
    <section className="panel tc-teacher"><h4>Почему при обучении можно считать несколько позиций сразу</h4><p>Teacher forcing подаёт правильный префикс из учебного текста. Вход сдвинут на один токен: выход позиции «кот» должен предсказать «спит». Causal-маска не позволяет подсмотреть целевой следующий токен, хотя весь пример лежит в одной матрице.</p><TableScroll label="Один учебный пример: «кот спит .»" className="tc-table-scroll"><table className="data-table"><caption>Один учебный пример: «кот спит .»</caption><thead><tr><th scope="col">Позиция</th><th scope="col">Вход</th><th scope="col">Доступный префикс</th><th scope="col">Цель</th><th scope="col">P(цели)</th><th scope="col">−ln P(цели)</th></tr></thead><tbody>{teacherInput.map((id, i) => <tr key={i}><th scope="row">{i}</th><td>{TOY_VOCAB[id]}</td><td>{teacherInput.slice(0, i + 1).map(x => TOY_VOCAB[x]).join(' ')}</td><td>{TOY_VOCAB[teacherTargets[i]]}</td><td>{percent(teacher.probabilities[i][teacherTargets[i]])}</td><td>{fmt(losses[i])}</td></tr>)}</tbody></table></TableScroll><p className="formula">Средняя <ConceptLink concept="cross-entropy">cross-entropy</ConceptLink> = −(1/4)Σ ln P(правильного токена) = {fmt(losses.reduce((a, b) => a + b, 0) / 4)}.</p><p>Все строки одного слоя можно вычислять вместе, потому что правильные входы уже известны. Слои всё равно идут последовательно. При генерации очередной вход ещё нужно выбрать, поэтому шаги по новым токенам зависят друг от друга. В таблице выше показаны forward и loss фиксированной модели. Ниже можно выполнить <ConceptLink concept="backpropagation">обратное распространение</ConceptLink> и обновление только выходного слоя в отдельном опыте.</p></section>
    <Suspense fallback={<p role="status">Загружаем обучение выходного слоя…</p>}><TransformerHeadLab /></Suspense>
    <Exercise question="Causal-маска запрещает текущей позиции видеть саму себя?" options={['Да, всегда', 'Нет: можно видеть себя и прошлое; предсказывается следующий токен', 'Только при высокой температуре']} correct={1} explanation="Для обычного next-token обучения вход сдвинут относительно цели. Разрешённая диагональ безопасна: входной токен — это ещё не следующий целевой токен." />
  </></CoreTopicFilm>;
}

const CHAPTERS = [
  { title: 'Токены', subtitle: 'Текст становится числами', component: EmbeddingLesson },
  { title: 'Attention', subtitle: 'Пять шагов одной смеси', component: AttentionLesson },
  { title: 'Головы', subtitle: 'MHA, GQA и MQA', component: HeadsLesson },
  { title: 'Позиции', subtitle: 'Синусы и повороты RoPE', component: RopeLesson },
  { title: 'Блок', subtitle: 'Residual, FFN и нормы', component: BlockLesson },
  { title: 'Семейства', subtitle: 'Encoder, decoder и cross', component: FamiliesLesson },
  { title: 'KV-cache', subtitle: 'Память при генерации текста', component: CacheLesson },
  { title: 'Генерация', subtitle: 'Обучение и выбор токена', component: GenerationLesson },
];

export function TransformerCourse() {
  const [chapter, setChapter, chapterHeading] = useCourseSection('transformer');
  const [visited, setVisited] = useState(() => [chapter]);
  const chapterSelectId = useId(), opening = transformerOpenings[practiceChapter('transformer', chapter)!];
  if (!visited.includes(chapter)) setVisited(current => [...current, chapter]);
  function chooseChapter(index: number) {
    setChapter(index);
    setVisited(current => current.includes(index) ? current : [...current, index]);
  }
  function moveChapter(index: number) {
    chooseChapter(index);
    requestAnimationFrame(() => {
      chapterHeading.current?.focus({ preventScroll: true });
      chapterHeading.current?.scrollIntoView({ block: 'start' });
    });
  }
  return <section className="transformer-course" aria-label="Интерактивный курс Transformer"><p className="tc-course-intro">Transformer читает текст как список чисел. В восьми разделах — весь путь: слово получает номер, номер выбирает набор чисел, внимание смешивает наборы разных слов, модель выбирает следующее слово. В каждом разделе — одна тема. Начните с первого раздела или откройте нужный. Понятия со стрелкой ↗ открываются прямо из текста.</p>
    <nav className="tc-chapters" aria-label="Разделы курса Transformer">{CHAPTERS.map((item, i) => <button key={item.title} aria-label={`${i + 1}. ${item.title}: ${item.subtitle}`} title={item.subtitle} aria-current={chapter === i ? 'step' : undefined} aria-pressed={chapter === i} onClick={() => chooseChapter(i)}><span>{i + 1}</span><strong>{item.title}</strong></button>)}</nav>
    <label className="tc-mobile-navigation" htmlFor={chapterSelectId}><span>Раздел Transformer</span><select id={chapterSelectId} value={chapter} onChange={event => chooseChapter(Number(event.target.value))}>{CHAPTERS.map((item, i) => <option key={item.title} value={i}>{i + 1}. {item.title} — {item.subtitle}</option>)}</select></label>
    <div className="tc-chapter-heading"><span>Раздел {chapter + 1} из 8</span><h2 ref={chapterHeading} tabIndex={-1}>{CHAPTERS[chapter].subtitle}</h2></div>
    <section className="panel chapter-opening"><p>{opening.why}</p><p><strong>Пример.</strong> {opening.example}</p></section>
    {visited.map(i => { const item = CHAPTERS[i], Lesson = item.component; return <div key={item.title} hidden={chapter !== i}><LearningActivity active={chapter === i}><Lesson /></LearningActivity></div>; })}
    <p className="chapter-main"><strong>Главное.</strong> {opening.main}</p>
    <PracticeSection lessonId="transformer" topicId={practiceChapter('transformer', chapter)} /><div className="tc-chapter-actions"><button disabled={chapter === 0} onClick={() => moveChapter(chapter - 1)}>← Предыдущий раздел</button><button disabled={chapter === CHAPTERS.length - 1} onClick={() => moveChapter(chapter + 1)}>Следующий раздел →</button></div>
    <details className="tc-sources"><summary>Источники и границы учебного курса</summary><p>В демонстрациях исходные числа и веса заданы вручную. В главе «Генерация» отдельный опыт обучает только выходной слой при фиксированных embeddings и attention; его веса не меняют демонстрацию sampling выше. Разделы — отдельные небольшие эксперименты с явными размерностями; настройки каждого раздела сохраняются при переключении внутри курса. Это не запуск BERT, GPT или T5. Показанные механизмы: матричные проекции, scaled dot-product attention, маски, несколько голов и общие KV, RoPE, FFN, два вида нормы и их порядок, causal cache, next-token logits и sampling.</p><ul><li><a href="https://arxiv.org/abs/1706.03762" target="_blank" rel="noreferrer">Vaswani et al. — Attention Is All You Need</a>: исходные блоки, Q/K/V, маски, FFN и синусоидальные позиции.</li><li><a href="https://arxiv.org/abs/2104.09864" target="_blank" rel="noreferrer">Su et al. — RoFormer</a>: вращение Q/K и относительные позиции.</li><li><a href="https://arxiv.org/abs/2305.13245" target="_blank" rel="noreferrer">Ainslie et al. — GQA</a> и <a href="https://arxiv.org/abs/1911.02150" target="_blank" rel="noreferrer">Shazeer — MQA</a>: совместное использование K/V.</li><li><a href="https://arxiv.org/abs/1910.07467" target="_blank" rel="noreferrer">Zhang & Sennrich — RMSNorm</a> и <a href="https://arxiv.org/abs/2002.04745" target="_blank" rel="noreferrer">Xiong et al. — Pre-LN/Post-LN</a>: операция нормы и её место.</li><li><a href="https://huggingface.co/docs/transformers/main/cache_explanation" target="_blank" rel="noreferrer">Hugging Face — KV-cache</a> и <a href="https://huggingface.co/docs/transformers/main/en/generation_strategies" target="_blank" rel="noreferrer">Generation strategies</a>: сохранение K/V и стратегии выбора токена.</li></ul><p>Все формулы используют строки как векторы токенов. Числа на экране округлены, внутренние расчёты используют JavaScript number. Полный tiny Transformer с backward, BPE, LoRA, MoE и online softmax вынесены в урок <a href="#advanced">«{lessonTitle('advanced')}»</a>. Обучение больших моделей и их качество здесь не моделируются.</p></details>
  </section>;
}
