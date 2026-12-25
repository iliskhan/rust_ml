import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { basketTotal, checkMission, contributionPrediction, exampleBasket, missionTitles, newCases, rulePrediction, type Basket, type InstanceId, type MissionId } from './firstStepsMath';
import { missionLabel, readFirstSteps, writeMission, type Mission, type MissionEvent, type Result } from './firstStepsRecord';
import { explanationHref, lessonRoute, rememberPlace } from './lesson-routing';
import { focusLessonSection, LessonOutline } from './LessonOutline';
import { browserStorage } from './practice/local-progress';
import { PredictionExperiment } from './PredictionExperiment';
import { Exercise, plural, Range, TableScroll } from './ui';
import './first-steps.css';

const missionIds = Object.keys(missionTitles) as MissionId[];
const steps = { example: 'Пример', predict: 'Прогноз и опыт', case: 'Новый случай', summary: 'Итог' };
type StepId = keyof typeof steps;
const stepIds = Object.keys(steps) as StepId[];
const fruits = ['яблоки', 'груши'];

type CaseText = { story: string[]; picture: string; names: string[]; fields: string[]; hints: string[]; solution: string };
/** Texts of the new cases. Their numbers and answers are in firstStepsMath.ts; a test compares the two. */
export const caseTexts: Record<MissionId, Record<InstanceId, CaseText>> = {
  m1: {
    A: {
      story: ['Игра «Огород». За одну морковку дают 2 балла, за одну тыкву — 4 балла.', 'В ящике 5 морковок и 2 тыквы.'],
      picture: 'Ящик: пять морковок, на каждой число 2, и две тыквы, на каждой число 4.', names: ['морковки', 'тыквы'],
      fields: ['Морковки принесли, баллов', 'Тыквы принесли, баллов', 'Итог, баллов'],
      hints: ['Сначала считай каждый вид отдельно. Сколько баллов принесли только морковки?', 'Морковки: 5 раз по 2 = 10. Теперь так же посчитай тыквы и сложи два вклада.'],
      solution: 'Морковки: 5 × 2 = 10. Тыквы: 2 × 4 = 8. Итог: 10 + 8 = 18.',
    },
    B: {
      story: ['Игра «Рыбалка». За одну щуку дают 5 баллов, за одного карася — 3 балла.', 'В улове 3 щуки и 2 карася.'],
      picture: 'Улов: три щуки, на каждой число 5, и два карася, на каждом число 3.', names: ['щуки', 'караси'],
      fields: ['Щуки принесли, баллов', 'Караси принесли, баллов', 'Итог, баллов'],
      hints: ['Сначала считай каждый вид отдельно. Сколько баллов принесли только щуки?', 'Щуки: 3 раза по 5 = 15. Теперь так же посчитай карасей и сложи два вклада.'],
      solution: 'Щуки: 3 × 5 = 15. Караси: 2 × 3 = 6. Итог: 15 + 6 = 21.',
    },
  },
  m2: {
    A: {
      story: ['Игра «Огород». В ящике 5 морковок и 2 тыквы. Морковка — 2 балла, тыква — 4 балла. Итог — 18.', 'Правило изменили: тыква теперь даёт 5 баллов. Ящик тот же.'],
      picture: 'Ящик: пять морковок по 2 балла и две тыквы. На тыквах число 4 зачёркнуто, рядом число 5.', names: ['морковки', 'тыквы'],
      fields: ['Новый итог', 'Итог вырос на'],
      hints: ['Какой вид стал дороже? Сколько таких предметов в ящике?', 'Тыкв 2. Каждая стала дороже на 1. Значит, итог вырос на …'],
      solution: 'Тыквы: 2 × 5 = 10 (было 8). Морковки: 10, как раньше. Итог: 10 + 10 = 20. Он вырос на 2.',
    },
    B: {
      story: ['Игра «Рыбалка». В улове 3 щуки и 2 карася. Щука — 5 баллов, карась — 3 балла. Итог — 21.', 'Правило изменили: щука теперь даёт 6 баллов. Улов тот же.'],
      picture: 'Улов: три щуки и два карася по 3 балла. На щуках число 5 зачёркнуто, рядом число 6.', names: ['щуки', 'караси'],
      fields: ['Новый итог', 'Итог вырос на'],
      hints: ['Какой вид стал дороже? Сколько таких предметов в улове?', 'Щук 3. Каждая стала дороже на 1. Значит, итог вырос на …'],
      solution: 'Щуки: 3 × 6 = 18 (было 15). Караси: 6, как раньше. Итог: 18 + 6 = 24. Он вырос на 3.',
    },
  },
};

const verdicts: Record<Result, string> = {
  alone: 'Верно. Ты решил это сам, с первой попытки.',
  corrected: 'Теперь верно. Это решение после исправления.',
  hinted: 'Верно. Это решение с подсказкой.',
};
/** `before` is the stored result; `write` stores the event and returns the result after it. An unfinished entry is not an attempt. */
export function judge(id: MissionId, instance: InstanceId, answers: number[], before: Result | null, write: (event: 'right' | 'wrong') => Result | null) {
  const unfinished = answers.flatMap((answer, index) => Number.isInteger(answer) ? [] : [index]);
  if (unfinished.length) return { passed: false, text: `«${caseTexts[id][instance].fields[unfinished[0]]}»: введи целое число, например 12.`, unfinished };
  const { passed, message } = checkMission(id, instance, answers), result = write(passed ? 'right' : 'wrong');
  const text = !passed ? message : before ? 'Верно. Отметка остаётся прежней.' : result ? verdicts[result] : 'Верно. Но решение уже показано, поэтому отметки нет.';
  return { passed, text, unfinished };
}

function Step({ mission, step, children }: { mission: MissionId; step: StepId; children: ReactNode }) {
  const id = `${mission}-${step}`;
  return <section className="panel first-steps-step" aria-labelledby={id}>
    <h3 id={id} className="lesson-anchor" tabIndex={-1}>{steps[step]}</h3>
    <p className="note first-steps-position">Миссия {missionIds.indexOf(mission) + 1} из {missionIds.length} · шаг {stepIds.indexOf(step) + 1} из {stepIds.length}</p>
    {children}
  </section>;
}

/** One shape with its points for every thing. The two kinds differ by shape and by the word under them. `before` shows the old points crossed out. */
function Things({ label, names, basket, before = basket }: { label: string; names: string[]; basket: Basket; before?: Basket }) {
  return <div className="first-steps-things" role="img" aria-label={label}>{basket.map(({ count, points }, kind) => <div key={kind}>
    <div>{Array.from({ length: count }, (_, i) => <span key={i}>{before[kind].points !== points && <s>{before[kind].points}</s>}{points}</span>)}</div>{names[kind]}
  </div>)}</div>;
}

/** `roles` adds what each number is: a thing in the basket or a setting of the rule. */
function ExampleTable({ caption, roles = false }: { caption: string; roles?: boolean }) {
  return <TableScroll label={caption} className="matrix-scroll"><table className="data-table">
    <caption>{caption}</caption>
    <thead><tr><th scope="col">Вид</th><th scope="col">Сколько штук{roles && ' (лежит в корзине)'}</th><th scope="col">Баллов за одну{roles && ' (настройка правила)'}</th><th scope="col">Вклад</th></tr></thead>
    <tbody>
      {exampleBasket.map(({ count, points }, kind) => <tr key={kind}><th scope="row">{['Яблоки', 'Груши'][kind]}</th><td>{count}</td><td>{points}</td><td>{count * points}</td></tr>)}
      <tr><th scope="row" colSpan={3}>Итог</th><td><strong>{basketTotal(exampleBasket)}</strong></td></tr>
    </tbody>
  </table></TableScroll>;
}

const helpButtons = ['Подсказка 1: на что смотреть', 'Подсказка 2: как считать', 'Показать решение'];
/** What is open comes from the record, so after a reload the learner sees the hints that already count. */
function NewCase({ id, entry, write }: { id: MissionId; entry?: Mission; write: (instance: InstanceId, event: MissionEvent) => Mission }) {
  const [instance, setInstance] = useState<InstanceId>('A');
  const [answer, setAnswer] = useState<ReturnType<typeof judge> & { check: number }>({ passed: false, text: '', unfinished: [], check: 0 });
  const { story, picture, names, fields, hints, solution } = caseTexts[id][instance], { before, after } = newCases[instance];
  const item = entry?.instances[instance], result = item?.result ?? null, shown = item?.shown ?? false;
  const opened = shown ? 3 : Math.min(item?.hints ?? 0, 2);
  const other = instance === 'A' ? 'B' : 'A', otherItem = entry?.instances[other];
  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answers = [...event.currentTarget.querySelectorAll('input')].map(input => input.valueAsNumber);
    const judged = judge(id, instance, answers, result, kind => write(instance, kind).instances[instance]?.result ?? null);
    setAnswer({ ...judged, check: answer.check + 1 });
    if (judged.unfinished.length) event.currentTarget.querySelectorAll('input')[judged.unfinished[0]].focus();
  }
  return <Step mission={id} step="case">
    {story.map(text => <p key={text}>{text}</p>)}
    <Things label={picture} names={names} before={before} basket={id === 'm1' ? before : after} />
    <form key={instance} className="first-steps-answers" noValidate onSubmit={check}>
      {fields.map((field, index) => <label key={field}>{field}<input type="number" inputMode="numeric" step={1} min={0} autoComplete="off" aria-invalid={answer.unfinished.includes(index) || undefined} /></label>)}
      <button className="primary">Проверить</button>
    </form>
    {/* The key makes the same text a new message, so a screen reader reads it again. */}
    <p role="status" className={answer.passed ? 'feedback-correct' : 'feedback-retry'}><span key={answer.check}>{answer.text}</span></p>
    <div className="button-row">{helpButtons.map((label, index) => <button key={label} type="button" aria-disabled={index !== opened || undefined}
      onClick={() => { if (index === opened) write(instance, index < 2 ? 'hint' : 'show'); }}>{label}</button>)}</div>
    {opened === 0 && <p className="note">Подсказки открываются по порядку.</p>}
    <div aria-live="polite">
      {[...hints, solution].slice(0, opened).map((text, index) => <p key={index}>{text}</p>)}
      {shown && <p className="note">Решение показано. {result ? 'Отметка остаётся прежней.' : 'Этот случай уже не считается самостоятельным.'}</p>}
    </div>
    {(result || shown) && (entry && otherItem && (otherItem.result || otherItem.shown)
      // The second sentence is true only when this case did not raise the label.
      ? <p>Новых случаев для этой миссии пока нет.{missionLabel(entry) === missionLabel({ ...entry, instances: { [other]: otherItem } }) && ' Отметка остаётся прежней.'}</p>
      : <><p>{(result === 'hinted' || !result) && 'Хочешь проверить себя без подсказок? '}Есть ещё один случай с другими числами.</p>
        <button type="button" onClick={() => { setInstance(other); setAnswer({ passed: false, text: '', unfinished: [], check: 0 }); focusLessonSection(`${id}-case`); }}>Другой случай</button></>)}
  </Step>;
}

type MissionProps = { newCase: ReactNode; next: (id: MissionId) => void };

function CollectTotal({ newCase, next }: MissionProps) {
  const [done, setDone] = useState(false);
  return <>
    <Step mission="m1" step="example">
      <p>В игре «Урожай» за фрукты дают баллы. За одно яблоко — 3 балла. За одну грушу — 2 балла.</p>
      <p>В корзине 2 яблока и 4 груши. Сколько баллов принесла корзина?</p>
      <Things label="Корзина: два яблока, на каждом число 3, и четыре груши, на каждой число 2." names={fruits} basket={exampleBasket} />
      <ol>
        <li>Яблоки: 2 яблока, по 3 балла за каждое. 3 + 3 = 6. Это то же самое, что 2 × 3 = 6.</li>
        <li>Эти 6 баллов — <strong>вклад</strong> яблок. Вклад — это сколько баллов принёс один вид фруктов.</li>
        <li>Груши: 4 груши, по 2 балла за каждую. 2 + 2 + 2 + 2 = 8. Это 4 × 2 = 8. Вклад груш — 8.</li>
        <li><strong>Итог</strong> — оба вклада вместе: 6 + 8 = 14 баллов.</li>
      </ol>
      <ExampleTable caption="Корзина из примера: вклад каждого вида и итог" />
    </Step>
    <Step mission="m1" step="predict">
      <p>Новая корзина: 3 яблока по 4 балла и 6 груш по 2 балла.</p>
      <PredictionExperiment question="Что принесло больше баллов — яблоки или груши?" options={['Яблоки', 'Груши', 'Поровну']} unsure="Пока не знаю" run={choice => {
        setDone(true);
        return {
          correct: choice === 2, before: 'Яблоко — 4 балла, груша — 2 балла.', after: 'Вклад яблок 12, вклад груш 12.',
          explanation: [
            'Одно яблоко и правда дороже: 4 против 2. Но груш больше: 6 × 2 = 12, и 3 × 4 = 12. Поровну.',
            'Груш и правда больше: 6 против 3. Но одна даёт только 2 балла: 6 × 2 = 12. Яблоки дали столько же.',
            'Яблок меньше, зато каждое дороже: 3 × 4 = 12. Груш больше, но каждая дешевле: 6 × 2 = 12.',
          ][choice] ?? 'Яблоки: 3 × 4 = 12. Груши: 6 × 2 = 12. Вклад зависит от двух чисел сразу.',
        };
      }} />
      {done && <div className="first-steps-bars" role="img" aria-label="Две полоски. Вклад яблок — 12 клеток. Вклад груш — 12 клеток.">{contributionPrediction.map(({ count, points }, kind) => <div key={kind}>
        Вклад {['яблок', 'груш'][kind]}: {count * points}<div>{Array.from({ length: count * points }, (_, i) => <span key={i} />)}</div>
      </div>)}</div>}
    </Step>
    {newCase}
    <Step mission="m1" step="summary">
      <p><strong>Запомни одно:</strong> итог складывается из вкладов. Вклад — это «сколько штук» умножить на «сколько баллов за одну».</p>
      <p>Эти баллы назначил человек. Здесь ещё никто ничему не учился — мы просто считали по готовому правилу.</p>
      <div className="first-steps-scheme" role="img" aria-label="Схема: число яблок умножается на баллы за яблоко и даёт вклад яблок. Число груш умножается на баллы за грушу и даёт вклад груш. Два вклада складываются в итог.">
        <span>сколько яблок × баллы за яблоко → вклад яблок</span><span>сколько груш × баллы за грушу → вклад груш</span><span>вклад яблок + вклад груш → итог</span>
      </div>
      <p>А что будет, если изменить в правиле одно число?</p>
      <button type="button" className="primary" onClick={() => next('m2')}>Следующая миссия: «{missionTitles.m2}» →</button>
    </Step>
  </>;
}

function ChangeRule({ newCase }: MissionProps) {
  const [done, setDone] = useState(false);
  const [points, setPoints] = useState(rulePrediction.before[1].points);
  const [apples, pears] = rulePrediction.before, scored = (n: number) => `${n} ${plural(n, 'балл', 'балла', 'баллов')}`;
  return <>
    <Step mission="m2" step="example">
      <p>Та же корзина: 2 яблока и 4 груши. Яблоко — 3 балла, груша — 2 балла. Итог — 14.</p>
      <p>«За яблоко 3, за грушу 2» — это <strong>правило</strong> игры. Числа 3 и 2 в правиле можно поменять. Такие числа назовём <strong>настройками</strong>. А 2 яблока и 4 груши — это то, что лежит в корзине. Правило от этого не меняется.</p>
      <Things label="Корзина: два яблока по 3 балла и четыре груши по 2 балла. Итог 14." names={fruits} basket={exampleBasket} />
      <ExampleTable caption="Та же корзина: что в ней лежит и что записано в правиле" roles />
    </Step>
    <Step mission="m2" step="predict">
      <PredictionExperiment question="Правила изменили: за грушу теперь дают 3 балла, а не 2. Корзина та же. На сколько вырастет итог?" options={['На 1', 'На 3', 'На 4']} unsure="Пока не знаю" run={choice => {
        setPoints(rulePrediction.after[1].points);
        setDone(true);
        return {
          correct: choice === 2, before: 'Груша — 2 балла. Вклад груш 8. Итог 14.', after: 'Груша — 3 балла. Вклад груш 12. Итог 18. Разница: +4.',
          explanation: [
            'Настройка выросла на 1. Но груш четыре, и на 1 балл дороже стала каждая. Поэтому итог вырос на 4, а не на 1.',
            '3 — это новые баллы за одну грушу. А итог вырос на столько, сколько груш в корзине: на 4.',
            'Каждая из четырёх груш стала дороже на 1 балл. Четыре груши — четыре новых балла.',
          ][choice] ?? 'Было 4 груши по 2 — это 8. Стало 4 груши по 3 — это 12. Итог вырос на 4: по одному баллу за каждую грушу.',
        };
      }} />
      <fieldset className="first-steps-setting" disabled={!done}>
        <legend>Настройка правила</legend>
        <p className="note">Яблок: 2 — не меняется. Груш: 4 — не меняется. Баллы за яблоко: 3 — не меняется.</p>
        <Range label="Баллы за одну грушу" value={points} min={1} max={5} step={1} onChange={setPoints} />
        {done ? <p>Груша — {scored(points)}. Вклад груш: {pears.count} × {points} = {pears.count * points}. Итог: {basketTotal([apples, { ...pears, points }])}.</p>
          : <p className="note">Ползунок станет свободным после прогноза.</p>}
      </fieldset>
      {/* Both blocks give the answer away, so they wait for the prediction. */}
      {done && <>
        <p>Теперь по-другому. Правило старое: груша — 2 балла. Но в корзину положили ещё одну грушу. Груш стало 5. Итог: 6 + 10 = 16. Он вырос на 2 — столько стоит одна груша.</p>
        <p>Сравни:</p>
        <ul>
          <li>настройку увеличили на 1 → итог вырос на 4, потому что груш четыре;</li>
          <li>положили ещё одну грушу → итог вырос на 2, потому что груша стоит 2.</li>
        </ul>
        <Exercise eyebrow="Короткий вопрос" question="Маша говорит: «Если настройку увеличить на 1, итог всегда вырастет на 1». Когда это правда?" options={['Всегда', 'Только если такой предмет в корзине один', 'Никогда']} correct={1}
          explanation="Итог растёт на столько, сколько таких предметов. Если груша одна — на 1. Если груш четыре — на 4. Если груш нет — не изменится." />
      </>}
    </Step>
    {newCase}
    <Step mission="m2" step="summary">
      <p><strong>Запомни одно:</strong> в правиле есть настройки — числа, которые можно менять. Если настройку увеличить на 1, итог вырастет на столько, сколько таких предметов.</p>
      <p>«Сколько штук» и «сколько баллов за одну» — разные роли. Первое приходит снаружи. Второе записано в правиле.</p>
      <p><a className="first-steps-bridge" href="#neuron">Дальше: один нейрон считает так же →</a></p>
    </Step>
  </>;
}

const missionBodies: Record<MissionId, (props: MissionProps) => ReactNode> = { m1: CollectTotal, m2: ChangeRule };
const storageNotes: Record<string, string> = {
  failed: 'Не удалось сохранить отметку в этом браузере. Миссию можно пройти до конца, но отметка пропадёт, если обновить страницу или закрыть вкладку.',
  unreadable: 'Запись о занятиях не читается. Она оставлена без изменений. Новые отметки пропадут, если обновить страницу или закрыть вкладку.',
};
function missionInHash() {
  const { lessonId, topicId } = lessonRoute(window.location.hash);
  return lessonId === 'start' ? missionIds.find(id => id === topicId) : undefined;
}

export function FirstSteps() {
  const [mission, setMission] = useState<MissionId>(() => missionInHash() ?? 'm1');
  // A link to a mission moves to its heading. An address that a mission button wrote is marked with `tab`, as in useCourseSection.
  const [request, setRequest] = useState(() => missionInHash() && window.history?.state?.tab !== true ? 1 : 0);
  const [{ status, record }, setSaved] = useState(readFirstSteps);
  useEffect(() => { setSaved(writeMission(browserStorage, mission, null, 'open')); }, [mission]);
  useEffect(() => {
    const apply = () => {
      const next = missionInHash();
      if (!next) {
        // A plain link to this page shows the mission that was open before, so the address and the last place must name it.
        if (window.location.hash === '#start' && mission !== 'm1') keepAddress(mission);
        return;
      }
      setMission(next);
      if (window.history.state?.tab !== true) setRequest(value => value + 1);
    };
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [mission]);
  useEffect(() => {
    if (!request) return;
    const frame = requestAnimationFrame(() => focusLessonSection('start-mission'));
    return () => cancelAnimationFrame(frame);
  }, [request]);
  function keepAddress(id: MissionId) {
    const href = explanationHref('start', id);
    window.history.replaceState({ ...window.history.state, tab: true }, '', href);
    rememberPlace(browserStorage, href);
  }
  function choose(next: MissionId) {
    setMission(next);
    setRequest(value => value + 1);
    keepAddress(next);
  }
  function write(id: MissionId, instance: InstanceId, event: MissionEvent) {
    const saved = writeMission(browserStorage, id, instance, event);
    setSaved(saved);
    return saved.record.missions[id];
  }
  return <>
    <div className="lesson-intro">
      <p>Здесь две короткие миссии. Нужно уметь только складывать и умножать небольшие числа. Букв, формул и кода не будет.</p>
      <p>После двух миссий ты будешь понимать, из чего складывается итог и что меняется, когда меняют число в правиле. Это ещё не нейросеть и не обучение.</p>
    </div>
    <div className="first-steps-list">
      <div role="group" aria-label="Миссии">{missionIds.map((id, index) => <button key={id} type="button" aria-pressed={id === mission} onClick={() => choose(id)}>
        <strong>{index + 1}. {missionTitles[id]}</strong> <span>{missionLabel(record.missions[id])}</span>
      </button>)}</div>
      <p className="note">Отметки хранятся только в этом браузере. Это твои заметки о работе, а не оценка.</p>
      <div role="status">{storageNotes[status] && <p className="note">{storageNotes[status]}</p>}</div>
    </div>
    <h2 id="start-mission" className="lesson-anchor" tabIndex={-1}>{missionTitles[mission]}</h2>
    <LessonOutline items={stepIds.map(step => ({ id: `${mission}-${step}`, label: steps[step] }))} />
    {/* The other mission stays in the page, so its prediction, slider and typed answers are there after a switch. */}
    {missionIds.map(id => {
      const Body = missionBodies[id];
      return <div key={id} hidden={id !== mission}><Body next={choose} newCase={<NewCase id={id} entry={record.missions[id]} write={(instance, event) => write(id, instance, event)} />} /></div>;
    })}
  </>;
}
