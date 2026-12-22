import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { illustration, slot } from './art.js';
import { GATE, sectors, split, teams, team, symbolAtAngle } from './model.js';

const TAU = Math.PI * 2;
const width = 800, height = 608;
const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => (t = clamp(t), t*t*(3-2*t));
const trayX = { A: 118, B: 682 };

// Alle Maße in der senkrechten Frontebene. z bezeichnet den Abstand nach vorn.
// Auch ohne Grafikbeschleunigung kommen Winkel, Treffer und Weiche aus dieser Pose.
function pose({ wheel, rule, run, snap, points, showBins, sortProgress, side, solo }) {
  const parts = [];
  const add = (name,x,y,z,angle=0,scale=1,body=null) => {
    parts.push({name,x,y,z,angle,scale,body});
  };
  const n = wheel.length;
  const arc = TAU/n;
  let rotation = 0;
  let opening = 0;
  let flying = null;
  let bins = snap?.bins ?? { A: [], B: [] };
  const size = points ? 20 : n;
  if (run) {
    const { phase, count, id, done } = snap;
    const before = count ? Math.PI - run.ids[count-1] * arc : 0;
    rotation = before;
    if (!done) {
      const turn = (Math.PI - id * arc - before + TAU*2) % TAU;
      rotation += (turn < .01 ? TAU : turn) * ease(phase/.37);
      const symbol = wheel[id];
      const target = team(rule, symbol);
      const dir = target === 'A' ? -1 : 1;
      const travel = clamp((phase-GATE)/(1-GATE));
      opening = dir * Math.sin(Math.PI*travel) * .68;
      if (phase > .37) {
        const press = ease((phase-.37)/(GATE-.37));
        const [dx,dy] = slot(bins[target].length, size);
        const travelX = ease(travel);
        const x = 400 + (trayX[target]+dx-400)*travelX;
        const y = 377 + 99*press + (449+dy-476)*travelX + 41*Math.sin(Math.PI*travel);
        flying = { x, y, z: 47 + press*52 + 6*travel, symbol, scale: .93 - .46*travelX };
      }
    }
  } else if (showBins) {
    bins = split(rule,sectors(wheel),wheel);
  }
  const lever = !run && showBins ? Math.sin(Math.PI * Math.min(1,sortProgress * 2)) : 0;
  if (!solo) {
    add('stand',400,314,0);
    for (const t of teams) {
      const dir = t === 'A' ? -1 : 1;
      add('rail:'+t,400+dir*117,519,63,dir*.09,1,'beam');
      add('rail:'+t,400+dir*117,568,63,dir*.09,1,'beam');
    }
  }
  add('rim',400,236,29,0,1,'rim');
  const owners=rule===null ? '' : wheel.map(s=>team(rule,s)).join('');
  add('wheel:'+n+':'+owners,400,236,38,rotation,1,'dial');
  for (let i=0; i<n; i++) {
    const angle = rotation + i*arc;
    const x = 400+Math.sin(angle)*141, y = 236-Math.cos(angle)*141;
    const symbol = wheel[i];
    const tag = rule === null ? 'num:'+(i+1) : 'owner:'+team(rule,symbol);
    add(tag,400+Math.sin(angle)*90,236-Math.cos(angle)*90,40);
    add('symbol:'+symbol,x,y,43);
    if (!solo && !run && showBins) {
      const t = team(rule,symbol);
      const [dx,dy] = slot(bins[t].indexOf(i),size);
      const p = clamp((sortProgress-i*.059)/.35);
      const toGate = ease(p/.57);
      const toTray = ease((p-.57)/.43);
      const u = x+(400-x)*toGate + (trayX[t]+dx-400)*toTray;
      const v = y+(476-y)*toGate + (449+dy-476)*toTray + 36*Math.sin(Math.PI*toTray);
      if (p>.57 && p<1) opening = (t==='A'?-1:1)*.52*Math.sin(Math.PI*toTray);
      if (p>0) add('coin:'+symbol,u,v,44+60*ease(p*7),0,1-(n===10?.53:.38)*toTray,'coin');
    }
  }
  add('hub',400,236,60-12*lever,lever*.5,.92-.09*lever,'hub');
  if (solo) {
    add('pointer',400,438,58,0,1.35);
    for (const p of parts) {
      p.x = 400 + (p.x-400)*1.25;
      p.y = 297 + (p.y-236)*1.25;
      p.scale *= 1.25;
    }
    return {parts, side, solo};
  }
  add('pointer',400,428,58);
  add('gate',400,514,88,opening,1,'gate');
  add('hinge',400,548,89,opening,1,'hinge');
  for (const t of teams) {
    const count = run || showBins && sortProgress === 1 ? bins[t].length : '–';
    add('tray:'+t+':'+count+':'+size,trayX[t],449,76,0,1,'tray');
    if (run) bins[t].forEach((id,i)=>{
      const [dx,dy]=slot(i,size);
      add('coin:'+wheel[id],trayX[t]+dx,449+dy,87,0,.47,'coin');
    });
  }
  if (flying) add('coin:'+flying.symbol,flying.x,flying.y,flying.z,0,flying.scale,'coin');
  return { parts, side };
}

// Die massiven Teile hinter den bedruckten Stirnflächen sind auch im
// schrägen Blick sichtbar. Die Achse der Weiche dreht sich um ihren Lagerbolzen.
const bodies = {
  rim: [223, 25, '#b27131'], dial: [195, 10, '#263059'], hub: [61, 22, '#df9747'],
  hinge: [21, 24, '#e99e38'], coin: [31, 8, '#d99436'],
  tray: [207,231,51,17,'#274c69'], gate: [90,16,38,5,'#ffb93d'],
  beam: [179,19,31,6,'#204966'],
};

function spatial(canvas, gl, getArt) {
  const renderer = new THREE.WebGLRenderer({canvas, context:gl, alpha:true, antialias:true});
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-400,400,304,-304,1,3000);
  const rig = new THREE.Group();
  scene.add(rig);
  const key = new THREE.DirectionalLight(0xffedcd,2.4);
  key.position.set(-5,9,7);
  const rim = new THREE.DirectionalLight(0x71dfff,1.8);
  rim.position.set(6,4,-3);
  scene.add(key,rim,new THREE.HemisphereLight(0xfffaff,0x8097cb,1.7));
  const surfaces = new Map(), solids = new Map(), nodes = [];
  const plane = new THREE.PlaneGeometry(1,1);
  function skin(name) {
    if (!surfaces.has(name)) {
      const map = new THREE.CanvasTexture(getArt(name));
      map.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.MeshBasicMaterial({map, alphaTest:.23});
      surfaces.set(name,material);
    }
    return surfaces.get(name);
  }
  function bodyData(id) {
    if (!solids.has(id)) {
      const p = bodies[id];
      const disc = p.length===3;
      const depth = disc ? p[1] : p[2];
      const geometry = disc
        ? new THREE.CylinderGeometry(p[0],p[0],depth,id==='coin'?32:112).rotateX(Math.PI/2)
        : new RoundedBoxGeometry(p[0],p[1],depth,2,p[3]);
      const material = new THREE.MeshStandardMaterial({color:p.at(-1),metalness:.43,roughness:.36});
      solids.set(id,{geometry,material,depth});
    }
    return solids.get(id);
  }
  // Motor, Lager und Führungsschacht liegen hinter der beweglichen Marke.
  function axle(x,y,z,length,radius,tilt) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,24),
      new THREE.MeshStandardMaterial({ color:0xb6dfed,metalness:.72,roughness:.28 }));
    rod.position.set(x-400,304-y,z-45);
    rod.rotation.z = tilt;
    rig.add(rod);
    return rod;
  }
  const arms = [axle(400,531,65,41,9,0),axle(361,478,61,72,5,0),axle(439,478,61,72,5,0)];
  const ray = new THREE.Raycaster();
  let dial;
  camera.position.z = 1000;
  return {
    resize(w,h) { renderer.setSize(w,h,false); },
    dialPoint(x,y) {
      ray.setFromCamera({x:x/400-1,y:1-y/304},camera);
      const uv=ray.intersectObject(dial,false)[0]?.uv;
      return uv && [(uv.x-.5)*394,(.5-uv.y)*394];
    },
    draw({parts,side,solo}) {
      for (const arm of arms) arm.visible=!solo;
      rig.rotation.y = side * -.57;
      rig.rotation.x = side * .13;
      for(let i=0;i<Math.max(nodes.length,parts.length);i++) {
        const p=parts[i];
        if (!p) { nodes[i].visible=false; continue; }
        const mat = skin(p.name);
        if (!nodes[i]) {
          const g = new THREE.Group();
          g.add(new THREE.Mesh(plane,mat),new THREE.Mesh(plane,mat));
          nodes.push(g);
          rig.add(g);
        }
        const g=nodes[i];
        g.visible=true;
        g.position.set(p.x-400,304-p.y,p.z-45);
        g.rotation.z=-p.angle;
        g.scale.setScalar(p.scale);
        const [front, solid] = g.children;
        if (p.body==='dial') dial=front;
        front.material = mat;
        front.scale.set(mat.map.image.width/2,mat.map.image.height/2,1);
        solid.visible = Boolean(p.body);
        if (p.body) {
          const {geometry, material, depth} = bodyData(p.body);
          solid.geometry = geometry;
          solid.material = material;
          solid.position.z = -depth/2-.2;
        }
      }
      renderer.render(scene,camera);
    },
    dispose() {
      plane.dispose();
      for(const m of surfaces.values()) { m.map.dispose(); m.dispose(); }
      for(const o of [...solids.values(), ...arms]) { o.geometry.dispose(); o.material.dispose(); }
      renderer.dispose();
    }
  };
}

function still(canvas, getArt) {
  const c = canvas.getContext('2d');
  return {
    resize(w,h) {canvas.width=w; canvas.height=h;},
    dialPoint(x,y,{parts,side}) {
      const dial=parts.find(p=>p.body==='dial');
      if (side) x=400+(x-400+(dial.z-45)*.53)/.84;
      return [(x-dial.x)/dial.scale,(y-dial.y)/dial.scale];
    },
    draw({parts,side}) {
      c.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      c.clearRect(0,0,width,height);
      for(const p of parts.sort((a,b)=>a.z-b.z)) {
        const art = getArt(p.name);
        c.save();
        if (side) {
          c.translate(400-(p.z-45)*.53,0); c.scale(.84,1); c.translate(-400,0);
        }
        c.translate(p.x,p.y); c.rotate(p.angle); c.scale(p.scale,p.scale);
        if (p.body) {
          c.shadowOffsetX=side ? 9 : 1; c.shadowOffsetY=4; c.shadowBlur=6;
          c.shadowColor='#030a19aa';
        }
        c.drawImage(art,-art.width/4,-art.height/4,art.width/2,art.height/2);
        c.restore();
      }
    },
    dispose() {}
  };
}

export function createScene(host, onLoss) {
  let renderer, canvas, last, closed=false, view=0, cameraFrame, destination=0;
  const images = new Map();
  function getArt(name) {
    if(!images.has(name)) images.set(name,illustration(name));
    return images.get(name);
  }
  function resize() {
    const scale = Math.min(2, Math.max(.5, host.clientWidth / (last?.solo ? height : width) * devicePixelRatio));
    renderer.resize(Math.round(width*scale), Math.round(height*scale));
    if(last) renderer.draw(last);
  }
  function fallback() {
    if(closed) return;
    cancelAnimationFrame(cameraFrame);
    canvas.removeEventListener('webglcontextlost',lost);
    renderer?.dispose();
    canvas=document.createElement('canvas');
    host.replaceChildren(canvas);
    renderer=still(canvas,getArt);
    host.dataset.renderer='still';
    resize();
  }
  function lost(e) {
    e.preventDefault();
    fallback();
    onLoss();
  }
  canvas=document.createElement('canvas');
  host.replaceChildren(canvas);
  try {
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
    if (gl) {
      renderer=spatial(canvas,gl,getArt);
      host.dataset.renderer='three';
      canvas.addEventListener('webglcontextlost',lost);
    }
  } catch { /* Hardwarebeschleunigung nicht verfügbar */ }
  if (!renderer) fallback();
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  resize();
  return {
    // Beim Bearbeiten steht das Rad still. Die getroffene Position liegt auch
    // im Seitenblick auf der Ebene des Rades, unabhängig vom Bildschirmformat.
    pick(clientX,clientY,wheel) {
      const r=canvas.getBoundingClientRect();
      const fit=last.solo ? Math.max : Math.min;
      const scale=fit(r.width/width,r.height/height);
      const x=400+(clientX-r.left-r.width/2)/scale;
      const y=304+(clientY-r.top-r.height/2)/scale;
      const point=renderer.dialPoint(x,y,last);
      if (!point) return null;
      const distance=Math.hypot(...point);
      if (distance<60 || distance>193) return null;
      return symbolAtAngle(wheel,Math.atan2(point[0],-point[1]));
    },
    draw(state) {
      last=pose(state);
      const target = Number(state.side);
      if (state.quiet || host.dataset.renderer==='still') {
        cancelAnimationFrame(cameraFrame);
        view=destination=target;
      } else if (target!==destination) {
        cancelAnimationFrame(cameraFrame);
        destination=target;
        const from=view;
        const start=performance.now();
        function turn(now) {
          const progress=ease((now-start)/330);
          view=from+(target-from)*progress;
          last.side=view;
          renderer.draw(last);
          if(progress<1) cameraFrame=requestAnimationFrame(turn);
        }
        cameraFrame=requestAnimationFrame(turn);
      }
      last.side=view;
      renderer.draw(last);
    },
    dispose() {
      closed=true;
      cancelAnimationFrame(cameraFrame);
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost',lost);
      renderer.dispose();
      images.clear();
    }
  };
}
