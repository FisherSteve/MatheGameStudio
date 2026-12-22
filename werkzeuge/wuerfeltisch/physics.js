import { Body, ContactMaterial, ConvexPolyhedron, Material, Plane, Vec3, World } from 'cannon-es';
import { SIDES, dieGeometry } from './solids.js';

export { SIDES, dieGeometry };

const dt = 1 / 60;
const maxTime = 4;
const tolerance = 0.008;
const up = new Vec3(0, 1, 0);
const plastic = new Material();
const wood = new Material();
const offsets = { 4: -0.24, 6: 0.28, 8: 0.24, 10: 0.21, 12: 0.21, 14: 0.21, 20: 0.21, 30: 0.21 };
// Hauptträgheitsmomente bei Masse und Umkugelradius 1, siehe docs/wuerfelphysik.md.
const inertia = {
  4: 2 / 15, 6: 2 / 9, 8: 1 / 5, 10: 0.20988, 12: 0.309319, 14: 0.212597, 20: 0.289443, 30: 0.314907,
};
const axialInertia = { 10: 0.21753, 14: 0.224651 };

// Mulberry32. Zufall nur beim Loslassen, danach feste Zeitschritte.
function randomSource(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function table() {
  const world = new World({ gravity: new Vec3(0, -32, 0), allowSleep: true });
  world.broadphase.useBoundingBoxes = true;
  world.defaultContactMaterial.friction = 0.13;
  world.defaultContactMaterial.restitution = 0.32;
  world.addContactMaterial(new ContactMaterial(plastic, plastic, { friction: 0.02, restitution: 0.55 }));
  world.addContactMaterial(new ContactMaterial(plastic, wood, { friction: 0.02, restitution: 0.6 }));
  function plane(x, z, nx, ny, nz) {
    const body = new Body({ shape: new Plane(), position: new Vec3(x, 0, z) });
    if (!ny) body.material = wood;
    body.quaternion.setFromVectors(Vec3.UNIT_Z, new Vec3(nx, ny, nz));
    body.aabbNeedsUpdate = true;
    world.addBody(body);
  }
  plane(0, 0, 0, 1, 0);
  for (const sign of [-1, 1]) {
    plane(sign * 7, 0, -sign, 0, 0);
    plane(0, sign * 4.5, 0, 0, -sign);
  }
  return world;
}

function throwDie({ sides, bias }, index, count, random, attempt) {
  const { vertices, faces } = dieGeometry(sides);
  const normals = faces.map(f => new Vec3(...f.normal));
  const shape = new ConvexPolyhedron({
    vertices: vertices.map(p => new Vec3(...p)),
    faces: faces.map(f => [...f.indices]), // Cannon ergänzt Nachbarflächen.
    normals,
    axes: sides === 4 ? normals : normals.slice(0, sides / 2),
  });
  // Für den Trennachsensatz genügt jede Richtung einmal (+e und -e).
  shape.uniqueEdges = shape.uniqueEdges.filter((edge, i, edges) =>
    !edges.some((other, j) => j < i && edge.dot(other) < -1 + 1e-9));
  const body = new Body({
    mass: 1, material: plastic, linearDamping: 0.63, angularDamping: 0.87,
    sleepSpeedLimit: sides === 30 ? 0.04 : 0.09, sleepTimeLimit: 0.14,
  });
  if (sides === 30) {
    // Beim fast kugeligen W30 den Rollwiderstand des Filzes ab Bodenkontakt
    // stärker berücksichtigen. Der freie Flug bleibt wie bei den anderen Formen.
    body.addEventListener('collide', ({ body: other }) => {
      if (other.shapes[0] instanceof Plane && other.position.isZero()) body.linearDamping = 0.995;
    });
  }
  // Cannon integriert den Schwerpunkt. Der Vektor zur geometrischen Mitte
  // zeigt zur begünstigten Oberseite, beim W4 weg von der Standfläche.
  const offset = new Vec3();
  if (bias) shape.faceNormals[bias - 1].scale(offsets[sides], offset);
  body.addShape(shape, offset);
  const moment = inertia[sides];
  const axial = axialInertia[sides] ?? moment;
  body.inertia.set(moment, axial, moment);
  body.invInertia.set(1 / moment, 1 / axial, 1 / moment);

  // Gleichverteilte räumliche Orientierung über die Einheits-3-Sphäre.
  const u = random();
  const a = 2 * Math.PI * random();
  const b = 2 * Math.PI * random();
  body.quaternion.set(
    Math.sqrt(1 - u) * Math.sin(a), Math.sqrt(1 - u) * Math.cos(a),
    Math.sqrt(u) * Math.sin(b), Math.sqrt(u) * Math.cos(b),
  );
  body.updateInertiaWorld(true);
  const row = Math.floor(index / 3);
  const columns = Math.min(3, count - 3 * row);
  const slot = index % 3 - (columns - 1) / 2;
  const center = new Vec3();
  const signed = () => 2 * random() - 1;
  if (!attempt) {
    center.set(-5 + row * 2.8 + 0.25 * signed(), 2.1 + 1.3 * random(), 2.45 * slot + 0.2 * signed());
    body.velocity.set(7 + 4 * random() + 2 * row, 2 * random(), 3 * signed() - 0.4 * center.z);
    body.angularVelocity.set(14 * signed(), 14 * signed(), 14 * signed());
  } else {
    // Nach einem Kippwurf mit mehr Platz und weniger Schwung neu werfen.
    const strength = attempt === 1 ? 1 : 0.45;
    center.set(4.3 * slot, 1.1 + strength * (0.6 + random()), count > 3 ? 2.1 - 4.2 * row : 0);
    body.velocity.set(2.5 * signed(), random(), 2.5 * signed());
    body.velocity.scale(strength, body.velocity);
    body.angularVelocity.set(12 * signed(), 12 * signed(), 12 * signed());
    body.angularVelocity.scale(strength, body.angularVelocity);
  }
  center.vsub(body.quaternion.vmult(offset), body.position);
  body.aabbNeedsUpdate = true;
  return body;
}

function pose(body) {
  const center = body.pointToWorldFrame(body.shapeOffsets[0]);
  return { position: center.toArray(), quaternion: body.quaternion.toArray() };
}

function result(body) {
  const shape = body.shapes[0];
  const localUp = body.vectorToLocalFrame(up);
  const heights = shape.faceNormals.map(n => n.dot(localUp));
  const bottom = Math.min(...heights);
  const support = shape.faces[heights.indexOf(bottom)];
  const center = body.pointToWorldFrame(body.shapeOffsets[0]);
  // Ein eingeschlafener Körper kann auf der Kante an einem anderen lehnen.
  // An den schmalen Rauten des W30 schon kleinere Höhenunterschiede abweisen.
  const floorTolerance = heights.length === 30 ? tolerance / 2 : tolerance;
  if (support.some(i => Math.abs(center.y + localUp.dot(shape.vertices[i])) > floorTolerance)) return null;
  for (const vertex of shape.vertices) {
    const p = body.quaternion.vmult(vertex).vadd(center);
    if (Math.abs(p.x) > 7 + tolerance || Math.abs(p.z) > 4.5 + tolerance) return null;
  }
  return heights.indexOf(heights.length === 4 ? bottom : Math.max(...heights)) + 1;
}

export function simulateRoll(dice, { seed = crypto.getRandomValues(new Uint32Array(1))[0] } = {}) {
  if (!Array.isArray(dice) || dice.length < 1 || dice.length > 6) {
    throw new RangeError('Bitte ein bis sechs Würfel wählen.');
  }
  for (const die of dice) {
    if (!SIDES.includes(die?.sides) || !Number.isInteger(die.bias) || die.bias < 0 || die.bias > die.sides) {
      throw new RangeError('Ungültige Würfelform oder bevorzugte Augenzahl.');
    }
  }
  if (!Number.isInteger(seed) || seed !== (seed >>> 0)) throw new RangeError('Ungültiger Startwert.');
  const random = randomSource(seed);
  for (let attempt = 0; attempt < 12; attempt++) {
    const world = table();
    const bodies = dice.map((die, i) => throwDie(die, i, dice.length, random, attempt));
    for (const body of bodies) world.addBody(body);
    const frames = [bodies.map(pose)];
    for (let i = 0; i < maxTime / dt; i++) {
      // Kleine Schritte um den ersten, schnellsten Aufprall.
      const steps = i < 36 ? 4 : 2;
      for (let j = 0; j < steps; j++) world.step(dt / steps);
      frames.push(bodies.map(pose));
      if (bodies.every(body => body.sleepState === Body.SLEEPING)) {
        const values = bodies.map(result);
        if (values.every(Boolean)) return { frames, values, dt, rerolls: attempt };
        break;
      }
    }
  }
  throw new Error('Kein eindeutiger Wurf. Bitte erneut würfeln.');
}
