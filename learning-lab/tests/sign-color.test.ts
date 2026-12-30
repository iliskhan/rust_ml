import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { signColor, signScale } from '../src/sign-color.ts';

const cell = (token: string, percent: number) => `color-mix(in srgb, var(--c-${token}) ${percent}%, transparent)`;

test('sign colour: positive is green, negative is brown, and the strength grows up to the scale', () => {
  assert.equal(signColor(2, 2), cell('green', 28));
  assert.equal(signColor(1, 2), cell('green', 14));
  assert.equal(signColor(-1, 2), cell('orange', 14));
  assert.equal(signColor(-5, 2), cell('orange', 28));
});

test('sign colour: zero and masked or missing numbers get no colour', () => {
  for (const value of [0, -0, NaN, Infinity, -Infinity]) assert.equal(signColor(value, 1), undefined, String(value));
});

test('sign scale: masked cells do not count, and small matrices keep pale colours', () => {
  assert.equal(signScale([[1, -Infinity], [-3, NaN]]), 3);
  assert.equal(signScale([[0.2, -0.4]]), 1);
  assert.equal(signScale([]), 1);
});

test('sign colour: the text of a cell keeps 4.5:1 on the strongest colour in both themes', () => {
  const luminance = (rgb: number[]) => rgb.map(c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
  for (const file of ['styles.css', 'dark.css']) {
    const css = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
    const token = (name: string) => [0, 2, 4].map(i => parseInt(css.match(new RegExp(`[{;\\s]${name}:#([0-9a-f]{6})`))![1].slice(i, i + 2), 16));
    const text = luminance(token('--ink-2')), card = token('--card'); // the palest text of a coloured cell
    for (const value of [1, -1]) {
      const [, name, percent] = signColor(value, 1)!.match(/var\((--[\w-]+)\) ([\d.]+)%/)!, alpha = Number(percent) / 100;
      const [low, high] = [text, luminance(token(name).map((c, i) => c * alpha + card[i] * (1 - alpha)))].sort((a, b) => a - b);
      assert.ok((high + .05) / (low + .05) >= 4.5, `${file}, ${value}: ${(high + .05) / (low + .05)}`);
    }
  }
});
