import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { checkMission, missionTitles, pageTitles, roleNames, searchRows, type InstanceId, type MissionId } from './firstStepsMath';
import { missions, searchTable, type Block, type Lab } from './firstStepsMissions';
import { missionLabel, readFirstSteps, writeMission, type Mission, type MissionEvent, type Result } from './firstStepsRecord';
import { explanationHref, lessonRoute, rememberPlace } from './lesson-routing';
import { focusLessonSection, LessonOutline } from './LessonOutline';
import { optionOrder } from './optionOrder';
import { browserStorage } from './practice/local-progress';
import { PredictionExperiment } from './PredictionExperiment';
import { Exercise, plural, Range, TableScroll } from './ui';
import './first-steps.css';

const missionIds = Object.keys(missionTitles) as MissionId[], pageIds = Object.keys(pageTitles) as MissionId[];
const steps = { example: 'Пример', predict: 'Прогноз и опыт', case: 'Новый случай', summary: 'Итог' };
type StepId = keyof typeof steps;
const stepIds = Object.keys(steps) as StepId[];

const verdicts: Record<Result, string> = {
  alone: 'Верно. Ты решил это сам, с первой попытки.',
  corrected: 'Теперь верно. Это решение после исправления.',
  hinted: 'Верно. Это решение с подсказкой.',
};
/** `answers` holds the fields, then the roles and the choice, if the case has them. `before` is the stored result; `write` stores the event and returns the result after it. An unfinished entry is not an attempt. */
export function judge(id: MissionId, instance: InstanceId, answers: number[], before: Result | null, write: (event: 'right' | 'wrong') => Result | null) {
  const unfinished = answers.flatMap((answer, index) => Number.isInteger(answer) ? [] : [index]);
  const { fields, roles = [], choice } = missions[id].cases[instance];
  const [first] = unfinished, role = roles[first - fields.length];
  if (unfinished.length) return { passed: false, text: fields[first] ? `«${fields[first]}»: введи целое число цифрами.` : role ? `«${role}» — выбери, что это.` : `«${choice!.question}» — выбери один ответ.`, unfinished };
  const { passed, message } = checkMission(id, instance, answers), result = write(passed ? 'right' : 'wrong');
  const text = !passed ? `Пока нет. ${message}` : before ? 'Верно. Отметка остаётся прежней.' : result ? verdicts[result] : 'Верно. Но решение уже показано, поэтому отметки нет.';
  return { passed, text, unfinished };
}

function Step({ mission, step, children }: { mission: MissionId; step: StepId; children: ReactNode }) {
  const id = `${mission}-${step}`;
  // The first click of a double click on a button can move the page, so the second press lands on plain text: it must not take the focus from the button.
  // A double click on a word still selects it, because its first press has already moved the focus.
  return <section className="panel first-steps-step" aria-labelledby={id} onMouseDown={event => { if (event.detail > 1 && document.activeElement?.matches('button')) event.preventDefault(); }}>
    <h3 id={id} className="lesson-anchor" tabIndex={-1}>{steps[step]}</h3>
    <p className="note first-steps-position">{missionIds.includes(mission) ? `Миссия ${missionIds.indexOf(mission) + 1} из ${missionIds.length}` : 'Проект после восьми миссий'} · шаг {stepIds.indexOf(step) + 1} из {stepIds.length}</p>
    {children}
  </section>;
}

/** `**word**` is bold. A sum, a number with its noun and «№» with its number stay on one line. */
const rich = (text: string) => text.replace(/([\d)+×=№]) (?=[а-яё\d(+×=])/g, '$1\u00a0').split('**').map((part, index) => index % 2 ? <strong key={index}>{part}</strong> : part);
const cells = (count: number) => Array.from({ length: count }, (_, i) => <span key={i} />);

function Picture({ block }: { block: Extract<Block, { label: string }> }) {
  if ('scheme' in block) return <div className="first-steps-scheme" role="img" aria-label={block.label}>{block.scheme.map(line => <span key={line}>{line}</span>)}</div>;
  // A square without a pair in the other bar is dashed.
  if ('bars' in block) {
    const pairs = Math.min(...block.bars.map(([, count]) => count));
    return <div className="first-steps-bars" role="img" aria-label={block.label}>{block.bars.map(([title, count]) => <div key={title}>
      {title}<div>{cells(count).map((cell, i) => i < pairs ? cell : <span key={i} className="unpaired" />)}</div>
    </div>)}</div>;
  }
  // One shape with its points for every thing. The two kinds differ by shape and by the word under them. `before` shows the old points crossed out.
  if ('things' in block) {
    const { basket, before = basket, names, tag } = block.things;
    return <div className="first-steps-things" role="img" aria-label={block.label}>{basket.map(({ count, points }, kind) => <div key={kind}>
      <div>{Array.from({ length: count }, (_, i) => <span key={i}>{before[kind].points !== points && <s>{before[kind].points}</s>}{points}</span>)}</div>{names[kind]}
    </div>)}{tag && <b>{tag}</b>}</div>;
  }
  const { sign, things, parts } = block.machine;
  return <div className="first-steps-machine" role="img" aria-label={block.label}>
    <strong>Автомат: {sign}</strong>
    {parts.map(({ title, rows }, part) => <div key={part}>{title}{rows.map(([tokens, count]) => <div key={tokens}>
      <div><i>{cells(tokens)}</i>{tokens} {plural(tokens, 'жетон', 'жетона', 'жетонов')}</div>→
      <div>{count === null ? <b>?</b> : <><i>{cells(count)}</i>{count} {plural(count, ...things)}</>}</div>
    </div>)}</div>)}
  </div>;
}

/** The computer of mission 7. It adds one row per press or per second, and the empty rows keep their place. */
function SearchBlock({ block: { search, applied } }: { block: Extract<Block, { applied: string }> }) {
  const [tried, setTried] = useState(0), [running, setRunning] = useState(false);
  const rows = searchRows(search), last = rows[tried - 1], over = tried === rows.length;
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!running || over) return;
    const timer = setTimeout(() => setTried(tried + 1), 1000);
    return () => clearTimeout(timer);
  }, [running, over, tried]);
  function go(next: number, button: HTMLElement) {
    if (over) return;
    // On a phone the buttons can stand at the lower edge, and the new row would appear out of sight. The new text can be a line longer, so it comes first. Rows that come by themselves do not move the page.
    flushSync(() => setTried(next));
    status.current?.scrollIntoView({ block: 'nearest' });
    // In a low window both do not fit, and the pressed button is the one that must stay.
    button.scrollIntoView({ block: 'nearest' });
  }
  return <div className="first-steps-search">
    <div className="button-row">
      <button type="button" className="primary" aria-disabled={over || undefined} onClick={event => go(tried + 1, event.currentTarget)}>Следующая настройка</button>
      <button type="button" aria-disabled={over || undefined} onClick={event => {
        if (over) return;
        setRunning(!running);
        if (!running) go(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? rows.length : tried + 1, event.currentTarget);
      }}>{running && !over ? 'Пауза' : 'Запустить'}</button>
      <button type="button" aria-disabled={!tried || undefined} onClick={() => { setTried(0); setRunning(false); }}>Сначала</button>
    </div>
    <Blocks blocks={[searchTable(search, tried)]} />
    <p ref={status} role="status">{last ? `Проверена настройка ${last.setting}. Общий промах ${last.total}. ${over ? `Перебор закончен. Выбрана настройка ${last.best}: её общий промах самый маленький.` : `Лучшая пока — ${last.best}.`}` : 'Пока не проверена ни одна настройка.'}</p>
    <p>{over ? applied : 'Когда перебор закончится, компьютер применит выбранную настройку к новому входу.'}</p>
  </div>;
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, index) => {
    if (typeof block === 'string') return <p key={index}>{rich(block)}</p>;
    if ('steps' in block) return <ol key={index}>{block.steps.map(text => <li key={text}>{rich(text)}</li>)}</ol>;
    if ('points' in block) return <ul key={index}>{block.points.map(text => <li key={text}>{rich(text)}</li>)}</ul>;
    if ('question' in block) return <Exercise key={index} eyebrow="Короткий вопрос" {...block.question} />;
    if ('search' in block) return <SearchBlock key={index} block={block} />;
    if (!('table' in block)) return <Picture key={index} block={block} />;
    const { caption, head, rows, total } = block.table;
    return <TableScroll key={index} label={caption} className="matrix-scroll"><table className="data-table">
      <caption>{caption}</caption>
      <thead><tr>{head.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>
        {rows.map(([name, ...values]) => <tr key={name}><th scope="row">{name}</th>{values.map((value, i) => <td key={i}>{value}</td>)}</tr>)}
        {total && <tr><th scope="row" colSpan={head.length - 1}>{total[0]}</th><td><strong>{total[1]}</strong></td></tr>}
      </tbody>
    </table></TableScroll>;
  });
}

/** The menus name the roles in another order than the rows. */
const roleOrder = [1, 3, 0, 2];
const helpButtons = ['Подсказка 1 из 2', 'Подсказка 2 из 2', 'Показать решение'];
const helpTitles = ['Подсказка 1: на что смотреть', 'Подсказка 2: как считать', 'Решение'];
/** What is open comes from the record, so after a reload the learner sees the hints that already count. */
function NewCase({ id, entry, write }: { id: MissionId; entry?: Mission; write: (instance: InstanceId, event: MissionEvent) => Mission }) {
  const [instance, setInstance] = useState<InstanceId>('A');
  const [answer, setAnswer] = useState<ReturnType<typeof judge> & { check: number }>({ passed: false, text: '', unfinished: [], check: 0 });
  const [left, setLeft] = useState(false);
  const help = useRef<HTMLDivElement>(null);
  const { story, picture, fields, roles, choice, hints, solution } = missions[id].cases[instance];
  const item = entry?.instances[instance], result = item?.result ?? null, shown = item?.shown ?? false;
  const opened = shown ? 3 : Math.min(item?.hints ?? 0, 2);
  const other = instance === 'A' ? 'B' : 'A', otherItem = entry?.instances[other];
  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget, answers = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input[type=number], select')].map(({ value }) => value === '' ? NaN : Number(value));
    if (choice) answers.push(Number(form.querySelector<HTMLInputElement>('input:checked')?.value ?? NaN));
    const judged = judge(id, instance, answers, result, kind => write(instance, kind).instances[instance]?.result ?? null);
    flushSync(() => setAnswer({ ...judged, check: answer.check + 1 }));
    // The choice comes after the fields and the roles, so its index is the first radio button.
    if (judged.unfinished.length) form.querySelectorAll<HTMLElement>('input, select')[judged.unfinished[0]].focus();
    // After the form stands the status line with the verdict.
    (form.querySelector('.first-steps-gap') ?? form.nextElementSibling)?.scrollIntoView({ block: 'nearest' });
    setLeft(false);
  }
  // A click with `detail` above 1 belongs to a double click: the first click has moved the page, so another button can be under the pointer.
  function openHelp({ detail, currentTarget }: MouseEvent<HTMLButtonElement>) {
    if (shown || detail > 1) return;
    flushSync(() => { write(instance, opened < 2 ? 'hint' : 'show'); });
    // The new text pushes the button down. When a low window cannot hold both, the text stays in view.
    currentTarget.scrollIntoView({ block: 'nearest' });
    help.current?.children[opened].scrollIntoView({ block: 'nearest' });
  }
  // A long form hides the status line, so its message also stands at the first unfinished answer. The status line speaks it once; the answer refers to it only after the focus has left, so the same text does not come at once as a description and as a status.
  const gap = (index: number) => answer.unfinished[0] === index && <span className="feedback-retry first-steps-gap" aria-hidden="true">{answer.text}</span>;
  const reason = (index: number) => left && answer.unfinished[0] === index ? `${id}-message` : undefined;
  const choiceIndex = fields.length + (roles?.length ?? 0);
  return <Step mission={id} step="case">
    <Blocks blocks={[...story, picture]} />
    {/* The second click of a double click does nothing: a message may have moved an option or plain text under the pointer, and the same answer needs no second check. Its press would take the focus from the unfinished answer; in a field it still selects the number. */}
    <form key={instance} className="first-steps-answers" noValidate onSubmit={check} onBlur={() => setLeft(true)} onMouseDown={event => { if (event.detail > 1 && !(event.target as Element).closest('input, select')) event.preventDefault(); }} onClick={event => { if (event.detail > 1) event.preventDefault(); }}>
      {fields.map((field, index) => <label key={field}>{field}{gap(index)}<input type="number" inputMode="numeric" step={1} min={0} autoComplete="off" aria-invalid={answer.unfinished.includes(index) || undefined} aria-describedby={reason(index)} /></label>)}
      {roles && <fieldset><legend>Что это? Выбери для каждой строки</legend>{roles.map((what, index) => <label key={what} className="first-steps-role">
        <span>{index + 1}. «{rich(what)}»</span>
        <select defaultValue="" aria-invalid={answer.unfinished.includes(fields.length + index) || undefined} aria-describedby={reason(fields.length + index)}><option value="" disabled>выбери</option>{roleOrder.map(role => <option key={role} value={role}>{roleNames[role]}</option>)}</select>{gap(fields.length + index)}
      </label>)}</fieldset>}
      {choice && <fieldset aria-describedby={reason(choiceIndex)}><legend>{choice.question}</legend>{optionOrder(choice.options).map(index => <label key={index}><input type="radio" name={`${id}-choice`} value={index} />{choice.options[index]}</label>)}{gap(choiceIndex)}</fieldset>}
      <button className="primary">Проверить</button>
    </form>
    {/* The key makes the same text a new message, so a screen reader reads it again. */}
    <p id={`${id}-message`} role="status" className={!answer.text || answer.unfinished.length ? 'first-steps-spoken' : answer.passed ? 'feedback-correct' : 'feedback-retry'}><span key={answer.check}>{answer.text}</span></p>
    <div ref={help} aria-live="polite">
      {[...hints, solution].slice(0, opened).map((text, index) => <p key={index}><strong>{helpTitles[index]}</strong><br />{text}</p>)}
      {shown && <p className="note">Решение показано. {result ? 'Отметка остаётся прежней.' : 'Этот случай уже не считается самостоятельным.'}</p>}
    </div>
    {/* One button opens all three helps, so a held Enter must not run through to the solution. */}
    <div className="button-row"><button type="button" aria-disabled={shown || undefined} onClick={openHelp} onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>{helpButtons[Math.min(opened, 2)]}</button></div>
    {opened === 0 && <p className="note">Подсказки открываются по порядку.</p>}
    {(result || shown) && (entry && otherItem && (otherItem.result || otherItem.shown)
      // The second sentence is true only when this case did not raise the label.
      ? <p>Новых случаев здесь пока нет.{missionLabel(entry) === missionLabel({ ...entry, instances: { [other]: otherItem } }) && ' Отметка остаётся прежней.'}</p>
      : <><p>{(result === 'hinted' || !result) && 'Хочешь проверить себя без подсказок? '}Есть ещё один случай с другими числами.</p>
        <button type="button" onClick={() => { setInstance(other); setAnswer({ passed: false, text: '', unfinished: [], check: 0 }); focusLessonSection(`${id}-case`); }}>Другой случай</button></>)}
  </Step>;
}

export function Sliders({ lab: { legend, fixed, ranges, view }, values, free, onChange }: { lab: Lab; values: number[]; free: boolean; onChange: (values: number[]) => void }) {
  return <fieldset className="first-steps-setting" disabled={!free}>
    <legend>{legend}</legend>
    <p className="note">{fixed}</p>
    {ranges.map(({ label, min, max }, index) => <Range key={label} label={label} value={values[index]} min={min} max={max} step={1} onChange={value => onChange(values.map((old, i) => i === index ? value : old))} />)}
    {free ? <Blocks blocks={view(...values)} /> : <p className="note">{ranges.length > 1 ? 'Ползунки станут свободными' : 'Ползунок станет свободным'} после прогноза.</p>}
  </fieldset>;
}

/** «Проект» is masculine, «миссия» is feminine. */
const stateLabel = (id: MissionId, entry?: Mission) => shownOnly(entry) ? 'разобрано с решением' : missionIds.includes(id) ? missionLabel(entry) : missionLabel(entry).replace(/открыта$/, 'открыт');
const hasResult = (entry?: Mission) => Object.values(entry?.instances ?? {}).some(({ result }) => result);
const shownOnly = (entry?: Mission) => !hasResult(entry) && Object.values(entry?.instances ?? {}).some(({ shown }) => shown);

/** The best result over both cases, as in missionLabel. Only here a shown solution differs from an opened mission. */
function MissionStrip({ current, entries }: { current: MissionId; entries: Record<string, Mission> }) {
  return <>
    <ol className="mission-strip">{pageIds.map((id, index) => {
      const entry = entries[id], items = Object.values(entry?.instances ?? {}), solved = hasResult(entry), shown = shownOnly(entry);
      const name = index < missionIds.length ? `${index + 1}` : 'Проект', alone = items.some(({ result }) => result && result !== 'hinted');
      return <li key={id} className={solved ? 'solved' : shown ? 'shown' : undefined} aria-current={id === current ? 'step' : undefined}>
        <span aria-hidden="true">{name}{solved && (alone ? ' ✓' : ' ✓•')}</span>
        <span className="visually-hidden">{`${index < missionIds.length ? 'Миссия ' : ''}${name}: ${stateLabel(id, entry)}`}</span>
      </li>;
    })}</ol>
    <p className="note">✓ — решено. ✓ с точкой — решено с подсказкой. Пунктир — разобрано с решением. Кольцо — эта миссия.</p>
  </>;
}

/** `started`: the learner has already worked on a case of this page. */
function MissionBody({ id, started, newCase, strip, next }: { id: MissionId; started: boolean; newCase: ReactNode; strip: ReactNode; next: (id: MissionId) => void }) {
  const { example, predict: { intro, question, options, correct, lucky, before, after, explanations, unsure, lab, outcome }, summary, bridge } = missions[id];
  const [done, setDone] = useState(false);
  const [values, setValues] = useState(() => lab?.ranges.map(({ from }) => from) ?? []);
  const following = pageIds[pageIds.indexOf(id) + 1];
  // The project continues one story: its case and summary name the answer of the prediction, so they wait for it.
  const closed = !missionIds.includes(id) && !done && !started;
  return <>
    <Step mission={id} step="example"><Blocks blocks={example} /></Step>
    <Step mission={id} step="predict">
      {intro && <Blocks blocks={intro} />}
      <PredictionExperiment question={question} options={options} unsure="Пока не знаю" run={choice => {
        if (lab) setValues(lab.ranges.map(({ to }) => to));
        setDone(true);
        return { correct: choice === lucky ? null : choice === correct, before, after, explanation: explanations[choice] ?? unsure };
      }} />
      {lab && <Sliders lab={lab} values={values} free={done} onChange={setValues} />}
      {done && <Blocks blocks={outcome} />}
    </Step>
    {closed ? <Step mission={id} step="case"><p>Этот шаг продолжает опыт. Сначала сделай прогноз в шаге «Прогноз и опыт». Можно выбрать «Пока не знаю».</p></Step> : newCase}
    <Step mission={id} step="summary">
      {closed ? <p>Итог откроется после прогноза.</p> : <Blocks blocks={summary} />}
      <p>{bridge}</p>
      {strip}
      {following ? <button type="button" className="primary" onClick={() => next(following)}>{missionIds.includes(following) ? 'Следующая миссия: ' : 'Дальше — '}«{pageTitles[following]}» →</button>
        : <p><a className="first-steps-bridge" href="#neuron">Дальше: один нейрон считает так же →</a></p>}
    </Step>
  </>;
}

const storageNotes: Record<string, string> = {
  failed: 'Не удалось сохранить отметку в этом браузере. Дойти до конца можно, но отметка пропадёт, если обновить страницу или закрыть вкладку.',
  unreadable: 'Запись о занятиях не читается. Она оставлена без изменений. Новые отметки пропадут, если обновить страницу или закрыть вкладку.',
};
function missionInHash() {
  const { lessonId, topicId } = lessonRoute(window.location.hash);
  return lessonId === 'start' ? pageIds.find(id => id === topicId) : undefined;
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
  const position = missionIds.indexOf(mission) + 1;
  return <>
    <p className="lesson-intro first-steps-intro">Восемь миссий и маленький проект. Нужно только складывать, вычитать и умножать целые числа. В каждой миссии четыре коротких шага.</p>
    <details className="first-steps-list">
      <summary>{position ? `Миссия ${position} из ${missionIds.length}` : 'Проект'} · решено {missionIds.filter(id => hasResult(record.missions[id])).length}{!position && ` из ${missionIds.length}`} · все миссии</summary>
      <p>После восьми миссий ты будешь понимать, что такое правило с настройками, как настройку подбирают по примерам и зачем проверять правило на новом. Это ещё не вся нейросеть. Дроби, числа меньше нуля, графики и то, как настоящая сеть подбирает настройки маленькими шагами, — в следующих уроках.</p>
      <p>После миссий — один маленький проект о данных.</p>
      <div role="group" aria-label="Миссии и проект">{pageIds.map((id, index) => <button key={id} type="button" aria-pressed={id === mission} onClick={() => choose(id)}>
        <strong>{index < missionIds.length && `${index + 1}. `}{pageTitles[id]}</strong> <span>{stateLabel(id, record.missions[id])}</span>
      </button>)}</div>
      <p className="note">Отметки никуда не отправляются. Это твои заметки о работе, а не оценка.</p>
    </details>
    <div role="status">{storageNotes[status] && <p className="note">{storageNotes[status]}</p>}</div>
    <h2 id="start-mission" className="lesson-anchor" tabIndex={-1}>{pageTitles[mission]}</h2>
    <LessonOutline items={stepIds.map(step => ({ id: `${mission}-${step}`, label: steps[step] }))} />
    {/* The other missions stay in the page, so their predictions, sliders and typed answers are there after a switch. */}
    {pageIds.map(id => <div key={id} hidden={id !== mission}>
      <MissionBody id={id} started={Object.keys(record.missions[id]?.instances ?? {}).length > 0} next={choose} strip={<MissionStrip current={id} entries={record.missions} />} newCase={<NewCase id={id} entry={record.missions[id]} write={(instance, event) => write(id, instance, event)} />} />
    </div>)}
  </>;
}
