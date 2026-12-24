/**
 * Original indices of the options in display order. The rotation depends only on the option texts,
 * so it is stable between renders and visits. State, aria-pressed and `correct` keep the original index.
 */
export function optionOrder(options: readonly string[]): number[] {
  let hash = 7;
  for (const symbol of options.join('|')) hash = (Math.imul(hash, 31) + symbol.codePointAt(0)!) >>> 0;
  return options.map((_, i) => (i + hash % options.length) % options.length);
}
