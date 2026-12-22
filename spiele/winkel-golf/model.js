import { angleType, checkAnswer, parseAngle } from '../../src/math/angles.js';
import { bankShot } from './banks.js';

export const cupTolerance = 3;
const gold = 5;
const silver = 8;

// Bei gleicher Schlagweite entspricht die Abweichung der Sehne am Ziel.
export function zoneRadius(part, stars) {
  const degrees = stars === 3 ? gold : silver;
  return 2 * part.distance * Math.sin(degrees * Math.PI / 360);
}

export const kinds = [
  ['spitz', 45], ['recht', 90], ['stumpf', 120], ['gestreckt', 180], ['überstumpf', 250],
].map(([label, sample]) => ({ label, sample, type: angleType(sample) }));

export function score(part, kind, input, hints = 0, askType = true) {
  if (askType && !kinds.includes(kind)) throw new RangeError('Wähle zuerst eine Winkelart.');
  const guess = parseAngle(input);
  if (part.bank && guess > 180) throw new RangeError('Wähle für den Bandenschlag 0° bis 180°.');
  const { difference } = checkAnswer(guess, part.angle);
  const error = Math.abs(difference);
  const typeOK = askType ? kind.type === angleType(part.angle) : null;
  const inRange = error <= part.tolerance;
  const shot = part.bank ? bankShot(part, guess) : null;
  const holed = shot ? shot.holed : error <= cupTolerance;
  // Das Loch bleibt klein. Auch am Rand einer Wertungszone wird der Ball
  // nur dort gewertet, wo er nach einem gültigen Schlag wirklich liegt.
  const gap = shot ? Math.hypot(...shot.points.at(-1).map((v, i) => v - part.target[i])) : 0;
  const reaches = stars => !shot || (shot.points.length === 3 && gap <= zoneRadius(part, stars) + 1e-8);
  const zone = error <= gold && reaches(3) ? 3 : error <= silver && reaches(2) ? 2 : Number(inRange);
  return { kind: askType ? kind : null, guess, hints, difference, error, typeOK, inRange, holed, zone };
}

export function describeError({ difference, error }) {
  if (difference === 0) return 'Genau getroffen!';
  return error + '° zu ' + (difference > 0 ? 'groß' : 'klein');
}

// Erst eine gelöste oder bewusst aufgedeckte Teilbahn wird fest gewertet.
export function possibleStars(tries) {
  return Math.max(1, 4 - tries);
}

export function finish(entry, revealed = false) {
  if (entry.result || (!revealed && (entry.last.zone < 2 || entry.last.typeOK === false))) return entry;
  return { ...entry, result: { stars: entry.earned, revealed, tries: entry.count } };
}

export function record(previous, attempt) {
  const best = previous?.best;
  const better = !best || attempt.error < best.error ||
    (attempt.error === best.error && best.typeOK === false && attempt.typeOK !== false);
  const count = (previous?.count ?? 0) + 1;
  const earned = Math.min(attempt.zone, attempt.typeOK === false ? 1 : possibleStars(count));
  const entry = {
    count,
    earned: Math.max(previous?.earned ?? 0, earned),
    first: previous?.first ?? attempt,
    best: better ? attempt : best,
    last: attempt,
    result: previous?.result ?? null,
  };
  return attempt.holed && attempt.typeOK !== false ? finish(entry) : entry;
}

export function statistics(records, hiddenPart) {
  const finished = Array.from(records).filter(([id, item]) => item.result && id !== hiddenPart);
  const firsts = finished.map(([, item]) => item.first);
  const count = firsts.length;
  return {
    count, assessed: firsts.filter(a => a.typeOK !== null).length,
    correct: firsts.filter(a => a.typeOK).length,
    stars: finished.reduce((sum, [, entry]) => sum + entry.result.stars, 0),
    mean: count ? Math.round(firsts.reduce((sum, a) => sum + a.error, 0) * 10 / count) / 10 : null,
  };
}
