// Illustrationen in Bahneinheiten. Nur die Landschaft wird gespiegelt.
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const stamp = (id, x, y, scale = 1, angle = 0) =>
  `<use href="#${id}" transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"/>`;

function radial(id, top, middle, bottom) {
  return `<radialGradient id="${id}" cx=".34" cy=".2" r=".83">
    <stop stop-color="${top}"/><stop offset=".68" stop-color="${middle}"/><stop offset="1" stop-color="${bottom}"/>
  </radialGradient>`;
}

const gardenDefs = `<defs>
  <radialGradient id="lawn" r=".68" cx=".49" cy=".44">
    <stop stop-color="#b9e583"/><stop offset=".68" stop-color="#8bce6a"/>
    <stop offset=".88" stop-color="#6cba58"/><stop offset="1" stop-color="#509949"/>
  </radialGradient>
  <pattern id="grass" patternUnits="userSpaceOnUse" width="147" height="103">
    <path d="M24 24l-4 -5 5 2 4 -5 -1 7 M64 81l-6 -4 5 1 4 -4 -1 6 M110 49l-3 -5 4 2 5 -4 -2 6" fill="#287339" opacity=".21"/>
    <path d="M123 15l-4 -4 6 1 4 -3 -1 5 M87 94l3 -4 6 -1 -4 4 M46 46l-6 -5 6 2 2 -4 1 6" fill="#f3ffac" opacity=".65"/>
    ${repeat(55, i => `<ellipse cx="${i * 13.31 % 147}" cy="${(i * i * 6.18 + i * 15) % 103}" rx="${.6 + i % 3 / 2}" ry=".88" fill="${i % 3 ? '#3d8e41' : '#f5ffd5'}" opacity=".23"/>`)}
  </pattern>
  ${radial('stone', '#fdf7d4', '#b6ba9b', '#7a8a78')}
  ${radial('water', '#3cabbf', '#53d9d4', '#9bf2cd')}
  ${radial('sand', '#fff1aa', '#f5d188', '#e3b661')}
  ${radial('tuft', '#aede62', '#4e9f43', '#166543')}
  ${radial('fir', '#85d293', '#35a160', '#156149')}
  ${radial('rust', '#ffdf74', '#f99139', '#c34325')}
  ${radial('berry', '#ffb060', '#ee4746', '#a3292b')}
  <g id="rock">
    <ellipse cx="2" cy="5" rx="19" ry="13" fill="#123d2e" opacity=".35"/>
    <path d="M-19 0Q-16 -13 -3 -14L10 -12Q19 -9 18 2Q17 12 -1 13Q-18 12 -19 0Z" fill="url(#stone)" stroke="#527863" stroke-width="1.5"/>
    <path d="M-13 -6L-4 -10L6 -8" fill="none" stroke="#fffadc" stroke-width="3" stroke-linecap="round"/>
  </g>
  <g id="sprig">
    <path d="M0 0Q-19 1 -23 -10Q-9 -10 0 -2Q-8 -18 -3 -24Q3 -20 2 -4Q14 -15 20 -13Q14 2 0 0" fill="#235c32"/>
    <path d="M-2 -3Q-14 -1 -23 -10Q-13 -12 -2 -3M0 -4Q-7 -16 -3 -24Q4 -17 0 -4M3 -4Q11 -15 20 -13Q17 -7 3 -4" fill="var(--leaf-hi)"/>
  </g>
  <g id="bush">
    <path d="M-40 9Q-57 -16 -28 -27Q-20 -50 4 -39Q25 -48 32 -26Q58 -13 45 8Q53 35 25 36Q10 55 -11 43Q-38 45 -40 9Z" fill="#144d33" opacity=".44" transform="translate(3 5)"/>
    ${repeat(7, i => `<circle transform="rotate(${i * 360 / 7})" cy="-23" r="${22+i%4}" fill="var(--leaf-lo)"/>`)}
    <circle r="35" fill="var(--leaf-lo)"/>
    ${repeat(6, i => `<circle cx="${Math.round(23 * Math.cos(i * Math.PI / 3)) - 2}" cy="${Math.round(23 * Math.sin(i * Math.PI / 3)) - 4}" r="${21+i%4}" fill="var(--tuft)"/>`)}
    <circle r="28" cx="-5" cy="-9" fill="var(--tuft)"/>
    ${stamp('sprig', -5, -12, .8, -30)}${stamp('sprig', 15, 22, .62, 42)}
    <path d="M-37 -8l7 3m-3 2 3 -2 M14 -21l6 2m4 -4 -4 4 M-16 20l5 3" fill="none" stroke="var(--leaf-hi)" stroke-linecap="round" stroke-width="4" opacity=".65"/>
  </g>
  <g id="flower">
    <circle cy="3" r="13" fill="#275b32" opacity=".44"/>
    ${repeat(6, i => `<ellipse transform="rotate(${i * 60})" cy="-7.4" rx="5.6" ry="7" fill="currentColor"/>`)}
    <circle r="6.4" fill="#b4591e"/><circle r="5.5" cy="-.9" fill="#ffb628"/><circle r="2" cx="-1" cy="-2" fill="#fff49d"/>
  </g>
  <g id="flowers">
    ${stamp('sprig', -11, 6, 1, -70)}${stamp('sprig', 8, 8, 1.15, 90)}
    ${stamp('flower', -12, -9, .88)}${stamp('flower', 11, 4, .94, 20)}
    <g color="#fffced">${stamp('flower', -12, 14, .62)}${stamp('flower', 13, -17, .55)}</g>
  </g>
  <g id="apple">
    <circle r="11" cy="4" fill="#1e4831" opacity=".6"/><circle r="11" fill="url(#berry)"/>
    <path d="M-2 -8q1 -9 11 -7q-2 8 -11 7" fill="#314c22"/><circle r="2.8" cx="-5" cy="-4" fill="#ffde99"/>
  </g>
  <g id="maple">
    <path d="M0 15L1 7L13 7L10 3L17 -4L10 -4L8 -8L4 -4L6 -14L3 -12L0 -19L-3 -12L-7 -14L-5 -3L-10 -8L-11 -4L-18 -5L-10 3L-13 7L-1 7L-2 15Z" fill="currentColor" stroke="#a25127" stroke-width="1"/>
    <path d="M0 12V-10M-10 -2L0 3L10 -2" stroke="#a8542d" stroke-width="1.5" fill="none"/>
  </g>
  <g id="lily">
    <path d="M0 0L-13 11A17 17 0 1 1 -4 16Z" fill="#147568" transform="translate(1 3)"/>
    <path d="M0 0L-13 11A17 17 0 1 1 -4 16Z" fill="#6bbb4e" stroke="#acf071" stroke-width="2.6"/>
    <path d="M0 0l11 -7M0 0l-4 -10M0 0l10 5" stroke="#4aa14f" stroke-width="2" fill="none"/>
  </g>
  <g id="dragonfly">
    <path d="M0 -9L0 22" stroke="#265763" stroke-width="5" stroke-linecap="round"/>
    ${[1, -1].map(s => `<path transform="scale(${s} 1)" d="M1 0Q25 -22 27 -9Q28 -2 3 0Q27 5 20 12Q15 16 1 0" fill="#f2ffff" stroke="#5299ac" stroke-width="1.5"/>`).join('')}
    <circle cy="-6" r="5" fill="#22485b"/><circle cy="-5" r="3" fill="#6bdeec"/>
  </g>
  <path id="shore" d="M-30 187Q18 191 38 169C67 132 124 163 162 122C186 94 174 72 210 62Q261 39 252 -30H-30Z"/>
  <g id="pond">
    <use href="#shore" stroke="#478a41" stroke-width="26" fill="#478a41"/>
    <use href="#shore" stroke="#c3cf76" stroke-width="18" fill="#c3cf76"/>
    <use href="#shore" stroke="#357760" stroke-width="8" fill="url(#water)"/>
    <path d="M6 140h16m6 -9h23m20 -30h33m-23 -7h32m13 -65h42m8 10h13M5 38h24" fill="none" stroke="#c6fff0" stroke-width="4" stroke-linecap="round" opacity=".78"/>
    ${stamp('lily', 42, 64, 1.4, 33)}${stamp('lily', 82, 50, .87)}${stamp('lily', 54, 100, .68, 61)}
    <g color="#ffa0cf">${stamp('flower', 40, 60, 1.02, 40)}</g>
    ${stamp('lily', 129, 83, .91, 83)}${stamp('lily', 145, 57, .6, 120)}
    <g color="#ffecfa">${stamp('flower', 127, 81, .64, 50)}</g>
    ${stamp('rock', 21, 182, 1.1, -27)}${stamp('rock', 45, 170, .7, 30)}
    ${stamp('rock', 175, 117, .9, -53)}${stamp('rock', 189, 97, .68)}
    ${stamp('sprig', 181, 84, 1.2, -22)}${stamp('rock', 230, 64, .75, -24)}
    ${stamp('dragonfly', 129, 187, .84, 53)}
  </g>
  <g id="bunker">
    <use href="#shore" stroke="#46954a" stroke-width="23" fill="#46954a"/>
    <use href="#shore" stroke="#e9eb9a" stroke-width="11" fill="url(#sand)"/>
    <path d="M64 113Q150 128 150 63M73 105Q137 111 139 71M100 92Q122 92 126 80" fill="none" stroke="#deb26c" stroke-width="4" stroke-linecap="round"/>
    ${stamp('sprig', 52, 166)}${stamp('rock', 143, 156, .8)}${stamp('rock', 163, 165, .5)}
  </g>
</defs>`;

const green = ['#b2dc55', 'tuft', '#166543'];
const pine = ['#88d672', 'fir', '#12513d'];
const bronze = ['#ffd575', 'rust', '#ae502a'];
const themes = {
  pond:    [green, pine, '#ff817d', 'pond', 0],
  clover:  [pine, green, '#fff5cb'],
  dune:    [green, green, '#e898ed', 'bunker', 3],
  orchard: [pine, green, '#fff4af'],
  autumn:  [bronze, green, '#ffb454'],
  lagoon:  [pine, pine, '#ffd459', 'pond', 2],
  rose:    [green, pine, '#ff6888'],
  rock:    [pine, green, '#ce95ff', 'bunker', 0],
  gold:    [bronze, bronze, '#ffe277', 'pond', 0],
};
const mirror = ['', 'translate(900 0) scale(-1 1)', 'translate(0 540) scale(1 -1)', 'translate(900 540) scale(-1)'];

function cluster(palette, color, index, garden) {
  const [hi, fill, shade] = palette;
  return `<g transform="${mirror[index]}" style="--leaf-hi:${hi};--tuft:url(#${fill});--leaf-lo:${shade}" color="${color}">
    ${stamp('rock', 45, 112, 1.02, -38)}${stamp('rock', 25, 137, .65)}
    ${stamp('bush', 132, -20, 1.04, index * 14)}${stamp('bush', 68, 8, 1.28, index * 23)}
    ${stamp('bush', 11, 65, 1.23)}${stamp('bush', 9, 0, 1.46, index * 17)}
    ${stamp('flowers', 68, 66, .98, index * 35)}${stamp('sprig', 118, 45, .97, 88)}
    <g color="#ffd35c">${stamp('flowers', index < 2 ? 110 : 192, 24, .74)}</g>
    ${garden === 'orchard' ? stamp('apple', 89, 39) + stamp('apple', 34, 30) + stamp('apple', 26, 95) : ''}
    ${garden === 'rock' ? stamp('rock', 89, 63, 1.6) + stamp('rock', 131, 46, 1.25) : ''}
    ${garden === 'rose' ? stamp('flowers', 30, 112) + stamp('flowers', 144, 30) + stamp('flower', 24, 23, 1.65) : ''}
    ${palette === bronze ? stamp('maple', 97, 102, 1.05, 57) + stamp('maple', 153, 66, .84, 129) : ''}
  </g>`;
}

export function landscape(garden) {
  const [a, b, color, edge, corner] = themes[garden];
  return `<g aria-hidden="true" style="--leaf-hi:#cce966">
    ${gardenDefs}
    <rect width="900" height="540" fill="url(#lawn)"/>
    <rect width="900" height="540" fill="url(#grass)"/>
    ${repeat(4, i => i === corner
      ? `<g transform="${mirror[i]}">${stamp(edge, 0, 0)}</g>`
      : cluster(i === 1 || i === 2 ? a : b, color, i, garden))}
    ${stamp('sprig', 318, 24, .75, 156)}${stamp('rock', 551, 9, .8)}
    ${stamp('rock', 575, 17, .5, 37)}${stamp('sprig', 587, 17, .88, 123)}
    ${stamp('sprig', 23, 281, .9, 68)}${stamp('rock', 891, 255, .9, 51)}
    ${stamp('sprig', 891, 239, 1, -48)}${stamp('sprig', 692, 530, 1.18)}
    ${stamp('rock', 410, 535, 1.2)}${stamp('rock', 434, 522, .6, -40)}
    <g color="${color}">${stamp('flowers', 341, 520, .81, 73)}${stamp('flower', 525, 26, .76)}</g>
    ${garden === 'lagoon' ? stamp('dragonfly', 226, 477, 1.1, 135) : ''}
  </g>`;
}
