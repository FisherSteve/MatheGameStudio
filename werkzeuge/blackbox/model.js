// Dieselben Regeln liefern Rechenprobe, Beschriftung und den Inhalt der Schächte.
export const rules = {
  A: { start: 1, gain: 2 },
  B: { start: 1, gain: 1 },
  C: { start: 2, gain: 1 },
};

export const inputs = [0, 1, 2];
export const machines = ['A', 'C'];
export const lastHub = 4;
export const lastStep = 7;

export function value(rule, x) {
  return rule.start + x * rule.gain;
}

export function term(rule) {
  return `${rule.gain === 1 ? '' : rule.gain}x + ${rule.start}`;
}

export function outcomes(set, x) {
  return Object.values(set).map(rule => value(rule, x));
}

// Derselbe Vergleich mit Würfeln, als Zuwachsfrage nach der Tabelle
// oder rückwärts aus den beiden Messwerten des linken Turms.
export function towerAnswers(task) {
  const [left, right] = machines.map(key => rules[key]);
  if (task === 'back') {
    const two = value(left, 2);
    const gain = (value(left, 4) - two) / 2;
    return [gain, two - 2 * gain];
  }
  if (task === 'gain') return [left.gain, right.gain];
  if (task === 'next' || task === 'double') {
    return [left, right].map(rule => value(rule, task === 'next' ? 2 : 4));
  }
  throw new RangeError('Ungültige Turmaufgabe');
}

export function separates(set, x) {
  const values = outcomes(set, x);
  return new Set(values).size === values.length;
}

// Der Messwert darf die geheime Regel auch im Fall einer Kollision nicht benennen.
export function measure(key, x) {
  if (!Object.hasOwn(rules, key) || !inputs.includes(x)) throw new RangeError('Ungültiger Test');
  return { x, y: value(rules[key], x) };
}

export function candidates({ x, y }) {
  return Object.keys(rules).filter(key => value(rules[key], x) === y);
}

export const records = { D: [7, 13], E: [6, 10], F: [7, 11] };
export const transfer = Object.fromEntries(Object.entries(records).map(([id, [two, four]]) => {
  const gain = (four - two) / 2;
  return [id, { gain, start: two - 2 * gain }];
}));

// Eine Vermutung am gegebenen Messwert prüfen. Bei einem falschen Tipp
// zeigen wir dessen Konsequenz für die zweite Messung, keine Musterlösung.
export function traceGuess(field, guess) {
  if (!['gain', 'start'].includes(field) || !Number.isInteger(guess) || guess < 0 || guess > 9) {
    throw new RangeError('Ungültiger Tipp');
  }
  const [two, four] = records.D;
  const forGain = field === 'gain';
  const start = forGain ? two : guess;
  const gain = forGain ? guess : transfer.D.gain;
  const counts = [start, start + gain, start + 2 * gain];
  const target = forGain ? four : two;
  return { counts, gain, target, matches: counts[2] === target };
}

// Schritte 1–4 sind Hübe. 5–7 sortieren vorhandene Pakete von oben nach unten.
// Beim Rückweg wird zuerst wieder eingesetzt. Ein Zyklus ist in beiden Richtungen
// dieselbe Bewegung. Erst am Ziel gilt der neue Schritt als abgeschlossen.
export function frame(from, to = from, progress = 0) {
  if (![from, to].every(s => Number.isInteger(s) && s >= 0 && s <= lastStep)
      || Math.abs(from - to) > 1 || !(progress >= 0 && progress <= 1)) {
    throw new RangeError('Unzulässiger Maschinenzustand');
  }
  const step = progress === 1 ? to : from;
  const x = Math.min(step, lastHub);
  const position = from + (to - from) * progress;
  const cycle = Math.max(from, to);
  const t = from > to ? 1 - progress : progress;
  const stations = machines.map(key => {
    const rule = rules[key];
    const moved = Math.max(0, step - lastHub);
    let tray = moved * rule.gain;
    let shaft = value(rule, x) - tray;
    let grip = 0;
    // Unveränderte Eigentümerschaft auch während der Fahrt zur Ablage.
    if (cycle > lastHub && from !== to && t > 0.18 && t < 0.82) {
      grip = rule.gain;
      if (from < to) shaft -= grip;
      else tray -= grip;
    }
    return { key, x, y: value(rule, x), shaft, tray, grip };
  });
  return { step, x, position, stations };
}
