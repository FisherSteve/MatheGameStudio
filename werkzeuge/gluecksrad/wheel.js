const palette = ['#ffcc5e', '#53d0bd', '#8ccafa', '#ff9079', '#c4b1fb', '#a8dd8b'];
const radius = 270;

function point(angle, distance) {
  const rad = angle * Math.PI / 180;
  return [distance * Math.sin(rad), -distance * Math.cos(rad)];
}

function svg(tag, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function sector(i, size) {
  if (size === 1) return svg('circle', { r: radius });
  const start = point(i * 360 / size, radius);
  const end = point((i + 1) * 360 / size, radius);
  return svg('path', { d: `M0 0L${start}A${radius} ${radius} 0 0 1 ${end}Z` });
}

export function createWheel(element) {
  const rotor = element.querySelector('#rotor');
  const pointer = element.querySelector('#pointer');
  const counter = element.querySelector('#count');
  const hub = element.querySelector('#hub');
  let labels = [];

  function rotate(degrees) {
    rotor.setAttribute('transform', `rotate(${degrees})`);
    for (const { node, x, y } of labels) node.setAttribute('transform', `rotate(${-degrees} ${x} ${y})`);
  }

  function render(pool, { compact, numbered, selected, stage, spinning, angle }) {
    const n = pool.length;
    const winner = pool[selected];
    const canSpin = stage && n > 0 && !winner && !spinning;
    hub.hidden = !canSpin;
    counter.hidden = canSpin;
    const count = document.createElement('span');
    count.textContent = winner ? winner.id : n;
    counter.replaceChildren();
    if (spinning || winner) counter.append(winner ? 'Los' : '…');
    if (!spinning) counter.append(count);
    if (!winner && !spinning) counter.append(n === 1 ? 'Los' : 'Lose');

    rotor.replaceChildren();
    labels = [];
    pointer.style.display = compact || !n ? 'none' : '';
    element.classList.toggle('compact', compact || !n);
    if (compact || !n) {
      // Keine Scheinsegmente bei der kompakten, rein nummerierten Ziehung.
      rotor.append(svg('circle', { r: radius, fill: '#99e4d7' }),
        svg('circle', { r: 230, fill: 'none', stroke: '#16726c', 'stroke-width': 14, 'stroke-dasharray': '4 16.07' }));
      rotate(angle);
      return;
    }

    const font = n <= 4 ? 56 : n <= 12 ? 42 : n <= 16 ? 37 : n <= 22 ? 29 : n <= 32 ? 24 : 20;
    const distance = n <= 12 ? 177 : 195;
    const sectors = [];
    for (let i = 0; i < n; i++) {
      const field = sector(i, n);
      const color = i === n - 1 && i > 0 && i % palette.length === 0 ? 2 : i % palette.length;
      field.setAttribute('fill', palette[color]);
      field.setAttribute('stroke', '#fffdf5');
      field.setAttribute('stroke-width', n > 40 ? 1.6 : 3.5);
      field.dataset.ticket = pool[i].id;
      sectors.push(field);
      const [x, y] = point((i + .5) * 360 / n, distance);
      const node = svg('text', { x, y, 'font-size': font, dy: '.35em', 'text-anchor': 'middle' });
      node.textContent = numbered || n > 12 ? pool[i].id : pool[i].label;
      labels.push({ node, x, y });
    }
    rotor.append(...sectors);
    if (winner) {
      // Kontur oberhalb der Nachbarfelder, auch wenn sie in der Zeichenfolge später kommen.
      const outline = sector(selected, n);
      outline.setAttribute('class', 'selected');
      outline.setAttribute('stroke-width', n > 40 ? 3 : 6);
      rotor.append(outline);
    }
    rotor.append(...labels.map(label => label.node));
    const scale = element.clientWidth / 640;
    const room = n <= 2 ? 160 : Math.min(155, 2 * distance * Math.sin(Math.PI / n) - 8);
    // Die Diagonale muss bei jeder Ausrichtung in das Feld passen.
    function fittingSize() {
      const width = Math.max(...labels.map(({ node }) => node.getComputedTextLength()));
      return Math.min(font, Math.floor(font * room / Math.hypot(width, font)));
    }
    let size = fittingSize();
    if (size * scale < 14 && !numbered) {
      labels.forEach(({ node }, i) => { node.textContent = pool[i].id; });
      size = fittingSize();
    }
    if (size * scale < 10) {
      for (const { node } of labels) node.remove();
      labels = [];
    } else {
      for (const { node } of labels) node.setAttribute('font-size', size);
    }
    rotate(angle);
  }

  return { render, rotate };
}
