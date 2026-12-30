import { useState, type ReactNode } from 'react';
import { fmtPlain } from './format.ts';
import { snapToGrid } from './lessonSceneMath.ts';
import { mse } from './math.ts';
import { Range } from './ui';
import { useSettled } from './useSettled.ts';
import './live-neuron.css';
import './lesson-opener.css';

const num = (value: number) => fmtPlain(value).replaceAll('-', '−');
const factor = (value: number) => value < 0 ? `(${num(value)})` : num(value);
const printed = (value: number) => Number(value.toFixed(3));
/** A printed number has three decimals. When it is rounded, the sign before it says so. */
const equals = (value: number) => `${value === printed(value) ? '=' : '≈'} ${num(value)}`;
const em = (value: number) => `${value}em`;

/** Side of the square: the miss without its sign. */
export const missSide = (target: number, prediction: number) => snapToGrid(Math.abs(prediction - target));

const SPAN = 6, NAMES: Record<string, string> = { target: 'цель', answer: 'ответ' };

/** Every example has a number line with the target, the prediction and the square of the miss. `from` is the lowest number of the line; the highest is six more. */
export function MseSquares({ targets, predictions, from = -1 }: { targets: number[]; predictions: number[]; from?: number }) {
  const { terms, loss } = mse(predictions, targets), squares = terms.map(snapToGrid), many = targets.length > 1;
  // One example has more room: radius of the target, radius of the answer, place of the square, distance to a name, distance to the number.
  const [ring, dot, aside, name, area] = many ? [4, 3, 6, 8, 4] : [6, 4.5, 11, 11, 8];
  return <div className="mse-squares">
    <svg role="img" aria-label={targets.map((target, i) => `${many ? `Пример ${i + 1}: ` : ''}цель ${num(target)}, ответ ${num(predictions[i])}, квадрат промаха ${num(squares[i])}.`).join(' ')}>
      {/* 1em is one unit of the values, across and up, so a square stays a square. */}
      {targets.map((target, i) => {
        const answer = predictions[i], side = missSide(target, answer), y = (value: number) => em(from + SPAN - value);
        const top = Math.max(target, answer), bottom = Math.min(target, answer), names = answer > target ? ['answer', 'target'] : ['target', 'answer'];
        return <svg key={i} x={`${i / targets.length * 100}%`} overflow="visible">
          <g className="ms-scale">
            <line y1="0" y2={em(SPAN)} />
            {Array.from({ length: SPAN + 1 }, (_, k) => <svg key={k} y={em(SPAN - k)} overflow="visible">
              <line x1="-3" x2="3" />
              {i === 0 && (!many || k % SPAN === 0) && <text x="-10" dy=".35em" textAnchor="end">{num(from + k)}</text>}
            </svg>)}
          </g>
          <line className="ms-miss" y1={y(top)} y2={y(bottom)} />
          <circle className="ms-target" cy={y(target)} r={ring} />
          <circle className="ms-answer" cy={y(answer)} r={dot} />
          <svg className="ms-square" x={aside} y={y(top)} overflow="visible">
            <rect width={em(side)} height={em(side)} />
            {Array.from({ length: Math.max(0, Math.ceil(side) - 1) }, (_, k) => {
              const along = em(answer > target ? side - k - 1 : k + 1);
              return <g key={k}><line x1={em(k + 1)} x2={em(k + 1)} y2={em(side)} /><line x2={em(side)} y1={along} y2={along} /></g>;
            })}
            <text className={`ms-${names[0]}`} y={-name}>{NAMES[names[0]]}</text>
            <svg y={em(side)} overflow="visible"><text className={`ms-${names[1]}`} y={name} dy=".75em">{NAMES[names[1]]}</text></svg>
            <svg x={em(side)} y={em(side / 2)} overflow="visible"><text className="ms-area" x={area} dy=".35em">{num(squares[i])}</text></svg>
          </svg>
        </svg>;
      })}
    </svg>
    {many && <p className="ms-formula">MSE = ({squares.map(num).join(' + ')}) / {targets.length} {equals(snapToGrid(loss))}</p>}
    {many && <p className="ms-note">Сторона квадрата — промах. Площадь — квадрат промаха. MSE — средняя площадь.</p>}
  </div>;
}

/** The frame of LiveNeuron: a control with its sentence, a drawing, and the sentence once more for a screen reader when it settles. */
function Opener({ lines, before, after, children }: { lines: string[]; before: ReactNode; after?: ReactNode; children: ReactNode }) {
  const spoken = useSettled(lines.join(' '));
  return <div className="stage live-neuron lesson-opener">
    <div className="ln-controls">
      {before}
      <p className="lo-lines">{lines.map((line, i) => <span key={i}>{line} </span>)}</p>
      {after}
    </div>
    <div className="ln-picture">{children}</div>
    <p className="visually-hidden" role="status">{spoken}</p>
  </div>;
}

const TARGET = 3;
export function lossLines(answer: number): string[] {
  const miss = snapToGrid(answer - TARGET), said = `Правильный ответ ${TARGET}, модель сказала ${num(answer)}.`;
  return miss === 0 ? [said, 'Промах 0.', 'Квадрат промаха: 0.']
    : [said, `Промах: ${num(answer)} − ${TARGET} = ${num(miss)}.`, `Квадрат промаха: ${factor(miss)}·${factor(miss)} = ${num(snapToGrid(miss * miss))}.`];
}

export function LossOpener() {
  const [answer, setAnswer] = useState(5);
  return <Opener lines={lossLines(answer)} before={<div className="ln-w2"><Range label="Ответ модели" value={answer} min={0} max={6} step={1} onChange={setAnswer} /></div>}>
    <MseSquares targets={[TARGET]} predictions={[answer]} from={0} />
  </Opener>;
}

/** p = q·q + q: q reaches p by two paths. */
export function twoPaths(q: number) {
  const square = snapToGrid(q * q);
  return { square, p: snapToGrid(square + q) };
}
export function pathLines(q: number): string[] {
  const { square, p } = twoPaths(q);
  return [`q = ${num(q)}: q·q = ${num(square)}, плюс q = ${num(q)}.`, `Итого p = ${num(p)}.`];
}

const BOX = 3.4;
/** A box with a name and a number. `at` is its place across, `edge` says which part of the box stands there. */
function Box({ at, y, edge, name, value, className }: { at: string; y: number; edge: 0 | .5 | 1; name: string; value: number; className?: string }) {
  return <svg x={at} y={em(y)} overflow="visible" className={className}>
    <rect x={em(-edge * BOX)} y="-1.55em" width={em(BOX)} height="3.1em" rx="6" />
    <text className="lo-name" x={em((.5 - edge) * BOX)} y="-.3em" textAnchor="middle">{name}</text>
    <text x={em((.5 - edge) * BOX)} y="1em" textAnchor="middle">{num(value)}</text>
  </svg>;
}

export function BackpropOpener() {
  const [q, setQ] = useState(3);
  const { square, p } = twoPaths(q), [fork, box, join] = ['25%', '43%', '64%'], [top, middle, bottom] = [1.7, 4.4, 7.1];
  return <Opener lines={pathLines(q)} before={<><p>Подвиньте q. Оба пути меняют p.</p><div className="lo-q"><Range label="q" value={q} min={2} max={4} step={.1} onChange={setQ} /></div></>}>
    <svg className="lo-graph" role="img" aria-label={`Число q = ${num(q)} идёт в p двумя путями. Верхний путь: q·q = ${num(square)}. Нижний путь: q = ${num(q)}. Сумма p = ${num(p)}.`}>
      <line x1="5%" x2={fork} y1={em(middle)} y2={em(middle)} />
      <g className="lo-first">
        <line x1={fork} x2={fork} y1={em(middle)} y2={em(top)} />
        <line x1={fork} x2={join} y1={em(top)} y2={em(top)} />
        <line x1={join} x2={join} y1={em(top)} y2={em(middle - .9)} />
        <svg x={join} y={em(middle - .9)} overflow="visible"><path d="M-5-6 0 0 5-6" /></svg>
      </g>
      <g className="lo-second">
        <line x1={fork} x2={fork} y1={em(middle)} y2={em(bottom)} />
        <line x1={fork} x2={join} y1={em(bottom)} y2={em(bottom)} />
        <line x1={join} x2={join} y1={em(bottom)} y2={em(middle + .9)} />
        <svg x={join} y={em(middle + .9)} overflow="visible"><path d="M-5 6 0 0 5 6" /></svg>
      </g>
      <g className="lo-sum">
        <line x1={join} x2="95%" y1={em(middle)} y2={em(middle)} />
        <svg x="100%" y={em(middle)} overflow="visible"><svg x={em(-BOX)} overflow="visible"><path d="M-7-5-1 0-7 5" /></svg></svg>
      </g>
      <Box at="0" y={middle} edge={0} name="q" value={q} />
      <Box at={box} y={top} edge={.5} name="q·q" value={square} className="lo-first" />
      <Box at={box} y={bottom} edge={.5} name="q" value={q} className="lo-second" />
      <svg x={join} y={em(middle)} overflow="visible"><circle r=".9em" /><text dy=".35em" textAnchor="middle">+</text></svg>
      <Box at="100%" y={middle} edge={1} name="p" value={p} className="lo-sum" />
    </svg>
  </Opener>;
}

const START = 2, RATE = .1;
/** One step down the curve L = x·x. The new number is the old one minus the printed step, so a reader can check every line. */
export function downhill(x: number) {
  const gradient = snapToGrid(2 * x), step = snapToGrid(RATE * gradient);
  return { gradient, step, next: snapToGrid(x - printed(step)) };
}
export function stepLines(x: number): string[] {
  const { gradient, step, next } = downhill(x);
  return [`Число ${num(x)}, градиент ${num(gradient)}.`, `Шаг: ${num(RATE)} · ${num(gradient)} ${equals(step)}.`, `Новое число: ${num(next)}.`];
}

// The drawing shows x from −1.2 to 2.4 and L from 0 to 5.76.
const [LOW, HIGH] = [-1.2, 2.4], PEAK = HIGH * HIGH;
const across = (x: number) => `${(x - LOW) / (HIGH - LOW) * 100}%`, up = (x: number) => `${(1 - x * x / PEAK) * 100}%`;

export function OptimizerOpener() {
  const [path, setPath] = useState([START]);
  const x = path[path.length - 1], { step, next } = downhill(x), arrived = x < .01;
  return <Opener lines={stepLines(x)} before={<p>Кривая: L = x·x. Её градиент здесь равен 2·x.</p>} after={<div className="button-row">
    <button type="button" className="primary" aria-disabled={arrived} onClick={() => { if (!arrived) setPath([...path, next]); }}>Шаг по кривой</button>
    <button type="button" onClick={() => setPath([START])}>Сначала</button>
  </div>}>
    <svg className="lo-curve" role="img" aria-label={`Кривая L = x·x. Точка стоит над числом ${num(x)}. Стрелка шага ведёт к числу ${num(next)}.`}>
      <g className="lo-axis">
        <line x1="0" x2="100%" y1="100%" y2="100%" />
        <line x1={across(0)} x2={across(0)} y1="0" y2="100%" />
        {[-1, 0, 1, 2].map(mark => <svg key={mark} x={across(mark)} y="100%" overflow="visible"><line y1="-4" y2="4" /><text dy="1.5em" textAnchor="middle">{num(mark)}</text></svg>)}
        <svg x={across(0)} y={up(2)} overflow="visible"><line x1="-4" x2="4" /><text x="-8" dy=".35em" textAnchor="end">4</text></svg>
        <text x="100%" y="100%" dy="1.5em" textAnchor="end">x</text>
        <text x={across(0)} dx="-8" dy=".7em" textAnchor="end">L</text>
      </g>
      {/* Three points give the whole arc: the control point of a parabola from a to b is ((a + b) / 2, a·b). */}
      <svg viewBox={`${LOW} 0 ${HIGH - LOW} ${PEAK}`} preserveAspectRatio="none" overflow="visible"><path vectorEffect="non-scaling-stroke" d={`M${LOW} ${PEAK - LOW * LOW}Q${(LOW + HIGH) / 2} ${PEAK - LOW * HIGH} ${HIGH} 0`} /></svg>
      {path.slice(0, -1).map((past, i) => <circle key={i} className="lo-past" cx={across(past)} cy={up(past)} r="3.5" />)}
      <line className="lo-drop" x1={across(x)} x2={across(x)} y1={up(x)} y2="100%" />
      <line className="lo-drop" x1={across(next)} x2={across(next)} y1={up(next)} y2="100%" />
      <line className="lo-step" x1={across(x)} x2={across(next)} y1="100%" y2="100%" />
      {/* On a 320 px phone a step below 0.1 is shorter than the head of the arrow. */}
      {step >= .1 && <svg x={across(next)} y="100%" overflow="visible"><path className="lo-step" d="M7-5 1 0 7 5" /></svg>}
      <circle className="lo-next" cx={across(next)} cy={up(next)} r="6" />
      <circle className="lo-now" cx={across(x)} cy={up(x)} r="7" />
    </svg>
  </Opener>;
}
