import test from 'node:test';
import assert from 'node:assert/strict';
import { signColor, signScale } from '../src/sign-color.ts';

test('sign colour: positive is green, negative is brown, and the strength grows up to the scale', () => {
  assert.equal(signColor(2, 2), 'rgba(39, 105, 78, 0.28)');
  assert.equal(signColor(1, 2), 'rgba(39, 105, 78, 0.14)');
  assert.equal(signColor(-1, 2), 'rgba(183, 93, 36, 0.14)');
  assert.equal(signColor(-5, 2), 'rgba(183, 93, 36, 0.28)');
});

test('sign colour: zero and masked or missing numbers get no colour', () => {
  for (const value of [0, -0, NaN, Infinity, -Infinity]) assert.equal(signColor(value, 1), undefined, String(value));
});

test('sign scale: masked cells do not count, and small matrices keep pale colours', () => {
  assert.equal(signScale([[1, -Infinity], [-3, NaN]]), 3);
  assert.equal(signScale([[0.2, -0.4]]), 1);
  assert.equal(signScale([]), 1);
});

test('sign colour: the text of a cell keeps 4.5:1 on the strongest colour', () => {
  const luminance = (rgb: number[]) => rgb.map(c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
  const text = luminance([0x3d, 0x4a, 0x68]); // --ink-2, the colour of .data-table in src/styles.css, the palest text of a coloured cell
  for (const value of [1, -1]) {
    const [r, g, b, alpha] = signColor(value, 1)!.match(/[\d.]+/g)!.map(Number);
    const cell = luminance([r, g, b].map(c => c * alpha + 255 * (1 - alpha)));
    assert.ok((cell + .05) / (text + .05) >= 4.5, `${value}: ${(cell + .05) / (text + .05)}`);
  }
});
