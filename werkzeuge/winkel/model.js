export {
  angleType, arcPath, checkAnswer, clampAngle, endDirection, parseAngle, point, rotate, turnDelta,
} from '../../src/math/angles.js';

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
