import type { attentionTrace } from './transformerMath';

export type AttentionTrace = ReturnType<typeof attentionTrace>;

/** A square domain keeps lengths and angles comparable on both real axes. */
export function attentionGeometryDomain(points: number[][]) {
  const low = Math.min(0, ...points.flat());
  const high = Math.max(0, ...points.flat());
  const padding = Math.max(1, high - low) * .18;
  return { min: low - padding, max: high + padding };
}

const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Places the name of each marker beside it, on the side where the nearest other marker or name is farthest away.
 * `taken` holds the centres of names that are already on the plot. All values are in units of the SVG.
 */
export function markerNames(markers: number[][], taken: number[][] = []) {
  const names: number[][] = [];
  markers.forEach(([x, y], i) => {
    const others = markers.filter((_, j) => j !== i);
    // Another name may stand a little closer than another marker: a name beside a foreign marker reads as its name.
    const free = (place: number[]) => Math.min(...others.map(other => distance(place, other)), ...[...taken, ...names].map(name => 1.2 * distance(place, name)));
    const around = Array.from({ length: 16 }, (_, side) => [x + 17 * Math.cos(side * Math.PI / 8), y + 17 * Math.sin(side * Math.PI / 8)]);
    names.push(around.reduce((best, place) => free(place) > free(best) ? place : best));
  });
  return names;
}

export function attentionContributions(values: number[][], weights: number[]) {
  return values.map((value, j) => value.map(coordinate => weights[j] * coordinate));
}

export function selfAttentionChallenge(trace: AttentionTrace, query: number, causal: boolean) {
  if (query !== 0) return { passed: false, message: 'Выберите запрос позиции 0: «кот». Цель относится именно к первой позиции.' };
  if (!causal) return { passed: false, message: 'Включите Causal. Низкая температура может почти обнулить доли, но не запрещает будущие связи.' };
  const onlySelf = Number.isFinite(trace.scores[0][0]) && trace.scores[0].slice(1).every(score => score === -Infinity);
  const exactWeights = trace.weights[0][0] === 1 && trace.weights[0].slice(1).every(weight => weight === 0);
  const sameOutput = trace.output[0].every((value, d) => value === trace.v[0][d]);
  return onlySelf && exactWeights && sameOutput
    ? { passed: true, message: 'Готово: маска разрешает только ключ 0, доли равны [1; 0; 0], а выход точно равен V₀. Причина — запрет будущих связей, а не величина score.' }
    : { passed: false, message: 'Пока выход не подтверждает цель: нужны разрешённый ключ 0, запрещённые ключи 1 и 2, доли [1; 0; 0] и выход V₀.' };
}
