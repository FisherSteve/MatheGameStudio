import * as THREE from 'three';
import { createGarden } from './garden.js';

function release(group) {
  const materials = new Set(), geometries = new Set();
  group.traverse(object => {
    if (object.isInstancedMesh) object.dispose();
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) materials.add(object.material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    material.map?.dispose();
    material.dispose();
  }
  group.removeFromParent();
}

// Kleine unregelmäßige Halme auf einem ruhigen Rasen. Dieselbe Wiese bei jeder Wiederholung.
function lawn() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  let seed = 1207;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  ctx.fillStyle = '#90c963';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 5500; i++) {
    const x = rand()*1024, y = rand()*1024;
    ctx.fillStyle = rand() < .5 ? '#527f2c12' : '#f9ff9515';
    if (i < 90) {
      ctx.beginPath();
      ctx.ellipse(x, y, rand()*125, rand()*100, rand(), 0, Math.PI*2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rand()*7, y - rand()*8);
      ctx.lineTo(x + 4, y + 1);
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(128, 128), new THREE.MeshLambertMaterial({ map }));
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  return grass;
}

function fence(scene) {
  // Pfostenhälften der angrenzenden Elemente bilden jeweils einen Pfosten.
  const box = new THREE.BoxGeometry();
  const metal = new THREE.SphereGeometry(1, 6, 4);
  const wood = new THREE.MeshLambertMaterial();
  const geometry = new THREE.Object3D();
  const transform = new THREE.Object3D();
  const pieces = [];
  function part(x, y, z, w, h, d, colors, tilt = 0, shape = box) {
    geometry.position.set(x, y, z);
    geometry.rotation.z = tilt;
    geometry.scale.set(w, h, d);
    geometry.updateMatrix();
    const mesh = new THREE.InstancedMesh(shape, wood, 24);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    pieces.push({ mesh, offset: geometry.matrix.clone(), palette: colors.map(c => new THREE.Color(c)) });
    scene.add(mesh);
  }
  const beam = [0xe69547, 0x087aff, 0xffcb37];
  const edge = [0x96512d, 0x063c83, 0xb06916];
  part(0, .28, 0, .9, .145, .078, beam);
  part(0, .56, 0, .9, .16, .08, [0xffc471, 0x31a5ff, 0xffdf51]);
  part(0, .415, 0, .87, .072, .065, edge, .31);
  for (const sign of [-1, 1]) {
    part(sign * .46, .363, 0, .075, .726, .142, [0xba6c35, 0x084baf, 0xd98921]);
    part(sign * .452, .736, 0, .089, .045, .18, [0xffda98, 0x7dc7ff, 0xfff382]);
    for (const h of [.28, .56]) part(sign * .4, h, 0, .024, .024, .054, [0x65402d, 0x134455, 0x6d4514], 0, metal);
  }
  const matrix = new THREE.Matrix4();
  return ({ parts, overhead }) => {
    parts.forEach(({x, y, z, angle, highlight, passed}, index) => {
      transform.position.set(x, y + .003, -z);
      transform.rotation.y = angle;
      transform.scale.set(1, 1 - .9*overhead, 1 - .29*overhead);
      transform.updateMatrix();
      for (const {mesh, offset, palette} of pieces) {
        mesh.setMatrixAt(index, matrix.multiplyMatrices(transform.matrix, offset));
        mesh.setColorAt(index, palette[highlight ? 1 : passed ? 2 : 0]);
      }
    });
    for (const {mesh} of pieces) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  };
}

export function createModel(canvas, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.add(lawn(), new THREE.HemisphereLight(0xfff9eb, 0xccdeb3, 1.85));
  const sun = new THREE.DirectionalLight(0xffefcf, 2.12);
  sun.position.set(-2, 12, 3);
  sun.target.position.set(4, 0, -4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: .1, far: 40 });
  sun.shadow.normalBias = .018;
  sun.shadow.bias = -.00035;
  scene.add(sun, sun.target);
  const putFence = fence(scene);
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), 64);
  tiles.frustumCulled = false;
  tiles.receiveShadow = true;
  const pose = new THREE.Object3D();
  const tileColor = { move: new THREE.Color(0xffaf39), base: new THREE.Color(0xfff5c5), slot: new THREE.Color(0x489e86) };
  scene.add(tiles);
  let garden, previous;
  return {
    resize(w, h) {
      // Auf großen Projektionsflächen bleiben Schrift und Maßlinien getrennt vom Pixelbudget der 3D-Szene.
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2400000 / (w*h))));
      renderer.setSize(w, h, false);
    },
    draw(frame, camera) {
      const { before, scale } = frame;
      if (previous !== before.width) {
        if (garden) release(garden);
        garden = createGarden(before.width + 1, before.depth + 1);
        scene.add(garden);
        previous = before.width;
      }
      putFence(frame);
      tiles.count = frame.tiles.length;
      frame.tiles.forEach(({ x, z, y, kind }, i) => {
        pose.position.set(x, y + (kind === 'slot' ? .006 : .033), -z);
        pose.scale.set(.946 * scale, kind === 'slot' ? .01 : .038, .946 * scale);
        pose.updateMatrix();
        tiles.setMatrixAt(i, pose.matrix);
        tiles.setColorAt(i, tileColor[kind]);
      });
      if (tiles.count) {
        tiles.instanceMatrix.needsUpdate = true;
        tiles.instanceColor.needsUpdate = true;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      release(scene);
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
