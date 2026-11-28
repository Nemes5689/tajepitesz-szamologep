import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, convert, convertAreaVolume, formatNumber, layer, parseNumber, scale, scaleWithUnits, slope, units } from '../src/domain.ts';

test('Hungarian decimals and valid digit grouping round-trip', () => {
  for (const sample of ['1 234,5', '1\u00a0234,5', '1\u202f234,5', '1234.5']) {
    assert.equal(parseNumber(sample), 1234.5);
  }
  assert.equal(parseNumber('−,5'), -0.5);
  assert.equal(parseNumber(formatNumber(1234.5)), 1234.5);
  assert.equal(parseNumber(formatNumber(0.000000000003)), 0.000000000003);
  assert.equal(formatNumber(-0), '0');
});

test('ambiguous and invalid numeric input produces an error', () => {
  for (const input of ['', '12 50', '1.234,56', 'NaN', '1e999', '25 cm', '1,2.3']) {
    assert.throws(() => parseNumber(input), /szám/);
  }
});

test('calculator handles precedence, parentheses, signs and Hungarian notation', () => {
  assert.equal(calculate('1 + 2 × 3'), 7);
  assert.equal(calculate('−(1,25 + ,75) ÷ 2'), -1);
  assert.equal(calculate('1 200,5 + 49,5'), 1250);
  assert.equal(calculate('4 / 2 / 2'), 1);
  assert.equal(calculate('1e-7 + 2e-7'), 3e-7);
  assert.equal(calculate('10 - -5'), 15);
});

test('calculator evaluates trigonometric functions in degrees', () => {
  assert.equal(formatNumber(calculate('sin(30)')), '0,5');
  assert.equal(calculate('cos(180)'), -1);
  assert.equal(calculate('cos(90)'), 0);
  assert.equal(calculate('sin(180)'), 0);
  assert.equal(formatNumber(calculate('2 × tan(90 ÷ 2) + sin(−90)')), '1');
  assert.throws(() => calculate('tan(270)'), /nincs értelmezve/);
  assert.throws(() => calculate('sin(30'), /zárójeleket/);
});

test('calculator rejects malformed input, zero divisors and nonfinite results', () => {
  for (const input of ['', '1+', '(1+2', '1.2.3', '2(5)', '12 50', '3%']) {
    assert.throws(() => calculate(input), /műveleteket/);
  }
  assert.throws(() => calculate('1 ÷ (2−2)'), /Nullával/);
  assert.throws(() => calculate('1e308 × 10'), /tartományon/);
  assert.throws(() => calculate('('.repeat(513)), /túl hosszú/);
});

test('units and conversions use compatible dimensions', () => {
  assert.deepEqual(Object.keys(units), ['Hossz', 'Terület', 'Térfogat', 'Tömeg']);
  assert.equal(convert(1.25, 'ha', 'm²'), 12500);
  assert.equal(convert(12500, 'm²', 'ha'), 1.25);
  assert.equal(convert(2, 'm³', 'L'), 2000);
  assert.equal(convert(500, 'g', 'kg'), 0.5);
  assert.equal(convert(1000, 'cm³', 'dm³'), 1);
  assert.equal(convert(1, 'dm²', 'cm²'), 100);
  assert.equal(convert(2, 'dm³', 'L'), 2);
  assert.throws(() => convert(2, 'm', 'kg'), /mértékegységeket/);
  assert.throws(() => convert(2, 'constructor', 'constructor'), /mértékegységeket/);
});

test('scale uses the same units in each direction', () => {
  assert.equal(scale(2.5, 200, true), 500);
  assert.equal(scale(500, 200, false), 2.5);
  assert.throws(() => scale(1, 0, true), /pozitív/);
  assert.throws(() => scale(-1, 200, true), /negatív/);
});

test('scale uses the reference pair in both directions', () => {
  assert.equal(scaleWithUnits(2.5, 1, 'cm', 200, 'cm', true), 500);
  assert.equal(scaleWithUnits(2.5, 1, 'cm', 2, 'm', true), 5);
  assert.equal(scaleWithUnits(150, 2, 'mm', 30, 'cm', false), 10);
  assert.throws(() => scaleWithUnits(2.5, 0, 'cm', 2, 'm', true), /pozitív/);
  assert.throws(() => scaleWithUnits(2.5, 1, 'cm', -2, 'm', true), /pozitív/);
  assert.throws(() => scaleWithUnits(2.5, 1, 'cm²', 2, 'm', true), /hosszúsági/);
});

test('area and volume convert both ways using positive layer thickness', () => {
  assert.equal(formatNumber(convertAreaVolume(24, 'm²', 'm³', 7.5, 'cm')), '1,8');
  assert.equal(convertAreaVolume(1800, 'L', 'm²', 7.5, 'cm'), 24);
  assert.equal(formatNumber(convertAreaVolume(150, 'cm²', 'cm³', 2, 'mm')), '30');
  assert.equal(convertAreaVolume(0, 'm²', 'L', 2, 'm'), 0);
  assert.throws(() => convertAreaVolume(1, 'm²', 'L', 0, 'mm'), /pozitív/);
  assert.throws(() => convertAreaVolume(1, 'm²', 'L', 1, 'm²'), /hosszúsági/);
  assert.throws(() => convertAreaVolume(1, 'm²', 'cm²', 1, 'cm'), /térfogat/);
  assert.throws(() => convertAreaVolume(-1, 'm²', 'L', 1, 'cm'), /negatív/);
});

test('slope uses signed rise and positive horizontal run', () => {
  const ascending = slope(0.5, 10);
  assert.equal(ascending.percent, 5);
  assert.ok(Math.abs(ascending.degrees - 2.862405226) < 1e-8);
  assert.equal(slope(-0.5, 10).percent, -5);
  assert.equal(slope(-0.5, 10).degrees, -ascending.degrees);
  assert.throws(() => slope(4, 0), /pozitív/);
});

test('layer converts centimetres to metres before calculating volume', () => {
  assert.ok(Math.abs(layer(24, 7.5) - 1.8) < 1e-12);
  assert.equal(layer(0, 7.5), 0);
  assert.throws(() => layer(24, -7.5), /negatív/);
});
