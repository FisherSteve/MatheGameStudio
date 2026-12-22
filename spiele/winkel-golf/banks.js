import { endDirection, point } from '../../src/math/angles.js';

// Für die Ballmitte bleibt an jeder Seite der Innenrand (15) plus Radius (21) frei.
const min = [36, 36];
const max = [864, 504];
const sides = {
  top:    { axis: 1, edge: min[1], base: 0, direction: 1 },
  bottom: { axis: 1, edge: max[1], base: 0, direction: -1 },
  left:   { axis: 0, edge: min[0], base: 90, direction: 1 },
  right:  { axis: 0, edge: max[0], base: 90, direction: -1 },
};
const epsilon = 1e-9;

function velocity({ base, direction }, angle) {
  // Auch achsenparallele Strahlen exakt behandeln (z. B. cos(90°) ≈ 6e-17).
  return point(endDirection({ base, direction, angle }), 1).map(v => Math.abs(v) < 1e-14 ? 0 : v);
}

function advance(start, vector, length) {
  return start.map((value, i) => value + vector[i] * length);
}

// Die geradlinige Verlängerung über die Bande hinaus endet am Spiegelbild des Lochs.
function hole(id, name, garden, bank, start, angle, distance) {
  const { axis, edge, base, direction } = sides[bank];
  const vector = velocity({ base, direction }, angle);
  const bounce = advance(start, vector, (edge - start[axis]) / vector[axis]);
  const target = advance(start, vector, distance);
  target[axis] = 2 * edge - target[axis];
  const part = { id: id + '-0', bank, start, target, base, direction, angle, distance, tolerance: 10, bounce };
  return { id, name, garden, parts: [part] };
}

export { hole as bankHole };

// Die Fahne steht jeweils weiter von der Bande entfernt als der Abschlag.
// So kann der Ball auf dem Hinweg auch bei einer Fehlschätzung nicht ins Loch rollen.
export const bankCourse = {
  id: 'bande',
  name: 'Über Bande',
  holes: [
    hole('spiegelteich', 'Spiegelteich', 'pond', 'top', [190, 268], 45, 516 * Math.SQRT2),
    hole('kleekante', 'Kleekante', 'clover', 'bottom', [299, 247], 55, 700),
    hole('apfelkurve', 'Apfelkurve', 'orchard', 'right', [610, 362], 70, 620),
    hole('sandbogen', 'Sandbogen', 'dune', 'bottom', [558, 321], 135, 420 * Math.SQRT2),
    hole('rosentor', 'Rosentor', 'rose', 'left', [290, 270], 103, 655),
    hole('goldkante', 'Goldkante', 'gold', 'top', [602, 289], 123, 685),
  ],
};

// Bei gleicher Rollstrecke ist die Sehne für 2° der Abstand zum Lochmittelpunkt.
export function bankRadius(part) {
  return 2 * part.distance * Math.sin(Math.PI / 180);
}

function leg(start, vector, remaining) {
  const toEdge = vector.map((v, i) => v === 0 ? Infinity : ((v > 0 ? max[i] : min[i]) - start[i]) / v);
  const length = Math.min(remaining, ...toEdge);
  const end = advance(start, vector, length).map((value, i) => Math.max(min[i], Math.min(max[i], value)));
  return { end, length };
}

export function bankShot(part, guess) {
  if (!Number.isInteger(guess) || guess < 0 || guess > 180) {
    throw new RangeError('Gib eine ganze Zahl von 0 bis 180 ein.');
  }
  const { axis, edge } = sides[part.bank];
  const vector = velocity(part, guess);
  const { end, length } = leg(part.start, vector, part.distance);
  const points = [part.start, end];
  const touched = Math.abs(end[axis] - edge) <= epsilon;
  if (!touched || part.distance - length <= epsilon) return { points, touched, holed: false };

  // Nur die Komponente senkrecht zur getroffenen Bande wechselt das Vorzeichen.
  vector[axis] *= -1;
  const last = leg(end, vector, part.distance - length);
  if (last.length <= epsilon) return { points, touched, holed: false }; // Ecke
  points.push(last.end);
  const gap = Math.hypot(last.end[0] - part.target[0], last.end[1] - part.target[1]);
  return { points, touched, holed: gap <= bankRadius(part) + epsilon };
}
