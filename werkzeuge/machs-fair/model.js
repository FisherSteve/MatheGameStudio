// Die Kassette enthält Sektornummern (ab 0). Ein Bit pro Symbol weist es A zu.
export const NAMES = ['Stern', 'Blitz', 'Mond', 'Sonne'];
export const WHEEL = Object.freeze([0, 1, 0, 2, 0, 1, 0, 3, 0, 2, 0, 1]);
export const TRANSFER = Object.freeze([0, 3, 1, 0, 2, 0, 1, 3, 0, 1]);
export const START = 9;
export const FAIR = 1;
export const EXAMPLE = Object.freeze([0, 5, 6, 8, 3, 0, 11, 4, 6, 1, 2, 8, 9, 10, 4, 5, 4, 0, 8, 7]);
export const teams = ['A', 'B'];
export const team = (rule, symbol) => rule & (1 << symbol) ? 'A' : 'B';
export const changeTeam = (rule, symbol) => rule ^ (1 << symbol);
// Winkel im Uhrzeigersinn ab der Mitte des obersten Feldes, in Radiant.
export function fieldAtAngle(wheel, angle) {
  const index = Math.round(angle * wheel.length / (2 * Math.PI));
  return (index % wheel.length + wheel.length) % wheel.length;
}
export const symbolAtAngle = (wheel,angle) => wheel[fieldAtAngle(wheel,angle)];
export const symbols = wheel => NAMES.map((_, i) => wheel.filter(s => s === i).length);
export const sectors = wheel => wheel.map((_, index) => index);
export const split = (rule, ids, wheel = WHEEL) => {
  const bins = { A: [], B: [] };
  for (const id of ids) bins[team(rule, wheel[id])].push(id);
  return bins;
};
export function chances(rule, wheel = WHEEL) {
  const { A, B } = split(rule, sectors(wheel), wheel);
  return { A: A.length, B: B.length, fair: A.length === B.length, all: wheel.length };
}

// Vollständige Blöcke von zwölf vermeiden eine Bevorzugung kleiner Nummern.
// Ein laufender Versuch zieht niemals während der Animation neue Treffer.
export function cassette(randomWord = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
  const limit = 2 ** 32 - 2 ** 32 % WHEEL.length;
  const ids = [];
  while (ids.length < 20) {
    const n = randomWord();
    if (!Number.isInteger(n) || n < 0 || n >= 2 ** 32) throw new RangeError('Ungültiger Zufallswert');
    if (n < limit) ids.push(n % WHEEL.length);
  }
  return Object.freeze(ids);
}

export function compareSeries(series) {
  const counts = series.map(ids => split(FAIR, ids).A.length);
  const a = counts.reduce((x, y) => x + y, 0);
  const n = counts.length * 20;
  // Absoluter Abstand zur Hälfte, auf denselben Nenner gebracht.
  const delta = Math.abs(2 * a - n) - counts.length * Math.abs(2 * counts[0] - 20);
  return { counts, a, n, distance: Math.sign(delta) };
}

// Eine Zeiteinheit reicht von der Wahl des Sektors bis zum Eintritt ins Fach.
// Beim Halt ist das Symbol sichtbar, aber der Punkt noch nicht gebucht.
export const GATE = 0.62;
export const HOLD = EXAMPLE.length - 1 + GATE;
export function play(ids, rule) {
  return { ids, rule, time: 0 };
}
export function advance(run, delta, step = false) {
  const t = run.time;
  const limit = run.ids === EXAMPLE && t < HOLD ? HOLD : run.ids.length;
  const next = Math.floor(t) + GATE;
  const target = step ? (t < next ? next : Math.floor(t) + 1) : t + Math.max(0, delta);
  run.time = Math.min(limit, target);
  return run.time === limit;
}
export function snapshot(run) {
  const count = Math.floor(run.time);
  const id = run.ids[count];
  const phase = run.time - count;
  return {
    bins: split(run.rule, run.ids.slice(0, count)), count, phase, id,
    held: run.ids === EXAMPLE && run.time === HOLD,
    done: count === run.ids.length,
    marked: run.time >= count + GATE,
  };
}
