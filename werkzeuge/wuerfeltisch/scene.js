import * as THREE from 'three';
import { makeBoard, makeDie, castShadow, tile } from './dice-art.js';

export { dieColor } from './dice-art.js';

// Schräge Parallelprojektion. Gleich große Würfel bleiben auch am hinteren
// Rand gleich groß. Beide Zeichenwege verwenden genau diese Kamera.
const angle = Math.PI / 10;
const cos = Math.cos(angle), sin = Math.sin(angle);
const sight = new THREE.Vector3(0, cos, sin);
const screenY = p => cos * p.z - sin * p.y;

function place(die, { position, quaternion }, solo) {
  const [x,y,z] = position;
  const q = new THREE.Quaternion(...quaternion);
  const points = die.vertices.map(p => p.clone().applyQuaternion(q));
  const bottom = Math.min(...points.map(p => p.y));
  const gap = Math.max(0, y + bottom);
  // Ein einzelner Körper erhält mehr Platz zum Ablesen. Um die Vergrößerung
  // an den Banden auszugleichen, verkürzt sich sein Weg um den Zusatzradius.
  const scale = solo ? 1.65 : 1;
  const extra = scale - 1;
  const center = new THREE.Vector3(x * (1 - extra/6), y - extra*bottom, z * (1 - extra/3.5));
  const shadow = castShadow({ die, center, scale, points, q, gap });
  const extent = Math.max(...points.map(p => Math.abs(screenY(center) + scale * screenY(p))));
  return { die, center, q, scale, shadow, extent, points };
}

function texture(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Weiches Licht auf dem Kunststoff, Glanz an den Rundungen und dunklere
// Seiten. Die Lesefläche folgt der Neigung, ohne das Ergebnis zu kennen.
function resin(die) {
  const map = texture(die.atlas);
  map.anisotropy = 4;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      printMap: { value: map }, body: { value: new THREE.Color(die.color) },
      tetra: { value: die.sides === 4 },
      // Beim W30 konkurrieren mehrere fast waagerechte Rauten um den Blick.
      fade: { value: die.sides === 30 ? .32 : .18 },
    },
    vertexShader: `
      varying vec3 axis, local;
      varying vec2 coord;
      void main() {
        axis = normalize(mat3(modelMatrix) * normal);
        local = mat3(modelMatrix) * position / length(modelMatrix[0].xyz);
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 axis, local;
      varying vec2 coord;
      uniform vec3 body;
      uniform sampler2D printMap;
      uniform bool tetra;
      uniform float fade;
      void main() {
        vec3 n = normalize(axis);
        float top = tetra ? smoothstep(.16,.29,local.y) : smoothstep(.80,.98,n.y);
        vec3 pigment = texture2D(printMap, coord).rgb;
        pigment = mix(pigment, body, (1.-top) * (tetra ? .55 : fade));
        float key = max(0., dot(n, normalize(vec3(-.57,1.,.15))));
        float rim = max(0., dot(n, normalize(vec3(.8,.1,-.64))));
        float occlusion = smoothstep(-.8,.18, local.y);
        float light = .20 + .39 * key + .15 * rim + .15 * occlusion;
        light += (tetra ? .22 : .32) * top - .052 * local.x - .028 * local.z;
        vec3 color = pigment * light;
        vec3 halfVector = normalize(vec3(-.33,1.,.26) - .085 * local);
        float gloss = pow(max(0., dot(n,halfVector)), 55.);
        float edge = pow(max(0., dot(n,normalize(vec3(.9,.6,-.38)))), 22.);
        color += vec3(.51,.46,.39) * gloss + vec3(.13,.19,.24) * edge;
        color += vec3(.002,.021,.021) * (1.-occlusion);
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  material.addEventListener('dispose', () => map.dispose());
  return material;
}

function webgl(canvas, context, board) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 50);
  camera.position.copy(sight).multiplyScalar(22);
  camera.lookAt(0,0,0);
  const quad = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function plane(map, order) {
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(quad, material);
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  }
  const tray = plane(texture(board), 0);
  tray.scale.set(15,1,10);
  tray.position.y = -.01;
  const pieces = new Map();
  function add(die) {
    const mesh = new THREE.Mesh(die.geometry, resin(die));
    scene.add(mesh);
    const shade = plane(texture(die.shadow.canvas), 1);
    pieces.set(die, { mesh, shade });
  }
  function drop(die) {
    const { mesh, shade } = pieces.get(die);
    scene.remove(mesh, shade);
    mesh.material.dispose();
    shade.material.map.dispose();
    shade.material.dispose();
    pieces.delete(die);
  }
  return {
    draw(items, w, h, unit) {
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w,h,false);
      camera.right = w / (2*unit);
      camera.top = h / (2*unit);
      camera.bottom = -camera.top;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      for (const die of pieces.keys()) {
        if (!items.some(item => item.die === die)) drop(die);
      }
      for (const { die, center, q, scale, shadow } of items) {
        if (!pieces.has(die)) add(die);
        const { mesh, shade } = pieces.get(die);
        mesh.position.copy(center);
        mesh.quaternion.copy(q);
        mesh.scale.setScalar(scale);
        shade.position.set(shadow.x, 0, shadow.z);
        shade.scale.set(shadow.size, 1, shadow.size);
        shade.material.map.needsUpdate = true;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      for (const die of pieces.keys()) drop(die);
      tray.material.map.dispose();
      tray.material.dispose();
      quad.dispose();
      renderer.dispose();
    },
  };
}

// Ohne WebGL werden dieselben bedruckten Flächen mit ihrer projizierten
// Basis gezeichnet. Jede Zahl dreht sich mit ihrer tatsächlichen Fläche.
function canvas2D(canvas, board) {
  const ctx = canvas.getContext('2d');
  function paint({ die, center, q, scale, points }) {
    ctx.save();
    ctx.translate(center.x, screenY(center));
    ctx.scale(scale, scale);
    // Die Kontur der gerundeten Hülle folgt den projizierten inneren Kanten.
    const inset = 1 - die.shrink;
    const rim = ctx.createLinearGradient(-.7,-.9,.45,.9);
    rim.addColorStop(0, '#fff9e6');
    rim.addColorStop(.45, die.color);
    rim.addColorStop(1, '#4d5360');
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2 * die.faces[0].center.length() * die.shrink;
    ctx.strokeStyle = rim;
    for (const {indices} of die.faces) {
      ctx.beginPath();
      for (const i of indices) ctx.lineTo(points[i].x * inset, screenY(points[i]) * inset);
      ctx.closePath();
      ctx.stroke();
    }
    for (const face of die.faces) {
      const n = face.n.clone().applyQuaternion(q);
      if (n.dot(sight) <= .001) continue;
      const p = face.center.clone().applyQuaternion(q);
      const u = face.u.clone().applyQuaternion(q), v = face.v.clone().applyQuaternion(q);
      ctx.save();
      ctx.transform(u.x, screenY(u), v.x, screenY(v), p.x, screenY(p));
      ctx.beginPath();
      for (const {x,y} of face.corners) ctx.lineTo(x*inset, y*inset);
      ctx.closePath();
      ctx.clip();
      const {x,y,span} = face;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(die.atlas, x-tile/2, y-tile/2, tile, tile, -span/2, -span/2, span, span);
      ctx.fillStyle = die.color;
      if (die.sides === 4) {
        face.corners.forEach((corner, i) => {
          ctx.globalAlpha = THREE.MathUtils.clamp(.56 - points[face.indices[i]].y, 0, .56);
          ctx.beginPath();
          ctx.arc(corner.x*.42, corner.y*.42, .24, 0, 2*Math.PI);
          ctx.fill();
        });
      } else {
        const fade = die.sides === 30 ? .52 : .32;
        ctx.globalAlpha = fade*(1-THREE.MathUtils.smoothstep(n.y,.8,.98));
        ctx.fill();
      }
      ctx.fillStyle = '#07152a';
      ctx.globalAlpha = Math.max(0, .42 - .42*n.y + .14*n.x);
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    ctx.restore();
  }
  return {
    draw(items,w,h,unit) {
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.resetTransform();
      ctx.clearRect(0,0,w,h);
      ctx.setTransform(unit, 0, 0, unit*cos, w/2, h/2);
      ctx.drawImage(board, -7.5,-5,15,10);
      for (const { die, shadow: {x,z,size} } of items) {
        ctx.drawImage(die.shadow.canvas,x-size/2,z-size/2,size,size);
      }
      ctx.setTransform(unit, 0, 0, unit, w/2, h/2);
      items.sort((a,b) => a.center.dot(sight) - b.center.dot(sight)).forEach(paint);
    },
    dispose() {},
  };
}

export function createScene(container) {
  const board = makeBoard();
  const dice = [];
  let items = [], view, destroyed = false;
  function layer() {
    const el = document.createElement('canvas');
    el.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none';
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  let canvas = layer();
  container.append(canvas);
  function redraw() {
    if (destroyed) return;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1, 3200 / Math.max(width,height));
    const w = Math.round(width * dpr), h = Math.round(height * dpr);
    const halfHeight = Math.max(4.86, ...items.map(item => item.extent + .04));
    view.draw(items, w, h, Math.min(w/15.1, h/(2*halfHeight)));
  }
  function fallback() {
    canvas.removeEventListener('webglcontextlost', fallback);
    view?.dispose();
    const next = layer();
    canvas.replaceWith(next);
    canvas = next;
    view = canvas2D(canvas, board);
    redraw();
  }
  try {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (gl && !gl.isContextLost()) {
      view = webgl(canvas, gl, board);
      canvas.addEventListener('webglcontextlost', fallback);
    }
  } catch {
    // Manche Treiber verweigern bereits das Erstellen des Kontexts.
  }
  if (!view) fallback();
  const observer = new ResizeObserver(redraw);
  observer.observe(container);
  return {
    draw(config, frame) {
      if (destroyed) return;
      while (dice.length > config.length) dice.pop().geometry.dispose();
      items = config.map(({sides}, i) => {
        if (dice[i]?.sides !== sides) {
          dice[i]?.geometry.dispose();
          dice[i] = makeDie(sides,i);
        }
        return place(dice[i], frame[i], config.length === 1);
      });
      redraw();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', fallback);
      view.dispose();
      dice.forEach(die => die.geometry.dispose());
      canvas.remove();
    },
  };
}
