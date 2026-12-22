// Vorderansicht in einem gemeinsamen Koordinatensystem. Die einzige
// Richtungsinformation ist die zuvor im Modell getroffene Entscheidung.
const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const quad = (a, b, c, t) => a * (1-t)**2 + 2*b*t*(1-t) + c*t*t;
export const pivotY = 384;
export function pose(t, side) {
  const d = side === 'L' ? -1 : 1;
  if (t < .245) return { zone:'slot', x:360, y:88 + 172*(t/.245)**2, r:79, spin:0, edge:0, gate:0 };
  const gate = t <= .36 ? 0 : -d*53*(ease((t-.36)/.073) - ease((t-.66)/.16));
  if (t <= .4) return { zone:'rail', x:360, y:165+109*ease((t-.245)/.155), r:33, spin:0, edge:0, gate };
  if (t < .73) {
    // Die Bahn folgt den beiden Kurvenstücken des sichtbaren Y-Kanals.
    const u = (t-.4)/.33;
    let x,y;
    if (u < .32) {
      x=quad(0,0,55,u/.32); y=quad(274,316,335,u/.32);
    } else if (u < .61) {
      x=55+70*(u-.32)/.29; y=335+26*(u-.32)/.29;
    } else {
      x=quad(125,185,185,(u-.61)/.39); y=quad(361,383,430,(u-.61)/.39);
    }
    return { zone:'rail', x:360+d*x, y, r:33, spin:d*u*346, edge:0, gate };
  }
  const exit = ease((t-.73)/.14);
  const bounce = clamp((t-.87)/.13);
  return { zone:'out', x:360+d*185, y:430 + exit*65 - 12*4*bounce*(1-bounce),
    r:33 + 29*exit, spin:d*(-14 + 14*exit + 6*Math.sin(bounce*Math.PI)), edge:.32*Math.sin(Math.PI*exit), gate };
}

const palette = {
  L: ['#9dfef1','#35d8c6','#00a99f','#087f84','#074655','#092e42'],
  R: ['#ffd0a3','#ff8371','#f64a46','#cf2837','#891d30','#481728'],
  steel: ['#c5eff0','#9ebfc7','#72949e','#41617a','#233048','#161929'],
  gold: ['#fff8ae','#ffd845','#ffb715','#f58a0b','#b54a13','#79311b'],
};
function gradients(name, stops=palette[name]) {
  const ramp=(key,values,coords='') => `<linearGradient id="wa-${name}-${key}" ${coords}>${values.map((i,n)=>
    `<stop offset="${n/(values.length-1)}" stop-color="${stops[i]}"/>`).join('')}</linearGradient>`;
  const vertical='x2="0" y2="1"';
  return ramp('body',[4,3,2,2,3,4]) + ramp('rim',[0,1,2,3,4],vertical)
    + ramp('pipe',[3,1,0,1,2,3,4]) + ramp('well',[5,4,3],vertical);
}
function details() {
  return `<defs>
    ${Object.keys(palette).map(k=>gradients(k)).join('')}
    <radialGradient id="wa-gold-face" cx=".28" cy=".18" r=".86">
      <stop stop-color="#fff47a"/><stop offset=".48" stop-color="#ffd42d"/>
      <stop offset=".78" stop-color="#ffbf13"/><stop offset="1" stop-color="#f7990f"/>
    </radialGradient>
    <linearGradient id="wa-slot" x2="0" y2="1">
      <stop stop-color="#4f182a"/><stop offset=".72" stop-color="#1b1729"/><stop offset="1" stop-color="#7d2332"/>
    </linearGradient>
    <linearGradient id="wa-glass" x2=".28" y2="1">
      <stop stop-color="#9dffff" stop-opacity=".28"/><stop offset=".65" stop-color="#a8d7ff" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="wa-shadow">
      <stop stop-color="#000612" stop-opacity=".75"/><stop offset="1" stop-color="#000612" stop-opacity="0"/>
    </radialGradient>
    <g id="wa-bolt" stroke="#432037" stroke-width="2.5">
      <circle r="14" cy="2" fill="#171724" opacity=".48"/>
      <circle r="12" fill="url(#wa-gold-rim)"/>
      <path d="M-5 5L5-5" stroke="#a34816" stroke-width="3"/>
      <path d="M-8 -3Q-6 -9 0-9" stroke="#fff9cd" fill="none"/>
    </g>
    <g id="wa-face">
      <circle r="78" fill="url(#wa-gold-rim)" stroke="#652239" stroke-width="4"/>
      <circle r="73" fill="none" stroke="#ffed7d" stroke-width="3"/>
      <circle r="67" fill="url(#wa-gold-face)" stroke="#e37b11" stroke-width="4"/>
      <circle r="63" fill="none" stroke="#fff27d" stroke-width="1.7"/>
      <g stroke-linejoin="round" stroke-width="4">
        <path d="M0-57L10-38 32-35 16-20 20 2 0-8-20 2-16-20-32-35-10-38Z" fill="#bb5415" stroke="#bb5415"/>
        <path d="M0-59L10-40 32-37 16-22 20-1 0-11-20-1-16-22-32-37-10-40Z"
          fill="url(#wa-gold-rim)" stroke="#a95013" stroke-width="2"/>
        <path d="M-25-35L-8-37 0-53 8-37 24-35" fill="none" stroke="#fffaac"/>
      </g>
      ${[-1,1].map(s=>`<g transform="translate(${s*28} 17)">
        <ellipse rx="9" ry="12" fill="#49182a"/><circle cx="-2" cy="-4" r="3.8" fill="white"/>
        <ellipse cx="${s*8}" cy="14" rx="8" ry="4.8" fill="#f36440"/>
      </g>`).join('')}
      <path d="M-12 24Q0 28 12 24Q12 43 0 43Q-11 43-12 24" fill="#4a172a" stroke="#4a172a" stroke-width="3"/>
      <path d="M-8 36Q-2 30 8 34Q0 47-8 36" fill="#ff7981"/>
      <path d="M-61-32Q-55-46-40-54M-66-18L-67-14" stroke="#ffffea" stroke-width="7" fill="none"/>
    </g>
    <clipPath id="wa-entry"><path d="M0 0H720V162Q360 194 0 162Z"/></clipPath>
    <clipPath id="wa-exit"><path d="M61 426H659V570H61Z"/></clipPath>
  </defs>`;
}

// Breite und sichtbare Kante einer um die senkrechte Achse geneigten Münze.
const coin = (part) => `<g data-coin="${part}">
  <g data-width>
    <circle cx="7" r="78" fill="url(#wa-gold-rim)" stroke="#662237" stroke-width="4"/>
    <path d="M68-42A80 80 0 0 1 68 42" stroke="#a25419" stroke-width="9" stroke-dasharray="2 6" fill="none"/>
    <use href="#wa-face"/>
  </g>
</g>`;

function channel(s) {
  const d = s==='L' ? -1 : 1;
  return `<g transform="translate(360 0) scale(${d},1)">
    <path d="M0 211V274Q0 316 55 335L125 361Q185 383 185 430" />
  </g>`;
}
function cover(s) {
  const x = s==='L' ? 175 : 545;
  const outer = s==='L' ? 1 : -1;
  return `<g transform="translate(${x} 0)">
    <path d="M-122 523H122V572Q120 598 87 599H-87Q-120 598-122 572Z"
      fill="url(#wa-steel-well)" stroke="#111827" stroke-width="6"/>
    <path d="M-84 593H84" stroke="#486679" stroke-width="4"/>
    <path d="M-123 430Q-122 415 -102 399L${outer*52-81} 353Q${outer*52-78} 343 ${outer*52-51} 343H${outer*52+51}Q${outer*52+78} 343 ${outer*52+81} 353L102 399Q122 415 123 430Z"
      fill="url(#wa-${s}-pipe)" stroke="#242033" stroke-width="6"/>
  </g>`;
}
function output(s) {
  const x = s==='L' ? 175 : 545;
  return `<g transform="translate(${x} 0)">
    <rect x="-126" y="397" width="252" height="185" rx="53" fill="url(#wa-${s}-rim)" stroke="#231b30" stroke-width="7"/>
    <rect x="-117" y="406" width="234" height="163" rx="46" fill="none" stroke="${palette[s][0]}" stroke-opacity=".5" stroke-width="3"/>
    <path d="M-97 429Q-82 409-54 410H19" fill="none" stroke="#fff" stroke-opacity=".72" stroke-width="6"/>
    <rect x="-101" y="423" width="202" height="137" rx="33" fill="url(#wa-${s}-well)" stroke="${palette[s][4]}" stroke-width="7"/>
    <path d="M-97 482V459Q-97 427 -66 427H66Q97 427 97 459V482" fill="none" stroke="#170e20" stroke-opacity=".6" stroke-width="8"/>
    <ellipse cy="548" rx="95" ry="17" fill="url(#wa-shadow)"/>
    <path d="M-80 555Q-72 562 -51 562H51Q72 562 80 555" fill="none" stroke="${palette[s][0]}" stroke-width="4" stroke-opacity=".6"/>
  </g>`;
}

function drawing() {
  const branch=channel('L')+channel('R');
  return `<svg class="wa-art" viewBox="0 0 720 620" aria-hidden="true" focusable="false">
    ${details()}
    <ellipse cx="360" cy="585" rx="360" ry="35" fill="url(#wa-shadow)"/>
    <rect x="144" y="185" width="432" height="336" rx="94" fill="url(#wa-steel-body)" stroke="#14182b" stroke-width="8"/>
    <rect x="161" y="234" width="398" height="257" rx="68" fill="url(#wa-steel-well)" stroke="#8195a3" stroke-width="4"/>
    <path d="M296 470Q360 493 424 470V499Q360 518 296 499Z" fill="#14182b"/>
    ${['L','R'].map((s,i)=>`<g transform="translate(360 0) scale(${i===0?1:-1},1)">
      <path d="M-206 192Q-229 217-226 257L-218 373-45 438-4 385V188Z"
        fill="url(#wa-${s}-body)" stroke="#191728" stroke-width="7"/>
      <path d="M-217 274V244Q-217 224-207 217L-201 215V278Z" fill="${palette[s][0]}" opacity=".66"/>
      <path d="M-203 255L-84 264" stroke="${palette[s][4]}" stroke-width="12"/>
      <use href="#wa-bolt" x="-185" y="252"/>
      <path d="M-185 290L-165 296M-187 307L-179 310" stroke="#31182c" stroke-opacity=".46" stroke-width="6"/>
    </g>`).join('')}
    ${cover('L')}${cover('R')}
    <g fill="none">
      <g stroke="#191728" stroke-width="105">${branch}</g>
      <g stroke="url(#wa-steel-pipe)" stroke-width="96">${branch}</g>
      <g stroke="#26364a" stroke-width="83">${branch}</g>
      <g stroke="#101c2a" stroke-width="74">${branch}</g>
    </g>
    <g data-gate>
      <rect x="-10" y="-80" width="20" height="85" rx="10" stroke="#151628" stroke-width="5" fill="url(#wa-gold-pipe)"/>
      <path d="M-5-69V-20" stroke="#fff4ae" stroke-width="3"/>
    </g>
    <circle cx="360" cy="${pivotY}" r="26" fill="url(#wa-steel-rim)" stroke="#16132c" stroke-width="6"/>
    <use href="#wa-bolt" x="360" y="${pivotY}"/>
    ${coin('rail')}
    <g fill="none" stroke="url(#wa-glass)" stroke-width="70">${branch}</g>
    <path d="M331 230V268M390 228V249" stroke="#a9f4ff" stroke-width="5" opacity=".36"/>
    <path d="M145 169C140 92 580 92 575 169V195H145Z" fill="url(#wa-R-rim)" stroke="#41172b" stroke-width="7"/>
    <ellipse cx="360" cy="161" rx="182" ry="29" fill="url(#wa-slot)" stroke="#ffe0a6" stroke-width="4"/>
    <g clip-path="url(#wa-entry)">${coin('slot')}</g>
    <path d="M143 157Q151 176 360 178Q569 176 577 157L578 182Q580 222 536 225Q360 248 184 225Q140 222 142 182Z"
      fill="url(#wa-R-rim)" stroke="#561828" stroke-width="7"/>
    <path d="M150 167Q187 194 360 194Q533 194 570 167" fill="none" stroke="#ffaf97" stroke-width="6"/>
    <path d="M159 174Q168 181 188 184M200 187L210 188" fill="none" stroke="white" stroke-width="6"/>
    <path d="M338 195H382L360 218Z" fill="#ffda75" stroke="#9d321d" stroke-width="4"/>
    ${output('L')}${output('R')}
    <g clip-path="url(#wa-exit)">${coin('out')}</g>
  </svg>`;
}

export function createMachineArt(host) {
  host.innerHTML = drawing();
  const gate = host.querySelector('[data-gate]');
  const coins=Array.from(host.querySelectorAll('[data-coin]'));
  function place(node,x,y,r,spin,edge) {
    node.setAttribute('transform', `translate(${x} ${y}) scale(${r/80}) rotate(${spin})`);
    node.firstElementChild.setAttribute('transform', `scale(${Math.cos(edge)},1)`);
  }
  return (flight,last,drag=0) => {
    const p = flight ? pose(flight.t, flight.side) : null;
    gate.setAttribute('transform',`translate(360 ${pivotY}) rotate(${p?.gate || 0})`);
    for (const node of coins) {
      const zone=node.dataset.coin;
      const visible=p ? zone===p.zone : zone==='slot' || (zone==='out' && last);
      node.setAttribute('visibility',visible ? 'visible' : 'hidden');
      if(!visible) continue;
      if(p) place(node,p.x,p.y,p.r,p.spin,p.edge);
      else if(zone==='slot') place(node,360,88+drag,79,0,0);
      else place(node,last==='L'?175:545,495,62,0,0);
    }
  };
}
