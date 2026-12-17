export const LEVELS = [
  { id: 'small', label: 'Kleines 1×1', hint: 'Faktoren von 1 bis 10. Plus und Minus bis 20.' },
  { id: 'large', label: 'Großes 1×1', hint: 'Faktoren von 1 bis 20, einer über 10. Plus und Minus bis 100.' },
  { id: 'hundred', label: 'Bis 100', hint: 'Alle Aufgaben bis 100. Mal und geteilt mit 2 bis 10.' },
  { id: 'thousand', label: 'Bis 1.000', hint: 'Plus und Minus in Zehnerschritten. Mal und geteilt mit 2 bis 10.' },
];

export const OPS = ['add', 'sub', 'mul', 'div'];
const sums = { small: [2, 20], large: [21, 100], hundred: [21, 100], thousand: [101, 1000] };

// Eine gesperrte Zahl direkt überspringen, auch bei einer konstanten Zufallsquelle.
function integer(random, min, max, exclude) {
  const skip = Number.isInteger(exclude) && exclude >= min && exclude <= max;
  const count = max - min + 1 - Number(skip);
  const value = count === 1 ? 0 : random();
  if (!(Number.isFinite(value) && value >= 0 && value < 1)) {
    throw new RangeError('Ungültiger Zufallswert.');
  }
  const n = min + Math.floor(value * count);
  return skip && n >= exclude ? n + 1 : n;
}

export function validateProblemSettings(levelId, opsArray) {
  if (!LEVELS.some(level => level.id === levelId)) throw new RangeError('Unbekannte Schwierigkeit.');
  if (!Array.isArray(opsArray) || !opsArray.length || new Set(opsArray).size !== opsArray.length ||
    !Array.from(opsArray).every(op => OPS.includes(op))) {
    throw new RangeError('Wähle mindestens eine gültige Rechenart.');
  }
}

export function makeProblem(levelId, opsArray, previous = null, random = Math.random) {
  validateProblemSettings(levelId, opsArray);
  const op = opsArray[integer(random, 0, opsArray.length - 1)];
  // Auch eine Tausch- oder Umkehraufgabe würde die Lösung direkt verraten.
  const lastTotal = previous?.op === 'add' || previous?.op === 'mul' ? previous.answer : previous?.a;

  if (op === 'add' || op === 'sub') {
    const [min, max] = sums[levelId];
    const sum = integer(random, min, max, lastTotal);
    const step = levelId === 'thousand' ? 10 : 1;
    const maxTerm = op === 'sub' ? sum : sum - 1;
    const b = step * integer(random, 1, Math.floor(maxTerm / step));
    return op === 'add' ? { a: sum - b, b, op, answer: sum } : { a: sum, b, op, answer: sum - b };
  }

  // Division entsteht aus einer zulässigen Multiplikation, immer ohne Rest.
  let a, b;
  if (levelId === 'small' || levelId === 'large') {
    const large = levelId === 'large';
    const limit = large ? 20 : 10;
    b = integer(random, 1, limit);
    a = integer(random, large ? 11 : 1, limit, lastTotal / b);
    if (large && integer(random, 0, 1)) [a, b] = [b, a];
  } else {
    b = integer(random, 2, 10);
    const [min, max] = sums[levelId];
    a = integer(random, Math.ceil(min / b), Math.min(100, Math.floor(max / b)), lastTotal / b);
  }
  return op === 'mul' ? { a, b, op, answer: a * b } : { a: a * b, b, op, answer: a };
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
