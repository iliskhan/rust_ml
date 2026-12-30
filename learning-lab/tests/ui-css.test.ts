import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const src = new URL('../src/', import.meta.url);
const files = readdirSync(src, { recursive: true }).map(name => String(name).replaceAll('\\', '/'));
const read = (name: string) => readFileSync(new URL(name, src), 'utf8');
type Rule = { file: string; selectors: string[]; declarations: [property: string, value: string][] };
const css = new Map(files.filter(name => name.endsWith('.css')).map(name => [name, read(name).replace(/\/\*[\s\S]*?\*\//g, '')]));
// The innermost braces are the style rules, also inside @media and @container.
const rules: Rule[] = [...css].flatMap(([file, text]) => [...text.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(match => ({
  file, selectors: match[1].split(/,(?![^(]*\))/).map(selector => selector.trim()),
  declarations: match[2].split(';').filter(part => part.includes(':')).map(part => {
    const colon = part.indexOf(':');
    return [part.slice(0, colon).trim(), part.slice(colon + 1).trim()] as [string, string];
  }),
})));
const value = (file: string, selector: string, property: string) => {
  const found = rules.filter(rule => rule.file === file && rule.selectors.includes(selector)).flatMap(rule => rule.declarations).filter(([name]) => name === property).at(-1);
  assert.ok(found, `${file}: ${selector} has no ${property}`);
  return found[1];
};
// The dark theme gives the same names other values. Each colour check runs once per theme.
let theme: 'light' | 'dark' = 'light';
const declared = (file: string) => rules.filter(rule => rule.file === file && rule.selectors.includes(':root')).flatMap(rule => rule.declarations);
const dark = new Map(declared('dark.css'));
const root = (name: string): string => theme === 'dark' && dark.get(name) || value('styles.css', ':root', name);
const inBothThemes = (check: () => void) => { try { for (theme of ['light', 'dark'] as const) check(); } finally { theme = 'light'; } };
const colour = (selector: string) => value('styles.css', selector, 'color').replace(/^var\((--[\w-]+)\)$/, (_, name) => root(name));
const luminance = (colour: string) => {
  let hex = colour;
  while (hex.startsWith('var(')) hex = hex.replace(/^var\((--[\w-]+)\)$/, (_, name) => root(name));
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
};
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + .05) / (dark + .05);
};
const page = 'var(--page)', paper = 'var(--card)';

test('CSS: contrast formula gives the known WCAG values', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.ok(Math.abs(contrast('#767676', '#ffffff') - 4.54) < .005);
});

test('CSS: small text reaches 4.5:1 and marks and field borders reach 3:1', () => inBothThemes(() => {
  const accent = value('transformer-course.css', '.transformer-course', '--tc-accent');
  const flow = value('vae-gan.css', ':is(.vae-course,.gan-course) .vg-flow > b', 'color'), operator = value('concept-lessons.css', '.concept-flow>b', 'color');
  const field = root('--field-border'), node = 'network-flow3d.css', canvasEdge = root('--sunk');
  assert.ok(value(node, '.network-flow-canvas', 'background').includes('var(--sunk)'));
  const verdictEdge = (selector: string) => value('styles.css', selector, 'border-left').split(' ').at(-1)!;
  type Pair = [name: string, foreground: string, background: string, minimum: number];
  const on = (names: string[], backgrounds: string[], minimum: number) => names.flatMap(name => backgrounds.map(background => [`${name} on ${background}`, root(name), root(background), minimum] as Pair));
  const pairs: Pair[] = [
    ...on(['--ink', '--ink-2', '--muted', '--accent'], ['--page', '--card', '--sunk'], 4.5),
    ...on(['--d1', '--d2', '--d3', '--d4'], ['--card', '--page', '--sunk'], 4.5),
    ...on(['--stage-ink'], ['--stage'], 4.5),
    ...on(['--deep', '--ink-2', '--muted'], ['--ok-bg', '--retry-bg', '--d3-bg'], 4.5),
    ...on(['--warn'], ['--retry-bg', '--card'], 4.5),
    ...on(['--bad'], ['--bad-bg', '--card', '--page'], 4.5),
    ...on(['--stage-edge', '--stage-focus', '--stage-ok'], ['--stage'], 3),
    ...on(['--field-border'], ['--sunk'], 3),
    ...['.feedback-correct', '.feedback-retry'].flatMap(selector => [page, paper].map(background => [selector, colour(selector), background, 4.5] as Pair)),
    ['edge of a right answer', verdictEdge('p.feedback-correct'), root('--ok-bg'), 3],
    ['edge of a wrong answer', verdictEdge('p.feedback-retry'), root('--retry-bg'), 3],
    ['white text of the filled button', '#ffffff', root('--fill'), 4.5], ['the same button under the pointer', '#ffffff', root('--fill-2'), 4.5],
    ...on(['--c-green', '--c-orange', '--c-violet', '--c-blue', '--c-teal', '--c-brown', '--c-pink', '--c-olive', '--orange', '--class-0', '--class-1'], ['--card', '--page', '--sunk'], 3),
    ...on(['--ink', '--ink-2'], ['--chosen', '--region-0', '--region-1'], 4.5),
    ['footer', colour('footer'), page, 4.5],
    ['title of a menu group', colour('.nav-group-title'), page, 4.5],
    ['table header', value('styles.css', '.data-table thead th', 'color'), paper, 4.5],
    ['operator in a concept flow', operator, paper, 4.5],
    ['operator in a VAE/GAN flow', flow, paper, 4.5],
    ['course accent on the selected chapter', accent, value('transformer-course.css', '.transformer-course', '--tc-soft'), 4.5],
    ['course accent on the page', accent, page, 4.5],
    ['field border on a panel', field, paper, 3], ['field border on the page', field, page, 3], ['field border on a tinted panel', field, root('--sunk'), 3],
    ['connection of the network scene', value(node, '.network-flow-wire', 'stroke'), canvasEdge, 3],
    ['neuron outline', value(node, '.network-flow-node circle', 'stroke'), canvasEdge, 3],
    ['selected neuron ring', value(node, '.network-flow-node circle.network-flow-ring', 'stroke'), canvasEdge, 3],
    ['focused connection', value(node, '.network-flow-edge:focus-visible .network-flow-edge-hit', 'stroke'), canvasEdge, 3],
    ['bias outline', value(node, '.network-flow-bias rect', 'stroke'), canvasEdge, 3],
    ['probability track', value('inference-frontier.css', '.inference-frontier .if-bar', 'border').split(' ').at(-1)!, paper, 3],
    ['rejected draft token', root('--orange'), value('transformer-course.css', '.transformer-course', '--tc-soft'), 3],
    ['focus ring on the page', value('styles.css', ':focus-visible', 'outline').split(' ').at(-1)!, page, 3],
    ['focus ring on the current lesson', value('styles.css', ':focus-visible', 'outline').split(' ').at(-1)!, root('--sunk'), 3],
    // Level lines, then the two axes.
    ...[...read('Experiments.tsx').matchAll(/<(?:ellipse|line)\b[^>]* stroke="([^"]+)"/g)].map(([, stroke]) => ['line of the optimizer plot', stroke, paper, 3] as Pair),
    // Colours of lines drawn in Foundations.tsx and GNNCourse.tsx.
    ['orange chart line', root('--c-orange'), paper, 3], ['graph edge', field, paper, 3],
    // Contours and the ∇L label drawn in ConceptLesson.tsx.
    ['contour line', field, page, 3], ['gradient label', root('--orange'), page, 4.5],
  ];
  for (const [name, foreground, background, minimum] of pairs) {
    const actual = contrast(foreground, background);
    assert.ok(actual >= minimum, `${theme}, ${name}: ${foreground} on ${background} is ${actual.toFixed(2)}:1, needs ${minimum}:1`);
  }
}));

test('CSS: the text of a concept plot grows on a phone, because its viewBox shrinks', () => {
  const sizes = rules.filter(rule => rule.file === 'concept-lessons.css' && rule.selectors.includes('.concept-plane text')).flatMap(rule => rule.declarations).filter(([name]) => name === 'font-size').map(([, size]) => size);
  assert.deepEqual(sizes, ['12px', '16px']);
});

test('CSS: no element blocks the two-finger zoom, and scenes and sliders also keep vertical scrolling', () => {
  for (const [file, selector] of [['styles.css', 'input[type=range]'], ['scene3d.css', '.scene3d-view>svg'], ['network-flow3d.css', '.network-flow-canvas>svg']]) assert.equal(value(file, selector, 'touch-action'), 'pan-y pinch-zoom');
  for (const { file, selectors, declarations } of rules) for (const [property, declared] of declarations)
    if (property === 'touch-action') assert.equal(declared, 'pan-y pinch-zoom', `${file}: ${selectors}`);
});

test('CSS: the rays of the Word2Vec map, whose angles the lesson compares, reach 3:1', () => inBothThemes(() => {
  assert.ok(contrast(value('word2vec-lab.css', '.word2vec-map-ray', 'stroke'), paper) >= 3);
}));

test('CSS: marks stay visible on both ends of the probability colours of both maps', () => {
  for (const [file, legend, component] of [
    ['boundary-playground.css', '.boundary-legend .boundary-key-gradient', 'BoundaryPlayground.tsx'],
    ['decision-boundary.css', '.decision-boundary-legend .decision-boundary-gradient i', 'DecisionBoundaryLesson.tsx'],
  ]) {
    assert.ok(value(file, legend, 'background').includes('var(--p-low),var(--p-high)'), `${file}: other colours in the legend`);
    assert.ok(read(component).includes('color-mix(in srgb, var(--p-high) ${100 * p}%, var(--p-low))'), `${component}: the map and its legend use different colours`);
  }
  // Class 1, class 0, contour, probe; also on the flat regions of the two answers.
  inBothThemes(() => {
    for (const mark of ['--class-1', '--class-0', '--c-brown', '--c-violet']) for (const ground of ['--p-low', '--p-high', '--region-0', '--region-1'])
      assert.ok(contrast(root(mark), root(ground)) >= 3, `${theme}: ${mark} on ${ground}`);
  });
});

test('CSS: the dark theme gives a value to every colour, and drawings name colours instead of fixing them', () => {
  // The frame of the films is dark in both themes.
  const missing = declared('styles.css').filter(([name, colour]) => name.startsWith('--') && colour.startsWith('#') && !dark.has(name)).map(([name]) => name);
  assert.deepEqual(missing, ['--stage-ink', '--stage-edge', '--stage-focus', '--stage-ok']);
  for (const file of files.filter(name => /\.tsx?$/.test(name))) assert.doesNotMatch(read(file), /#[0-9a-f]{6}\b/i, file);
});

test('CSS: input, select and textarea never use a border below 3:1', () => {
  const fields = rules.filter(rule => rule.selectors.some(selector => /(^|[\s>])(input|select|textarea)(\[[^\]]*\])?$/.test(selector)));
  let checked = 0;
  for (const { file, selectors, declarations } of fields) for (const [property, declared] of declarations) {
    if (property !== 'border' || declared === '0') continue;
    const colour = declared.split(' ').slice(2).join(' ');
    if (!colour.startsWith('var(--field-border')) assert.ok(colour.startsWith('#') && contrast(colour, paper) >= 3, `${file}: ${selectors} has border ${declared}`);
    checked++;
  }
  assert.ok(checked >= 10, `only ${checked} borders found`);
});

test('CSS: a select of the Transformer courses never widens its column to the longest option', () => {
  assert.equal(value('transformer-course.css', '.transformer-course label:has(> select)', 'grid-template-columns'), 'minmax(0, 1fr)');
});

test('CSS: table headers keep the letter case of formulas', () => {
  for (const { file, selectors, declarations } of rules)
    if (selectors.some(selector => /table|\bth\b|\bthead\b|matrix/.test(selector)))
      assert.ok(!declarations.some(([property]) => property === 'text-transform'), `${file}: ${selectors}`);
});

test('CSS: the pressed state never hides the focus ring or the button label', () => {
  for (const { file, selectors, declarations } of rules) {
    if (declarations.some(([property]) => /^outline/.test(property)))
      for (const selector of selectors) if (selector.includes('[aria-pressed')) assert.ok(selector.includes(':not(:focus-visible)'), `${file}: ${selector} replaces the focus ring`);
    // The dark background of a pressed button comes from styles.css, so its light text must win too.
    if (selectors.includes('.tc-matrix th button')) assert.ok(!declarations.some(([property]) => property === 'color'), `${file}: .tc-matrix th button sets a colour`);
  }
});

test('CSS: every variable without a fallback is defined', () => {
  const components = files.filter(name => /\.tsx?$/.test(name)).map(name => [name, read(name)] as const);
  const defined = new Set([...[...css.values()].flatMap(text => [...text.matchAll(/(--[\w-]+)\s*:/g)]), ...components.flatMap(([, text]) => [...text.matchAll(/['"](--[\w-]+)['"]/g)])].map(match => match[1]));
  for (const [file, text] of [...css, ...components]) for (const [, name] of text.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(defined.has(name), `${file}: ${name}`);
});

test('CSS: text follows the font size of the browser, except SVG text in a fixed viewBox', () => {
  const svgText = /(?:text|\.gr-node-name|\.gr-node-value|\.boundary-confusion-map)$/;
  for (const { file, selectors, declarations } of rules) {
    if (selectors.every(selector => svgText.test(selector))) continue;
    for (const [property, declared] of declarations)
      if (property === 'font' || property === 'font-size') assert.doesNotMatch(declared, /\dpx/, `${file}: ${selectors} has ${property}: ${declared}`);
  }
});

test('CSS: a narrow screen enlarges the text of the RoPE plot, which shrinks with its 300-unit viewBox', () => {
  assert.ok(parseFloat(value('transformer-course.css', '.tc-rope text', 'font-size')) >= 16);
});

test('CSS: no text is set below 12 px', () => {
  for (const { file, selectors, declarations } of rules) for (const [property, declared] of declarations) {
    if (property !== 'font' && property !== 'font-size') continue;
    for (const [, size, unit] of declared.matchAll(/(?<![\w./])(\d*\.?\d+)(px|rem)\b/g))
      assert.ok(Number(size) * (unit === 'rem' ? 16 : 1) >= 12, `${file}: ${selectors} has ${property}: ${declared}`);
  }
});
