// Number and word forms for visible text. No React here, so node tests can import it.
const formats = new Map<number, Intl.NumberFormat>();
const twoSignificant = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 2 });

/** ru-RU text of a number. A non-zero value is never shown as 0. */
export function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return value === Infinity ? '∞' : value === -Infinity ? '−∞' : 'не определено';
  const size = Math.abs(value);
  if (value !== 0 && (size < .001 || (size >= 1e6 && !Number.isSafeInteger(value)))) return value.toExponential(2).replace('.', ',');
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return value === 0 ? '0' : twoSignificant.format(value);
  let format = formats.get(digits);
  if (!format) formats.set(digits, format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }));
  return format.format(rounded);
}

/** Probability from 0 to 1 as a percentage. Only an exact 0 is shown as 0%. */
export const percent = (probability: number): string => probability > 0 && probability < .0005 ? '<0,1%' : `${fmt(probability * 100, 1)}%`;

const pluralRules = new Intl.PluralRules('ru');
/** Only the noun: plural(2, 'точка', 'точки', 'точек') is 'точки'. Fractions take the second form: 1,5 точки. */
export function plural(n: number, one: string, few: string, many: string): string {
  const rule = pluralRules.select(Math.abs(n));
  return rule === 'one' ? one : rule === 'many' ? many : few;
}

export const fmtVector = (values: readonly number[], digits = 5): string => `[${values.map(value => fmt(value, digits)).join('; ')}]`;

/** Text of a live region: it stays the same while training runs, so a screen reader is not flooded. */
export const trainingStatus = (remaining: number, done: string): string => remaining > 0 ? 'Обучение идёт.' : done;
