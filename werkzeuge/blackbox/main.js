import '../../src/ui/foundation.css';
import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import './style.css';
import './towers.css';
import { rules, term, inputs, measure, separates, candidates, outcomes, machines } from './model.js';
import { cabinet } from './cabinet.js';
import { createLab } from './lab.js';
import { createTransfer } from './transfer.js';
import { createTowers } from './towers.js';

const el = id => document.getElementById(id);
const modes = ['towers', 'test', 'lab', 'transfer'];
const choices = [...document.querySelectorAll('[data-choice]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let mode = 'towers';
let lab;
let secret, choice, result, firing, hint;

// Nach einem Zustandswechsel kann unter demselben Finger schon eine andere
// Taste liegen, etwa „Zurücksetzen“ anstelle von „Tipp prüfen“.
let previousTap;
document.querySelector('main').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!event.detail || !button) return;
  const { clientX: x, clientY: y, timeStamp: time } = event;
  if (!button.closest('#digits') && previousTap && (previousTap.button !== button || button.id === 'towers-submit') &&
      time - previousTap.time < 350 &&
      Math.hypot(previousTap.x - x, previousTap.y - y) < 16) {
    event.stopPropagation();
    return;
  }
  previousTap = { button, x, y, time };
}, true);

const more = el('more');
const experiments = el('experiments');
function toggleMenu(open) {
  experiments.hidden = !open;
  more.setAttribute('aria-expanded', String(open));
}
more.onclick = () => toggleMenu(experiments.hidden);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !experiments.hidden) {
    toggleMenu(false);
    more.focus();
  }
});
for (const type of ['pointerdown', 'focusin']) {
  document.addEventListener(type, event => {
    if (!experiments.hidden && !event.target.closest('.switcher')) toggleMenu(false);
  });
}
function selectMode(id) {
  toggleMenu(false);
  more.focus({ preventScroll: true });
  if (mode === id) return;
  if (mode === 'lab') lab.leave();
  if (mode === 'transfer') probe.leave();
  if (firing) finishTest();
  if (mode === 'test' && !el('answer').hidden) {
    el('answer').hidden = true;
    el('explanation').replaceChildren();
    el('observation').hidden = false;
  }
  mode = id;
  for (const key of modes) {
    el(key + '-view').hidden = mode !== key;
    el('tab-' + key).setAttribute('aria-pressed', String(mode === key));
  }
  if (mode === 'lab') {
    lab.enter();
  }
  const heading = [...el(id + '-view').querySelectorAll('h2')].find(node => !node.closest('[hidden]'));
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}
for (const key of modes) el('tab-' + key).onclick = () => selectMode(key);

function name(button, text) {
  button.title = text;
  button.setAttribute('aria-label', text);
}

const root = document.documentElement;
function updateTheme() {
  const dark = root.dataset.theme === 'dark';
  name(el('theme'), dark ? 'Helle Ansicht' : 'Dunkle Ansicht');
  lab?.refresh();
}
el('theme').onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
};
new MutationObserver(updateTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
updateTheme();
el('fullscreen').hidden = !document.fullscreenEnabled;
el('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.requestFullscreen();
  } catch {
    el('fullscreen').hidden = true;
  }
};
document.addEventListener('fullscreenchange', () => name(el('fullscreen'),
  document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild'));

function ruleBadges(keys) {
  return keys.map(key => `<div class="rule ${key}"><b>${key}</b> ${term(rules[key])}</div>`).join('');
}
el('rules').innerHTML = ruleBadges(Object.keys(rules));
el('lab-rules').innerHTML = ruleBadges(machines);
el('box').innerHTML = cabinet();

function setHint(index) {
  hint = index;
  const hints = ['', 'Setzt dieselbe Zahl in alle drei Terme ein.',
    'Kreist gleiche Ausgaben für diese Eingabe ein. Welche Regeln könntet ihr verwechseln?'];
  el('hint-text').hidden = !hint;
  el('hint-text').textContent = hints[hint];
  el('hint').textContent = ['Hilfe 1', 'Hilfe 2', 'Hilfe ausblenden'][hint];
  el('hint').setAttribute('aria-expanded', String(Boolean(hint)));
}
el('hint').onclick = () => setHint((hint + 1) % 3);

function choose(x) {
  choice = x;
  choices.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.choice) === choice)));
  el('input-digit').textContent = x ?? '?';
  el('test').disabled = choice === null;
}
choices.forEach(button => button.onclick = () => choose(Number(button.dataset.choice)));

function newRound() {
  lab?.reset();
  towers.reset();
  probe.reset();
  secret = Object.keys(rules)[Math.floor(Math.random() * Object.keys(rules).length)];
  result = null;
  setHint(0);
  choose(null);
  el('output-digit').textContent = '?';
  el('result').textContent = '';
  el('explanation').replaceChildren();
  el('challenge').hidden = false;
  el('answer').hidden = el('observation').hidden = true;
}

function finishTest() {
  clearTimeout(firing);
  firing = null;
  el('box').classList.remove('firing');
  choices.forEach(button => button.disabled = false);
  el('hint').disabled = false;
  el('output-digit').textContent = result.y;
  el('challenge').hidden = true;
  el('observation').hidden = false;
  el('result').textContent = `${result.x} → ${result.y}`;
  el('result').tabIndex = -1;
  el('result').focus({ preventScroll: true });
}
el('test').onclick = () => {
  if (result || choice === null) return;
  result = measure(secret, choice);
  el('test').disabled = el('hint').disabled = true;
  choices.forEach(button => button.disabled = true);
  el('box').classList.add('firing');
  // Auch ohne Bewegung verhindern kurze getrennte Bedienphasen ein Durchtippen.
  firing = setTimeout(finishTest, reduced.matches ? 360 : 560);
};

function table(headers, rows, highlight = -1) {
  return `<table><thead><tr>${headers.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([key,...data], i) => `<tr class="${i === highlight ? 'safe' : ''}">
      <th scope="row">${key}</th>${data.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function comparison(set, label = 'Eingabe') {
  return table([label, ...Object.keys(set)], inputs.map(x => [x, ...outcomes(set,x)]),
    inputs.findIndex(x => separates(set,x)));
}

el('reveal').onclick = () => {
  lab.tableShown();
  towers.tableShown();
  const { x, y } = result;
  const possible = candidates(result);
  const proof = possible.length > 1
    ? `${x} → ${y} passt zu ${possible.join(' und ')}. Das Ergebnis allein reicht also nicht.`
    : separates(rules,x) ? `Nur ${secret} liefert bei ${x} die Ausgabe ${y}.`
      : `Diesmal passt nur ${secret}. Aber bei der Ausgabe ${x === 0 ? 1 : 3} wären zwei Regeln möglich gewesen.`;
  const rule = rules[secret];
  el('explanation').innerHTML = `<h2>Regel ${secret} · ${term(rule)}</h2>
    <p>${rule.gain === 1 ? '' : '2 · '}${x} + ${rule.start} = ${y}. ${proof}</p>
    ${comparison(rules)}<p>Nur die <strong>2</strong> liefert drei verschiedene Ausgaben.</p>`;
  el('observation').hidden = true;
  el('answer').hidden = false;
  el('open-machine').focus({ preventScroll: true });
};
el('new-round').onclick = () => { newRound(); choices[0].focus(); };
el('open-machine').onclick = () => selectMode('lab');
el('to-transfer').onclick = () => selectMode('transfer');

const probe = createTransfer(el, table, comparison);
const towers = createTowers(el, {
  onProbe() {
    probe.reset();
    selectMode('transfer');
  },
  onMachine() {
    lab.compareAtFour();
    selectMode('lab');
  },
  onCompared: () => lab.tableShown(),
});
newRound();
lab = createLab(el, reduced, towers.tableShown);
el('restart').onclick = () => { newRound(); selectMode('towers'); };

window.addEventListener('pagehide', () => {
  if (firing) finishTest();
  probe.leave();
  lab?.leave();
});
window.addEventListener('pageshow', () => { if (mode === 'lab') lab.enter(); });
