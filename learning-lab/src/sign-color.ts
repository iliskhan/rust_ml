export const signLegend = 'Зелёное — больше нуля, коричневое — меньше, белое — ноль.';

/** Cell background: the hue shows the sign, the strength shows |value| up to `scale`. */
export function signColor(value: number, scale: number) {
  if (value === 0 || !Number.isFinite(value)) return undefined;
  return `rgba(${value > 0 ? '39, 105, 78' : '183, 93, 36'}, ${0.28 * Math.min(1, Math.abs(value) / scale)})`;
}

/** The largest finite |value| of a matrix, at least 1, so that tiny numbers stay pale. */
export const signScale = (values: number[][]) => Math.max(1, ...values.flat().filter(Number.isFinite).map(Math.abs));
