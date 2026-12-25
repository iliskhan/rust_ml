import test from 'node:test';
import assert from 'node:assert/strict';
import { exact, fmt, fmtPlain, fmtVector, outOfRange, percent, plural, trainingStatus } from '../src/format.ts';

const plain = (text: string) => text.replace(/\s/g, ' ');

test('fmt never shows a small non-zero value as 0', () => {
  for (const digits of [0, 1, 2, 3, 4]) for (const value of [1e-9, .0009, .001, .004, .0049, .04, .3]) {
    for (const signed of [value, -value]) assert.match(fmt(signed, digits), /[1-9]/, `${signed} with ${digits} digits: ${fmt(signed, digits)}`);
  }
  assert.deepEqual([.0009, .001, .004, .0049, -.004].map(value => fmt(value, 2)), ['9,00e-4', '0,001', '0,004', '0,0049', '-0,004']);
  assert.deepEqual([.0009, .001, .004, .0049, -.004].map(value => fmt(value, 3)), ['9,00e-4', '0,001', '0,004', '0,005', '-0,004']);
  assert.deepEqual([.00019312, -.00019312, .000019312].map(value => fmt(value, 6)), ['0,000193', '-0,000193', '1,93e-5']);
  assert.deepEqual([5, 3].map(digits => fmt(.00019312, digits)), ['1,93e-4', '1,93e-4']);
  assert.equal(fmt(.04, 1), '0,04');
  assert.equal(fmt(.05, 1), '0,1');
});

test('fmtPlain writes a small number without an exponent', () => {
  assert.deepEqual([.0008, -.00041, 2.06e-9, .389, 0, 1e-12, 1e-5].map(value => fmtPlain(value)), ['0,0008', '-0,00041', '0,0000000021', '0,389', '0', '≈0', '0,00001']);
  assert.deepEqual([.00019312, .000019312].map(value => fmtPlain(value, 6)), ['0,000193', '0,000019']);
  assert.equal(fmtPlain(NaN), 'не определено');
});

test('fmt shows large integers completely and never uses a decimal point', () => {
  assert.deepEqual([12288, 32768, 314159, 314200, 4294967295, 12345.6, -20000].map(value => plain(fmt(value, 4))),
    ['12 288', '32 768', '314 159', '314 200', '4 294 967 295', '12 345,6', '-20 000']);
  assert.equal(fmt(1234567.8), '1,23e+6');
  assert.equal(fmt(1e20), '1,00e+20');
});

test('fmt handles zero, minus zero and non-finite values', () => {
  assert.deepEqual([0, -0, Infinity, -Infinity, NaN].map(value => fmt(value)), ['0', '0', '∞', '−∞', 'не определено']);
  assert.deepEqual([0, -0].map(value => fmt(value, 0)), ['0', '0']);
});

test('the cached formatter of fmt gives the same text as toLocaleString for ordinary values', () => {
  for (const value of [.0123, .5, 1, 1.005, 2.345678, 9.9999999, 123.456, 1000, 1234.5678, 9999.4]) for (const signed of [value, -value]) {
    for (let digits = 1; digits <= 6; digits++) {
      const rounded = Number(signed.toFixed(digits));
      if (rounded !== 0) assert.equal(fmt(signed, digits), rounded.toLocaleString('ru-RU', { maximumFractionDigits: digits }));
    }
  }
});

test('exact keeps every digit and only changes the decimal sign', () => {
  assert.deepEqual([.1 + .2, -.4, 1.5e-7, -0, 12].map(exact), ['0,30000000000000004', '-0,4', '1,5e-7', '-0', '12']);
});

test('percent keeps an exact zero apart from a small probability', () => {
  assert.deepEqual([0, 3.6e-6, 2.894e-4, .0005, .0007, .072, .5, 1].map(percent), ['0%', '<0,1%', '<0,1%', '0,1%', '0,1%', '7,2%', '50%', '100%']);
});

test('percent keeps an exact one apart from a large probability and gives no unit to a missing number', () => {
  assert.deepEqual([.9994, .9996, 1 - 1e-9, NaN].map(percent), ['99,9%', '>99,9%', '>99,9%', 'не определено']);
});

test('a matrix cell reports a finished number outside its range, not an unfinished one', () => {
  assert.deepEqual(['5', '-40', '-4', '4', '-0.5', ''].map(text => outOfRange(text, -4, 4)), [true, true, false, false, false, false]);
});

test('plural gives the Russian noun form', () => {
  const forms = (n: number) => plural(n, 'точка', 'точки', 'точек');
  assert.deepEqual([0, 1, 2, 4, 5, 11, 12, 14, 21, 24, 25, 32, 48, 101, 111].map(forms),
    ['точек', 'точка', 'точки', 'точки', 'точек', 'точек', 'точек', 'точек', 'точка', 'точки', 'точек', 'точки', 'точек', 'точка', 'точек']);
  assert.equal(forms(1.5), 'точки');
});

test('fmtVector separates values with a semicolon, because the comma is the decimal sign', () => {
  assert.equal(fmtVector([1, -.5, 1 / 3]), '[1; -0,5; 0,33333]');
  assert.equal(fmtVector([1 / 3], 2), '[0,33]');
});

test('trainingStatus stays the same while training runs', () => {
  assert.equal(trainingStatus(2000, 'Готово.'), trainingStatus(25, 'Готово.'));
  assert.equal(trainingStatus(0, 'Готово.'), 'Готово.');
});
