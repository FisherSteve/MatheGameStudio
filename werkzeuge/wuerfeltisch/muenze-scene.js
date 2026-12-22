import {
  AmbientLight, CanvasTexture, CircleGeometry, DirectionalLight, Group,
  LatheGeometry, Mesh, MeshPhongMaterial, PerspectiveCamera, Scene, SRGBColorSpace,
  Vector2, Vector3, WebGLRenderer
} from 'three';
import { makeBoard } from './dice-art.js';
import { HALF_HEIGHT as h } from './muenze-model.js';

function rim() {
  const shape = [[.98, -h], [1, -.078], [1, .078], [.98, h]].map(([x, y]) => new Vector2(x, y));
  const edge = new LatheGeometry(shape, 576);
  // Unterbrochene Riffelung mit schmalen, abgerundeten Randwülsten.
  const positions = edge.attributes.position;
  for (let i = 0; i < 576; i += 2) {
    if (i % 96 >= 60) continue;
    for (const index of [4 * i + 1, 4 * i + 2]) {
      positions.setX(index, positions.getX(index) * .989);
      positions.setZ(index, positions.getZ(index) * .989);
    }
  }
  edge.computeVertexNormals();
  edge.rotateX(Math.PI / 2);
  return new Mesh(edge, new MeshPhongMaterial({ color: 0xbb873f, specular: 0xffdc95, shininess: 28, flatShading: true }));
}

function createRenderer(canvas, faces, camera, coin) {
  let renderer;
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context || context.isContextLost()) return null;
    renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  } catch {
    return null;
  }

  const scene = new Scene();
  const key = new DirectionalLight(0xfff4df, 1.65);
  key.position.set(-4, 7, -3);
  const fill = new DirectionalLight(0xfff2d2, 1.8);
  fill.position.set(3, 1, 4);
  scene.add(coin, key, fill, new AmbientLight(0xe4efff, 1.52));
  coin.add(rim());
  faces.forEach((face, index) => {
    const map = new CanvasTexture(face.color);
    map.colorSpace = SRGBColorSpace;
    const disk = new Mesh(new CircleGeometry(.981, 192), new MeshPhongMaterial({
      map, bumpMap: new CanvasTexture(face.bump), bumpScale: .011,
      shininess: 38, specular: 0x645d50
    }));
    disk.rotation.x = index * Math.PI;
    disk.position.z = index ? -h : h;
    coin.add(disk);
  });
  return {
    resize: (w, height) => renderer.setSize(w, height, false),
    draw: () => renderer.render(scene, camera),
    dispose() {
      for (const mesh of coin.children) {
        mesh.material.map?.dispose();
        mesh.material.bumpMap?.dispose();
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
      renderer.dispose();
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    }
  };
}

// Die Ersatzansicht verwendet dieselbe Kamera und dieselbe räumliche Drehung.
// Beide Seiten sind bei ruhender Münze von oben aufrecht lesbar.
function drawFlat(ctx, faces, coin, camera, project) {
  const normal = new Vector3(0, 0, 1).applyQuaternion(coin.quaternion);
  const back = normal.dot(camera.position.clone().sub(coin.position)) < 0;
  const point = (x, y, z) => project(new Vector3(x, back ? -y : y, back ? -z : z)
    .applyQuaternion(coin.quaternion).add(coin.position));
  const face = point(0, 0, h);
  const u = point(1, 0, h).sub(point(-1, 0, h)).multiplyScalar(.5);
  const v = point(0, -1, h).sub(point(0, 1, h)).multiplyScalar(.5);
  const base = point(0, 0, -h);
  const around = (c, a) => c.clone().addScaledVector(u, Math.cos(a)).addScaledVector(v, Math.sin(a));

  ctx.save();
  for (let i = 0; i < 192; i++) {
    const a = i * Math.PI / 96, b = a + .036;
    const p = around(face, a), q = around(face, b);
    const r = around(base, b), s = around(base, a);
    const shade = 42 + Math.sin(4 * a) * 13 + (i % 32 < 20 && i % 2 ? 18 : 0);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.lineTo(r.x, r.y);
    ctx.lineTo(s.x, s.y);
    ctx.fillStyle = 'hsl(38 60% ' + shade + '%)';
    ctx.fill();
  }
  ctx.transform(u.x, u.y, v.x, v.y, face.x, face.y);
  ctx.drawImage(faces[Number(back)].color, -1, -1, 2, 2);
  ctx.restore();
}

export function createCoinScene(container, faces) {
  const camera = new PerspectiveCamera(28, 1, .1, 30);
  camera.position.set(0, 8.32, 3.65);
  camera.lookAt(0, .9, 0);
  camera.updateMatrixWorld();
  const coin = new Group();
  const shade = document.createElement('canvas');
  const ctx = shade.getContext('2d');
  const canvas = document.createElement('canvas');
  container.append(makeBoard(), shade, canvas);
  const project = p => {
    p.project(camera);
    return new Vector2((p.x + 1) * shade.width / 2, (1 - p.y) * shade.height / 2);
  };
  let gl = createRenderer(canvas, faces, camera, coin);
  if (!gl) canvas.remove();

  function draw() {
    ctx.clearRect(0, 0, shade.width, shade.height);
    const { x, y, z } = coin.position;
    const base = new Vector3(x + .31 * y, 0, z + .16 * y);
    const center = project(base.clone());
    const r = project(base.add(new Vector3(1, 0, 0))).x - center.x;
    const fade = Math.max(0, y - h);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(r, r * .93);
    const gradient = ctx.createRadialGradient(0, 0, Math.max(0, .92 - fade), 0, 0, 1.14 + fade * .22);
    gradient.addColorStop(0, '#00120eef');
    gradient.addColorStop(.45, '#00120e66');
    gradient.addColorStop(1, '#00120e00');
    ctx.globalAlpha = 1 / (1 + fade * .5);
    ctx.fillStyle = gradient;
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
    if (gl) gl.draw();
    else drawFlat(ctx, faces, coin, camera, project);
  }

  function fallback() {
    const previous = gl;
    gl = null;
    canvas.remove();
    previous?.dispose();
    draw();
  }
  canvas.addEventListener('webglcontextlost', fallback, { once: true });
  const observer = new ResizeObserver(resize);
  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1, 3200 / Math.max(container.clientWidth, container.clientHeight));
    const w = Math.round(container.clientWidth * ratio);
    const height = Math.round(container.clientHeight * ratio);
    if (!w || !height) return;
    shade.width = w;
    shade.height = height;
    gl?.resize(w, height);
    camera.aspect = w / height;
    camera.zoom = Math.min(1, camera.aspect);
    camera.updateProjectionMatrix();
    draw();
  }
  observer.observe(container);
  return {
    show({ x, y, z, pitch, yaw, tilt }) {
      coin.position.set(x, y, z);
      coin.rotation.set(pitch, yaw, tilt, 'YZX');
      draw();
    },
    destroy() {
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', fallback);
      gl?.dispose();
    }
  };
}
