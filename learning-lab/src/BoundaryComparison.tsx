import { useId, useMemo, useState } from 'react';
import { boundaryBatchProgress, boundaryInputSize, boundaryL2, boundaryMetrics, boundaryPredictor, makeBoundaryDataset } from './boundaryNetworkMath';
import { boundaryComparisonDifferences, boundaryTrainingSettings, type BoundarySlots, type SavedBoundaryRun } from './boundaryExperiment';
import { seriesDashes } from './chartScale';
import { probabilityGrid } from './decisionBoundaryMath';
import { Chart, TableScroll, fmt } from './ui';

const kindNames = { moons: 'Полумесяцы', circles: 'Круги', spiral: 'Спираль' };
const runNames = ['A', 'B'] as const;
const colors = { A: 'var(--class-0)', B: 'var(--c-pink)' };
// Keys are the patterns that seriesDashes gives to series without `dashed`.
const lineNames: Record<string, string> = { solid: 'сплошная линия', '2 4': 'линия из точек', '12 4 2 4': 'штрих с точкой', '16 5': 'длинный штрих' };

function ComparisonMap({ name, run }: { name: string; run: SavedBoundaryRun }) {
  const id = useId(), segments = 24;
  const grid = useMemo(() => {
    const predict = boundaryPredictor(run.optimizer.params, run.settings.config);
    return probabilityGrid((x, y) => predict([x, y]), run.threshold, segments);
  }, [run]);
  const x = (value: number) => 30 + value * 210, y = (value: number) => 228 - value * 210;
  return <figure className="boundary-comparison-map"><figcaption>{name} · шаг {run.optimizer.step} · τ = {fmt(run.threshold, 2)}</figcaption>
    <svg viewBox="0 0 260 275" role="img" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
      <title id={`${id}-title`}>Граница сохранённого опыта {name}</title>
      <desc id={`${id}-description`}>Одинаковые оси x₁ и x₂ от 0 до 1. Синий фон — решение 0, зелёный — 1. Коричневая линия — p равно порогу. Карта рассчитана по весам опыта {name}, сетка 24 на 24.</desc>
      <defs><clipPath id={`${id}-clip`}><rect x="30" y="18" width="210" height="210" /></clipPath></defs>
      <g clipPath={`url(#${id}-clip)`}>{grid.rows.flatMap((row, i) => row.map(([a, b, p], j) => <rect key={`${i}-${j}`} x={x(a - .5 / segments)} y={y(b + .5 / segments)} width={210 / segments + .3} height={210 / segments + .3} fill={p >= run.threshold ? 'var(--region-1)' : 'var(--region-0)'} />))}
        <path className="boundary-contour" d={grid.boundary.map(([a, b]) => `M${x(a[0])},${y(a[1])}L${x(b[0])},${y(b[1])}`).join(' ')} />
      </g>
      <rect className="boundary-map-frame" x="30" y="18" width="210" height="210" />
      {[0, .5, 1].map(value => <g key={value}><text x={x(value)} y="245" textAnchor="middle">{fmt(value, 1)}</text><text x="24" y={y(value) + 4} textAnchor="end">{fmt(value, 1)}</text></g>)}
      <text x="30" y="12">Вход x₂</text><text x="135" y="266" textAnchor="middle">Вход x₁</text>
    </svg>
  </figure>;
}

export function BoundaryComparison({ slots }: { slots: BoundarySlots }) {
  const [axis, setAxis] = useState<'step' | 'examples'>('examples');
  const saved = useMemo(() => runNames.flatMap(name => {
    const run = slots[name];
    if (!run) return [];
    const data = makeBoundaryDataset(run.settings.kind, run.settings.seed, run.settings.data);
    const training = boundaryTrainingSettings(run.settings);
    return [{ name, run, training, trainSize: data.train.length, budget: boundaryBatchProgress(run.optimizer.step, training.batchSize, data.train.length), penalty: boundaryL2(run.optimizer.params, run.settings.config, training.lambda).loss, train: boundaryMetrics(run.optimizer.params, run.settings.config, data.train, run.threshold),
      validation: boundaryMetrics(run.optimizer.params, run.settings.config, data.validation, run.threshold) }];
  }), [slots]);
  if (!saved.length) return <p className="note">Сохраните текущий опыт в A, измените настройку и обучите второй опыт, затем сохраните его в B. Слоты останутся неизменными при дальнейшем обучении и сбросе.</p>;
  const differences = slots.A && slots.B ? boundaryComparisonDifferences(slots.A, slots.B) : [];
  const rows: Array<[string, (entry: typeof saved[number]) => string]> = [
    ['Данные · seed', ({ run }) => `${kindNames[run.settings.kind]} · ${run.settings.seed}`],
    ['Seed начальных весов / порядка batch', ({ training }) => `${training.initSeed} / ${training.batchSeed}`],
    ['Обучающих точек / ошибки меток', ({ run, trainSize }) => `${trainSize} / ${fmt(100 * (run.settings.data?.labelNoise ?? 0), 1)}%`],
    ['Входные признаки', ({ run }) => run.settings.config.features === 'radial' ? 'u, v, u²+v²' : 'u, v'],
    ['Сеть', ({ run }) => [boundaryInputSize(run.settings.config), ...run.settings.config.layers.map(layer => layer.width), 1].join(' → ')],
    ['Активации скрытых слоёв', ({ run }) => run.settings.config.layers.map(layer => layer.activation).join(' / ') || 'Нет скрытых слоёв'],
    ['Оптимизатор · η', ({ run }) => `${run.settings.method} · ${fmt(run.settings.lr, 3)}`],
    ['Batch size / L2 λ', ({ training }) => `${training.batchSize} / ${fmt(training.lambda, 3)}`],
    ['Обновления весов', ({ run }) => String(run.optimizer.step)],
    ['Обработано train-примеров', ({ budget }) => String(budget.examples)],
    ['Эквивалентных эпох', ({ budget }) => fmt(budget.epochs, 3)], ['Порог τ', ({ run }) => fmt(run.threshold, 2)],
    ['BCE · train', ({ train }) => fmt(train.loss, 6)], ['BCE · validation', ({ validation }) => fmt(validation.loss, 6)],
    ['L2 · только веса', ({ penalty }) => fmt(penalty, 6)], ['Objective · все train + L2', ({ train, penalty }) => fmt(train.loss + penalty, 6)],
    ['Верно · train', ({ train }) => `${train.correct} / ${train.total} · ${fmt(train.accuracy * 100, 1)}%`],
    ['Верно · validation', ({ validation }) => `${validation.correct} / ${validation.total} · ${fmt(validation.accuracy * 100, 1)}%`],
  ];
  const series = saved.flatMap(({ name, run, training, trainSize }) => (['train', 'validation'] as const).map(split => ({ name: `${name} · ${split}`, color: colors[name],
    points: run.history.map(point => ({ x: axis === 'step' ? point.step : boundaryBatchProgress(point.step, training.batchSize, trainSize).examples, y: point[split] })) })));
  const dashes = seriesDashes(series);
  return <div className="boundary-comparison">
    {slots.A && slots.B && <p className="note boundary-comparison-warning">{differences.length ? `Условия различаются: ${differences.join('; ')}. Для изучения одной настройки оставьте остальные условия одинаковыми; учитывайте бюджет примеров.` : 'Настройки, бюджет примеров, число обновлений и порог совпадают.'}</p>}
    <p className="note">Seed данных, весов и порядка пакетов независимы. Одинаковый seed весов воспроизводит старт выбранной архитектуры; разные архитектуры и признаки не имеют одинаковых весов. Равные обновления при разных batch не равны бюджету примеров. Эпоха — один проход по своей train-выборке; при разных размерах train равные эпохи тоже означают разное число примеров. Это не равное время вычислений.</p>
    <TableScroll label="Сравнение A/B" className="boundary-comparison-table"><table><caption>Сохранённые опыты · метрики пересчитаны по их весам</caption><thead><tr><th scope="col">Условие / результат</th>{saved.map(({ name }) => <th scope="col" key={name}>Опыт {name}</th>)}</tr></thead><tbody>{rows.map(([label, display]) => <tr key={label}><th scope="row">{label}</th>{saved.map(entry => <td key={entry.name}>{display(entry)}</td>)}</tr>)}</tbody></table></TableScroll>
    <div className="boundary-comparison-maps">{saved.map(({ name, run }) => <ComparisonMap key={name} name={name} run={run} />)}</div>
    <p className="note">Оси обеих карт одинаковы: [0, 1] × [0, 1]. Фон: синий — решение 0, зелёный — 1; коричневая линия — p = τ. Используется порог каждого опыта; карты приближённые.</p>
    <label>Бюджет на оси графика<select value={axis} onChange={event => setAxis(event.target.value as typeof axis)}><option value="examples">Обработанные train-примеры</option><option value="step">Обновления весов</option></select></label>
    <Chart series={series}
      xLabel={axis === 'step' ? 'Обновления весов' : 'Обработанные train-примеры'} yLabel="Средняя потеря BCE" xDomain={[0, Math.max(1, ...saved.map(({ run, budget }) => axis === 'step' ? run.optimizer.step : budget.examples))]}
      yDomain={[0, Math.max(.1, ...saved.flatMap(({ run }) => run.history.flatMap(point => [point.train, point.validation]))) * 1.1]} />
    <p className="note">Рисунок линий: {series.map((item, i) => `${item.name} — ${item.points.length === 1 ? 'одна точка' : lineNames[dashes[i] ?? 'solid']}`).join('; ')}.</p>
    <p className="note">Кривые используют сохранённые точки истории. Validation не участвует в градиенте; выбор лучшей настройки по ней не заменяет независимую итоговую проверку.</p>
  </div>;
}
