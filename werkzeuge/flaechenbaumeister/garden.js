import * as THREE from 'three';

// Der Garten rahmt beide Grundrisse ein. Der Streifen für die Maßlinien bleibt frei.
export function createGarden(width, depth) {
  const garden = new THREE.Group();
  const crown = new THREE.DodecahedronGeometry(1);
  const petal = new THREE.IcosahedronGeometry(1);
  const leaf = new THREE.OctahedronGeometry(1);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 10);
  const pot = new THREE.CylinderGeometry(1, .7, 1, 12);
  const batches = new Map();
  const stamp = new THREE.Object3D();

  // Alle Teile gleicher Form teilen sich einen Zeichenaufruf.
  function place(shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, parent) {
    stamp.position.set(x, y, z);
    stamp.scale.set(sx, sy, sz);
    stamp.rotation.set(rx, ry, rz, 'YXZ');
    stamp.updateMatrix();
    if (parent) stamp.matrix.premultiply(parent);
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape).push({ matrix: stamp.matrix.clone(), color });
  }

  function tuft(x, z, size = 1) {
    for (let i = 0; i < 5; i++) {
      const angle = 2.4 * i;
      const h = size * (.12 + (i % 3) * .026);
      place(leaf, i % 2 ? 0x65a645 : 0x408451, x + Math.sin(angle) * h * .61,
        h * .68, z + Math.cos(angle) * h * .61, h * .24, h, h * .14, .25 + i * .17, angle);
    }
  }

  function bush(x, z, scale) {
    place(crown, 0x337c57, x, .25 * scale, z, .68 * scale, .48 * scale, .56 * scale);
    for (let i = 0; i < 6; i++) {
      const angle = 2.4 * i;
      const r = scale * (.28 + (i % 3) * .042);
      place(crown, [0x499758, 0x66af4f, 0x398858][i % 3],
        x + Math.sin(angle) * scale * .36, (.37 + .16 * Math.cos(3 * angle)) * scale,
        z + Math.cos(angle) * scale * .29, r, r, r, 0, angle);
    }
  }

  function flower(x, z, height, radius, color, yaw, base = 0) {
    const sunflower = color === 0xffc329;
    const stalk = radius * .085;
    place(cylinder, 0x32743e, x, base + height / 2, z, stalk, height, stalk);
    for (const side of [-1, 1]) {
      place(leaf, side > 0 ? 0x529e43 : 0x6ab549, x + side * radius * .53,
        base + height * (.47 + side * .11), z, radius * .78, radius * .16, radius * .36,
        0, -.2, side * .6);
    }
    // Geneigte Blütenköpfe sind auch aus der Draufsicht zu erkennen.
    const head = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(sunflower ? .89 : .49, yaw, 0, 'YXZ')
    ).setPosition(x, base + height, z);
    const petals = sunflower ? 12 : 7;
    for (let i = 0; i < petals; i++) {
      const a = i * Math.PI * 2 / petals;
      place(petal, sunflower && i % 2 ? 0xffa71e : color,
        Math.cos(a) * radius * .65, 0, -Math.sin(a) * radius * .65,
        radius * .55, radius * .14, radius * (sunflower ? .21 : .32), 0, a, .15, head);
    }
    const center = radius * (sunflower ? .54 : .4);
    place(crown, sunflower ? 0x744129 : 0xffbc28, 0, radius * .1, 0,
      center, radius * .27, center, 0, 0, 0, head);
  }

  // Sonnenblumen hinter der längeren Sichtlinie, niedrigere Stauden am Rand.
  const back = -depth - 1.53;
  for (let i = 0; i <= width; i += 1.06) {
    bush(i, back - .48 + Math.sin(i) * .14, .74 + Math.cos(i * 3) * .2);
  }
  const patch = width * .63;
  flower(patch - .58, back + .18, .99, .24, 0xffc329, .62);
  flower(patch, back, 1.37, .31, 0xffc329, .26);
  flower(patch + .6, back + .28, 1.07, .27, 0xffc329, -.17);
  for (const side of [-1, 1]) {
    const x = side < 0 ? -1.48 : width + 1.48;
    const z = -depth * (side < 0 ? .7 : .36);
    bush(x + .37 * side, z - .63, 1.17);
    bush(x + .61 * side, z + .3, .88);
    for (let i = 0; i < 6; i++) {
      flower(x + .25 * Math.sin(i * 2), z + .25 * i - .23, .36 + .23 * (i % 2),
        .13, i % 3 ? 0xfff8de : 0xff7c64, .79 * i);
    }
  }

  const x = -1.32;
  place(pot, 0xc85934, x, .21, .22, .34, .42, .34);
  place(cylinder, 0xed8351, x, .42, .22, .38, .11, .38);
  place(cylinder, 0x593929, x, .48, .22, .32, .025, .32);
  flower(x, .12, .5, .15, 0xff5066, .25, .48);
  flower(x - .15, .31, .3, .11, 0xff98ae, -.25, .48);
  flower(x + .16, .33, .36, .12, 0xff6759, .8, .48);

  // Unregelmäßige, flache Trittsteine am vorderen Rand.
  for (let i = 0; i < 6; i++) {
    place(cylinder, i % 2 ? 0xd9c298 : 0xe9d8b8, -.85 + i * .78, .025,
      1.17 + .14 * i + .12 * Math.sin(2 * i), .34, .07, .25, 0, i * .7);
  }
  for (let i = 0; i < 2 * depth; i++) {
    tuft(-1.2 + .12 * Math.sin(i * 4), -i * .53 - .38);
    tuft(width + 1.2 + .16 * Math.cos(i * 5), -i * .52 - .25);
  }
  for (let i = 0; i <= width; i++) {
    tuft(i + .26, -depth - 1.1 + .1 * Math.sin(i * 2));
    if (i > 3) tuft(i - .24, 1.26 + .26 * Math.cos(i * 4), .86);
  }
  tuft(x - .25, .72);
  tuft(width + .75, .96);

  const material = new THREE.MeshLambertMaterial({ flatShading: true });
  for (const [geometry, pieces] of batches) {
    const mesh = new THREE.InstancedMesh(geometry, material, pieces.length);
    pieces.forEach(({ matrix, color }, index) => {
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, new THREE.Color(color));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    garden.add(mesh);
  }
  return garden;
}
