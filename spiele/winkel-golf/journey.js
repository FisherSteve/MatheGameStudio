import { bankShot } from './banks.js';
import { nextShot } from './routes.js';

// Bei Folgeschlägen ändert sich die Geometrie, die Kennung bleibt gleich.
export function stageIndex(hole, part) {
  return hole.parts.findIndex(template => template.id === part.id);
}

export function intermediate(hole, part) {
  return hole.route && part.id !== hole.parts.at(-1).id;
}

// Die Bahnvorlage bleibt unangetastet. Nur eine ausdrücklich aufgelöste
// Fehlposition darf durch das Musterziel des aktuellen Schlags ersetzt werden.
export function continuation(hole, part, attempt, disclosed) {
  if (!intermediate(hole, part)) return null;
  const index = stageIndex(hole, part) + 1;
  if (attempt.zone >= 2 && (disclosed || attempt.typeOK !== false)) {
    const end = bankShot(part, attempt.guess).points.at(-1);
    const next = nextShot(hole, index, end);
    if (next) return { part: next, example: false };
  }
  if (!disclosed) return null;
  const next = nextShot(hole, index, part.target);
  return next ? { part: next, example: true } : null;
}
