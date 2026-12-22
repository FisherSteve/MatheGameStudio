import { SIDES } from './solids.js';

export const roundSize = 5;
export const symbols = { sum: '+', product: '·' };

export function tableSet(dice) {
  if (!Array.isArray(dice) || dice.length < 2 || dice.length > 6 ||
      !dice.every(d => SIDES.includes(d?.sides) && Number.isInteger(d.bias) && d.bias >= 0 && d.bias <= d.sides)) {
    return null;
  }
  return dice.map(({ sides, bias }) => ({ sides, bias }));
}

export function parseAnswer(text) {
  const clean = text.trim();
  return /^\d{1,9}$/.test(clean) ? Number(clean) : null;
}

function calculate(values, op) {
  return values.reduce((a, b) => op === 'sum' ? a + b : a * b);
}

function splitFactor(n) {
  return n > 10 ? 10 : n > 5 ? 5 : n - 1;
}

function hint(values, op, answer, attempt) {
  const plus = op === 'sum';
  if (attempt === 1 && answer === calculate(values, plus ? 'product' : 'sum')) {
    return plus ? 'Das ist das Produkt. Addiere die Augenzahlen.' : 'Das ist die Summe. Multipliziere die Augenzahlen.';
  }
  const [a, b, ...rest] = values;
  if (rest.length) {
    const sign = symbols[op];
    const first = calculate([a, b], op);
    // Ein Teilprodukt darf bei lauter verbleibenden Einsen keine Lösung verraten.
    if (attempt === 1 || !plus && rest.every(n => n === 1)) {
      return `Rechne zuerst ${a} ${sign} ${b}. Weiter mit ${sign} ${rest.join(' ' + sign + ' ')}.`;
    }
    return `${a} ${sign} ${b} = ${first}. Weiter mit ${[first, ...rest].join(' ' + sign + ' ')}.`;
  }
  const big = Math.max(a, b), small = Math.min(a, b);
  if (plus) {
    const gap = 10 - big % 10;
    if (gap < small && gap < 10) {
      return attempt === 1 ? `Ergänze ${big} mit ${gap} zum Zehner. Was bleibt von ${small} übrig?` :
        `${big} + ${gap} = ${big + gap}. Zum Zehner kommen noch ${small - gap} dazu.`;
    }
    return `Starte bei ${big}. Zähle ${small === 1 ? 'einen Schritt' : small + ' Schritte'} weiter.`;
  }
  if (small === 1) return 'Was passiert mit der anderen Zahl, wenn du sie mit 1 multiplizierst?';
  if (small === 2) return `Verdopple ${big}.`;
  const split = splitFactor(small);
  if (attempt > 1) return `${split} · ${big} = ${split * big}. Addiere noch ${small - split} · ${big}.`;
  return `Zerlege die ${small}. Rechne ${split} · ${big} + ${small - split} · ${big}.`;
}

export function working(values, op) {
  const [a, b, ...rest] = values;
  const sign = symbols[op];
  if (rest.length) {
    return `${a} ${sign} ${b} = ${calculate([a, b], op)}. Dann ${[calculate([a, b], op), ...rest].join(' ' + sign + ' ')} = ${calculate(values, op)}.`;
  }
  const small = Math.min(a, b), big = Math.max(a, b);
  if (op === 'product') {
    if (small === 1) return 'Mal 1 lässt die andere Zahl unverändert.';
    const split = splitFactor(small);
    return `${split} · ${big} + ${small - split} · ${big} = ${split * big} + ${(small - split) * big} = ${a * b}`;
  }
  const gap = 10 - big % 10;
  if (gap < small && gap < 10) return `${big} + ${gap} + ${small - gap} = ${big + gap} + ${small - gap} = ${a + b}`;
  return `Zur Probe rückwärts rechnen. ${a + b} − ${small} = ${big}`;
}

// Die Wertung lebt allein in der Runde, unabhängig von Szene und Eingabegerät.
// Ein ungültiger oder wiederholter Tipp verbraucht keinen Versuch.
export function createRound(mode, random = Math.random) {
  if (!['sum', 'product', 'mixed'].includes(mode)) throw new RangeError('Ungültige Rechenart');
  const operations = Array(roundSize).fill(mode);
  if (mode === 'mixed') {
    operations.fill('sum', 0, 2).fill('product', 2, 4);
    operations[4] = random() < .5 ? 'sum' : 'product';
    for (let i = roundSize - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [operations[i], operations[j]] = [operations[j], operations[i]];
    }
  }
  const results = [];
  let active;
  function complete(status) {
    results.push(status);
    active.status = status;
    active.answer = calculate(active.values, active.op);
  }
  function canTry() { return active && !active.status; }
  return {
    get task() { return active; },
    get results() { return [...results]; },
    get score() { return results.filter(r => r === 'first').length; },
    get done() { return results.length === roundSize; },
    start(values) {
      if (canTry() || results.length === roundSize) return false;
      if (!Array.isArray(values) || values.length < 2 || values.length > 6 ||
        !values.every(v => Number.isInteger(v) && v >= 1 && v <= 30)) throw new RangeError('Ungültiger Wurf');
      active = { op: operations[results.length], values: [...values], guesses: [], hint: '' };
      return true;
    },
    check(text) {
      if (!canTry()) return false;
      const n = parseAnswer(text);
      const { guesses, values, op } = active;
      if (n === null || guesses.includes(n)) return false;
      guesses.push(n);
      if (n === calculate(values, op)) complete(guesses.length === 1 ? 'first' : 'corrected');
      else active.hint = hint(values, op, n, guesses.length);
      return true;
    },
    reveal() {
      if (!canTry() || active.guesses.length < 2) return false;
      complete('shown');
      return true;
    },
  };
}
