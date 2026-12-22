import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { machines, rules, value } from './model.js';

const quarterTurn = Math.PI / 2;
const ease = (n, a, b) => THREE.MathUtils.smoothstep(n, a, b);
const blend = THREE.MathUtils.lerp;
const steel = 0x587189, chrome = 0xadc4ce, black = 0x1d2c40, amber = 0xf6a440;

// Maße in Würfelkanten. Null liegt auf der Oberseite des Sockels, z zeigt nach vorn.
export function createScene(canvas, onLost) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context || context.isContextLost()) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.7, devicePixelRatio));
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfffaff, 0x8297b2, 1.78));
  function light(color, power, x,y,z) {
    const beam = new THREE.DirectionalLight(color, power);
    beam.position.set(x,y,z);
    scene.add(beam);
  }
  light(0xfff1d8, 2.25, -5,10,6);
  light(0x9cdfff, 2.5, 6,4,-5);
  light(0xd0f4ff, .55, 2,3,7);

  const geometries = new Map(), materials = new Map();
  function shape(key, create) {
    if (!geometries.has(key)) geometries.set(key, create());
    return geometries.get(key);
  }
  function paint(color) {
    if (color.isMaterial) return color;
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({
      color, metalness: [chrome, steel, black].includes(color) ? .34 : .07,
      roughness: .48,
    }));
    return materials.get(color);
  }
  function put(parent, object, x, y, z) {
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function group(parent, x=0, y=0, z=0) {
    return put(parent, new THREE.Group(), x,y,z);
  }
  function box(parent, color, w,h,d, x,y,z, radius = .045) {
    const geometry = shape([w,h,d,radius].join(), () => radius ?
      new RoundedBoxGeometry(w,h,d,1,radius) : new THREE.BoxGeometry(w,h,d));
    return put(parent, new THREE.Mesh(geometry,paint(color)), x,y,z);
  }
  function pin(parent, color, r, x,y,z) {
    const geometry = shape('pin'+r, () => new THREE.CylinderGeometry(r,r,.085,12));
    const bolt = put(parent, new THREE.Mesh(geometry, paint(color)), x,y,z);
    bolt.rotation.x = quarterTurn;
    return bolt;
  }
  function decal(parent, text, w,h,x,y,z, flat = false) {
    if (!materials.has(text)) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = Math.round(256*h/w);
      const ctx = c.getContext('2d');
      if (text === 'hatch' || text === 'caution') {
        ctx.fillStyle = '#172d40';
        const unit = text === 'hatch' ? 64 : 32;
        ctx.transform(1,0,-.55,1,0,0);
        for (let i=0;i<c.width+c.height;i+=unit) ctx.fillRect(i,0,unit*.42,c.height);
      } else {
        ctx.fillStyle = '#faffff';
        ctx.font = `bold ${Math.floor(c.height*.82)}px Arial,sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text,128,c.height*.54,237);
      }
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      materials.set(text, new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false }));
    }
    const label = put(parent,new THREE.Mesh(
      shape('face',()=> new THREE.PlaneGeometry()), materials.get(text)),x,y,z);
    label.scale.set(w,h,1);
    if (flat) label.rotation.x = -quarterTurn;
    return label;
  }
  const glass = new THREE.MeshPhongMaterial({
    color: 0xb5eaff, specular: 0xffffff, transparent: true, opacity: .20, depthWrite: false,
  });
  materials.set('glass', glass);

  // Sockel, rückwärtige Führung und herausfahrendes Sortierbrett.
  box(scene, black, 12.35,.76,3.8, 0,-.48,-.76,.18);
  box(scene, steel, 12.16,.22,3.7, 0,-.11,-.76,.1);
  box(scene, black, 11.9,.75,1, 0,10.96,-1.7,.12);
  box(scene, steel, 11.64,.42,.3, 0,11,-1.13,.08);
  box(scene, amber, 2.7,.32,.11, 0,11,-.90);
  decal(scene,'caution',2.52,.27,0,11,-.836);
  const stop = group(scene,0,3,.54);
  const marker = new THREE.MeshBasicMaterial();
  materials.set('marker', marker);
  for (let i=-16;i<=16;i++) box(stop,marker,.20,.066,.04,i*.24,0,0,0);
  box(stop,black,2.4,.66,.15,0,0,0,.08);
  decal(stop,'Schritt 1',2.24,.54,0,0,.085);
  const tray = group(scene);
  box(tray,black,9.3,.42,6.45,0,-.245,4.27,.14);
  for (let j=0;j<3;j++) {
    const z=2.15+j*2.08;
    box(tray,steel,8.96,.14,1.91,0,-.03,z,.06);
    box(tray,black,2.26,.1,1.14,0,.04,z,.05);
    decal(tray,'Schritt '+(j+2),2.13,.64,0,.10,z,true);
  }
  const scale = group(scene);
  const rigs = machines.map((key,i) => {
    const rule = rules[key], side = i ? 1 : -1;
    const accent = i ? 0xff9f35 : 0x21d8b8;
    const inset = i ? 0xd57323 : 0x108b86;
    const axis = side*2.66;
    const rig = group(scene,axis);
    const outer=side*2.64;
    box(rig,black,.92,10.9,1,outer,5.3,-1.8,.14);
    box(rig,steel,.6,10.3,.4,outer,5.35,-1.18,.08);
    box(rig,chrome,.22,10.2,.2,outer,5.35,-.94);
    for(const y of [.53,10.05]) {
      box(rig,black,1.14,.91,1.34,outer,y,-1.35,.12);
      pin(rig,chrome,.21,outer,y,-.63);
      pin(rig,black,.09,outer,y,-.58);
    }
    // Durchsichtige Seitenwände mit freiem Weg nach vorn für den Greifer.
    for(const s of [-1,1]) {
      box(rig,glass,.095,9.53,1.43,s*.96,4.77,.01,0);
      box(rig,steel,.10,9.6,.12,s*.96,4.80,-.69);
      box(rig,chrome,.061,9.48,.052,s*.96,4.74,.71,0);
      box(rig,accent,.19,.25,1.6,s*.96,9.44,.02);
      box(rig,accent,.22,.28,1.6,s*.96,.14,.02);
    }
    box(rig,black,2.4,.48,.34,0,-.33,1.16,.09);
    box(rig,accent,1.94,.18,.1,0,-.33,1.35);
    box(rig,black,.70,9.9,.21,side*1.52,4.75,.41,.09);
    box(rig,black,.70,.65,.16,side*1.52,0,1.22,.05);
    for(let n=0;n<10;n++) {
      box(rig,chrome,.22,.046,.09,side*1.23,n,.53,0);
      decal(scale,String(n),.50,.57,axis+side*1.58,n,n ? .55 : 1.31);
    }
    for (let j=0;j<3;j++) {
      box(tray,black,2.88,.085,1.55,axis,.058,2.15+j*2.08);
      box(tray,accent,.125,.09,1.42,axis+side*1.28,.101,2.15+j*2.08);
    }

    function pack(size, starter) {
      const block = group(rig);
      block.userData.plus = group(block);
      for (let j=0;j<size;j++) {
        const y=j+(1-size)/2;
        box(block,accent,.99,.99,.99,0,y,0,.105);
        box(block,inset,.79,.79,.016,0,y,.493,.007);
        box(block,accent,.72,.72,.022,0,y,.503,.008);
        if (starter) decal(block,'hatch',.72,.72,0,y,.517);
        else {
          // Das Plus kennzeichnet ausschließlich die gerade hinzugekommenen Würfel.
          box(block.userData.plus,black,.47,.105,.012,0,y,.52,0);
          box(block.userData.plus,black,.105,.47,.012,0,y,.52,0);
          // Nach dem Kippen zeigt die Rückseite nach oben. Jede Einheit bleibt einzeln lesbar.
          box(block,inset,.84,.84,.016,0,y,-.492,.007);
          box(block,accent,.72,.72,.016,0,y,-.504,.007);
        }
      }
      return block;
    }
    const initial=pack(rule.start,true);
    initial.position.y=rule.start/2;
    const packets = [1,2,3,4].map(() => pack(rule.gain,false));
    // Eine Schubplatte führt das neue Paket vom Magazin in den Schacht.
    const slide=group(rig);
    box(slide,black,1.35,rule.gain+.28,.17,0,0,-.67);
    box(slide,steel,1.29,.1,1.28,0,-rule.gain/2-.055,-.05);
    const piston=box(rig,chrome,1,.26,.23,0,0,-2.16);
    const magazine=group(rig,outer);
    box(magazine,black,1.37,rule.gain+.38,1.05,0,0,-.53,.1);
    box(magazine,steel,1.15,rule.gain+.17,.21,0,0,.05,.08);
    box(magazine,accent,.65,.14,.09,0,0,.21);

    // Ausleger, Teleskop und zwei drehbare Greifbacken.
    const rail = box(rig,black,.61,.47,1,0,10.98,0);
    const trolley=group(rig,0,10.92);
    box(trolley,steel,1.45,.91,1,0,0,0,.13);
    box(trolley,black,1.21,.69,.14,0,0,.49,.08);
    decal(trolley,key,.62,.65,0,0,.57);
    for(const side of [-1,1]) pin(trolley,accent,.084,side*.44,0,.57);
    const rod=box(rig,chrome,.26,1,.26,0,0,0);
    const claw=group(rig);
    const rise=rule.gain/2+.24;
    box(claw,amber,1.57,.28,.48,0,rise,0,.085);
    const jaws=[-1,1].map(s => {
      const jaw=group(claw);
      box(jaw,steel,.17,rise+.15,.3,0,rise*.52,0);
      pin(jaw,black,.117,0,rise,.23);
      box(jaw,black,.2,.39,.39,0,0,0);
      const pad=box(jaw,amber,.12,rule.gain*.76,.29,-s*.105,0,0);
      return {jaw,pad,s};
    });
    function gripper(y,z,turn,close) {
      trolley.position.z=z;
      rail.scale.z=z+2;
      rail.position.z=(z-2)/2;
      const length=10.7-y-rise;
      rod.scale.y=length;
      rod.position.set(0,10.7-length/2,z);
      claw.position.set(0,y,z);
      claw.rotation.y=turn;
      for(const {jaw,pad,s} of jaws) {
        jaw.position.x=s*(.76-.1*close);
        pad.rotation.x=turn;
      }
    }

    return function drawStation(position) {
      const loading=position%1 !== 0 && position<4;
      slide.visible=piston.visible=loading;
      const level=Math.min(3,Math.floor(position)+ease(position%1,.60,1));
      magazine.position.y=value(rule,level)+rule.gain/2;
      gripper(9.18,-1.22,0,0);
      packets.forEach((unit,index)=>{
        const hub=index+1, onTray=9-hub;
        const stackY=value(rule,index)+rule.gain/2;
        const z=2.15+(hub-2)*2.08;
        unit.visible=position>index;
        unit.userData.plus.visible=position===hub;
        unit.rotation.set(0,0,0,'YXZ');
        unit.position.set(0,stackY,0);
        if (!unit.visible) return;
        if(position<hub) {
          const t=position-index;
          const x=outer*(1-ease(t,0,.54));
          const depth=-1.52*(1-ease(t,.51,.95));
          const y=stackY+.07*(1-ease(t,.91,1));
          unit.position.set(x,y,depth);
          slide.position.copy(unit.position);
          slide.visible=t<.54;
          piston.scale.x=Math.max(.02,Math.abs(outer-x));
          piston.position.set((x+outer)/2,y,-2.16);
          piston.visible=t<.54;
        } else if (position>=onTray) {
          unit.position.set(0,.61,z);
          unit.rotation.set(quarterTurn,quarterTurn,0,'YXZ');
        } else if (position>onTray-1) {
          const t=position-(onTray-1);
          // Erst über die Schachtkante, dann drehen. Beim Rücklauf dieselbe Bahn.
          const turn=quarterTurn*ease(t,.40,.63);
          const height=stackY+.38*ease(t,.18,.27);
          const y=blend(height,.61,ease(t,.52,.82));
          const depth=blend(0,1.84,ease(t,.24,.43))+(z-1.84)*ease(t,.43,.70);
          unit.position.set(0,y,depth);
          unit.rotation.set(turn,turn,0,'YXZ');
          const approach=ease(t,0,.15), retreat=ease(t,.86,1);
          const gripY=blend(blend(9.18,y,approach),9.18,retreat);
          const gripZ=blend(-1.22,depth,ease(t,0,.065))*(1-ease(t,.955,1))-1.22*ease(t,.955,1);
          gripper(gripY,gripZ,turn*(1-ease(t,.91,.97)),ease(t,.15,.18)-ease(t,.82,.86));
        }
      });
    };
  });

  function draw({position,x},numbers) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h) return;
    if (canvas.width!==Math.floor(w*renderer.getPixelRatio()) || canvas.height!==Math.floor(h*renderer.getPixelRatio())) {
      renderer.setSize(w,h,false);
    }
    const aspect=w/h;
    const deploy=ease(position,4,4.48);
    const top=ease(position,6.67,7);
    // Schräge Draufsicht. Auch hinter den Ablagen bleiben alle drei Schichten sichtbar.
    const angle=.09+deploy*.57+top*.33;
    const height= Math.max(15.15 + deploy*3.35 - top*.95, 13.42/aspect, w<580 ? 18 : 0);
    const targetY=5.15-deploy*1.5-top*.15;
    const targetZ=deploy*1.35+top*.35;
    camera.top=height/2;
    camera.bottom=-height/2;
    camera.left=-height*aspect/2;
    camera.right=-camera.left;
    camera.position.set(0,targetY+40*Math.sin(angle),targetZ+40*Math.cos(angle));
    camera.lookAt(0,targetY,targetZ);
    camera.updateProjectionMatrix();
    tray.visible=deploy>0;
    tray.scale.z=Math.max(.001,deploy);
    tray.position.z=(1-deploy)*1.05;
    stop.visible=x>=1;
    marker.color.setHex(document.documentElement.dataset.theme === 'dark' ? 0xfff6cf : 0x233349);
    stop.rotation.x=-angle;
    scale.visible=numbers && deploy===0;
    for (const rig of rigs) rig(position);
    renderer.render(scene,camera);
  }
  canvas.addEventListener('webglcontextlost',onLost);
  return {
    draw,
    dispose(){
      canvas.removeEventListener('webglcontextlost',onLost);
      for(const item of geometries.values()) item.dispose();
      for(const item of materials.values()) {
        item.map?.dispose();
        item.dispose();
      }
      renderer.dispose();
    },
  };
}
