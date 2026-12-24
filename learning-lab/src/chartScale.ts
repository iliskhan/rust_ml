// Pure geometry of the shared charts. No React here, so node tests can import it.
import { fmt } from './format.ts';

export type ChartPoint = { x: number; y: number };
export type AxisTick = { value: number; text: string };

/** Drawing range with 8% of air. The air never crosses zero, so losses, steps and probabilities get no negative part. */
export function autoDomain(values: readonly number[]): [number, number] {
  let low = Infinity, high = -Infinity;
  for (const value of values) if (Number.isFinite(value)) { low = Math.min(low, value); high = Math.max(high, value); }
  if (low > high || (low === 0 && high === 0)) return [0, 1];
  const size = Math.max(Math.abs(low), Math.abs(high));
  // A difference in the last digits of a float is a constant, not a curve.
  const padding = (high - low > size * 1e-9 ? high - low : size) * .08;
  return [low >= 0 ? Math.max(0, low - padding) : low - padding, high <= 0 ? Math.min(0, high + padding) : high + padding];
}

/** Ticks on steps 1, 2 or 5·10^k inside [low, high]. The texts have enough digits to stay distinct. */
export function axisTicks(low: number, high: number, integer = false): AxisTick[] {
  if (!(high > low) || !Number.isFinite(high - low)) return [{ value: low, text: fmt(low) }];
  const raw = (high - low) / 5, power = 10 ** Math.floor(Math.log10(raw)), error = raw / power;
  const unit = error >= Math.sqrt(50) ? 10 : error >= Math.sqrt(10) ? 5 : error >= Math.SQRT2 ? 2 : 1;
  const step = Math.max(unit * power, integer ? 1 : 0), stepPower = Math.floor(Math.log10(step) + 1e-9);
  const first = Math.ceil(low / step - 1e-9), last = Math.floor(high / step + 1e-9);
  const exponent = stepPower < -4 || Math.max(Math.abs(low), Math.abs(high)) >= 1e6, digits = Math.max(0, -stepPower);
  const plain = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: exponent ? 0 : digits, maximumFractionDigits: exponent ? 0 : digits });
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => {
    const value = (first + i) * step || 0;
    const text = value === 0 ? '0' : exponent
      ? value.toExponential(Math.max(0, Math.floor(Math.log10(Math.abs(value)) + 1e-9) - stepPower)).replace('.', ',')
      : plain.format(value);
    return { value, text };
  });
}

/** Every n-th tick, counted from zero, so that labels of `size` pixels do not overlap. */
export function fitTicks(ticks: AxisTick[], pixelsPerUnit: number, size: number): AxisTick[] {
  if (ticks.length < 2) return ticks;
  const step = ticks[1].value - ticks[0].value, every = Math.ceil(size / (step * pixelsPerUnit));
  if (!(every > 1)) return ticks;
  const kept = ticks.filter(tick => Math.round(tick.value / step) % every === 0);
  return kept.length ? kept : ticks.slice(0, 1);
}

const lineDashes = [undefined, '2 4', '12 4 2 4', '16 5', '5 2'], markedDashes = ['6 4', '10 3 2 3 2 3'];
/** Line patterns, so that lines differ without colour. The first series marked `dashed` gets '6 4'; a one-point series has no line. */
export function seriesDashes(series: readonly { points: readonly unknown[]; dashed?: boolean }[]): (string | undefined)[] {
  let line = 0, marked = 0;
  return series.map(item => item.points.length === 1 ? undefined
    : item.dashed ? markedDashes[marked++ % markedDashes.length] : lineDashes[line++ % lineDashes.length]);
}

/** SVG path of a polyline. A point with a non-finite coordinate leaves a gap instead of a false straight segment. */
export function linePath(points: readonly { x: number; y: number }[], sx: (value: number) => number, sy: (value: number) => number): string {
  let command = 'M', path = '';
  for (const { x, y } of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) { command = 'M'; continue; }
    path += `${path && ' '}${command}${sx(x)},${sy(y)}`;
    command = 'L';
  }
  return path;
}
