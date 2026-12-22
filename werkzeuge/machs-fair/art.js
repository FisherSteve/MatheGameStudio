// Gemeinsame, lokal gezeichnete Oberflächen für das räumliche Gerät und die Standbilder.
const tau = 2 * Math.PI;
const ink = '#102339';
const paper = '#edf2f7';
export const pens = { A:'#00735c', B:'#324fd2' };
const white = '#ffffff';
export const accents = { A: '#99e4d3', B: '#40579b' };
const teamInk = side => side==='B' ? white : ink;
export const dialRadius = 210;

export function surface(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h * 2;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  c.translate(w / 2, h / 2);
  draw(c);
  return canvas;
}

function finish(c, fill, line, width) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); }
}
function dot(c, x, y, r, ...args) {
  c.beginPath(); c.arc(x, y, r, 0, tau); finish(c, ...args);
}
function box(c, x, y, w, h, r, ...args) {
  c.beginPath(); c.roundRect(x, y, w, h, r); finish(c, ...args);
}
function points(c, xy, ...args) {
  c.beginPath();
  xy.forEach(([x, y]) => c.lineTo(x, y));
  c.closePath();
  finish(c, ...args);
}
function label(c, text, x, y, size, color) {
  c.font = '900 ' + size + 'px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y);
}
// Genau eine Silhouette pro Feld. Die gleichen Umrisse stehen auf den Antworttasten.
export function paintSymbol(c, s, radius, fill=ink) {
  c.save();
  c.scale(radius/30,radius/30);
  c.fillStyle=c.strokeStyle=fill;
  c.lineCap=c.lineJoin='round';
  if(s===0) {
    points(c,Array.from({length:10},(_,i)=>{
      const r=i%2 ? 14 : 29;
      return [Math.sin(tau*i/10)*r,-Math.cos(tau*i/10)*r];
    }),fill,fill,2);
  } else if(s===1) {
    points(c,[[-3,-26],[15,-26],[4,-5],[20,-5],[-8,28],[-3,5],[-19,5]],fill,fill,2);
  } else if(s===2) {
    c.beginPath();
    c.moveTo(6,-28);
    c.bezierCurveTo(-34,-29,-34,29,4,29);
    c.bezierCurveTo(14,29,23,23,27,13);
    c.bezierCurveTo(-2,17,-11,-11,6,-28);
    finish(c,fill);
  } else {
    dot(c,0,0,15,fill);
    for(let i=0;i<8;i++) {
      c.rotate(tau/8);
      c.beginPath(); c.moveTo(0,21); c.lineTo(0,28);
      c.lineWidth=5; c.stroke();
    }
  }
  c.restore();
}

function face(c,n) {
  const arc=tau/n;
  for(let i=0;i<n;i++) {
    const start=arc*i-Math.PI/2-arc/2;
    c.beginPath();
    c.moveTo(0,0);
    c.arc(0,0,dialRadius,start,start+arc);
    c.closePath();
    finish(c,paper,ink,2.4);
  }
}

// Gleiche Reihenbreite für beide Teams, bei zwölf Feldern genau sechs je Reihe.
export function slot(i,size) {
  const cols=size===12 ? 6 : 5;
  return [(i%cols-(cols-1)/2)*(size===12 ? 29 : 34),
    size===20 ? 74-Math.floor(i/cols)*28 : 57-Math.floor(i/cols)*36];
}
function tray(c,side,count,size) {
  const bg=accents[side];
  box(c,-102,-101,204,202,18,'#152842','#7088a6',2);
  box(c,-101,-100,202,61,[17,17,0,0],bg);
  label(c,side,-74,-71,32,teamInk(side));
  label(c,count,-17,-71,31,teamInk(side));
  const unit=size===20 ? (count===1?'Punkt':'Punkte') : (count===1?'Feld':'Felder');
  label(c,unit,49,-69,21,teamInk(side));
  for(let i=0;i<count;i++) {
    const [x,y]=slot(i,size);
    const fill=side==='A' ? bg : '#b5c5ff';
    if(size===20) dot(c,x,y,11.5,fill);
    else box(c,x-11,y-13,22,26,3,fill);
  }
}

export function illustration(name) {
  const [type,arg,value,capacity]=name.split(':');
  switch(type) {
    case 'rim': return surface(440,440,c=>dot(c,0,0,216,ink,'#7890b2',2));
    case 'wheel': return surface(2*dialRadius,2*dialRadius,c=>face(c,+arg));
    case 'hub': return surface(64,64,c=>{
      dot(c,0,0,29,ink);
      dot(c,0,0,18,'#d7e4f1');
    });
    case 'tray': return surface(212,212,c=>tray(c,arg,+value,+capacity));
    case 'symbol': return surface(68,68,c=>paintSymbol(c,+arg,32,pens[value]));
    case 'tick': return surface(34,34,c=>{
      c.beginPath();
      c.moveTo(-11,0); c.lineTo(-3,8); c.lineTo(11,-9);
      c.lineCap=c.lineJoin='round';
      finish(c,null,ink,5);
    });
    case 'coin': return surface(68,68,c=>{
      dot(c,0,0,31,paper,ink,2);
      paintSymbol(c,+arg,22);
    });
    case 'pointer': return surface(60,54,c=>{
      c.lineJoin='round';
      points(c,[[0,-22],[25,19],[-25,19]],'#ffc553',ink,4);
    });
    case 'hinge': return surface(40,40,c=>dot(c,0,0,18,'#7c93ad',ink,3));
    case 'rail': return surface(188,24,c=>box(c,-92,-6,184,12,6,'#71859f'));
    case 'gate': return surface(98,22,c=>box(c,-47,-9,94,18,8,'#ffc553',ink,2));
  }
}
