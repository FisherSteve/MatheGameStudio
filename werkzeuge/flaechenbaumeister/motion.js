// Ein gemeinsamer Zeitstrahl für Bewegung, Standbilder und die Ersatzansicht.
// Nur die Lage der Teile wird interpoliert. Maße gelten an den geschlossenen Enden.
const clamp = t => Math.max(0, Math.min(1, t));
export const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const mix = (a, b, t) => a + (b - a) * t;
const angle = point => point.axis === 'z' ? Math.PI / 2 : 0;

export function frame(plan, time, grid, top) {
  const { before, after, segments, added, removed, shared } = plan;
  const overhead = top ?? smooth(time - 3);
  const closed = time === 0 ? before : time >= 2 ? after : null;
  // Beide parallelen Seiten bekommen dieselbe Breite. Die blauen Stücke
  // stammen in Vorschau und Umbau aus derselben Zuordnung.
  const front = time === 0 ? { from: before.width, to: after.width } : null;
  const walked = clamp(time - 2) * segments.length;
  const parts = segments.map(({ from, to, lifted, index }) => {
    const move = lifted ? smooth((time - 1.21) / .56) : smooth((time - 1) / .43);
    const y = lifted ? 1.22 * (smooth(time) - smooth((time - 1.77) / .23)) : 0;
    return {
      x: mix(from.x, to.x, move), z: mix(from.z, to.z, move), y,
      angle: mix(angle(from), angle(to), move),
      highlight: lifted && time <= 2,
      passed: time > 2 && time <= 3 && index < Math.floor(walked),
    };
  });

  const tiles = [];
  if (grid && time > 4) {
    for (const cell of shared) tiles.push({ ...cell, y: 0, kind: 'base' });
    // Leere Zielplätze liegen unter den bewegten Platten.
    for (const cell of added) tiles.push({ ...cell, y: 0, kind: 'slot' });
    removed.forEach((start, i) => {
      const end = added[i] ?? start;
      const t = smooth((time - 5) * 1.65 - .65 * i / Math.max(1, Math.min(added.length, removed.length) - 1));
      tiles.push({
        x: mix(start.x, end.x, t), z: mix(start.z, end.z, t),
        y: end === start ? 0 : .45 * Math.sin(Math.PI * t), kind: 'move',
      });
    });
  }
  let light = null;
  if (time > 2 && time <= 3) {
    const index = Math.min(23, Math.floor(walked));
    const { x, z, angle } = parts[index];
    const along = (walked - index - .5) * (index < 12 ? 1 : -1);
    light = { x: x + along * Math.cos(angle), z: z + along * Math.sin(angle) };
  }
  return { before, after, time, overhead, closed, front, parts, light, walked, tiles, scale: smooth(time - 4) };
}
