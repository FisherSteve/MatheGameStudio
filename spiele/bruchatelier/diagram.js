import { layout, measure } from './model.js';

function svgNode(tag, attributes = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function point(turn) {
  const angle = 2 * Math.PI * turn;
  return [150 + 150 * Math.sin(angle), 150 - 150 * Math.cos(angle)];
}

// Anfang und Ende sind ganzzahlige Rasterpositionen. Erst hier entstehen Pixelkoordinaten.
function segment(model, start, end, grid) {
  if (model === 'strip') {
    return svgNode('rect', { x: 300 * start / grid, y: 0, width: 300 * (end - start) / grid, height: 110 });
  }
  if (end - start === grid) return svgNode('circle', { cx: 150, cy: 150, r: 150 });
  const a = point(start / grid);
  const b = point(end / grid);
  const large = 2 * (end - start) > grid ? 1 : 0;
  return svgNode('path', { d: `M150 150 L${a} A150 150 0 ${large} 1 ${b}Z` });
}

function surface(model, division) {
  const svg = svgNode('svg', {
    viewBox: model === 'strip' ? '-5 -5 310 120' : '-5 -5 310 310',
    class: 'whole', 'data-grid': division,
  });
  svg.style.setProperty('--seam', Math.min(2.6, 32 / division));
  const base = segment(model, 0, division, division);
  base.classList.add('base');
  svg.append(base);
  if (division > 1) {
    const marks = svgNode('g', { class: 'guides' });
    for (let i = model === 'circle' ? 0 : 1; i < division; i++) {
      const x = 300 * i / division;
      const d = model === 'strip' ? 'M' + x + ' 0v110' : 'M150 150L' + point(i / division);
      marks.append(svgNode('path', { d }));
    }
    svg.append(marks);
  }
  return svg;
}

function label(model, start, end, division, denominator) {
  const middle = (start + end) / (2 * division);
  const [x, y] = point(middle);
  const strip = model === 'strip';
  const distance = denominator === 1 ? 0 : denominator >= 10 ? 0.74 : 0.65;
  const text = svgNode('text', {
    x: strip ? 300 * middle : 150 + (x - 150) * distance,
    y: strip ? 55 : 150 + (y - 150) * distance,
    'aria-hidden': 'true',
  });
  if (denominator >= 10) text.classList.add('small');
  text.textContent = denominator === 1 ? '1' : '1/' + denominator;
  return text;
}

export function material(model, division) {
  const svg = surface(model, division);
  svg.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < division; i++) {
    const piece = segment(model, i, i + 1, division);
    piece.classList.add('available');
    svg.append(piece);
    if (division <= (model === 'strip' ? 6 : 12)) svg.append(label(model, i, i + 1, division, division));
  }
  return svg;
}

export function drawings(board, model, locked = false) {
  const { denominator } = measure(board);
  let tabStop = true;
  return layout(board).map((parts, index) => {
    const svg = surface(model, denominator);
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', 'Ganzes ' + (index + 1));
    for (const { piece, start, end, split, first } of parts) {
      const shape = segment(model, start, end, denominator);
      shape.classList.add('laid');
      shape.dataset.id = piece.id;
      if (piece.given) shape.classList.add('given');
      if (split) shape.classList.add('split');
      if (!piece.given && !locked) {
        shape.classList.add('removable');
        if (first) {
          shape.setAttribute('role', 'button');
          shape.setAttribute('tabindex', tabStop ? '0' : '-1');
          shape.setAttribute('aria-label', '1/' + piece.denominator +
            (split ? ' über zwei Flächen' : '') + ' zurücklegen');
          tabStop = false;
        }
      }
      if (!shape.hasAttribute('role')) shape.setAttribute('aria-hidden', 'true');
      svg.append(shape);
      if (!split && piece.denominator <= (model === 'strip' ? 6 : 12)) {
        svg.append(label(model, start, end, denominator, piece.denominator));
      }
    }
    return svg;
  });
}
