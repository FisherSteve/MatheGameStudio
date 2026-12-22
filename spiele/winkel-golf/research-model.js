import { parseAngle } from '../../src/math/angles.js';
import { bankCourse } from './banks.js';

export const researchCourse = {
  id: 'forschung', name: 'Winkel erforschen',
  holes: [
    { id: 'scheitelwinkel', name: 'Scheitelwinkel' },
    { id: 'stufenwinkel', name: 'Stufenwinkel' },
    { id: 'wechselwinkel', name: 'Wechselwinkel' },
    { id: 'lot', name: 'Abprall am Lot' },
  ],
};

// S = Start, B = Bande. Vom rechten Strahl aus zählen die vier Sektoren
// in Richtung Bande. S0 und S1 sowie B2 und B3 liegen zwischen den Parallelen.
const pairs = [
  ['kleekante', 'S0', ['S2', 'S1', 'B2', 'B0']],
  ['goldkante', 'B2', ['S0', 'B0', 'S2', 'B3']],
  ['sandbogen', 'S1', ['B1', 'B3', 'S3', 'S0']],
];
const reflections = ['kleekante', 'spiegelteich', 'goldkante'];

function diagram(id) {
  const { name, garden, parts: [part] } = bankCourse.holes.find(h => h.id === id);
  return { name, garden, angle: part.angle, direction: part.direction };
}

export function partner(topic, reference) {
  const [point, sector] = reference;
  const other = point === 'S' ? 'B' : 'S';
  const opposite = (Number(sector) + 2) % 4;
  if (topic === 'scheitelwinkel') return point + opposite;
  if (topic === 'stufenwinkel') return other + sector;
  if (topic === 'wechselwinkel') return other + opposite;
  throw new RangeError('Unbekanntes Winkelpaar');
}

export function sectorAngles({ angle, direction }, code) {
  const i = Number(code[1]);
  const limits = [0, angle, 180, 180 + angle, 360];
  return { base: direction * limits[i], direction, angle: limits[i + 1] - limits[i] };
}

function taskFor({ id, index, practice, counter }) {
  if (id === 'lot') {
    const field = diagram(reflections[index]);
    return { ...field, kind: 'lot', expected: Math.abs(90 - field.angle) };
  }
  // Beim erneuten Üben wechseln sowohl die Buchstaben als auch die
  // Reihenfolge der Bahnen und damit der Nebenwinkel der Gegenprobe.
  const [hole, reference, codes] = pairs[(index + practice) % pairs.length];
  const field = diagram(hole);
  const given = sectorAngles(field, reference).angle;
  if (counter) {
    const target = codes.find(code => code[0] === reference[0] && code !== partner('scheitelwinkel', reference));
    return { ...field, kind: 'counter', reference, given, target, expected: 180 - given };
  }
  const choices = codes.map((_, i) => codes[(i + practice) % codes.length]);
  const target = partner(id, reference);
  return { ...field, kind: 'pair', given, reference, choices, target, expected: 'ABCD'[choices.indexOf(target)] };
}

export function newRound(id, practice = 0) {
  const level = researchCourse.holes.find(h => h.id === id);
  if (!level) throw new RangeError('Unbekanntes Forschungslevel');
  const round = { ...level, practice, index: 0, results: [], mistake: false, solved: false, inputs: [] };
  round.task = taskFor(round);
  return round;
}

export function checkResearch(round, answers) {
  if (round.solved) return false;
  const { kind, expected } = round.task;
  let correct;
  if (kind === 'pair') {
    if (answers.length !== 1 || !/^[A-D]$/.test(answers[0])) throw new RangeError('Wähle A, B, C oder D.');
    round.choice = answers[0];
    correct = round.choice === expected;
  } else {
    const values = answers.map(parseAngle);
    if (values.length !== (kind === 'lot' ? 2 : 1) || values.some(value => value > 180)) {
      throw new RangeError('Gib ganze Gradzahlen von 0 bis 180 ein.');
    }
    correct = values.every(value => value === expected);
  }
  if (!correct) {
    round.mistake = true;
    return false;
  }
  round.solved = true;
  // Das letzte Winkelpaar und seine Gegenprobe teilen sich einen Stern.
  if (kind !== 'pair' || round.index !== 2) round.results.push(!round.mistake);
  return true;
}

export function advanceResearch(round) {
  if (!round.solved || round.results.length === 3) return false;
  round.counter = round.index === 2;
  if (!round.counter) {
    round.index++;
    round.mistake = false;
  }
  round.inputs = [];
  round.choice = null;
  round.solved = false;
  round.task = taskFor(round);
  return true;
}
