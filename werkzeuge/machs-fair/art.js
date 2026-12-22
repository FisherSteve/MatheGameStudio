// Gemeinsame, lokal gezeichnete Oberflächen für das räumliche Gerät und die Standbilder.
const tau = 2 * Math.PI;
const metal = ['#fff0ae', '#e9a445', '#92481a', '#f8bf5d', '#793b1c'];
const steel = ['#92c4d2', '#40647d', '#162643', '#355170', '#122139'];
const ink = '#101a32';
export const accents = { A: '#60e9ce', B: '#ff957d' };
const paints = [
  ['#fff8a4', '#ffbd27', '#df7406'], ['#d3fbff', '#51ceff', '#277cea'],
  ['#f5eaff', '#c4a4ff', '#8957db'], ['#fff47d', '#ff9943', '#f34f33'],
];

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

function gradient(c, colors, height, y = 0, x = 0) {
  const g = c.createLinearGradient(-x, y - height / 2, x, y + height / 2);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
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
function star(c, n, r, inner, ...args) {
  points(c, Array.from({ length: 2 * n }, (_, i) => {
    const radius = i % 2 ? inner : r;
    return [Math.sin(Math.PI * i / n) * radius, -Math.cos(Math.PI * i / n) * radius];
  }), ...args);
}
function label(c, text, x, y, size, color) {
  c.font = '900 ' + size + 'px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function screw(c, x, y, r) {
  dot(c, x, y + 1, r + 1, '#09122a');
  dot(c, x, y, r, gradient(c, metal, r * 2, y));
  c.fillStyle = '#663819';
  c.fillRect(x - r * .6, y - .7, r * 1.2, 1.4);
}

export function paintSymbol(c, s, radius) {
  c.save();
  c.scale(radius / 30, radius / 30);
  c.lineJoin = 'round';
  const fill = gradient(c, paints[s], 52);
  const border = paints[s][0];
  c.shadowBlur = 5; c.shadowColor = '#10132999'; c.shadowOffsetY = 3;
  if (s === 0) {
    star(c, 5, 28, 14.8, fill, border, 2.4);
    c.shadowBlur = c.shadowOffsetY = 0;
    points(c, [[-26,-8],[-8,-10],[0,-27],[0,0]], '#fff6aaac');
    points(c, [[0,0],[16,23],[14,5],[26,-8]], '#fc8d0b85');
  } else if (s === 1) {
    points(c, [[0,-26],[19,-26],[5,-5],[20,-5],[-11,28],[-5,5],[-21,5]], fill, border, 2.4);
  } else if (s === 2) {
    c.beginPath();
    c.moveTo(6, -25);
    c.bezierCurveTo(-31,-32,-37,23,-2,25);
    c.bezierCurveTo(10,26,22,18,24,8);
    c.bezierCurveTo(-1,15,-13,-10,6,-25);
    finish(c, fill, border, 2.4);
    c.translate(13, -10); star(c, 4, 9, 3.2, border);
  } else {
    star(c, 10, 29, 19, '#ff943e', '#ffde76', 2);
    dot(c, 0, 0, 16, fill, '#ffed96', 2.4);
  }
  c.restore();
}

function face(c, n, owners) {
  const arc = tau / n;
  dot(c, 0, 0, 196, ink);
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate(arc * i);
    c.beginPath();
    c.arc(0, 0, 192, -Math.PI/2 - arc/2, -Math.PI/2 + arc/2);
    c.lineTo(0, 0);
    c.closePath();
    const colors = owners[i]==='A' ? ['#148f83','#085b5d','#09354a'] :
      owners[i]==='B' ? ['#c45344','#8d3842','#471e34'] : ['#3d6296','#212e57','#151f43'];
    finish(c, gradient(c,colors,190,-98), '#d4ecff', 1.7);
    c.beginPath();
    c.arc(0, 0, 187, -Math.PI/2 - arc/2 + .02, -Math.PI/2 + arc/2 - .02);
    finish(c, null, accents[owners[i]] || '#d7eaff66', 4);
    dot(c, 0, -141, 34, '#07132c66', '#a8d1ff38', 1);
    c.restore();
  }
}

function rim(c) {
  dot(c, 0, 0, 224, gradient(c, metal, 430, 0, 60), '#0c162b', 3);
  dot(c, 0, 0, 217, gradient(c, ['#763b17','#bb762e','#69381a'], 408), '#ffdf86', 2);
  dot(c, 0, 0, 200, ink, gradient(c, metal, 404), 6);
  for (let i = 0; i < 48; i++) {
    c.save(); c.rotate(tau * i / 48);
    if (i % 2) screw(c, 0, -209, 3.2);
    else {
      dot(c, 0,-209,7, '#6d361d');
      c.shadowColor = '#ffd356'; c.shadowBlur = 14;
      dot(c, 0,-209,5.6,'#ffe674');
      dot(c, 0,-210,3.8,'#fffed9');
    }
    c.restore();
  }
}
function hub(c) {
  dot(c, 0, 0, 62, gradient(c, metal, 115), '#101d34', 4);
  dot(c, 0, 0, 52, '#0f263c', '#ffe69a', 2);
  dot(c, 0, 0, 43, gradient(c, ['#90f7ea','#1d9a95','#114561'], 84), '#0a1b29', 3);
  dot(c, 0, 0, 36, gradient(c, ['#12344d','#1b4862'],72), '#7ce5d8', 2);
  dot(c, 0, 0, 24, gradient(c,metal,50), '#ffeba6', 2);
  screw(c,0,0,15);
}
function stand(c) {
  // Piedestal, Doppelführung und Federn hinter dem Rad.
  const brushed = gradient(c, steel, 270, 130);
  box(c,-349,234,698,38,16, brushed,'#080f20',4);
  box(c,-362,251,724,28,12, gradient(c, steel,32,260),'#081329',4);
  box(c,-360,256,720,3,1,'#9cc6db77');
  box(c,-124,193,248,53,12, brushed,ink,3);
  for (const dir of [-1,1]) {
    c.save(); c.scale(dir, 1);
    c.beginPath(); c.moveTo(0,-213); c.lineTo(157,-213);
    c.bezierCurveTo(245,-212,275,-151,275,-72); c.lineTo(275,137);
    c.lineTo(0,242); c.closePath();
    finish(c,gradient(c,['#35788b','#13435f','#0f203a'],400), '#0b1528',7);
    c.beginPath(); c.moveTo(111,-202); c.lineTo(153,-202);
    c.bezierCurveTo(231,-202,263,-145,263,-72); c.lineTo(263,52);
    finish(c,null,'#75c6c7',3);
    for (let k=0;k<8;k++) box(c,219,-81+k*12,32,6,3,'#0b2238','#447689',1);
    box(c,276,-81,23,155,8,gradient(c,steel,160),ink,3);
    for(let i=0;i<8;i++) box(c,269,-49+i*9,37,8,3,gradient(c,metal,8,-45+i*9),ink,1);
    box(c,266,-85,43,27,6,gradient(c,steel,32,-71),ink,2);
    for(let i=0;i<6;i++) box(c,17+i*11,218,6,19,3,'#08172d');
    screw(c,102,226,6);
    c.restore();
  }
}

function tray(c, side, count, size) {
  const tint = accents[side];
  box(c, -106,-118,212,236,21,gradient(c,steel,240), '#091129', 4);
  box(c, -98,-110,196,217,16,gradient(c,['#243953','#13223b'],220),tint,3);
  box(c,-90,-102,180,51,11, '#081628', '#507990', 2);
  box(c,-88,-100,62,47,9,tint);
  label(c,side,-57,-78,34,ink);
  label(c,count,0,-78,30,tint);
  label(c,size===20 ? (count==='1'?'Punkt':'Punkte') : (count==='1'?'Feld':'Felder'),54,-77,19,'#edf6ff');
  box(c,-90,-43,180,141,12, '#0a162b', '#4d6176',2);
  for (let i=0;i<size;i++) {
    const [x,y] = slot(i,size);
    dot(c,x,y,size === 12 ? 18 : 14,'#071024','#25395a',1.8);
  }
  box(c,-55,106,110,4,2,tint);
}

export function slot(i, size) {
  if (size === 10) return [(i % 5 - 2) * 34, 55 - Math.floor(i / 5)*50];
  const cols = size === 20 ? 5 : 4;
  return [(i % cols - (cols-1)/2) * (size === 20 ? 34 : 43),
    size === 20 ? 77 - Math.floor(i/cols)*33 : 71 - Math.floor(i/cols)*43];
}

export function illustration(name) {
  const [type, arg, value, capacity] = name.split(':');
  switch(type) {
    case 'stand': return surface(740,570,stand);
    case 'rim': return surface(454,454,rim);
    case 'wheel': return surface(394,394,c=>face(c,+arg,value));
    case 'hub': return surface(132,132,hub);
    case 'tray': return surface(220,244,c=>tray(c,arg,value,+capacity));
    case 'num': return surface(44,34,c=>label(c,arg,0,0,21,'#e1efff'));
    case 'owner': return surface(44,44,c=>{
      dot(c,0,0,20,accents[arg],ink,2);
      label(c,arg,0,-1,26,ink);
    });
    case 'symbol': return surface(64,64,c=>paintSymbol(c,+arg,30));
    case 'coin': return surface(68,68,c=>{
      dot(c,0,0,32,gradient(c,metal,66),'#271c2a',2);
      dot(c,0,0,27,'#182949','#ffeaa4',1.5);
      paintSymbol(c,+arg,25);
    });
    case 'pointer': return surface(68,56,c=>{
      c.lineJoin='round';
      points(c,[[0,-23],[29,21],[-29,21]],gradient(c,metal,48),ink,5);
      points(c,[[0,-13],[15,12],[-15,12]],'#ffe99f');
    });
    case 'hinge': return surface(48,48,c=>{
      dot(c,0,0,22,gradient(c,metal,44),ink,2); screw(c,0,0,12);
    });
    case 'rail': return surface(188,24,c=>{
      box(c,-92,-10,184,20,9,gradient(c,steel,20),ink,2);
      box(c,-86,-6,172,4,2,accents[arg]);
    });
    case 'gate': return surface(98,22,c=>{
      box(c,-47,-9,94,18,8,gradient(c,metal,18),ink,2);
      box(c,-37,-5,74,3,1,'#ffecac');
    });
  }
}
