function checkLength(metres) {
  if (!Number.isInteger(metres) || metres < 1 || metres > 11) {
    throw new RangeError('Eine Seite muss 1 bis 11 ganze Meter lang sein.');
  }
}

export function rectangle(width) {
  checkLength(width);
  const depth = 12 - width;
  return { width, depth, area: width * depth, perimeter: 2 * (width + depth) };
}

// Mittelpunkte in Metern ab vorne links, x nach rechts, z nach hinten.
function sides({ width, depth }) {
  const horizontal = z => Array.from({ length: width }, (_, i) => ({ x: i + 0.5, z, axis: 'x' }));
  const vertical = x => Array.from({ length: depth }, (_, i) => ({ x, z: i + 0.5, axis: 'z' }));
  return { front: horizontal(0), right: vertical(width), back: horizontal(depth), left: vertical(0) };
}

function walk({ front, right, back, left }) {
  return [...front, ...right, ...back.slice().reverse(), ...left.slice().reverse()];
}

function fenceMoves(before, after) {
  // Ordne die alten Stücke ihren künftigen Seiten zu. Nur die beiden
  // umgesteckten Endstücke wechseln dabei ihre Richtung.
  const { front, right, back, left } = sides(before);
  if (after.width < before.width) {
    right.push(front.pop());
    left.push(back.pop());
  } else {
    front.push(right.pop());
    back.push(left.pop());
  }
  const sources = walk({ front, right, back, left });
  return walk(sides(after)).map((to, index) => {
    const from = sources[index];
    return { from, to, lifted: from.axis !== to.axis, index };
  });
}

export function plan(width, delta) {
  if (delta !== 1 && delta !== -1) throw new RangeError('Ändere die Breite um genau einen Meter.');
  const before = rectangle(width);
  const after = rectangle(width + delta);
  const w = Math.min(before.width, after.width);
  const d = Math.min(before.depth, after.depth);
  const shared = [];
  for (let z = 0.5; z < d; z++) {
    for (let x = 0.5; x < w; x++) shared.push({ x, z });
  }

  // Vom gemeinsamen Eck aus paaren. Übrige Felder bilden einen zusammenhängenden Streifen.
  const column = Array.from({ length: d }, (_, i) => ({ x: w + 0.5, z: d - 0.5 - i }));
  const row = Array.from({ length: w }, (_, i) => ({ x: w - 0.5 - i, z: d + 0.5 }));
  return {
    before, after, segments: fenceMoves(before, after), shared,
    removed: delta < 0 ? column : row,
    added: delta < 0 ? row : column,
    difference: after.area - before.area,
  };
}

// Alte Platten einmal zuordnen. Was dann fehlt oder übrig bleibt,
// lässt sich unabhängig von den beiden Flächenprodukten zählen.
export function compareTiles({ removed, added }) {
  const moved = Math.min(removed.length, added.length);
  return { moved, missing: added.length - moved, extra: removed.length - moved };
}

// Die Folgeaufgabe vergleicht mit 6 m × 4 m. Auch gleiche Flächen widerlegen „immer größer“.
export function checkClaim(width, depth) {
  checkLength(width);
  checkLength(depth);
  const perimeter = 2 * (width + depth);
  const area = width * depth;
  return { perimeter, area, valid: perimeter === 22 && area <= 24 };
}
