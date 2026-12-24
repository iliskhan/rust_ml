import { normalizationTrace, projectTokens, temperatureSoftmax } from './transformerMath.ts';
import type { HeadParameters } from './transformerHeadMath.ts';
import type { Vec3 } from './scene3dMath.ts';

export function normalizationGeometry(base: Vec3, shift: number, scale: number, epsilon: number) {
  if (![...base, shift, scale, epsilon].every(Number.isFinite)) throw new RangeError('Нужны конечные координаты и настройки');
  const input = base.map(value => scale * value + shift);
  const layer = normalizationTrace(input, 'layer', epsilon), rms = normalizationTrace(input, 'rms', epsilon);
  return { input, centered: input.map(value => value - layer.mean), layer, rms };
}

export function headGeometryProbe(hidden: number[], parameters: HeadParameters) {
  if (hidden.length !== 2 || parameters.weights.length !== 2 || parameters.bias.length !== parameters.weights[0].length || !parameters.bias.every(Number.isFinite)) {
    throw new RangeError('Геометрия головы: два признака, совместимые W и b');
  }
  const logits = projectTokens([hidden], parameters.weights)[0].map((value, j) => value + parameters.bias[j]);
  if (!logits.every(Number.isFinite)) throw new RangeError('Переполнение logits');
  return { logits, probabilities: temperatureSoftmax(logits), winner: logits.indexOf(Math.max(...logits)) };
}

/** Winner in the centre of each of 20×20 cells on [−range; range]², and one label place per token that owns at least 6 cells. */
export function headWinnerMap(parameters: HeadParameters, range: number) {
  const cells = Array.from({ length: 400 }, (_, index) => {
    const column = Math.floor(index / 20), row = index % 20;
    const hidden = [column, row].map(cell => -range + (cell + .5) * 2 * range / 20);
    return { column, row, hidden, winner: headGeometryProbe(hidden, parameters).winner };
  });
  const labels = parameters.bias.flatMap((_, token) => {
    const own = cells.filter(cell => cell.winner === token);
    // A region where one affine function is the largest is convex, so the mean of its cells lies inside it.
    return own.length < 6 ? [] : [{ token, hidden: [0, 1].map(d => own.reduce((sum, cell) => sum + cell.hidden[d], 0) / own.length) }];
  });
  return { cells, labels };
}

/** Cell sides of the winner map where the right or the upper neighbour has another winner. */
export function headWinnerBorders(cells: ReturnType<typeof headWinnerMap>['cells']) {
  return cells.flatMap(({ column, row, winner }, index) => [
    ...(column < 19 && cells[index + 20].winner !== winner ? [{ column, row, side: 'right' as const }] : []),
    ...(row < 19 && cells[index + 1].winner !== winner ? [{ column, row, side: 'top' as const }] : []),
  ]);
}

/** A deliberately scalar stack; local identity and branch gradients add before the next backward step. */
export function residualGradientTrace(input: number, weight: number, depth: number, residual: boolean) {
  if (![input, weight].every(Number.isFinite) || !Number.isInteger(depth) || depth < 1 || depth > 12) throw new RangeError('Нужны конечные h, a и глубина 1…12');
  let hidden = input;
  const layers = Array.from({ length: depth }, (_, index) => {
    const before = hidden, branch = weight * Math.tanh(before);
    const branchDerivative = weight * (1 - Math.tanh(before) ** 2);
    hidden = (residual ? before : 0) + branch;
    return { index, before, branch, after: hidden, branchDerivative, localDerivative: (residual ? 1 : 0) + branchDerivative };
  });
  let gradient = 1;
  const backward = [...layers].reverse().map(layer => {
    const incoming = gradient, identity = residual ? incoming : 0, branch = incoming * layer.branchDerivative;
    gradient = identity + branch;
    return { ...layer, incoming, identity, branchGradient: branch, outgoing: gradient };
  });
  return { layers, backward, output: hidden, gradient };
}
