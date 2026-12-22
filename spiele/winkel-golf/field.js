import { arcPath, endDirection, point } from '../../src/math/angles.js';
import { landscape } from './garden.js';
import { cupTolerance, zoneRadius } from './model.js';

export const defs = `<defs>
  <radialGradient id="ball-shade" cx=".28" cy=".2" r=".82">
    <stop stop-color="#fff"/><stop offset=".52" stop-color="#fafcff"/>
    <stop offset=".88" stop-color="#c1d3dc"/><stop offset="1" stop-color="#91a8b7"/>
  </radialGradient>
  <linearGradient id="silk">
    <stop stop-color="#ee383e"/><stop offset=".36" stop-color="#ff6f52"/>
    <stop offset=".7" stop-color="#d1273d"/><stop offset="1" stop-color="#fa5347"/>
  </linearGradient>
  <g id="golf-ball">
    <ellipse cx="4" cy="10" rx="21" ry="15" fill="#184329" opacity=".37"/>
    <circle r="21" fill="url(#ball-shade)" stroke="#214942" stroke-width="2.5"/>
    <path d="M-14 3h.1m3 6h.1m6 -3h.1m-1 7h.1m7 2h.1m1 -6h.1m-1 -7h.1m7 3h.1m-1 -7h.1m-1 -7h.1m7 4h.1m0 7h.1m-4 7h.1"
      stroke="#69899d" opacity=".44" stroke-width="3.3" stroke-linecap="round"/>
    <ellipse cx="-7" cy="-9" rx="7" ry="5" transform="rotate(-25 -7 -9)" fill="white"/>
  </g>
  <g id="pin">
    <path d="M0 0V-87" stroke="#143e36" stroke-width="10" stroke-linecap="round"/>
    <path d="M0 0V-87" stroke="#fffce9" stroke-width="5.5"/>
    <path d="M0 -26V-42" stroke="#ef3943" stroke-width="5.5"/>
    <path d="M2 -84C34 -100 42 -69 73 -82L65 -63L75 -48C41 -34 26 -67 2 -49Z" fill="url(#silk)" stroke="#6c2931" stroke-width="3.6" stroke-linejoin="round"/>
    <path d="M8 -81Q20 -86 34 -80T65 -74" fill="none" stroke="#ffb293" stroke-width="4" stroke-linecap="round"/>
    <circle cy="-88" r="6.3" fill="#ffdc72" stroke="#173d33" stroke-width="2.8"/>
  </g>
</defs>`;

// Länge am Rand begrenzen, stets auf dem berechneten Strahl bleiben.
export function reach([x, y], direction, max, marginX, marginY) {
  const [dx, dy] = point(direction, 1);
  return Math.min(max,
    dx === 0 ? max : (dx < 0 ? marginX - x : 900 - marginX - x) / dx,
    dy === 0 ? max : (dy < 0 ? marginY - y : 540 - marginY - y) / dy);
}

const at = ([x, y]) => `translate(${x} ${y})`;
const line = (end, style) => `<path class="${style}" d="M0 0L${end.join(' ')}"/>`;
const dot = (pt, r, style) => `<circle transform="${at(pt)}" r="${r}" class="${style}"/>`;

// Beide Zielringe liegen unter den Strahlen. Die dunkle Kontur bleibt auch
// auf dem hellen Rasen und an den Rändern der Bandenbahnen erkennbar.
export function targetZones(part, center) {
  const gold = zoneRadius(part, 3);
  const silver = zoneRadius(part, 2);
  return `<g transform="${at(center)}" aria-hidden="true" pointer-events="none"
      fill="none" stroke="#244536" stroke-width="7" stroke-linecap="round">
    <g stroke-dasharray="4.25 2">
      <circle r="${silver}" pathLength="100"/>
      <circle class="silver-zone" r="${silver}" pathLength="100" stroke="#eaf4ff"
        stroke-width="4" fill="#dbeaff" fill-opacity=".26"/>
    </g>
    <circle r="${gold}"/>
    <circle class="gold-zone" r="${gold}" stroke="#ffcf32" stroke-width="4"
      fill="#ffda40" fill-opacity=".38"/>
  </g>`;
}

function turn(pose, radius, style) {
  const d = arcPath(pose, radius);
  const end = point(endDirection(pose), radius);
  if (!d) return dot(end, 9, 'no-turn');
  const angle = endDirection(pose) - pose.direction * Math.min(7, pose.angle * .27);
  const arrow = `${at(point(angle, radius))} rotate(${-angle - pose.direction * 90})`;
  return `<g class="${style}">
    ${style === 'goal' ? `<path class="sector" d="${d}L0 0Z"/>` : ''}
    <path class="arc-border" d="${d}"/><path class="arc" d="${d}"/>
    ${pose.angle >= 12 ? `<path class="tip" transform="${arrow}" d="M15 0L-12 -13 -8 0 -12 13Z"/>` : ''}
  </g>`;
}

function guides(part, hints, zoom) {
  if (hints < 2) return '';
  return [90, 180].map(angle => {
    const bearing = endDirection({ ...part, angle });
    const length = zoom ? 164 : reach(part.start, bearing, 222, 91, 62);
    const end = point(bearing, length);
    return `<g class="guide">${line(end, 'guide-ray')}<g transform="${at(end)}">
      <rect x="-34" y="-17" width="68" height="34" rx="9"/>
      <text y="8">${angle === 90 ? '¼' : '½'}</text>
    </g></g>`;
  }).join('');
}

function startLabel(end, highlighted, landing, part) {
  let position = end;
  if (landing && Math.abs(landing[0] - end[0]) < 73 && Math.abs(landing[1] - end[1]) < 48) {
    // Bei 0° oder einem ganzen Umlauf landet der Ball auf dem Startstrahl.
    const side = Math.abs(Math.cos(part.base * Math.PI / 180)) < .7;
    const offset = side ? [end[0] > landing[0] ? 76 : -76, 0] :
      [0, part.start[1] + end[1] < 270 ? 52 : -52];
    position = end.map((value, i) => value + offset[i]);
  }
  return `<g class="origin${highlighted ? ' highlighted' : ''}" transform="${at(position)}">
    <rect x="-46" y="-21" width="92" height="42" rx="21"/>
    <text y="8">Start</text>
  </g>`;
}

function drawing(part, hints, attempt, zoom = false) {
  const { base, distance, start } = part;
  const length = zoom ? 193 : reach(start, base, 307, 116, 62);
  const origin = point(base, length);
  const radius = zoom ? 118 : Math.min(distance * .52, length - 61, 164,
    start[1] - 31, 509 - start[1]);
  const goal = point(endDirection(part), zoom ? 181 : distance);
  const guess = attempt && { ...part, angle: attempt.guess };
  const landing = guess && point(endDirection(guess),
    zoom ? 180 : reach(start, endDirection(guess), distance, 36, 36));
  const help = hints && !attempt;
  return {
    goal, landing,
    svg: `
      ${line(goal, 'target-rim')}${line(goal, 'target-ray')}
      ${line(origin, 'start-rim')}${line(origin, 'start-ray')}
      ${turn(part, radius, 'goal')}
      ${guess ? line(landing, 'shot-line') + turn(guess, radius * .67, 'shot') : ''}
      ${attempt ? '' : guides(part, hints, zoom)}
      ${startLabel(origin, help, zoom ? null : landing, part)}
      ${zoom ? dot([0, 0], 11, 'target-dot') : ''}
    `,
  };
}

export function zoomDrawing(part, hints, attempt) {
  return drawing(part, hints, attempt, true).svg;
}

export function practiceDrawing(pose) {
  const end = point(endDirection(pose), 150);
  return line([150, 0], 'start-ray') + line(end, 'target-ray') + turn(pose, 98, 'goal') +
    dot([0, 0], 8, 'target-dot') + dot(end, 8, 'target-dot');
}

export function iconDrawing(angle) {
  const pose = { angle, base: angle > 180 ? 20 : 0, direction: 1 };
  const end = point(endDirection(pose), 15);
  return `<svg aria-hidden="true" viewBox="-18 -18 36 36">
    <path d="M${point(pose.base, 15).join(' ')}L0 0L${end.join(' ')}"/>
    <path class="sample" d="${angle === 90 ? 'M0 -7H7V0' : arcPath(pose, 8)}"/>
  </svg>`;
}

export function drawField(svg, hole, part, hints, attempt) {
  if (svg.dataset.garden !== hole.garden) {
    svg.innerHTML = defs + landscape(hole.garden) + '<g id="play"></g>';
    svg.dataset.garden = hole.garden;
  }
  const { goal, landing, svg: lines } = drawing(part, hints, attempt);
  const play = svg.querySelector('#play');
  play.setAttribute('transform', at(part.start));
  const flag = goal[0] < 0 && part.target[0] > 300 ? 'scale(-1 1)' : '';
  // Die Sehne zwischen Ziel und Landepunkt bei ±3° bestimmt den Lochradius.
  const radius = 2 * part.distance * Math.sin(cupTolerance * Math.PI / 360);
  play.innerHTML = targetZones(part, goal) + lines +
    `<g transform="${at(goal)} ${flag}">
       <circle cx="3" cy="4" r="${radius + 4}" fill="#335b31" opacity=".37"/>
       <circle r="${radius + 2}" stroke="#226037" stroke-width="5" fill="#10261d"/>
       <circle class="cup" r="${radius}" stroke="#fffadf" stroke-width="3" fill="#0d2821"/>
       <use class="flag" href="#pin"/>
     </g>
     ${attempt ? dot([0, 0], 10, 'target-dot') : ''}
     <g class="ball"><use href="#golf-ball"/></g>`;
  if (!attempt) return;
  const ball = play.querySelector('.ball');
  const { holed } = attempt;
  const offset = ([x, y]) => `translate(${x}px,${y}px)`;
  // Auch das Einsinken beginnt auf dem geschätzten Strahl. Kein Sprung zur Fahne.
  const final = offset(landing) + (holed ? ' scale(0)' : '');
  ball.style.transform = final;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  ball.animate([
    { transform: 'translate(0,0)', easing: 'ease-out' },
    { transform: offset(landing), offset: holed ? .8 : 1 },
    ...(holed ? [{ transform: final }] : []),
  ], holed ? 790 : 630);
  if (holed) {
    play.querySelector('.flag').animate([
      { transform: 'scale(1)' }, { transform: 'scale(1.13,.91)' }, { transform: 'scale(1)' },
    ], { delay: 730, duration: 300 });
    for (let i = 0; i < 10; i++) {
      const spark = document.createElementNS(svg.namespaceURI, 'path');
      spark.setAttribute('d', 'M0 -10L3 -3 9 0 3 3 0 10 -3 3 -9 0 -3 -3Z');
      spark.setAttribute('fill', i % 2 ? '#fff' : '#ffe058');
      spark.style.opacity = '0';
      play.append(spark);
      spark.animate([
        { transform: offset(goal), opacity: 1 },
        { transform: offset(point(i * 36, 76).map((v, j) => goal[j] + v)), opacity: 0 },
      ], { delay: 750, duration: 530, easing: 'ease-out' });
    }
  }
}
