export const LEVELS = [
  { id: 'small', label: 'Kleines 1×1', hint: 'Faktoren von 1 bis 10. Plus und Minus bis 20.' },
  { id: 'large', label: 'Großes 1×1', hint: 'Faktoren von 1 bis 20, einer über 10. Plus und Minus bis 100.' },
  { id: 'hundred', label: 'Bis 100', hint: 'Alle Aufgaben bis 100. Mal und geteilt mit 2 bis 10.' },
  { id: 'thousand', label: 'Bis 1.000', hint: 'Plus und Minus in Zehnerschritten. Mal und geteilt mit 2 bis 10.' },
];

export const OPS = ['add', 'sub', 'mul', 'div'];
const sums = { small: [2, 20], large: [21, 100], hundred: [21, 100], thousand: [101, 1000] };

function fraction(random) {
  const value = random();
  if (!(Number.isFinite(value) && value >= 0 && value < 1)) {
    throw new RangeError('Ungültiger Zufallswert.');
  }
  return value;
}

function integer(random, min, max) {
  return min === max ? min : min + Math.floor(fraction(random) * (max - min + 1));
}

export function validateProblemSettings(levelId, opsArray) {
  if (!LEVELS.some(level => level.id === levelId)) throw new RangeError('Unbekannte Schwierigkeit.');
  if (!Array.isArray(opsArray) || !opsArray.length || new Set(opsArray).size !== opsArray.length ||
    !Array.from(opsArray).every(op => OPS.includes(op))) {
    throw new RangeError('Wähle mindestens eine gültige Rechenart.');
  }
}

const pools = new Map();
// Die aktuelle Aufgabe und die letzten 23 bilden eine typische Klassenrunde.
const historyLimit = 23;
const randomAttempts = 12;

// Gleiche Grundaufgabe für 7 · 8, 8 · 7, 56 : 8 und 56 : 7.
function fact({ a, b, op, answer }) {
  const other = op === 'sub' || op === 'div' ? answer : a;
  const family = op === 'add' || op === 'sub' ? '+' : '·';
  return {
    key: [family, Math.min(other, b), Math.max(other, b)].join('/'),
    one: a === 1 || b === 1,
    equal: a === b && (op === 'sub' || op === 'div') ? op : null,
  };
}

function weight(level, { a, b, op, answer }) {
  // Eine sichtbare 1 und eine 1 als Ergebnis werden getrennt gewichtet.
  if (a === 1 || b === 1) return 0.15;
  if (op === 'add' || op === 'sub') {
    if (answer <= 1) return level === 'small' ? 0.4 : 1;
    const place = level === 'thousand' ? 100 : 10;
    const carry = op === 'add' ? a % place + b % place >= place : a % place < b % place;
    if (carry) return level === 'small' ? 3 : 1.5;
    return 1;
  }
  if (op === 'div' && answer === 1) return level === 'small' ? 0.25 : 1;
  const other = op === 'div' ? answer : a;
  const easy = [2, 5, 10];
  if (easy.includes(other) || easy.includes(b)) {
    return { small: 0.4, large: 1, hundred: 0.65, thousand: 0.75 }[level];
  }
  return 1;
}

// Pro Stufe und Rechenart erst bei Bedarf aufbauen. Die kumulierten Gewichte
// erlauben eine Ziehung ohne erneutes Durchlaufen aller Zerlegungen.
function problemPool(level, op) {
  const key = level + '/' + op;
  if (pools.has(key)) return pools.get(key);
  const pool = [];
  let end = 0;
  function add(problem, scale) {
    end += weight(level, problem) * scale;
    pool.push({ problem, end });
  }
  const [min, max] = sums[level];
  if (op === 'add' || op === 'sub') {
    const step = level === 'thousand' ? 10 : 1;
    for (let sum = min; sum <= max; sum++) {
      const count = Math.floor((op === 'sub' ? sum : sum - 1) / step);
      // Bis 20 jede Zerlegung einzeln gewichten. Darüber wie bisher
      // den ganzen Zahlenraum unabhängig von der Anzahl der Zerlegungen nutzen.
      for (let b = step; b <= count * step; b += step) {
        const a = op === 'add' ? sum - b : sum;
        add({ a, b, op, answer: op === 'add' ? sum : sum - b }, level === 'small' ? 1 : 1 / count);
      }
    }
  } else {
    // Jede Division stammt aus einem zulässigen Produkt.
    const table = level === 'small' || level === 'large';
    const limit = level === 'large' ? 20 : 10;
    for (let b = table ? 1 : 2; b <= limit; b++) {
      const first = table ? 1 : Math.ceil(min / b);
      const last = table ? limit : Math.min(100, Math.floor(max / b));
      for (let a = first; a <= last; a++) {
        if (level === 'large' && Math.max(a, b) <= 10) continue;
        // Wie beim bisherigen Vertauschen von 11…20 mit 1…20 sind Paare
        // mit zwei großen Faktoren auf zwei Wegen erreichbar.
        const scale = level === 'large' && Math.min(a, b) > 10 ? 2 : 1;
        add(op === 'mul' ? { a, b, op, answer: a * b } : { a: a * b, b, op, answer: a },
          table ? scale : 1 / (last - first + 1));
      }
    }
  }
  pools.set(key, pool);
  return pool;
}

function weightedIndex(pool, random) {
  const draw = fraction(random) * pool.at(-1).end;
  let low = 0, high = pool.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (draw < pool[mid].end) high = mid;
    else low = mid + 1;
  }
  return low;
}

export function makeProblem(levelId, opsArray, previous = null, random = Math.random) {
  validateProblemSettings(levelId, opsArray);
  const op = opsArray[integer(random, 0, opsArray.length - 1)];
  const pool = problemPool(levelId, op);
  const lastTotal = previous?.op === 'add' || previous?.op === 'mul' ? previous.answer : previous?.a;
  // Nur Merkmale der letzten Aufgaben weiterreichen. Kein Verweis auf
  // frühere Runden oder auf die Person, die eine Aufgabe bearbeitet hat.
  const recent = previous?.recent ?? (previous ? [fact(previous)] : []);
  // Die Rechenart steht fest. Bei einer konstanten Zufallsquelle nach
  // einigen Versuchen alle Kandidaten der Reihe nach prüfen.
  let index;
  for (let i = 0; i < randomAttempts + pool.length; i++) {
    index = i < randomAttempts ? weightedIndex(pool, random) : (index + 1) % pool.length;
    const task = pool[index].problem;
    if ((op === 'add' || op === 'mul' ? task.answer : task.a) === lastTotal) continue;
    const next = fact(task);
    if (recent.some(old => old.key === next.key || (old.one && next.one) ||
      (next.equal && old.equal === next.equal))) continue;
    return { ...task, recent: [next, ...recent.slice(0, historyLimit - 1)] };
  }
  throw new RangeError('Keine passende Aufgabe verfügbar.');
}

export function createRound(ids, random = Math.random) {
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
    !Array.from(ids).every(id => Number.isSafeInteger(id) && id >= 0)) {
    throw new RangeError('Die Runde braucht mindestens eine Person und eindeutige Platznummern.');
  }
  const total = ids.length;
  let waiting = [...ids];
  let retry = [];
  let current = null;
  let last = null;

  function finish(correct) {
    if (current === null) throw new Error('Zuerst eine Person ziehen.');
    if (!correct) retry.push(current);
    last = current;
    current = null;
    if (waiting.length === 0) {
      waiting = retry;
      retry = [];
    }
  }

  return {
    get total() { return total; },
    get remaining() { return waiting.length + retry.length + Number(current !== null); },
    get current() { return current; },
    draw() {
      if (current !== null) throw new Error('Der aktuelle Zug ist noch offen.');
      if (!waiting.length) throw new Error('Alle sitzen bereits.');
      // Bei einem neuen Durchgang steht die zuletzt gezogene Person, falls
      // weiterhin im Spiel, am Ende der Liste. Für einen Zug dort aussetzen.
      const skipLast = waiting.length > 1 && waiting.at(-1) === last;
      const index = integer(random, 0, waiting.length - 1 - Number(skipLast));
      current = waiting[index];
      waiting[index] = waiting.at(-1);
      waiting.pop();
      return current;
    },
    submit(value, expected) {
      if (!Number.isSafeInteger(value) || !Number.isSafeInteger(expected)) {
        throw new RangeError('Gib eine ganze Zahl ein.');
      }
      const correct = value === expected;
      finish(correct);
      return correct;
    },
    pass() { finish(false); },
  };
}
