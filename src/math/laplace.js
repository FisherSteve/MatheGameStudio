import { reduceFraction } from './rational.js';

// Grundgesamtheit sind die Felder, auch wenn sich ihre Aufschriften wiederholen.
export const numbers = Object.freeze([1, 2, 3, 4, 5, 6]);
export const comparison = Object.freeze([1, 2, 1, 3, 2, 1]);
export const even = value => value % 2 === 0;

export function eventOn(fields, matches) {
  const selected = fields.map(matches);
  const hits = selected.filter(Boolean).length;
  return { selected, hits, total: fields.length, ...reduceFraction(hits, fields.length) };
}

export function isChance(event, top, bottom) {
  if (!Number.isSafeInteger(top) || !Number.isSafeInteger(bottom) || bottom < 1) return false;
  const { numerator, denominator } = reduceFraction(top, bottom);
  return numerator === event.numerator && denominator === event.denominator;
}

export function sector(index, count) {
  const width = 360 / count;
  return { start: index * width, middle: (index + .5) * width, end: (index + 1) * width };
}

export function stopAngle(from, index, count) {
  const middle = sector(index, count).middle;
  return from + 360 + (360 - (from + middle) % 360) % 360;
}

// 252 mögliche Bytewerte ergeben genau 42 Werte je Feld.
export function drawIndex(byte = () => crypto.getRandomValues(new Uint8Array(1))[0]) {
  const limit = 256 - 256 % numbers.length;
  let value;
  do {
    value = byte();
    if (!Number.isInteger(value) || value < 0 || value > 255) throw new RangeError('Ungültiger Zufallswert');
  } while (value >= limit);
  return value % numbers.length;
}

export function frequency(hits, total) {
  if (!total) return '–';
  const tenths = Math.round(1000 * hits / total);
  const sign = tenths * total === 1000 * hits ? '=' : '≈';
  return `${hits} von ${total} ${sign} ${String(tenths / 10).replace('.', ',')} %`;
}
