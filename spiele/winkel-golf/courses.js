import { endDirection, point } from '../../src/math/angles.js';

// Feste Bahnen, Version 1. Eine zweite Drehung beginnt genau am ersten Loch.
function hole(id, name, garden, start, ...shots) {
  const parts = shots.map(([base, direction, angle, distance], index) => {
    const pose = { base, direction, angle };
    const [dx, dy] = point(endDirection(pose), distance);
    const target = [start[0] + dx, start[1] + dy];
    const part = { id: id + '-' + index, ...pose, start, target, distance, tolerance: 10 };
    start = target;
    return part;
  });
  return { id, name, garden, parts };
}

export const courses = [
  {
    id: 'schulgarten',
    name: 'Schulgarten',
    holes: [
      hole('seerosen', 'Seerosenbucht', 'pond', [244, 365], [0, 1, 30, 460]),
      hole('klee', 'Kleewiese', 'clover', [555, 352], [55, 1, 90, 345]),
      hole('duene', 'Sanddüne', 'dune', [340, 304], [170, -1, 135, 338]),
      hole('apfel', 'Apfelhain', 'orchard', [455, 265], [155, 1, 180, 315]),
      hole('laub', 'Ahornkurve', 'autumn', [450, 265], [20, -1, 225, 318]),
      hole('libelle', 'Libellenteich', 'lagoon', [352, 253], [70, 1, 315, 350]),
    ],
  },
  {
    id: 'ecke',
    name: 'Um die Ecke',
    holes: [
      hole('rose', 'Rosenbogen', 'rose', [255, 315], [330, 1, 60, 270], [210, 1, 120, 270]),
      hole('stein', 'Steingarten', 'rock', [652, 310], [65, 1, 105, 300], [215, -1, 205, 320]),
      hole('gold', 'Goldene Schleife', 'gold', [235, 240], [90, -1, 115, 260], [310, -1, 275, 282]),
    ],
  },
];
