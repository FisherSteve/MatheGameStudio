import { point, rotate, turnDelta } from '../../src/math/angles.js';

const edge = 290;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const polar = (a, r) => point(a, r).map(n => +n.toFixed(3));

// Der Nullstrich zeigt entlang des Startstrahls. Auf der Rückseite beginnt
// der zweite Halbkreis. Die Lage ergibt sich allein aus Start und Drehsinn.
export function squarePose({ start: [x, y], base, direction }, turn = 0) {
  const zero = rotate(base, direction * turn);
  const heading = rotate(zero, direction === 1 ? 0 : 180);
  let scale = 1;
  for (const delta of [0, 90, 180]) {
    const [dx, dy] = point(heading + delta, edge);
    if (dx) scale = Math.min(scale, ((dx > 0 ? 888 : 12) - x) / dx);
    if (dy) scale = Math.min(scale, ((dy > 0 ? 528 : 12) - y) / dy);
  }
  return { x, y, heading, direction, turn, scale };
}

export function squareStep(turn, key) {
  const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 };
  if (key === 'End') return rotate(turn, 180);
  return Object.hasOwn(steps, key) ? rotate(turn, steps[key]) : null;
}

function instrument(direction) {
  // Eine gemeinsame Geometrie für beide Skalen und den echten rechten Winkel.
  const ticks = ['', '', ''];
  let numbers = '';
  for (let a = 0; a <= 180; a++) {
    const size = a % 5 ? 0 : a % 15 ? 1 : 2;
    ticks[size] += 'M' + polar(a, 195) + 'L' + polar(a, [188, 182, 174][size]);
    if (size !== 2) continue;
    const outer = direction === 1 ? a : 180 - a;
    for (const [r, value, style] of [[158, outer, 'outer'], [124, 180 - outer, 'inner']]) {
      const [x, y] = polar(a, r);
      numbers += '<text class="' + style + '" x="' + x + '" y="' + y + '">' + value + '</text>';
    }
  }
  let ruler = '';
  for (let i = -27; i <= 27; i++) {
    if (Math.abs(i) < 3 || Math.abs(i) >= 10 && Math.abs(i) <= 19) continue;
    ruler += 'M' + i * 10 + ' 0v' + (i % 5 ? -7 : -14);
  }
  return `
    <path d="M-${edge} 0H${edge}L0 -${edge}Z" fill="#edffff" fill-opacity=".41" stroke="#103e4b" stroke-width="3"/>
    <path d="M-279 -4H279L0 -283Z" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2"/>
    <path d="M-195 0A195 195 0 0 1 195 0H142A142 142 0 0 0 -142 0Z" fill="#ffdc67" fill-opacity=".72"/>
    <path d="M-142 0A142 142 0 0 1 142 0H106A106 106 0 0 0 -106 0Z" fill="#fff" fill-opacity=".56"/>
    <g fill="none" stroke="#123b47">
      <path d="M0 -24V-285" stroke-dasharray="7 4" stroke-width="1.7"/>
      <path d="M-195 0A195 195 0 0 1 195 0M-142 0A142 142 0 0 1 142 0M-106 0A106 106 0 0 1 106 0${ruler}"/>
      ${ticks.map((path, i) => '<path d="' + path + '" stroke-width="' + [1, 1.75, 2.2][i] + '"/>').join('')}
      <path d="M-22 -268L0 -246L22 -268M-19 0H19M0 -19V19" stroke-width="2"/>
      <circle r="8" stroke="#c93320" stroke-width="3"/>
    </g>
    ${numbers}
    <g class="square-handle" transform="translate(0 -224)">
      <circle class="square-focus" r="27" stroke="#fff" stroke-width="5" fill="#123b47"/>
      <circle r="22" stroke="#fff" stroke-width="3" fill="#0c5364"/>
      <path d="M12 0A12 12 0 1 1 6 -10M12 -11V0H1" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <circle class="square-hit" r="34" fill="transparent"/>
    </g>`;
}

export function createSetSquare(svg, toggle) {
  const tool = document.createElementNS(svg.namespaceURI, 'g');
  tool.classList.add('set-square');
  tool.setAttribute('role', 'slider');
  tool.setAttribute('aria-label', 'Geodreieck drehen');
  tool.setAttribute('aria-description', 'Pfeile drehen, Umschalt und Pfeile verschieben. Ende wendet um 180 Grad. Pos1 legt am Ball an.');
  tool.setAttribute('aria-valuemin', '0');
  tool.setAttribute('aria-valuemax', '359');
  tool.setAttribute('tabindex', '0');
  const bar = document.createElement('div');
  bar.className = 'square-controls';
  bar.hidden = true;
  bar.innerHTML = `
    <button type="button" aria-label="Geodreieck um 180 Grad wenden" title="Um 180° wenden">180°</button>
    <button type="button" aria-label="Geodreieck wieder am Ball anlegen" title="Zurück zum Ball">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 1V8M12 16V23M1 12H8M16 12H23"/></svg>
    </button>
    <button type="button" aria-label="Skala vergrößern" aria-pressed="false" title="Skala vergrößern">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22M7 10H13"/><path class="plus" d="M10 7V13"/></svg>
    </button>`;
  svg.after(bar);
  const [flip, align, magnify] = bar.children;
  const initialRole = svg.getAttribute('role');
  const initialBox = svg.getAttribute('viewBox');
  const controller = new AbortController();
  const opts = { signal: controller.signal };
  let part, pose, drag, locked;

  function zoom(active) {
    magnify.setAttribute('aria-pressed', String(active));
    bar.classList.toggle('square-zoom', active);
    if (!active) return svg.setAttribute('viewBox', initialBox);
    // Den Ausschnitt über der Skala wählen. Aus der Bahn selbst sind nur
    // Start- und Werkzeuglage bekannt, keine Fahnen- oder Kontaktkoordinaten.
    const { x, y, scale, heading } = pose;
    const width = 730 * scale;
    const height = width * .6;
    const top = y + point(heading + 90, 43 * scale)[1] - height / 2;
    svg.setAttribute('viewBox', [clamp(x - width / 2, 0, 900 - width), clamp(top, 0, 540 - height), width, height].join(' '));
  }

  function draw() {
    const { x, y, heading, scale, turn } = pose;
    tool.setAttribute('transform', `translate(${x} ${y}) rotate(${-heading}) scale(${scale})`);
    tool.setAttribute('aria-valuenow', turn);
    tool.setAttribute('aria-valuetext', turn + ' Grad ab Startstrahl');
    // Beim Drehen steht jede Zahl aufrecht. Die Striche selbst drehen mit.
    for (const label of tool.querySelectorAll('text')) {
      label.setAttribute('transform', `rotate(${heading} ${label.getAttribute('x')} ${label.getAttribute('y')})`);
    }
    const px = scale * svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    tool.querySelector('.square-hit').setAttribute('r', clamp(24 / px, 34, 102));
  }

  function stop() {
    if (!drag) return;
    const id = drag.id;
    drag = null;
    if (tool.hasPointerCapture(id)) tool.releasePointerCapture(id);
  }

  function reset() {
    stop();
    pose = squarePose(part);
    zoom(false);
    draw();
  }

  function turnTo(turn) {
    const orientation = squarePose(part, turn);
    pose.turn = turn;
    pose.heading = orientation.heading;
    if (pose.x === part.start[0] && pose.y === part.start[1]) pose.scale = orientation.scale;
    if (!drag && bar.classList.contains('square-zoom')) zoom(true);
    draw();
  }

  function place(x, y) {
    const box = svg.viewBox.baseVal;
    pose.x = clamp(x, box.x + 32, box.x + box.width - 32);
    pose.y = clamp(y, box.y + 32, box.y + box.height - 32);
    draw();
  }

  function position(event) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const dx = p.x - pose.x;
    const dy = pose.y - p.y;
    return { x: p.x, y: p.y, angle: Math.atan2(dy, dx) * 180 / Math.PI, distance: Math.hypot(dx, dy) };
  }

  function move(event) {
    if (drag?.id !== event.pointerId) return;
    const p = position(event);
    if (!drag.rotate) return place(p.x - drag.dx, p.y - drag.dy);
    if (p.distance > 22) turnTo(rotate(drag.turn, Math.round(pose.direction * turnDelta(drag.angle, p.angle))));
  }

  tool.addEventListener('pointerdown', event => {
    if (drag || !pose || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    tool.focus({ preventScroll: true });
    tool.setPointerCapture(event.pointerId);
    const p = position(event);
    drag = { id: event.pointerId, rotate: !!event.target.closest('.square-handle'),
      dx: p.x - pose.x, dy: p.y - pose.y, turn: pose.turn, angle: p.angle };
  }, opts);
  tool.addEventListener('pointermove', move, opts);
  tool.addEventListener('touchstart', event => {
    if (pose && event.cancelable) event.preventDefault();
  }, { ...opts, passive: false });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    tool.addEventListener(type, event => {
      if (drag?.id !== event.pointerId) return;
      if (type === 'pointerup') move(event);
      stop();
    }, opts);
  }
  window.addEventListener('blur', stop, opts);
  window.addEventListener('pagehide', stop, opts);
  window.addEventListener('resize', () => { if (pose) draw(); }, opts);

  tool.addEventListener('keydown', event => {
    if (!pose || event.altKey || event.ctrlKey || event.metaKey) return;
    const turn = squareStep(pose.turn, event.key);
    if (turn === null && event.key !== 'Home') return;
    event.preventDefault();
    stop();
    if (event.key === 'Home') return reset();
    if (event.shiftKey && event.key.startsWith('Arrow')) {
      const delta = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] };
      const [dx, dy] = delta[event.key];
      return place(pose.x + dx, pose.y + dy);
    }
    turnTo(turn);
  }, opts);

  function disable() {
    if (!pose) return;
    stop();
    zoom(false);
    pose = null;
    tool.remove();
    bar.hidden = true;
    toggle.setAttribute('aria-pressed', 'false');
    if (initialRole) svg.setAttribute('role', initialRole);
    else svg.removeAttribute('role');
  }

  toggle.setAttribute('aria-pressed', 'false');
  toggle.addEventListener('click', () => {
    if (locked || !part) return;
    if (pose) return disable();
    toggle.setAttribute('aria-pressed', 'true');
    tool.innerHTML = instrument(part.direction);
    svg.setAttribute('role', 'group');
    svg.append(tool);
    bar.hidden = false;
    bar.classList.toggle('square-left', part.start[0] > 450);
    reset();
    tool.focus({ preventScroll: true });
  }, opts);
  flip.addEventListener('click', () => turnTo(rotate(pose.turn, 180)), opts);
  align.addEventListener('click', reset, opts);
  magnify.addEventListener('click', () => {
    stop();
    zoom(!bar.classList.contains('square-zoom'));
    draw();
  }, opts);
  return {
    update(next, attempt) {
      locked = Boolean(attempt);
      if (part !== next || locked) disable();
      part = next;
      if (pose) {
        svg.setAttribute('role', 'group');
        if (tool.parentNode !== svg) svg.append(tool);
        draw();
      }
    },
    disable,
    destroy() {
      disable();
      controller.abort();
      bar.remove();
    },
  };
}
