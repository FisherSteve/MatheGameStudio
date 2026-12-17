import { displayValue, sectors } from './model.js';

export const colors = [
  '#4fd1b6', '#ffbf54', '#83baff', '#ff8b79', '#ba9bff', '#b9db5e',
  '#ff99c8', '#52d2ed', '#ffa758', '#a8aafa', '#91e398', '#e3b18d',
];

const radius = 265;
const radians = Math.PI / 180;
const ink = '#102f40';

function svg(parent, tag, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent.append(element);
  return element;
}

function point(degrees, distance) {
  return [distance * Math.sin(degrees * radians), -distance * Math.cos(degrees * radians)];
}

function curve(start, end, r) {
  const arc = to => 'A' + r + ' ' + r + ' 0 0 1 ' + point(to, r);
  // Zwei Teilbögen zeichnen auch bei 360° einen vollständigen Kreis.
  return arc((start + end) / 2) + arc(end);
}

function line(parent, d, width, extra = {}) {
  svg(parent, 'path', { d, fill: 'none', stroke: ink, 'stroke-width': width, ...extra });
}

// Jede Textbox bleibt im Kreis und zwischen den eigenen beiden Strahlen.
// Bei überstumpfen Sektoren genügt die enthaltene Halbkreisscheibe.
function fits(box, middle, span) {
  for (const x of [box.x - 6, box.x + box.width + 6]) {
    for (const y of [box.y - 6, box.y + box.height + 6]) {
      const along = x * Math.sin(middle) - y * Math.cos(middle);
      const across = x * Math.cos(middle) + y * Math.sin(middle);
      if (Math.hypot(x, y) > radius - 5 || along < 61 ||
          Math.atan2(Math.abs(across), along) > Math.min(180, span) * radians / 2) return false;
    }
  }
  return true;
}

function label(parent, { row, start, end }, keys, minFont) {
  const mid = (start + end) / 2;
  const group = svg(parent, 'g', { 'text-anchor': 'middle', 'pointer-events': 'none' });
  const lines = keys.map(key => {
    const text = svg(group, 'text', { 'font-weight': key === 'name' ? 650 : 750 });
    text.textContent = displayValue(row, key);
    return text;
  });
  const sizes = [...new Set([30, 26, 22, minFont].filter(size => size >= minFont))];
  const heights = new Map();
  // Nur so viele Zeilen wie lesbar. Alle Werte bleiben in der Tabellenlegende.
  for (let count = lines.length; count > 0; count--) {
    for (const size of sizes) {
      group.setAttribute('font-size', size);
      if (!heights.has(size)) heights.set(size, Math.max(...lines.map(text => text.getBBox().height)) + 1);
      for (const distance of [164, 186, 142, 208]) {
        const [x, y] = point(mid, distance);
        lines.forEach((text, i) => {
          text.setAttribute('x', x);
          text.setAttribute('y', y + size * .34 + (i - (count - 1) / 2) * heights.get(size));
        });
        if (fits(group.getBBox(), mid * radians, end - start)) return count === keys.length;
      }
    }
    lines.pop().remove();
  }
  group.remove();
  return keys.length === 0;
}

export function draw(pie, data, { selected, order, base, arc, ticks, keys }) {
  const pieces = sectors(data, order, base).filter(piece => piece.row.count > 0);
  const active = pieces.find(piece => piece.row.index === selected);
  const complete = pieces.at(-1)?.end === base + 360;
  pie.replaceChildren();
  svg(pie, 'circle', { class: 'disc', r: radius, fill: '#f1f6f7', stroke: '#94acb6', 'stroke-width': 2, 'stroke-dasharray': '7 6' });
  if (ticks) {
    for (let angle = base; angle < base + 360; angle += 5) {
      const major = (angle - base) % 30 === 0;
      line(pie, 'M' + point(angle, 281) + 'L' + point(angle, major ? 297 : 288), major ? 3 : 1.5, { class: 'tick' });
    }
  }
  for (const { row, start, end } of pieces) {
    svg(pie, 'path', {
      d: 'M0 0L' + point(start, radius) + curve(start, end, radius) + 'Z',
      fill: colors[row.index], 'data-index': row.index,
    });
  }
  const overlay = svg(pie, 'g', { 'pointer-events': 'none' });
  // Winzige Sektoren nicht durch eine dickere Trennlinie auslöschen.
  for (const [i, { start, end }] of pieces.entries()) {
    const before = pieces.at(i - 1);
    const gap = Math.min(end - start, before.end - before.start);
    if (gap > 3 && end - start < 360) {
      line(overlay, 'M0 0L' + point(start, radius), 4, { class: 'divider', stroke: 'white' });
    }
  }
  if (active) {
    const { start, end } = active;
    line(overlay, 'M' + point(start, 272) + curve(start, end, 272), 7, { class: 'rim', 'stroke-linecap': 'round' });
    if (arc) {
      for (const angle of [start, end]) {
        line(overlay, 'M0 0L' + point(angle, radius), 2.8, { 'stroke-dasharray': '7 5' });
      }
      line(overlay, 'M' + point(start, 51) + curve(start, end, 51), 5, { 'stroke-linecap': 'round' });
    }
  }
  if (pieces.length && !complete) {
    line(overlay, 'M0 0L' + point(pieces.at(-1).end, radius), 2, { 'stroke-dasharray': '7 5' });
  }
  if (pieces.length) svg(overlay, 'circle', { r: 6, fill: ink, stroke: 'white', 'stroke-width': 2 });
  svg(overlay, 'path', { class: 'start-marker', d: 'M-8 -294H8L0 -280Z', fill: ink, transform: 'rotate(' + base + ')' });

  const minFont = Math.max(19, Math.ceil(14 * 600 / pie.getBoundingClientRect().width));
  let fallback = false;
  for (const piece of pieces) {
    if (!label(overlay, piece, keys, minFont)) fallback = true;
  }
  return { empty: !pieces.length, fallback, origin: pieces.at(-1)?.end ?? base };
}

export { radius, svg, point, curve, line };
