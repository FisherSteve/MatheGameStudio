import { OrthographicCamera, Vector3 } from 'three';
import { createModel } from './model.js';

// Gleiche Projektion für den Garten, die Maße und die unabhängige SVG-Ansicht.
function fit(camera, { before, overhead }, width, height) {
  const turn = .31 * (1 - overhead);
  const tilt = .75 + (Math.PI/2 - .75) * overhead;
  const dx = Math.cos(turn), dz = Math.sin(turn);
  const w = before.width, d = before.depth;
  const span = (w + 1) * dx + (d + 1) * dz;
  const rise = ((d + 1)*dx + (w + 1)*dz)*Math.sin(tilt) + 1.65*Math.cos(tilt);
  const narrow = width < 500;
  const unit = Math.max(1, Math.min((width - (narrow ? 82 : 112)) / span, (height - 138) / rise));
  const target = new Vector3(w/2 + .5, .76 * (1-overhead), -d/2 - .5);
  camera.position.set(dz*Math.cos(tilt), Math.sin(tilt), dx*Math.cos(tilt)).multiplyScalar(30).add(target);
  camera.up.set(-dz * Math.sin(tilt), Math.cos(tilt), -dx * Math.sin(tilt));
  camera.lookAt(target);
  camera.left = -(width/2 + (narrow ? 22 : 18))/unit;
  camera.right = camera.left + width/unit;
  camera.top = (height/2 + 5)/unit;
  camera.bottom = camera.top - height/unit;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const vector = new Vector3();
  return (x,z,y = 0) => {
    vector.set(x,y,-z).project(camera);
    return [(1 + vector.x)*width/2, (1 - vector.y)*height/2];
  };
}

function fallback(f, point) {
  const output = [];
  const colors = { base: '#ffefbf', move: '#ffb338', slot: '#3c8b72' };
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
  for (const {x,z,y,kind} of f.tiles) {
    const points = corners.map(([u,v]) => point(x + u*.48*f.scale, z + v*.48*f.scale, y));
    output.push(`<polygon points="${points.join(' ')}" fill="${colors[kind]}" stroke="#385a49"/>`);
  }
  for (const { x, z, y, angle, highlight, passed } of [...f.parts].sort((a,b) => b.z - a.z || a.y - b.y)) {
    const end = (i,h) => point(x + i*Math.cos(angle), z + i*Math.sin(angle), y + h*(1-f.overhead));
    const a = end(-.46,0), b = end(.46,0), c = end(.46,.68), d = end(-.46,.68);
    const color = highlight ? '#168cff' : passed ? '#ffdd40' : '#f1ac58';
    if (y > 0) output.push(`<path d="M${point(x,z)} L${point(x,z,y)}" stroke="#154243" stroke-width="2" stroke-dasharray="3 4"/>`);
    output.push(`<path d="M${a} L${b} L${c} L${d}Z" fill="${color}" stroke="#573721" stroke-width="2"/>
      <path d="M${end(-.46,.35)} L${end(.46,.35)}" stroke="#573721" stroke-width="7"/>
      <path d="M${end(-.46,.35)} L${end(.46,.35)}" stroke="${color}" stroke-width="4"/>`);
  }
  return output.join('');
}

// Die Pfeile markieren je einen Meter an den beiden gegenüberliegenden
// Seiten des alten Rechtecks. Die künftige Tiefe bleibt offen.
function widthArrow({from,to}, point, overhead, z) {
  const [x,y] = point(from,z), [end,bottom] = point(to,z);
  const offset = z === 0 ? 12 : point(from,z,.78*(1-overhead))[1] - y - 12;
  const length = Math.hypot(end-x,bottom-y);
  const angle = Math.atan2(bottom-y,end-x)*180/Math.PI;
  const head = Math.min(12,length*.42);
  const ghost = to > from
    ? `<path d="M${x},${y} L${point(from,z,.68*(1-overhead))} L${point(to,z,.68*(1-overhead))} L${end},${bottom} Z" stroke="#113c5c" stroke-dasharray="4 3" stroke-width="2.5" fill="#ffffff38"/>`
    : '';
  return `<g data-${z === 0 ? 'front' : 'back'}="${from}-${to}">
    ${ghost}
    <path d="M${x},${y+offset}v${z === 0 ? -12 : 12} M${end},${bottom+offset}v${z === 0 ? -12 : 12}" fill="none" stroke="#0a4146" stroke-width="2"/>
    <g transform="translate(${x} ${y+offset}) rotate(${angle})" stroke-linejoin="round" stroke-linecap="round">
      <path d="M0 0H${length-head} m0 ${-head*.63} l${head} ${head*.63} l${-head} ${head*.63}Z"
        fill="#adfcff" stroke="#073c49" stroke-width="7"/>
      <path d="M0 0H${length-head} m0 ${-head*.63} l${head} ${head*.63} l${-head} ${head*.63}Z"
        fill="#adfcff" stroke="#adfcff" stroke-width="2.5"/>
    </g></g>`;
}

function annotations(f, point, width, height) {
  let svg = '';
  // Kennzeichne leere Plätze zusätzlich durch die gestrichelte Kontur.
  for (const {x,z,kind} of f.tiles) {
    if (kind !== 'slot' || f.scale < 1) continue;
    if (f.tiles.some(tile => tile.kind === 'move' && tile.x === x && tile.z === z)) continue;
    const [left,top] = point(x - .4, z + .4);
    const size = point(x + .4, z)[0] - left;
    svg += `<rect x="${left}" y="${top}" width="${size}" height="${size}" rx="3"
      stroke="#f6fff4" stroke-width="2" stroke-dasharray="5 4" fill="none"/>`;
  }
  if (f.time > 0) {
    const { width: w, depth: d } = f.before;
    const line = [point(0,0), point(w,0), point(w,d), point(0,d)];
    // Nur die alten, freiliegenden Kanten markieren, keine zweite Reihe Zaunstücke.
    svg += `<path d="M${line[1]} L${line[2]} L${line[3]}" fill="none" stroke="#174039" stroke-width="4" stroke-dasharray="7 6"/>
      <path d="M${line[1]} L${line[2]} L${line[3]}" fill="none" stroke="white" stroke-width="2" stroke-dasharray="7 6"/>`;
  }
  if (f.light) {
    const [x,y] = point(f.light.x, f.light.z, .82*(1-f.overhead));
    svg += `<circle cx="${x}" cy="${y}" r="16" fill="#ffdf4a" opacity=".58"/>
      <circle cx="${x}" cy="${y}" r="9" stroke="#432e04" stroke-width="2" fill="#fff774"/>`;
  }
  if (!f.closed) return svg;
  const { width: w, depth: d } = f.closed;
  const font = width < 500 ? 15 : 19;
  function label(a,b,offset,metres,plan) {
    const [x1,y1] = a, [x2,y2] = b;
    const dx = x2-x1, dy = y2-y1;
    const length = Math.hypot(dx,dy);
    const adjust = offset < 0 ? 42 : plan ? 41 : 29;
    const half = plan ? (width < 500 ? 58 : 73) : 28;
    const x = Math.max(half+2, Math.min(width-half-2, (x1+x2)/2 - offset*dy/length*adjust));
    // Bei kurzen Vorderseiten sitzt das Schild direkt unter dem Pfeil.
    // Beide müssen auch in der Aufsicht voneinander getrennt bleiben.
    const belowArrow = plan && x + half + 4 > point(Math.min(plan.from,plan.to),0)[0]
      ? point(Math.max(plan.from,plan.to),0)[1] + 45 : 0;
    const y = Math.max(17, Math.min(height-18, Math.max(belowArrow,(y1+y2)/2 + offset*dx/length*adjust)));
    return `<g transform="translate(${x} ${y})">
      <rect x="${-half}" y="-16" width="${half*2}" height="32" fill="${plan ? '#073c49' : '#10352f'}" stroke="#ffffffba" stroke-width="1.5" rx="9"/>
      <text fill="white" text-anchor="middle" y="${font*.35}" font-size="${font}" font-weight="750">${metres} m${plan ? '<tspan fill="#adfcff"> → ' + plan.to + ' m</tspan>' : ''}</text></g>`;
  }
  if (f.front) {
    svg += widthArrow(f.front, point, f.overhead, 0);
    svg += widthArrow(f.front, point, f.overhead, d);
  }
  svg += label(point(0,0),point(w,0),1,w,f.front);
  svg += label(point(0,0),point(0,d),-1,d);
  return svg;
}

export function createScene(viewport, onLoss) {
  const canvas = viewport.querySelector('canvas'), overlay = viewport.querySelector('svg');
  const camera = new OrthographicCamera(-1,1,1,-1,.1,100);
  let model, width, height, current;
  function useSketch() {
    model?.dispose();
    model = null;
    canvas.hidden = true;
    viewport.dataset.render = 'svg';
  }
  function draw(f) {
    current = f;
    if (!width || !height) return;
    const point = fit(camera, f, width, height);
    if (model) model.draw(f, camera);
    overlay.innerHTML = (model ? '' : fallback(f, point)) + annotations(f, point, width, height);
  }
  function lost(event) {
    event.preventDefault();
    useSketch();
    onLoss();
    if (current) draw(current);
  }
  try {
    const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (context) {
      model = createModel(canvas, context);
      viewport.dataset.render = 'three';
    } else useSketch();
  } catch {
    useSketch();
  }
  canvas.addEventListener('webglcontextlost', lost);
  function resize() {
    const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    width = viewport.clientWidth / scale;
    height = viewport.clientHeight / scale;
    if (!width || !height) return;
    model?.resize(viewport.clientWidth, viewport.clientHeight);
    overlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
    if (current) draw(current);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  resize();
  return {
    draw,
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      observer.disconnect();
      model?.dispose();
    },
  };
}
