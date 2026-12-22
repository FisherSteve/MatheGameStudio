import { endDirection, parseAngle, rotate } from '../../src/math/angles.js';

const limit = part => part.bank ? 180 : 360;
const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 };

// SVG-Koordinaten. In der Mitte des Balls gibt es keine verlässliche Richtung.
export function aimAngle(part, x, y, previous = 0) {
  const dx = x - part.start[0];
  const dy = part.start[1] - y;
  if (!Number.isFinite(dx + dy) || Math.hypot(dx, dy) <= 21) return null;
  const bearing = Math.atan2(dy, dx) * 180 / Math.PI;
  const angle = Math.round(rotate(0, (bearing - part.base) * part.direction));

  // Hinter der Basis zur näheren Grenze des erlaubten Halbkreises gehen.
  if (part.bank) return angle > 270 ? 0 : Math.min(180, angle);
  // Den Vollwinkel beim Zurückkehren auf den Startstrahl erhalten.
  if (angle === 0 || angle === 360) return previous > 180 ? 360 : 0;
  return angle;
}

export function aimStep(part, angle, key) {
  if (key === 'Home') return 0;
  if (key === 'End') return limit(part);
  if (!Object.hasOwn(steps, key)) return null;
  return Math.max(0, Math.min(limit(part), angle + steps[key]));
}

export function createAim(svg, input, toggle) {
  let part;
  let enabled = false;
  let locked = true;
  let pointer = null;
  const initialRole = svg.getAttribute('role');
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const layer = document.createElementNS(svg.namespaceURI, 'g');
  layer.setAttribute('class', 'aim');
  layer.setAttribute('role', 'slider');
  layer.setAttribute('tabindex', '0');
  layer.setAttribute('aria-label', 'Zielwinkel in Grad');
  layer.setAttribute('aria-valuemin', '0');
  layer.style.outline = 'none';
  layer.innerHTML = `
    <g class="aim-ray" fill="none" stroke-linecap="round">
      <path d="M25 0H86" stroke="#fff9fc" stroke-width="12"/>
      <path d="M25 0H86" stroke="#691a62" stroke-width="7"/>
    </g>
    <g class="aim-handle" style="cursor: grab">
      <circle class="aim-focus" r="22" fill="none" stroke="#251637" stroke-width="4" visibility="hidden"/>
      <circle r="19" fill="#681659" stroke="#fff" stroke-width="3"/>
      <path d="M-5 -9L6 0 -5 9" fill="none" stroke="white" stroke-width="5"
        stroke-linecap="round" stroke-linejoin="round"/>
    </g>`;
  const ray = layer.querySelector('.aim-ray');
  const handle = layer.querySelector('.aim-handle');
  const ring = layer.querySelector('.aim-focus');
  layer.addEventListener('focus', () => ring.setAttribute('visibility', 'visible'), options);
  layer.addEventListener('blur', () => ring.setAttribute('visibility', 'hidden'), options);

  function value() {
    try {
      const n = parseAngle(input.value);
      return n <= limit(part) ? n : null;
    } catch {
      return null;
    }
  }

  function sync() {
    if (!enabled || locked) return;
    const angle = value();
    const bearing = endDirection({ base: part.base, direction: part.direction, angle: angle ?? 0 });
    layer.setAttribute('transform', `translate(${part.start.join(' ')}) rotate(${-bearing})`);
    layer.setAttribute('aria-valuenow', angle ?? 0);
    layer.setAttribute('aria-valuetext', angle === null ?
      'Noch kein gültiger Winkel. Ziehen oder Pfeiltasten verwenden.' : angle + ' Grad');
    layer.setAttribute('opacity', angle === null ? '.72' : '1');
  }

  function setAngle(angle) {
    if (angle === null || input.value === String(angle)) return;
    input.value = String(angle);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function stop() {
    if (pointer === null) return;
    const id = pointer;
    pointer = null;
    if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id);
  }

  function move(event) {
    if (event.pointerId !== pointer) return;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    setAngle(aimAngle(part, x, y, value()));
  }

  function update(next, attempt) {
    if (next !== part || attempt || !enabled) stop();
    part = next;
    locked = Boolean(attempt);
    const active = enabled && !locked;
    toggle.setAttribute('aria-pressed', String(enabled));
    svg.style.touchAction = active ? 'none' : '';
    svg.style.cursor = active ? 'crosshair' : '';
    svg.style.userSelect = active ? 'none' : '';
    if (!active) {
      layer.remove();
      if (initialRole) svg.setAttribute('role', initialRole);
      else svg.removeAttribute('role');
      return;
    }
    // Ein Bild würde den untergeordneten Schieberegler im Lesemodus verdecken.
    svg.setAttribute('role', 'group');
    if (layer.parentNode !== svg) svg.append(layer);
    // Bei seitlicher Bande Platz für die breite 90°-Markierung lassen.
    const radius = part.bank ? (part.base === 90 ? 93 : 109) : 86;
    ray.setAttribute('transform', `scale(${radius / 86} 1)`);
    handle.setAttribute('transform', `translate(${radius} 0)`);
    layer.setAttribute('aria-valuemax', limit(part));
    sync();
  }

  toggle.addEventListener('click', () => {
    if (locked) return;
    enabled = !enabled;
    update(part, locked);
    if (enabled) layer.focus({ preventScroll: true });
  }, options);
  input.addEventListener('input', sync, options);
  layer.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const angle = aimStep(part, value() ?? 0, event.key);
    if (angle === null) return;
    event.preventDefault();
    stop();
    setAngle(angle);
  }, options);
  svg.addEventListener('pointerdown', event => {
    if (!enabled || locked || pointer !== null || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    svg.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    layer.focus({ preventScroll: true });
    move(event);
  }, options);
  svg.addEventListener('pointermove', move, options);
  // Nach schnellem Wischen kann Chrome den unmittelbar folgenden Tipp auf
  // „Abschlag“ als Ende einer Scrollgeste behandeln. Nur beim Zielen abfangen.
  svg.addEventListener('touchstart', event => {
    if (enabled && !locked && event.cancelable) event.preventDefault();
  }, { ...options, passive: false });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    svg.addEventListener(type, event => {
      if (pointer !== event.pointerId) return;
      if (type === 'pointerup') move(event);
      stop();
    }, options);
  }
  window.addEventListener('blur', stop, options);
  window.addEventListener('pagehide', stop, options);
  toggle.setAttribute('aria-pressed', 'false');
  return {
    update,
    destroy() {
      enabled = false;
      update(part, true);
      controller.abort();
    },
  };
}
