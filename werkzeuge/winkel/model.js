// Winkelmaß in ganzen Grad. Nur die räumliche Richtung ist zyklisch.
function validate(value) {
  if (!Number.isInteger(value) || value < 0 || value > 360) {
    throw new RangeError('Gib eine ganze Zahl von 0 bis 360 ein.');
  }
  return value;
}

export function parseAngle(text) {
  const digits = text.trim();
  return validate(/^\d+$/.test(digits) ? Number(digits) : NaN);
}

export function angleType(angle) {
  validate(angle);
  if (angle === 0) return 'Nullwinkel';
  if (angle < 90) return 'Spitzer Winkel';
  if (angle === 90) return 'Rechter Winkel';
  if (angle < 180) return 'Stumpfer Winkel';
  if (angle === 180) return 'Gestreckter Winkel';
  if (angle < 360) return 'Überstumpfer Winkel';
  return 'Vollwinkel';
}

export function rotate(base, delta) {
  return ((base + delta) % 360 + 360) % 360;
}

export function clampAngle(angle) {
  return Math.max(0, Math.min(360, angle));
}

export function turnDelta(from, to) {
  const delta = rotate(to, -from);
  return delta > 180 ? delta - 360 : delta;
}

// Mathematisch positiv gegen den Uhrzeigersinn, im SVG zeigt y nach unten.
export function endDirection({ base, direction, angle }) {
  return rotate(base, direction * angle);
}

export function point(degrees, radius) {
  const radians = degrees * Math.PI / 180;
  return [radius * Math.cos(radians), -radius * Math.sin(radians)];
}

export function arcPath(pose, radius) {
  const { angle, base, direction } = pose;
  if (!angle) return '';
  const endpoint = degrees => point(degrees, radius).join(' ');
  const command = `A${radius} ${radius} 0 ${angle > 180 && angle < 360 ? 1 : 0} ${direction === 1 ? 0 : 1} `;
  // Ein einzelner SVG-Bogen zwischen identischen Punkten wäre unsichtbar.
  const half = angle === 360 ? command + endpoint(rotate(base, 180)) : '';
  return 'M' + endpoint(base) + half + command + endpoint(endDirection(pose));
}

export function checkAnswer(answer, target) {
  const difference = validate(answer) - validate(target);
  return { difference, exact: difference === 0 };
}

const fractions = [
  [1, 12, 'eine Zwölfteldrehung'],
  [1, 8, 'eine Achteldrehung'],
  [1, 6, 'eine Sechsteldrehung'],
  [1, 4, 'eine Vierteldrehung'],
  [1, 3, 'eine Dritteldrehung'],
  [3, 8, 'drei Achtel einer Drehung'],
  [1, 2, 'eine halbe Drehung'],
  [5, 8, 'fünf Achtel einer Drehung'],
  [2, 3, 'zwei Drittel einer Drehung'],
  [3, 4, 'eine Dreivierteldrehung'],
  [5, 6, 'fünf Sechstel einer Drehung'],
  [7, 8, 'sieben Achtel einer Drehung'],
  [1, 1, 'eine ganze Drehung'],
];

const tasks = {
  set: fractions.map(([parts, total, name]) => ({
    target: 360 * parts / total,
    prompt: `Stelle ${name} ein.`,
  })),
  estimate: Array.from({ length: 73 }, (_, i) => ({
    target: i * 5,
    prompt: 'Wie groß ist der Winkel?',
  })),
};

export function nextTask(mode, previous, random = Math.random) {
  const options = tasks[mode].filter(task => task.target !== previous);
  return options[Math.floor(random() * options.length)];
}
