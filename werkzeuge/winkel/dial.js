import { arcPath, clampAngle, endDirection, point, rotate, turnDelta } from './model.js';

const byId = id => document.getElementById(id);
const dial = byId('dial');
const scale = byId('scale');
const base = byId('base');
const end = byId('end');
const labels = [];
const svgNS = 'http://www.w3.org/2000/svg';

for (let degree = 0; degree < 360; degree++) {
  const tick = document.createElementNS(svgNS, 'path');
  const major = degree % 10 === 0;
  const middle = degree % 5 === 0;
  tick.setAttribute('d', `M214 0H${major ? 234 : middle ? 227 : 220}`);
  tick.setAttribute('transform', `rotate(${degree})`);
  tick.setAttribute('class', major ? 'major' : middle ? 'middle' : 'minor');
  scale.append(tick);
  if (degree % 30 === 0) {
    const label = document.createElementNS(svgNS, 'text');
    labels.push(label);
    scale.append(label);
  }
}

function place(element, [x, y]) {
  element.setAttribute('x', x);
  element.setAttribute('y', y);
}

function show(element, visible) {
  element.style.display = visible ? '' : 'none';
}

export function draw(pose, { ticks, guides, value, word, editable }) {
  const { angle, direction, base: start } = pose;
  const finish = endDirection(pose);
  const rotateBy = degrees => `rotate(${-degrees})`;
  const at = degrees => rotate(start, degrees * direction);

  show(scale, ticks);
  // Bei verdecktem Maß sind nur Teilstriche erlaubt. Keine ablesbare Zahl am Endpunkt.
  scale.setAttribute('transform', rotateBy(start));
  labels.forEach((label, index) => {
    const [x, y] = point(index * 30 * direction, 257);
    place(label, [x, y]);
    label.setAttribute('transform', `rotate(${start} ${x} ${y})`);
    const number = ticks && value ? String(index * 30) : '';
    if (label.textContent !== number) label.textContent = number;
  });

  byId('references').setAttribute('d', guides ? 'M0 -214V214M0 0H-214' : '');
  byId('references').setAttribute('transform', rotateBy(start));
  byId('ray').setAttribute('transform', rotateBy(finish));
  byId('baseline').setAttribute('transform', rotateBy(start));
  byId('sector').setAttribute('d', angle ? arcPath(pose, 211) + 'L0 0Z' : '');
  byId('arc').setAttribute('d', arcPath(pose, 72));
  const arrow = byId('arrow');
  show(arrow, angle >= 16);
  const tip = at(angle - Math.min(angle > 300 ? 45 : 20, angle / 2));
  arrow.setAttribute('transform', `${rotateBy(tip)} translate(72 0) rotate(${-90 * direction})`);

  const rightAngle = byId('right-angle');
  rightAngle.setAttribute('transform', rotateBy(start));
  rightAngle.setAttribute('d', angle === 90 && value && word ? `M0 ${-34 * direction}H34V0` : '');

  const measure = byId('measure');
  measure.textContent = value ? angle + '°' : '';
  // Bei enger Öffnung liegt die Zahl deutlich jenseits des Endschenkels.
  const labelAngle = angle < 44 ? angle + 40 : angle / 2;
  place(measure, point(at(labelAngle), 139));

  base.style.setProperty('--rotation', -start + 'deg');
  base.setAttribute('aria-valuenow', start);
  base.setAttribute('aria-valuetext', start + ' Grad');
  end.style.setProperty('--rotation', -finish + 'deg');
  end.classList.toggle('locked', !editable);
  end.tabIndex = editable ? 0 : -1;
  end.setAttribute('aria-hidden', String(!editable));
  // Kein versteckter Sliderwert bei einer Aufgabe oder ausgeschalteter Gradzahl.
  if (value && editable) {
    end.setAttribute('role', 'slider');
    end.setAttribute('aria-valuemin', '0');
    end.setAttribute('aria-valuemax', '360');
    end.setAttribute('aria-valuenow', angle);
    end.setAttribute('aria-valuetext', angle + ' Grad');
  } else {
    end.setAttribute('role', 'group');
    for (const attr of ['min', 'max', 'now', 'text']) end.removeAttribute('aria-value' + attr);
  }
}

function bearing(event) {
  const rect = dial.getBoundingClientRect();
  const dx = event.clientX - rect.left - rect.width / 2;
  const dy = rect.top + rect.height / 2 - event.clientY;
  if (Math.hypot(dx, dy) < rect.width * 0.06) return null;
  return Math.atan2(dy, dx) * 180 / Math.PI;
}

export function bindGrips(pose, change) {
  let drag = null;

  function stop() {
    if (!drag) return;
    const { handle, id } = drag;
    drag = null;
    if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
  }

  for (const handle of [base, end]) {
    const isBase = handle === base;
    const key = isBase ? 'base' : 'angle';
    const big = isBase ? 15 : 10;
    const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: big, PageDown: -big };
    const limit = number => isBase ? rotate(number, 0) : clampAngle(number);

    handle.addEventListener('keydown', event => {
      if (handle.tabIndex < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
      let next;
      if (Object.hasOwn(steps, event.key)) next = limit(pose[key] + steps[event.key]);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = isBase ? 359 : 360;
      else return;
      event.preventDefault();
      stop();
      change(key, next);
    });

    handle.addEventListener('pointerdown', event => {
      if (drag || handle.tabIndex < 0 || event.button !== 0) return;
      event.preventDefault();
      handle.focus({ preventScroll: true });
      handle.setPointerCapture(event.pointerId);
      drag = { handle, id: event.pointerId, previous: bearing(event), amount: pose[key] };
    });
    handle.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId || drag.handle !== handle) return;
      const current = bearing(event);
      if (current !== null && drag.previous !== null) {
        const delta = turnDelta(drag.previous, current);
        // Auch den Überlauf mitzählen, damit der Griff beim Zurückziehen am Finger bleibt.
        drag.amount += delta * (isBase ? 1 : pose.direction);
        const next = limit(Math.round(drag.amount));
        if (next !== pose[key]) change(key, next);
      }
      drag.previous = current;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      handle.addEventListener(type, event => {
        if (event.pointerId === drag?.id && drag.handle === handle) stop();
      });
    }
  }
  window.addEventListener('pagehide', stop);
  window.addEventListener('blur', stop);
  return stop;
}
