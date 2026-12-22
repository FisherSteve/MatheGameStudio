import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { dieGeometry } from './physics.js';

const colors = ['#fff0cc', '#64bffc', '#ff826a', '#bea0ff', '#64e3bb', '#ffca50'];
export const dieColor = index => colors[index];
const ink = '#101d31';
export const tile = 256;

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

export function pips(value) {
  const dots = value % 2 ? [[0, 0]] : [];
  if (value >= 2) dots.push([-1, -1], [1, 1]);
  if (value >= 4) dots.push([-1, 1], [1, -1]);
  if (value === 6) dots.push([-1, 0], [1, 0]);
  return dots;
}

function spot(ctx, x, y, radius) {
  const fill = ctx.createRadialGradient(x, y + radius * .7, 0, x, y, radius);
  fill.addColorStop(0, '#293a50');
  fill.addColorStop(.8, ink);
  fill.addColorStop(1, '#030c19');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function numeral(ctx, value, height, width) {
  ctx.save();
  ctx.font = 'bold 128px Arial, sans-serif';
  const { actualBoundingBoxAscent: top, actualBoundingBoxDescent: bottom, width: w }
    = ctx.measureText(value);
  const h = top + bottom;
  ctx.scale(Math.min(height / h, width / w), height / h);
  ctx.fillStyle = ink;
  ctx.fillText(value, -w / 2, (top - bottom) / 2);
  if (value === 6 || value === 9) ctx.fillRect(-w * .44, h * .59, w * .88, h * .105);
  ctx.restore();
}

// Lokale Achsen der bedruckten Ebene. +v zeigt auf der Textur nach unten.
export function faceLayout(sides) {
  const solid = dieGeometry(sides);
  const vertices = solid.vertices.map(p => new Vector3(...p));
  const faces = solid.faces.map(({ normal, indices, value }, i) => {
    const n = new Vector3(...normal);
    const center = n.clone().multiplyScalar(n.dot(vertices[indices[0]]));
    const v = center.clone().sub(vertices[indices[0]]).normalize();
    if (sides === 6) v.applyAxisAngle(n, Math.PI / 4);
    if (sides === 30) {
      // Die lange Diagonale bietet Platz für zwei Ziffern nebeneinander
      // oder für eine hohe Einzelziffer. Der erste Eckpunkt kann wechseln.
      const [a,b,c,d] = indices.map(index => vertices[index]);
      const verticalIsLong = a.distanceToSquared(c) > b.distanceToSquared(d);
      if (verticalIsLong !== (value < 10)) v.applyAxisAngle(n, Math.PI / 2);
    }
    const u = n.clone().cross(v);
    const corners = indices.map(index => {
      const p = vertices[index];
      // Auf jeder der drei angrenzenden Flächen steht dieselbe Zahl an der Spitze.
      const tip = sides === 4 ? solid.faces.find(f => !f.indices.includes(index)).value : null;
      return { x: p.dot(u), y: p.dot(v), tip };
    });
    const extent = Math.max(...corners.flatMap(p => [Math.abs(p.x), Math.abs(p.y)]));
    return { n, center, u, v, corners, indices, value, span: 2.1 * extent,
      x: (i % 4 + .5) * tile, y: (Math.floor(i / 4) + .5) * tile };
  });
  return { vertices, faces };
}

function printFace(ctx, face, sides) {
  ctx.save();
  ctx.translate(face.x, face.y);
  ctx.scale(tile / face.span, tile / face.span);
  ctx.shadowColor = '#ffffffe0';
  ctx.shadowOffsetY = 2;
  if (sides === 6) {
    for (const [x, y] of pips(face.value)) {
      spot(ctx, x * .304, y * .298, face.value === 1 ? .148 : .103);
    }
  } else if (sides === 4) {
    for (const { x, y, tip } of face.corners) {
      ctx.save();
      ctx.rotate(Math.atan2(x, -y));
      ctx.translate(0, -.385);
      numeral(ctx, tip, .365, .288);
      ctx.restore();
    }
  } else {
    const line = face.value === 6 || face.value === 9;
    const [shift, height, width] = {
      8: line ? [.033, .45, .405] : [.072, .52, .43],
      10: [.07, .455, .51], 12: [0, .54, .69],
      // Die Drachen des W14 sind nahe der kurzen Diagonale am breitesten.
      14: face.value >= 10 ? [.186, .423, .38] : [.142, line ? .46 : .50, .32],
      20: line ? [.024, .334, .29] : [.058, .361, .395],
      30: face.value >= 10 ? [0, .286, .411] : line ? [-.032, .373, .244] : [0, .41, .244],
    }[sides];
    ctx.translate(0, shift);
    numeral(ctx, face.value, height, width);
  }
  ctx.restore();
}

// Eine nach innen versetzte Hülle mit Kreisbögen um die Kanten und
// Kugelausschnitten an den Ecken. Die Ebenen bleiben am Ort der Kollisionsflächen.
function roundedHull({ vertices, faces }, shrink, atlas) {
  const position = [], normal = [], uv = [];
  const edges = new Map();
  const radius = faces[0].center.length() * shrink;
  function point(index, n, face) {
    const p = vertices[index].clone().multiplyScalar(1 - shrink).addScaledVector(n, radius);
    position.push(...p.toArray());
    normal.push(...n.toArray());
    if (face) {
      uv.push((face.x + tile * p.dot(face.u) / face.span) / atlas.width,
        1 - (face.y + tile * p.dot(face.v) / face.span) / atlas.height);
    } else uv.push(.01, .99);
  }
  const poles = vertices.map(p => p.clone().normalize());
  function roundEdge(a, b, from, to) {
    let m = from;
    for (let k = 1; k <= 6; k++) {
      const n = from.clone().lerp(to, k / 6).normalize();
      point(b, m); point(a, m); point(a, n);
      point(b, m); point(a, n); point(b, n);
      point(a, n); point(a, m); point(a, poles[a]);
      point(b, m); point(b, n); point(b, poles[b]);
      m = n;
    }
  }
  for (const face of faces) {
    const { indices, n } = face;
    for (let i = 1; i < indices.length - 1; i++) {
      for (const id of [indices[0], indices[i], indices[i + 1]]) point(id, n, face);
    }
    indices.forEach((a, i) => {
      const b = indices[(i + 1) % indices.length];
      const other = edges.get(b + ',' + a);
      if (other) roundEdge(a, b, n, other);
      else edges.set(a + ',' + b, n);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geometry;
}

export function makeDie(sides, index) {
  const layout = faceLayout(sides);
  const color = dieColor(index);
  const ctx = surface(4 * tile, Math.ceil(sides / 4) * tile);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const face of layout.faces) printFace(ctx, face, sides);
  const shrink = sides === 6 ? .215 : sides === 4 ? .085 : .105;
  const geometry = roundedHull(layout, shrink, ctx.canvas);
  return { ...layout, shrink, sides, color, atlas: ctx.canvas, geometry, shadow: surface(128, 128) };
}

// 15 × 10 einschließlich Fassung, davon 14 × 9 bespielbar. Ein festes
// Korn für das gesamte Brett, unabhängig von Würfelfolge und Bildrate.
export function makeBoard() {
  const ctx = surface(1920, 1280);
  let seed = 1348;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  ctx.translate(960, 640);
  ctx.scale(128, 128);
  function rect(inset, r = .46, offset = 0) {
    ctx.beginPath();
    ctx.roundRect(inset - 7.5, inset - 5 + offset, 15 - 2*inset, 10 - 2*inset, r);
  }
  function gradient(...colors) {
    const g = ctx.createLinearGradient(-3, -5, 3, 5);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  }
  const brass = gradient('#c28649', '#ffe4a3', '#94602d', '#deaf68', '#ffecb6');
  for (const [inset, y, color] of [
    [.02,.046, '#291915'], [.018,.006, '#562e22'], [.018,-.028, '#aa7040'],
    [.032,-.028, gradient('#ffcb82', '#89532e', '#4f2c1e')],
    [.062,-.028, gradient('#ac6235', '#6f3721', '#99532e', '#70371d', '#84421e')],
  ]) {
    rect(inset, .5 - inset, y);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.save();
  ctx.clip();
  for (let side = 0; side < 4; side++) {
    const x = side % 2 ? 5 : 7.5, y = 12.5 - x;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-x, -y);
    ctx.lineTo(x, -y);
    ctx.lineTo(x - .65, .65 - y);
    ctx.lineTo(-x + .65, .65 - y);
    ctx.closePath();
    ctx.clip();
    for (let i = 0; i < 145; i++) {
      const z = .5 * random() - y, a = random() * 2 * x - x;
      ctx.strokeStyle = random() > .4 ? '#42190740' : '#f7a35945';
      ctx.lineWidth = random() * .02;
      ctx.beginPath();
      ctx.moveTo(a - 5, z);
      ctx.bezierCurveTo(a - 2, z - .12, a + 1, z + .08, a + random() * 5, z);
      ctx.stroke();
    }
    ctx.restore();
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
  for (const [inset, width, color] of [
    [.15, .043, '#542b17'], [.15, .022, brass], [.345, .026, '#64381c'],
    [.373, .021, '#df955c'], [.404, .05, '#3c1f11'],
  ]) {
    rect(inset, .56 - inset, -.028);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  rect(.414, .17, -.03);
  ctx.fillStyle = gradient('#361e14', '#6c341e', '#3e2418');
  ctx.fill();
  ctx.save();
  rect(.49, .15);
  ctx.clip();
  const light = ctx.createRadialGradient(-1.6, -1.5, 0, -.5, -.8, 8.5);
  light.addColorStop(0, '#207462');
  light.addColorStop(.58, '#135b4e');
  light.addColorStop(1, '#08352f');
  ctx.fillStyle = light;
  ctx.fill();
  const grain = surface(256, 256);
  const pixels = grain.createImageData(256, 256);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const c = random() > .5 ? 255 : 0;
    pixels.data.fill(c, i, i + 3);
    pixels.data[i + 3] = random() * (c ? 14 : 32);
  }
  grain.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.scale(1/99, 1/99);
  ctx.fillStyle = ctx.createPattern(grain.canvas, 'repeat');
  ctx.fillRect(-720, -480, 1440, 960);
  ctx.restore();
  // Schlagschatten an der Innenkante und eine eingelegte Linie im Tuch.
  ctx.shadowColor = '#001311';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 12;
  ctx.strokeStyle = '#001311';
  ctx.lineWidth = .4;
  rect(.27, .33);
  ctx.stroke();
  ctx.restore();
  rect(.782, .28);
  ctx.strokeStyle = '#e6d7a563';
  ctx.lineWidth = .016;
  ctx.stroke();
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    ctx.save();
    ctx.translate(x * 6.62, y * 4.12);
    ctx.rotate(Math.PI/4);
    ctx.fillStyle = '#d8bc75';
    ctx.fillRect(-.061, -.061, .122, .122);
    ctx.restore();
  }
  return ctx.canvas;
}

// Silhouette in Lichtrichtung und enger Kontaktschatten direkt am Boden.
// Die kleine Schattenkarte dreht sich mit dem Körper und wird im Flug weicher.
export function castShadow({ die, center, scale, points, q, gap }) {
  const ctx = die.shadow;
  const x = center.x + .18*gap, z = center.z + .12*gap;
  const size = 4*scale + gap;
  const px = ctx.canvas.width / size;
  ctx.clearRect(0,0,128,128);
  ctx.save();
  ctx.translate(64,64);
  ctx.scale(px,px);
  ctx.beginPath();
  ctx.rect(-7-x, -4.5-z, 14, 9);
  ctx.clip();
  function shade(dx, dz, blur, opacity) {
    ctx.beginPath();
    for (const {n, indices} of die.faces) {
      const axis = n.clone().applyQuaternion(q);
      if (axis.y <= axis.x*dx + axis.z*dz) continue;
      for (const i of indices) {
        const p = points[i];
        const h = center.y + p.y*scale;
        const u = center.x-x + p.x*scale + dx*h - 2*size;
        const v = center.z-z + p.z*scale + dz*h;
        if (i === indices[0]) ctx.moveTo(u,v);
        else ctx.lineTo(u,v);
      }
      ctx.closePath();
    }
    // Nur den unscharfen Schatten der Silhouette ins Bild versetzen.
    ctx.shadowOffsetX = 256;
    ctx.shadowBlur = blur*px;
    ctx.shadowColor = 'rgba(0,9,10,' + opacity + ')';
    ctx.fill();
  }
  shade(.36, .24, .26*scale + gap*.22, .52/(1+.25*gap));
  if (gap < 1) shade(0, 0, .15*scale + gap*.4, .67*(1-gap)/(1+gap*6));
  ctx.restore();
  return {x,z,size};
}
