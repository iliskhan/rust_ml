import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { answerFeedback } from './animationInteraction.ts';
import { autoDomain, axisTicks, fitTicks, linePath, seriesDashes, type ChartPoint } from './chartScale.ts';
import { exact, fmt, outOfRange, plural } from './format.ts';
import { optionOrder } from './optionOrder.ts';
import './range-control.css';
import './chart-data.css';

export { exact, fmt, fmtPlain, fmtVector, percent, plural, trainingStatus } from './format.ts';

/** `slider={false}` leaves only the number field: a range such as all 32-bit seeds has more values than a slider has pixels. `tone` is the data colour --d1…--d4 of the quantity. */
export function Range({ label, value, min, max, step = 0.1, slider = true, tone, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; slider?: boolean; tone?: 1 | 2 | 3 | 4; onChange: (n: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const pressed = useRef('');
  const [low, high] = [min, max].map(end => fmt(end, 4).replaceAll('-', '−'));
  useEffect(() => {
    setDraft(null);
    setInvalid(false);
  }, [value, min, max, step]);
  function commit(input: HTMLInputElement) {
    if (draft === null) return;
    const next = input.valueAsNumber;
    if (!input.validity.valid || !Number.isFinite(next)) { setInvalid(true); return; }
    setDraft(null);
    setInvalid(false);
    if (next !== value) onChange(next);
  }
  return <div className={tone ? 'range-control range-control-toned' : 'range-control'} style={tone && { '--tone': `var(--d${tone})` } as CSSProperties}>
    <span className="range-control-heading">
      <label htmlFor={id}>{label}</label>
      {/* A computed value can have 16 digits. The field shows six decimals; the model keeps them all, because only a draft is committed. */}
      <input type="number" id={slider ? undefined : id} aria-label={slider ? `${label} (точное значение)` : undefined} value={draft ?? String(Number(value.toFixed(6)))}
        min={min} max={max} step={step} required aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        title="Точное значение: Enter — применить, Esc — отменить"
        onChange={e => { setDraft(e.target.value); setInvalid(false); }}
        onBlur={e => commit(e.currentTarget)}
        // The arrow keys and the spinner give a complete number, so it is applied on release. A click that only places the caret changes nothing.
        onPointerDown={e => { pressed.current = e.currentTarget.value; }}
        onPointerUp={e => { if (e.currentTarget.value !== pressed.current) commit(e.currentTarget); }}
        onKeyUp={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') commit(e.currentTarget); }}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); commit(e.currentTarget); }
          if (e.key === 'Escape' && (draft !== null || invalid)) { e.preventDefault(); e.stopPropagation(); setDraft(null); setInvalid(false); }
        }} />
    </span>
    {slider && <div className="range-control-track">
      <small aria-hidden="true">{low}</small>
      <input id={id} type="range" value={value} min={min} max={max} step={step} onChange={e => {
        setDraft(null);
        setInvalid(false);
        onChange(Number(e.target.value));
      }} />
      <small aria-hidden="true">{high}</small>
    </div>}
    {invalid && <p id={`${id}-error`} className="range-control-error" role="alert">Нужно число от {low} до {high} с шагом {fmt(step, 4)}.<span className="keyboard-hint"> Esc — отменить.</span></p>}
  </div>;
}

/** Number field of a matrix cell. An unfinished text such as «-» stays in the field and does not reach the model. */
export function NumberCell({ label, value, min, max, step, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input type="number" aria-label={label} value={draft ?? String(value)} min={min} max={max} step={step}
    aria-invalid={(draft !== null && outOfRange(draft, min, max)) || undefined} title={`Допустимо от ${fmt(min)} до ${fmt(max)}`}
    onChange={event => {
      const next = event.target.valueAsNumber;
      setDraft(event.target.value);
      if (next >= min && next <= max) onChange(next);
    }}
    onBlur={() => setDraft(null)}
    onKeyDown={event => { if (event.key === 'Escape' && draft !== null) { event.preventDefault(); event.stopPropagation(); setDraft(null); } }} />;
}

/** Scroll container of a wide table. It is a Tab stop and a named region only while its content really overflows. */
export function TableScroll({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const container = ref.current;
    if (!container) return;
    const measure = () => setOverflows(container.scrollWidth > container.clientWidth || container.scrollHeight > container.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    for (const child of container.children) observer.observe(child);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={className ? `table-scroll ${className}` : 'table-scroll'} {...(overflows ? { role: 'region', tabIndex: 0, 'aria-label': `${label}. Прокручиваемая таблица` } : {})}>{children}</div>;
}

export type Series = { name: string; points: ChartPoint[]; color?: string; dashed?: boolean };
const colors = ['var(--c-green)', 'var(--c-orange)', 'var(--c-violet)', 'var(--c-blue)'];
const chartValue = (value: number) => Number.isNaN(value) ? 'Не определено (NaN)' : value === Infinity ? 'Плюс бесконечность' : value === -Infinity ? 'Минус бесконечность' : exact(value);
/** `emptyText` stands in place of the whole chart while no series has a second point. */
export function Chart({ series, xLabel, yLabel, xDomain, yDomain, emptyText, children }: {
  series: Series[]; xLabel: string; yLabel: string; xDomain?: [number, number]; yDomain?: [number, number]; emptyText?: string; children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const xMeasure = useRef<SVGGElement>(null), yMeasure = useRef<SVGGElement>(null);
  const [width, setWidth] = useState(480);
  const [textSize, setTextSize] = useState({ x: 40, y: 40, height: 14 });
  const [dataOpen, setDataOpen] = useState(false);
  const id = useId().replace(/:/g, '');
  const empty = !!emptyText && series.every(s => s.points.length <= 1);
  const points = series.flatMap(s => s.points).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
  const [xmin, xmax] = xDomain ?? autoDomain(points.map(p => p.x));
  const [ymin, ymax] = yDomain ?? autoDomain(points.map(p => p.y));
  const xTicks = axisTicks(xmin, xmax, points.length > 0 && points.every(p => Number.isInteger(p.x)));
  const yTicks = axisTicks(ymin, ymax, points.length > 0 && points.every(p => Number.isInteger(p.y)));
  const dashes = seriesDashes(series);
  useLayoutEffect(() => {
    const container = ref.current, xText = xMeasure.current, yText = yMeasure.current;
    if (!container || !xText || !yText) return;
    function measure() {
      const actualWidth = container!.getBoundingClientRect().width;
      if (actualWidth <= 0) return;
      const xBox = xText!.getBBox(), yBox = yText!.getBBox();
      setWidth(actualWidth);
      const next = { x: xBox.width, y: yBox.width, height: Math.max(xBox.height, yBox.height) };
      setTextSize(previous => previous.x === next.x && previous.y === next.y && previous.height === next.height ? previous : next);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(xText);
    observer.observe(yText);
    return () => observer.disconnect();
  }, [xmin, xmax, ymin, ymax, empty]);
  if (empty) return <div className="chart" ref={ref}><p className="chart-empty">{emptyText}</p></div>;
  const left = textSize.y + 12, right = Math.max(left + 1, width - 8), top = textSize.height / 2 + 4, bottom = top + 208;
  const plotWidth = right - left;
  const x = (v: number) => left + (v - xmin) / (xmax - xmin || 1) * (right - left);
  const y = (v: number) => bottom - (v - ymin) / (ymax - ymin || 1) * (bottom - top);
  const name = `По вертикали: ${yLabel}; по горизонтали: ${xLabel}`;
  const pointCount = (count: number) => `${count} ${plural(count, 'точка', 'точки', 'точек')}`;
  return <div className="chart" ref={ref}>
    <div className="chart-axis-label">{yLabel}</div>
    <svg viewBox={`0 0 ${width} ${bottom + textSize.height + 16}`} role="img" aria-label={name}>
      <title>{name}</title>
      <desc>{series.map(s => `${s.name}: ${pointCount(s.points.length)}`).join('; ')}. Все исходные точки доступны в разделе «Данные графика» под изображением.</desc>
      <g visibility="hidden" aria-hidden="true"><g ref={xMeasure}>{xTicks.map((t, i) => <text key={i}>{t.text}</text>)}</g><g ref={yMeasure}>{yTicks.map((t, i) => <text key={i}>{t.text}</text>)}</g></g>
      <defs><clipPath id={id}>{/* 4 px of air: a point or line exactly on the edge stays whole. */}<rect x={left - 4} y={top - 4} width={plotWidth + 8} height={bottom - top + 8} /></clipPath></defs>
      {fitTicks(yTicks, (bottom - top) / (ymax - ymin), textSize.height * 1.2).map(t => <g key={t.value}>
        <line x1={left} x2={right} y1={y(t.value)} y2={y(t.value)} className="grid-line" />
        <text x={left - 8} y={y(t.value)} dominantBaseline="middle" textAnchor="end">{t.text}</text>
      </g>)}
      {fitTicks(xTicks, plotWidth / (xmax - xmin), textSize.x * 1.5 + 8).map(t => <g key={t.value}>
        <line x1={x(t.value)} x2={x(t.value)} y1={bottom} y2={bottom + 4} className="axis-line" />
        <text x={Math.max(textSize.x / 2, Math.min(width - textSize.x / 2, x(t.value)))} y={bottom + 8} dominantBaseline="hanging" textAnchor="middle">{t.text}</text>
      </g>)}
      <line x1={left} x2={right} y1={bottom} y2={bottom} className="axis-line" />
      <line x1={left} x2={left} y1={top} y2={bottom} className="axis-line" />
      <g clipPath={`url(#${id})`}>{children}{series.map((s, i) => {
        const finite = s.points.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
        return <g key={s.name} fill="none" stroke={s.color ?? colors[i % colors.length]}>
          <path d={linePath(s.points, x, y)} strokeWidth="2.5" strokeDasharray={dashes[i]} />
          {finite.length <= 6 && finite.map((p, j) => <circle key={j} cx={x(p.x)} cy={y(p.y)} r="4" fill={s.color ?? colors[i % colors.length]} />)}
        </g>;
      })}</g>
    </svg>
    <div className="chart-axis-label chart-axis-label-x">{xLabel}</div>
    {series.length > 1 && <div className="chart-legend">{series.map((s, i) => <span key={s.name}><svg viewBox="0 0 28 10" width="28" height="10" aria-hidden="true">{s.points.length === 1
      ? <circle cx="14" cy="5" r="4" fill={s.color ?? colors[i % colors.length]} />
      : <line x1="0" x2="28" y1="5" y2="5" stroke={s.color ?? colors[i % colors.length]} strokeWidth="2.5" strokeDasharray={dashes[i]} />}</svg>{s.name}{s.dashed && s.points.length !== 1 && ' · пунктир'}</span>)}</div>}
    <details className="chart-data" onToggle={event => setDataOpen(event.currentTarget.open)}>
      <summary>Данные графика · {pointCount(series.reduce((count, item) => count + item.points.length, 0))}</summary>
      {dataOpen && <>
        <p>Все исходные точки без дополнительного округления. Нечисловые и бесконечные координаты указаны в таблице, но не рисуются на графике.</p>
        <TableScroll label={`Данные графика. ${name}`} className="chart-data-scroll">
          <table>
            <caption>{name}</caption>
            <thead><tr><th scope="col">Серия и точка</th><th scope="col">{xLabel}</th><th scope="col">{yLabel}</th></tr></thead>
            <tbody>{series.flatMap((item, seriesIndex) => item.points.length ? item.points.map((point, pointIndex) => <tr key={`${seriesIndex}-${pointIndex}`}>
              <th scope="row">{item.name} · {pointIndex + 1}</th><td>{chartValue(point.x)}</td><td>{chartValue(point.y)}</td>
            </tr>) : [<tr key={`${seriesIndex}-empty`}><th scope="row">{item.name}</th><td colSpan={2}>Нет точек</td></tr>])}</tbody>
          </table>
        </TableScroll>
      </>}
    </details>
  </div>;
}

export function Exercise({ question, options, correct, explanation, eyebrow = 'Проверьте себя' }: { question: string; options: string[]; correct: number; explanation: string; eyebrow?: string }) {
  const [answer, setAnswer] = useState<number | null>(null);
  return <section className="exercise" aria-label="Небольшое упражнение">
    <span className="eyebrow">{eyebrow}</span>
    <h3>{question}</h3>
    <div className="button-row">{optionOrder(options).map(i => <button key={options[i]} aria-pressed={answer === i} onClick={() => setAnswer(i)}>{options[i]}</button>)}</div>
    <div role="status">{answer !== null && <p className={answer === correct ? 'feedback-correct' : 'feedback-retry'}>{answerFeedback({ options, correct, explanation }, answer)}</p>}</div>
  </section>;
}
