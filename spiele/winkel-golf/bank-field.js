import { arcPath, endDirection, point } from '../../src/math/angles.js';
import { bankRadius, bankShot } from './banks.js';
import { defs, targetZones } from './field.js';
import { landscape } from './garden.js';
import { intermediate, stageIndex } from './journey.js';

const at = ([x, y]) => `translate(${x} ${y})`;
const line = points => 'M' + points.map(p => p.join(' ')).join('L');
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');

// Lokale x-Achse entlang der Bande, y-Achse ins Feld. An der Innenkante
// (15) berührt der Ball mit Radius 21 die Bande, seine Mitte liegt bei 36.
const rails = {
  top: '', bottom: 'translate(0 540) scale(1 -1)',
  left: 'matrix(0 1 1 0 0 0)', right: 'matrix(0 1 -1 0 900 0)',
};

function rail(part, hints) {
  const horizontal = part.base === 0;
  const width = horizontal ? 900 : 540;
  // Ein Viertel der Bande auf einem Achtelraster. So bleiben auch Kontakte
  // nahe einer Viertelgrenze im Hinweis, ohne die genaue Stelle zu markieren.
  const span = width / 4;
  const step = span / 2;
  const middle = Math.round(part.bounce[horizontal ? 0 : 1] / step) * step;
  const zone = Math.max(0, Math.min(middle - step, width - span));
  return `<g class="bank-rail" transform="${rails[part.bank]}">
    <path d="M0 15H${width}" stroke="#162f24" stroke-width="12" opacity=".32"/>
    <rect width="${width}" height="15" fill="#573513"/>
    <rect y="1" width="${width}" height="11" fill="#ffda18"/>
    <path d="M0 3H${width}" stroke="#fff9ae" stroke-width="3"/>
    ${repeat(width / 45, i => `<path d="M${45*i + 8} 12l8 -8h13l-8 8Z" fill="#ee9916"/>`)}
    ${repeat(width / 180, i => `<g transform="translate(${90 + 180*i} 0)">
      <path d="M-11 0h22l-3 14h-16Z" fill="#985413"/>
      <circle cy="7" r="5" fill="#ffc352" stroke="#573513"/>
      <circle cx="-1" cy="5.6" r="2" fill="#fff9ae"/>
    </g>`)}
    ${repeat(width / 90, i => `<path transform="translate(${45 + 90*i} 18) scale(${hints ? 1.15 : .78})"
      d="M0 0l11 12h-22Z" stroke="#4c3914" stroke-width="3" fill="#ffe122"/>`)}
    ${hints >= 3 ? `<g class="bank-zone" transform="translate(${zone})">
      <rect x="3" y="1" width="${span - 6}" height="12" fill="#ffffdd"/>
      <path d="M4 35V16H${span - 4}V35" fill="none" stroke="#184336" stroke-width="10"/>
      <path d="M4 35V16H${span - 4}V35" fill="none" stroke="#fff" stroke-width="5"/>
    </g>` : ''}
  </g>`;
}

function start(part, hints, solved, showLabel) {
  const { base, direction } = part;
  const end = point(base, base === 0 ? 216 : 130);
  const axis = point(base + direction * 90, 150);
  // Der kurze Pfeil zeigt nur die Drehrichtung, auf jeder Bahn gleich lang.
  const pose = solved ? part : { base, direction, angle: 32 };
  const arc = arcPath(pose, 78);
  const bearing = endDirection(pose) - direction * 7;
  return `<g transform="${at(part.start)}">
    <path class="start-rim" d="M0 0L${end.join(' ')}"/>
    <path class="start-ray" d="M0 0L${end.join(' ')}"/>
    ${showLabel ? `<g class="origin${hints ? ' highlighted' : ''}" transform="${at(end)}">
      <rect x="-46" y="-21" width="92" height="42" rx="21"/><text y="8">Start</text>
    </g>` : ''}
    ${hints >= 2 ? `<g class="guide">
      <path class="guide-ray" d="M0 0L${axis.join(' ')}"/>
      <g transform="${at(axis)}"><rect x="-34" y="-17" width="68" height="34" rx="9"/>
        <text y="8">90°</text></g>
    </g>` : ''}
    <g class="${solved ? 'goal' : 'turn-arrow'}" fill="none" stroke-linecap="round">
      ${solved ? `<path class="sector" d="${arc}L0 0Z"/>` : ''}
      <path class="arc-border" stroke="#29352a" style="stroke-width:14" d="${arc}"/>
      <path class="arc" stroke="#ffdd33" stroke-width="8" d="${arc}"/>
      <path class="tip" transform="${at(point(bearing, 78))} rotate(${-bearing - direction * 90})"
        d="M14 0L-11 -13 -7 0 -11 13Z"/>
    </g>
  </g>`;
}

function reflection(part) {
  // Das Lot zeigt vom Abprallpunkt ins Feld. Beide Winkel zum Lot sind
  // die Abweichung des Abschlags von der Senkrechten auf die Bande.
  const base = part.base - part.direction * 90;
  const angle = Math.abs(part.angle - 90);
  const path = line([part.start, part.bounce, part.target]);
  return `<g class="reflection" fill="none">
    <path class="target-rim" d="${path}"/><path class="target-ray" d="${path}"/>
    <g transform="${at(part.bounce)}">
      <circle r="21" fill="#fcffed" fill-opacity=".4" stroke="#114338" stroke-width="3"/>
      <path class="normal" d="${line([point(base, -21), point(base, 174)])}"
        stroke="#18393a" stroke-dasharray="9 6" stroke-width="4"/>
      <g class="guide" transform="${at(point(base, 174))}">
        <rect x="-28" y="-17" width="56" height="34" rx="9"/><text y="8">Lot</text>
      </g>
      ${[-1, 1].map(direction => {
        const mid = base + direction * angle / 2;
        const arc = arcPath({ base, direction, angle }, 84);
        const mark = line([point(mid, 75), point(mid, 93)]);
        return `<path d="${arc}L0 0Z" fill="#fff498" fill-opacity=".48"/>
          <path d="${arc}${mark}" stroke="#fffbd0" stroke-width="9"/>
          <path class="reflection-angle" d="${arc}" stroke="#682959" stroke-width="5"/>
          <path d="${mark}" stroke="#682959" stroke-width="5"/>`;
      }).join('')}
      <circle r="5" fill="#073b37"/>
    </g>
  </g>`;
}

function marker(part, checkpoint) {
  const radius = bankRadius(part);
  const flipFlag = part.bank === 'right' || (part.target[0] < part.start[0] && part.bank === 'top');
  if (checkpoint) return `<g class="checkpoint" transform="${at(part.target)}">
      <circle r="${radius + 4}" fill="#17344a" stroke="#17344a" stroke-width="3"/>
      <circle r="${radius}" fill="#1468b1" stroke="#ecfaff" stroke-width="3.5"/>
      <text y="8" fill="white">${checkpoint}</text>
    </g>`;
  return `<g transform="${at(part.target)}">
      <circle cx="3" cy="4" r="${radius + 4}" fill="#335b31" opacity=".37"/>
      <circle r="${radius + 2}" stroke="#226037" stroke-width="5" fill="#10261d"/>
      <circle class="cup" r="${radius}" stroke="#fffadf" stroke-width="3" fill="#0d2821"/>
      <use class="flag" href="#pin" transform="scale(${flipFlag ? -1 : 1} 1)"/>
    </g>`;
}

function drawing(part, hints, shot, solved, checkpoint) {
  const landing = shot?.points.at(-1) ?? part.start;
  const path = shot && line(shot.points);
  // Ein Fehlschlag darf auch genau auf dem Startstrahl zu sehen sein.
  const help = shot || solved ? 0 : hints;
  return targetZones(part, part.target) + rail(part, help) + start(part, help, solved, !shot || solved) +
    (solved ? reflection(part) : '') +
    (shot ? `<g class="trail" opacity="${solved ? (checkpoint ? .6 : 0) : 1}" fill="none">
      <path d="${path}" stroke="#fff8f8" stroke-width="10"/>
      <path class="shot-line" d="${path}"/>
      ${shot.touched ? `<g transform="${at(shot.points[1])}">
        <circle r="21" stroke="#66205c" fill="#fbe7f8" fill-opacity=".53" stroke-width="3"/>
        <circle r="5" fill="#66205c"/>
        <circle class="impact" r="23" stroke="#fffbc6" stroke-width="6" opacity="0"/>
      </g>` : ''}
    </g>` : '') +
    marker(part, checkpoint) + `
    ${shot || solved ? `<circle transform="${at(part.start)}" class="target-dot" r="10"/>` : ''}
    <g class="ball" transform="${at(landing)}${!checkpoint && (solved || shot?.holed) ? ' scale(0)' : ''}">
      <use href="#golf-ball"/>
    </g>`;
}

function animate(play, shot, checkpoint) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lengths = [0];
  for (let i = 1; i < shot.points.length; i++) {
    const [x, y] = shot.points[i - 1];
    const [u, v] = shot.points[i];
    lengths.push(lengths[i - 1] + Math.hypot(u - x, v - y));
  }
  const length = lengths.at(-1);
  const travel = Math.max(510, length * 1.55);
  const sink = shot.holed && !checkpoint;
  const duration = travel + (sink ? 180 : 0);
  // Lineare Fahrt bis zur Bande. Die Geschwindigkeit bleibt beim Knick
  // erhalten, erst auf der letzten Strecke rollt der Ball aus.
  const frames = shot.points.map(([x, y], i) => ({
    transform: `translate(${x}px,${y}px)`,
    offset: lengths[i] / length * (travel / duration),
    easing: i === shot.points.length - 2 ? 'cubic-bezier(.33,.33,.68,.9)' : 'linear',
  }));
  if (sink) {
    frames.push({ transform: frames.at(-1).transform + ' scale(0)' });
    const solution = play.querySelector('.reflection');
    if (solution) {
      play.querySelector('.trail').animate([{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }], duration);
      solution.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], duration);
    }
  }
  play.querySelector('.ball').animate(frames, duration);
  if (shot.touched) {
    play.querySelector('.impact').animate([
      { transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.9)', opacity: 0 },
    ], { delay: travel * lengths[1] / length, duration: 280, easing: 'ease-out' });
  }
}

export function drawBank(svg, hole, part, hints, attempt, solved) {
  const garden = 'bank-' + hole.garden;
  if (svg.dataset.garden !== garden) {
    svg.innerHTML = defs + landscape(hole.garden) + '<g id="play"></g>';
    svg.dataset.garden = garden;
  }
  const play = svg.querySelector('#play');
  const checkpoint = intermediate(hole, part) && stageIndex(hole, part) + 1;
  const shot = attempt && (checkpoint || !solved || attempt.holed) ? bankShot(part, attempt.guess) : null;
  play.innerHTML = drawing(part, hints, shot, solved, checkpoint);
  if (shot && (!solved || attempt.holed)) animate(play, shot, checkpoint);
}

export function zoomBank(hole, part, hints, attempt, solved) {
  const checkpoint = intermediate(hole, part) && stageIndex(hole, part) + 1;
  const shot = attempt && (checkpoint || !solved) ? bankShot(part, attempt.guess) : null;
  const plain = '<rect width="900" height="540" rx="9" fill="#bce794"/>';
  // Die Lupe steht gleichzeitig mit dem Spielfeld im DOM.
  return (defs + plain + drawing(part, hints, shot, solved, checkpoint))
    .replaceAll('id="', 'id="zoom-bank-').replaceAll('href="#', 'href="#zoom-bank-')
    .replaceAll('url(#', 'url(#zoom-bank-');
}
