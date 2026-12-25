// Number and word forms for visible text. No React here, so node tests can import it.
const formats = new Map<number, Intl.NumberFormat>();
const twoSignificant = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 2 });

/** ru-RU text of a number. A non-zero value is never shown as 0. */
export function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return value === Infinity ? '∞' : value === -Infinity ? '−∞' : 'не определено';
  const size = Math.abs(value);
  // With six or more decimals a plain number keeps three significant digits down to 0.0001.
  if (value !== 0 && (size < (digits < 6 ? .001 : .0001) || (size >= 1e6 && !Number.isSafeInteger(value)))) return value.toExponential(2).replace('.', ',');
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return value === 0 ? '0' : twoSignificant.format(value);
  let format = formats.get(digits);
  if (!format) formats.set(digits, format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }));
  return format.format(rounded);
}

/** fmt for a lesson whose readers do not know 8,00e-4: a small number stays a plain decimal, 0,0008. Below 0,000000001 nobody counts the zeros. */
export function fmtPlain(value: number, digits = 3): string {
  const text = fmt(value, digits);
  return !text.includes('e-') ? text : Math.abs(value) < 1e-9 ? '≈0' : twoSignificant.format(value);
}

/** Every digit of a stored number, with the Russian decimal comma. */
export const exact = (value: number): string => Object.is(value, -0) ? '-0' : String(value).replace('.', ',');

/** Probability from 0 to 1 as a percentage. Only an exact 0 and an exact 1 are shown as 0% and 100%. */
export function percent(probability: number): string {
  if (!Number.isFinite(probability)) return fmt(probability);
  if (probability > 0 && probability < .0005) return '<0,1%';
  const text = fmt(probability * 100, 1);
  return probability < 1 && text === '100' ? '>99,9%' : `${text}%`;
}

/** True for a typed number outside the range. A number field reports an unfinished text such as «-» as an empty string. */
export const outOfRange = (text: string, min: number, max: number): boolean => text !== '' && !(Number(text) >= min && Number(text) <= max);

const pluralRules = new Intl.PluralRules('ru');
/** Only the noun: plural(2, 'точка', 'точки', 'точек') is 'точки'. Fractions take the second form: 1,5 точки. */
export function plural(n: number, one: string, few: string, many: string): string {
  const rule = pluralRules.select(Math.abs(n));
  return rule === 'one' ? one : rule === 'many' ? many : few;
}

export const fmtVector = (values: readonly number[], digits = 5): string => `[${values.map(value => fmt(value, digits)).join('; ')}]`;

/** Text of a live region: it stays the same while training runs, so a screen reader is not flooded. */
export const trainingStatus = (remaining: number, done: string): string => remaining > 0 ? 'Обучение идёт.' : done;
