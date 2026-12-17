import { colors, curve, line, point, radius, svg } from './chart.js';
import { dragDelta, limitAngle, protractorPose } from './model.js';

const byId = id => document.getElementById(id);
const degrees = value => value + '°';
const orange = '#c74208';

// Die lange Kante des Dreiecks liegt durch den Kreismittelpunkt.
// Im lokalen Koordinatensystem zeigt die Nullrichtung nach oben.
function triangle(parent, numbers, zero) {
  const shape = svg(parent, 'g', { id: 'triangle', transform: 'rotate(' + zero + ')' });
  svg(shape, 'path', {
    class: 'triangle-face', d: 'M0 -261L261 0 0 261Z', fill: '#f1fcff', 'fill-opacity': .86,
    stroke: '#176673', 'stroke-width': 3, 'stroke-linejoin': 'round',
  });
  svg(shape, 'path', {
    d: 'M0 -178A178 178 0 0 1 0 178V154A154 154 0 0 0 0 -154Z',
    fill: '#ffe28a', 'fill-opacity': .88,
  });
  line(shape, 'M0 -178A178 178 0 0 1 0 178M0 -154A154 154 0 0 1 0 154', 1);
  line(shape, 'M0 0H253', 1.3, { 'stroke-dasharray': '5 4', stroke: '#176673' });
  line(shape, 'M233 -23L210 0 233 23', 1.6, { stroke: '#176673' });
  for (let angle = 0; angle <= 180; angle++) {
    const major = angle % 5 === 0;
    const size = angle % 15 === 0 ? 24 : major ? 16 : 8;
    line(shape, 'M' + point(angle, 178) + 'L' + point(angle, 178 - size), major ? 2 : 1);
    if (angle % 15) continue;
    const [x, y] = point(zero + angle, 134);
    svg(numbers, 'text', {
      x, y: y + 6.5, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 750,
      'paint-order': 'stroke', stroke: '#f4fcfe', 'stroke-width': 3, 'stroke-linejoin': 'round',
    }).textContent = angle;
  }
  for (let i = -25; i <= 25; i++) {
    if (!i || Math.abs(i) < 2 || Math.abs(i) === 13) continue;
    line(shape, 'M0 ' + i * 10 + 'h' + (i % 5 ? 7 : 13), 1.3, { stroke: '#176673' });
  }
}

export function createDrawing(pie, finish) {
  const grip = byId('grip');
  const panel = byId('drawing');
  let active;
  let drag;

  function stop() {
    if (drag && grip.hasPointerCapture(drag.id)) grip.releasePointerCapture(drag.id);
    drag = null;
  }

  function paint() {
    const { progress, origin, tool, sector, ray, arc, outline } = active;
    const angle = progress.angle;
    const end = origin + angle;
    const pose = protractorPose(origin, angle);
    if (active.zero !== pose.zero) {
      tool.replaceChildren();
      active.numbers.replaceChildren();
      if (byId('instrument').checked) triangle(tool, active.numbers, pose.zero);
      active.zero = pose.zero;
    }
    sector.setAttribute('d', angle ? 'M0 0L' + point(origin, radius) + curve(origin, end, radius) + 'Z' : '');
    const arcPath = angle ? 'M' + point(origin, 65) + curve(origin, end, 65) : '';
    const rayPath = 'M0 0L' + point(end, radius);
    outline.setAttribute('d', rayPath + arcPath);
    arc.setAttribute('d', arcPath);
    ray.setAttribute('d', rayPath);
    const [x, y] = point(end, 253);
    grip.style.left = 50 + x / 6 + '%';
    grip.style.top = 50 + y / 6 + '%';
    grip.style.setProperty('--turn', end + 'deg');
    grip.setAttribute('aria-valuenow', angle);
    grip.setAttribute('aria-valuetext', degrees(angle));
    const show = byId('live').checked;
    const second = pose.offset && byId('instrument').checked;
    byId('reading').hidden = !show;
    byId('current').textContent = show ? degrees(angle) : '';
    byId('draw-scale').textContent = second
      ? (show ? '180° + ' + degrees(pose.reading) + ' = ' + degrees(angle) : 'Zähle ab 180° weiter.')
      : '';
  }

  function move(value) {
    if (!active) return;
    active.progress.angle = limitAngle(value);
    byId('draw-error').textContent = '';
    paint();
  }

  function check() {
    if (!active) return;
    stop();
    const difference = active.progress.angle - active.target;
    if (difference) {
      byId('draw-error').textContent = difference < 0
        ? 'Zu klein. Drehe etwas weiter.'
        : 'Zu groß. Drehe etwas zurück.';
      return;
    }
    finish(false);
  }

  function bearing(event) {
    const box = pie.getBoundingClientRect();
    const dx = event.clientX - box.left - box.width / 2;
    const dy = event.clientY - box.top - box.height / 2;
    return Math.hypot(dx, dy) < box.width * .06 ? null : Math.atan2(dx, -dy) * 180 / Math.PI;
  }
  grip.addEventListener('pointerdown', event => {
    if (!active || drag || event.button !== 0) return;
    event.preventDefault();
    grip.focus({ preventScroll: true });
    grip.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, previous: bearing(event), amount: active.progress.angle };
  });
  grip.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const now = bearing(event);
    if (now !== null && drag.previous !== null) {
      drag.amount += dragDelta(drag.previous, now);
      move(drag.amount);
    }
    drag.previous = now;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    grip.addEventListener(type, event => { if (drag?.id === event.pointerId) stop(); });
  }
  window.addEventListener('blur', stop);

  grip.addEventListener('keydown', event => {
    if (!active || event.ctrlKey || event.altKey || event.metaKey) return;
    const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 };
    if (Object.hasOwn(delta, event.key)) move(active.progress.angle + delta[event.key]);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(360);
    else if (event.key === 'Enter' && !event.repeat) check();
    else return;
    event.preventDefault();
  });
  for (const button of panel.querySelectorAll('[data-change]')) {
    button.addEventListener('click', () => {
      stop();
      const delta = Number(button.dataset.change);
      move(delta ? active.progress.angle + delta : 0);
    });
  }
  byId('confirm-angle').addEventListener('click', check);
  byId('auto-draw').addEventListener('click', () => { if (active) finish(true); });

  return (origin, row, progress, exactGeometry) => {
    stop();
    panel.hidden = grip.hidden = !progress;
    byId('board').classList.toggle('drawing', Boolean(progress));
    active = null;
    if (!progress) {
      byId('reading').hidden = true;
      byId('draw-scale').textContent = '';
      byId('draw-title').textContent = byId('current').textContent = byId('draw-error').textContent = '';
      grip.setAttribute('aria-valuenow', '0');
      grip.removeAttribute('aria-valuetext');
      return;
    }
    const { value: target, approximate: rounded, rest } = row.angle;
    byId('draw-title').textContent = row.name + (rest ? ' · Rest ' : ' · Ziel ') + degrees(target);
    const confirm = byId('confirm-angle');
    const action = progress.prepared ? 'Rest übernehmen' : 'Zeichnung prüfen';
    confirm.setAttribute('aria-label', action);
    const prefix = confirm.querySelector('span');
    prefix.textContent = progress.prepared ? 'Rest' : 'Zeichnung';
    confirm.replaceChildren(prefix, progress.prepared ? ' übernehmen' : ' prüfen');
    let hint = 'Ziehe den Griff im Uhrzeigersinn oder nutze die Gradtasten.';
    if (progress.prepared) {
      hint = 'Der Rest ist voreingestellt.';
    } else if (rest) {
      hint = 'Zeichne den Rest aus deiner Rechnung.';
    } else if (rounded) {
      hint = target === 0 ? 'Gerundet 0°. Beim Prüfen entsteht ein sehr schmaler Sektor.'
        : target === 360 ? 'Gerundet 360°. Der Sektor ist etwas kleiner als ein Vollkreis.'
          : exactGeometry ? 'Die Grafik zeigt die genauen Anteile.' : 'Zeichne auf ganze Grad gerundet.';
    }
    byId('draw-hint').textContent = hint;
    byId('draw-precision').hidden = !rounded && !rest;
    byId('draw-precision').textContent = byId('draw-hint').textContent;
    byId('draw-error').textContent = '';
    const overlay = svg(pie, 'g', { 'pointer-events': 'none' });
    const sector = svg(overlay, 'path', { fill: colors[row.index], 'fill-opacity': .74 });
    const tool = svg(overlay, 'g', {});
    line(overlay, 'M0 0L' + point(origin, radius), 4, { class: 'start-ray', 'stroke-dasharray': '8 6' });
    const outline = svg(overlay, 'path', { class: 'attempt-outline', fill: 'none', stroke: 'none', 'stroke-width': 7 });
    const arc = svg(overlay, 'path', { class: 'attempt', fill: 'none', stroke: orange, 'stroke-width': 4 });
    const ray = svg(overlay, 'path', { class: 'attempt', stroke: orange, 'stroke-width': 3.6, 'stroke-opacity': .86 });
    svg(overlay, 'circle', { r: 7, fill: '#102f40', stroke: 'white', 'stroke-width': 2.5 });
    const numbers = svg(overlay, 'g', {});
    active = { origin, progress, target, tool, sector, ray, arc, outline, numbers };
    paint();
  };
}
