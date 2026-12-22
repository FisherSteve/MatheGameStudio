import { bankHole, bankShot } from './banks.js';

function shot(hole, index, bank, start, angle, distance) {
  const { id, name, garden } = hole;
  const [part] = bankHole(id, name, garden, bank, start, angle, distance).parts;
  return { ...part, id: id + '-' + index };
}

// Die Vorlage beschreibt den Weg bei lauter Volltreffern.
function route(id, name, garden, start, ...shots) {
  const hole = { id, name, garden, route: true };
  hole.parts = shots.map(([bank, angle, distance], index) => {
    const part = shot(hole, index, bank, start, angle, distance);
    start = part.target;
    return part;
  });
  return hole;
}

export const routeCourses = [
  {
    id: 'doppelbande', name: 'Zwei Schläge',
    holes: [
      route('rosenkehre', 'Rosenkehre', 'rose', [156, 241], ['top', 50, 614], ['top', 115, 691]),
      route('apfelsprung', 'Apfelsprung', 'orchard', [551, 304], ['bottom', 120, 501], ['top', 55, 698]),
      route('felsenpass', 'Felsenpass', 'rock', [603, 307], ['bottom', 120, 555], ['left', 103, 707]),
    ],
  },
  {
    id: 'dreierbande', name: 'Drei Schläge',
    holes: [
      route('kleeweg', 'Kleeweg', 'clover', [397, 287],
        ['bottom', 111, 511], ['top', 56, 603], ['top', 119, 764]),
      route('duenenwind', 'Dünenwind', 'dune', [428, 224],
        ['top', 74, 472], ['bottom', 116, 539], ['left', 102, 754]),
      route('herbstfinale', 'Herbstfinale', 'autumn', [495, 307],
        ['bottom', 107, 483], ['top', 67, 585], ['right', 76, 828]),
    ],
  },
];

export function nextShot(hole, index, start) {
  const template = hole.parts[index];
  if (!template || !Array.isArray(start) || start.length !== 2) return null;
  const [x, y] = start;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x <= 36 || x >= 864 || y <= 36 || y >= 504) return null;
  const { bank, target, bounce, base } = template;
  // Vom wirklichen Ballende zum Spiegelbild des nächsten Planziels.
  // Der Startstrahl zeigt waagerecht nach rechts oder senkrecht nach oben.
  const axis = base === 0 ? 1 : 0;
  const along = base === 0 ? target[0] - x : y - target[1];
  const across = Math.abs(start[axis] + target[axis] - 2 * bounce[axis]);
  const distance = Math.hypot(along, across);
  const angle = Math.round(Math.atan2(across, along) * 180 / Math.PI);
  // Erst jetzt das Ziel für den ganzzahligen Abschlag setzen. Die Ballmitte bleibt stehen.
  const part = shot(hole, index, bank, [x, y], angle, distance);
  return bankShot(part, angle).holed ? part : null;
}
