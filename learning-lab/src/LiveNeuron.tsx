import { useState } from 'react';
import { fmt, fmtPlain } from './format.ts';
import { snapToGrid } from './lessonSceneMath.ts';
import { Range } from './ui';
import { useSettled } from './useSettled.ts';
import './live-neuron.css';

const signs = (text: string) => text.replaceAll('-', '−');
const num = (value: number) => signs(fmt(value));
const plus = (value: number) => `${value > 0 ? '+' : ''}${num(value)}`;
const factor = (value: number) => value < 0 ? `(${num(value)})` : num(value);

export const neuronSum = (x1: number, x2: number, w1: number, w2: number, b: number) => snapToGrid(x1 * w1 + x2 * w2 + b);
/** Both ends of the number line. The wide scale holds every state of LiveNeuron and of the neuron lab. */
export const axisRange = (points: number[], wide = false): [number, number] => !wide && points.every(point => Math.abs(point) <= 4) ? [-4, 4] : [-15, 16];
/** Place of a value on the number line, in percent of the width of the drawing. */
export const axisX = (value: number, [min, max]: [number, number]) => (value - min) / (max - min) * 100;

// No viewBox: places are in percent, so the drawing fills its box and the text keeps its size.
const rows = ['8%', '22%', '36%', '50%'], axisY = rows[3];
const em = (value: number) => `${value}em`;

/** Three contributions end to end on a number line, their sum, and the output after the activation. */
export function NeuronFigure({ x1, x2, w1, w2, b, output, activation = 'ReLU', wide }: {
  x1: number; x2: number; w1: number; w2: number; b: number; output?: number; activation?: string; wide?: boolean;
}) {
  const parts = [snapToGrid(x1 * w1), snapToGrid(x2 * w2), b], z = neuronSum(x1, x2, w1, w2, b), out = output ?? Math.max(0, z);
  const stops = [0, parts[0], snapToGrid(parts[0] + parts[1]), z], range = axisRange(stops, wide);
  const at = (value: number) => axisX(value, range), x = (value: number) => `${at(value)}%`;
  const labels = [`${num(x1)}·${factor(w1)} = ${num(parts[0])}`, `${num(x2)}·${factor(w2)} = ${num(parts[1])}`, plus(b)];
  const answer = signs(fmtPlain(out)), gate = activation.length * .62 + 1.2, sumAt = at(z);
  return <svg className="neuron-figure" role="img" aria-label={`Три слагаемых на числовой оси: ${num(parts[0])}, ${num(parts[1])} и ${num(b)}. Сумма ${num(z)}, выход ${answer}.`}>
    {parts.map((part, i) => {
      const from = at(stops[i]), to = at(stops[i + 1]), y = rows[i];
      // Free place beside the arrow. In a drawing 250 px wide a long product may fit on neither side; then only its value is shown.
      const left = Math.min(from, to), right = 100 - Math.max(from, to), need = (labels[i].length * 6 + 8) / 2.5;
      const onRight = need <= right || right >= left;
      return <g key={i} className={`nf-${i + 1}`}>
        <line className="nf-step" x1={`${to}%`} x2={`${to}%`} y1={y} y2={rows[i + 1]} />
        {part === 0 ? <circle cx={`${to}%`} cy={y} r="3.5" /> : <>
          <line className="nf-arrow" x1={`${from}%`} x2={`${to}%`} y1={y} y2={y} strokeDasharray={part < 0 ? '5 3' : undefined} />
          <svg x={`${to}%`} y={y} overflow="visible"><path className="nf-arrow" d={part < 0 ? 'M6-5 0 0 6 5' : 'M-6-5 0 0-6 5'} /></svg>
        </>}
        <text x={`${onRight ? 100 - right : left}%`} dx={onRight ? 8 : -8} y={y} dy=".35em" textAnchor={onRight ? 'start' : 'end'}>{need <= (onRight ? right : left) ? labels[i] : plus(part)}</text>
      </g>;
    })}
    <g className="nf-axis">
      <line x1="0" x2="100%" y1={axisY} y2={axisY} />
      {[range[0], 0, range[1]].map((mark, i) => <g key={mark}>
        <svg x={x(mark)} y={axisY} overflow="visible"><line y1="-4" y2="4" /></svg>
        <text x={x(mark)} y={axisY} dy="1.4em" textAnchor={['start', 'middle', 'end'][i] as 'start'}>{num(mark)}</text>
      </g>)}
    </g>
    <circle className="nf-sum" cx={x(z)} cy={axisY} r="6" />
    <text className="nf-sum" x={sumAt < 16 ? 0 : sumAt > 84 ? '100%' : x(z)} y={axisY} dy="2.75em" textAnchor={sumAt < 16 ? 'start' : sumAt > 84 ? 'end' : 'middle'}>сумма {num(z)}</text>
    <svg x="54%" y="92%" overflow="visible">
      <text className="nf-sum" x={em(-gate - .5)} y=".35em" textAnchor="end">{num(z)} →</text>
      <rect x={em(-gate)} y="-.8em" width={em(gate)} height="1.6em" rx="4" />
      <text className="nf-sum" x={em(-gate / 2)} y=".35em" textAnchor="middle">{activation}</text>
      <text className={out === 0 ? 'nf-off' : 'nf-out'} x=".5em" y=".35em">→ выход {answer}</text>
    </svg>
  </svg>;
}

const X1 = 3, X2 = 2, BIAS = 1;

/** The working neuron of the first screen: two weights move, the inputs and the bias stay. */
export function LiveNeuron({ task, caption }: { task?: string; caption?: string }) {
  const [w1, setW1] = useState(2);
  const [w2, setW2] = useState(-1);
  const z = neuronSum(X1, X2, w1, w2, BIAS), terms = [`${X1}·${factor(w1)}`, `${X2}·${factor(w2)}`, String(BIAS)];
  const sum = ` = ${num(z)}`, answer = `→ выход ${num(Math.max(0, z))}`, note = z < 0 ? 'Сумма меньше нуля — выход 0.' : '';
  const spoken = useSettled(`${terms.join(' + ')}${sum} ${answer}. ${note}`);
  return <div className="stage live-neuron">
    <div className="ln-controls">
      {task && <p>{task}</p>}
      <p className="ln-inputs">Входы: 3 и 2. В конце прибавляем ещё 1.</p>
      <div className="ln-w1"><Range label="Вес первого входа" value={w1} min={-3} max={3} step={1} onChange={setW1} /></div>
      <div className="ln-w2"><Range label="Вес второго входа" value={w2} min={-3} max={3} step={1} onChange={setW2} /></div>
    </div>
    <div className="ln-picture">
      <NeuronFigure x1={X1} x2={X2} w1={w1} w2={w2} b={BIAS} wide />
      <p className="ln-formula">{terms.map((term, i) => <span key={i}>{i > 0 && ' + '}<b className={`nf-${i + 1}`}>{term}</b></span>)}{sum} <b className={z > 0 ? 'nf-out' : 'nf-off'}>{answer}</b></p>
      <p className="ln-note">{note}</p>
    </div>
    {caption && <p className="ln-caption">{caption}</p>}
    <p className="visually-hidden" role="status">{spoken}</p>
  </div>;
}
