import { Vec3 } from 'cannon-es';

export const SIDES = Object.freeze([4, 6, 8, 10, 12, 14, 20, 30]);

// Die Ecken des dualen Körpers liefern die nach außen zeigenden Flächennormalen.
const cube = [];
const octa = [];
const icosa = [];
const dodeca = [];
const phi = (1 + Math.sqrt(5)) / 2;
for (const x of [1, -1]) {
  octa.push(new Vec3(x, 0, 0), new Vec3(0, x, 0), new Vec3(0, 0, x));
  for (const y of [1, -1]) {
    cube.push(new Vec3(x, y, 1), new Vec3(x, y, -1));
    const a = x * phi;
    const b = y / phi;
    icosa.push(new Vec3(0, a, y), new Vec3(y, 0, a), new Vec3(a, y, 0));
    dodeca.push(new Vec3(0, b, a), new Vec3(a, 0, b), new Vec3(b, a, 0));
  }
}
dodeca.push(...cube);
const tetra = cube.filter(({ x, y, z }) => x * y * z > 0);

function trapezohedron(n) {
  const vertices = [new Vec3(0, 1, 0), new Vec3(0, -1, 0)];
  const normals = [];
  const r = 0.88;
  const c = Math.cos(Math.PI / n);
  const h = (1 - c) / (1 + c); // (1+h) cos(π/n) + h = 1, alle vier Ecken koplanar
  for (let i = 0; i < 2 * n; i++) {
    const x = Math.cos(i * Math.PI / n);
    const z = Math.sin(i * Math.PI / n);
    const sign = i % 2 ? -1 : 1;
    vertices.push(new Vec3(x * r, -sign * h, z * r));
    normals.push(new Vec3(x * (1 + h), sign * r, z * (1 + h)));
  }
  return [vertices, normals];
}

function rhombicTriacontahedron() {
  // Jede Ikosaederkante (Länge 2) ist die lange Diagonale einer Raute.
  // Die Kantenmitte gibt die Normale, die duale Dodekaederkante die kurze Diagonale.
  const normals = [];
  for (const [i, a] of icosa.entries()) {
    for (const b of icosa.slice(i + 1)) {
      if (Math.abs(a.distanceSquared(b) - 4) < 1e-9) normals.push(a.vadd(b));
    }
  }
  return [[...icosa, ...dodeca], normals];
}

function solid(points, directions) {
  const radius = Math.max(...points.map(p => p.length()));
  const vertices = points.map(p => p.scale(1 / radius));
  const normals = directions.map(n => n.unit());
  const values = [];
  let next = 1;
  const faces = normals.map((normal, index) => {
    const distances = vertices.map(p => p.dot(normal));
    const support = Math.max(...distances);
    const indices = vertices.map((_, i) => i).filter(i => support - distances[i] < 1e-9);
    const u = normal.cross(vertices[indices[0]]).unit();
    const v = normal.cross(u);
    const angle = i => Math.atan2(vertices[i].dot(v), vertices[i].dot(u));
    indices.sort((a, b) => angle(a) - angle(b));

    // Außer beim Tetraeder ergänzen sich gegenüberliegende Werte zu W + 1.
    if (!values[index]) {
      values[index] = next++;
      const opposite = normals.findIndex(n => n.dot(normal) < -1 + 1e-9);
      if (opposite >= 0) values[opposite] = normals.length + 1 - values[index];
    }
    const value = values[index];
    return Object.freeze({ indices: Object.freeze(indices), normal: Object.freeze(normal.toArray()), value });
  });
  return Object.freeze({
    vertices: Object.freeze(vertices.map(p => Object.freeze(p.toArray()))),
    faces: Object.freeze(faces.sort((a, b) => a.value - b.value)),
  });
}

const solids = new Map([
  [4, solid(tetra, tetra.map(p => p.negate()))],
  [6, solid(cube, octa)],
  [8, solid(octa, cube)],
  [10, solid(...trapezohedron(5))],
  [12, solid(dodeca, icosa)],
  [14, solid(...trapezohedron(7))],
  [20, solid(icosa, dodeca)],
  [30, solid(...rhombicTriacontahedron())],
]);

export function dieGeometry(sides) {
  if (!solids.has(sides)) throw new RangeError('Unbekannte Würfelform.');
  return solids.get(sides);
}
