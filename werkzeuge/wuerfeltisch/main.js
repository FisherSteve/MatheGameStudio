import '../../src/ui/foundation.css';
import '../../src/ui/appearance.js';
import '../../src/ui/studio-home.js';
import '../../src/ui/wall-clock.js';
import './style.css';
import { Quaternion, Vector3 } from 'three';
import { dieGeometry, SIDES, simulateRoll } from './physics.js';
import { createScene, dieColor } from './scene.js';
import { createStats } from './stats.js';
import { setupModes } from './modes.js';

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let scene = createScene($('scene'));
let dice, stats, lastRoll, preview, playback, series, frameId;

const plural = n => n === 1 ? '1 Wurf' : n.toLocaleString('de-DE') + ' Würfe';
const label = ({ sides, bias }) => 'W' + sides + (bias ? ' · gezinkt auf ' + bias : ' · fair');
const describe = (die, i) => (i + 1) + '. Würfel · ' + label(die);
const announce = message => { $('status').textContent = message; };

const silhouettes = {
  4: 'M16 3 2 28h28ZM16 3l3 18-17 7m17-7 11 7',
  6: 'M16 2 3 9v14l13 7 13-7V9ZM3 9l13 7 13-7M16 16v14',
  8: 'M16 2 2 19l14 11 14-11ZM2 19l16 2 12-2M16 2l2 19-2 9',
  10: 'M16 2 2 17l14 13 14-13ZM16 2 9 18l7 3 7-3ZM2 17l7 1 7 12 7-12 7-1',
  12: 'M16 2 3 9v14l13 7 13-7V9ZM16 7 7 14l3 10h12l3-10ZM16 2v5M3 9l4 5m18 0 4-5M10 24l-7-1m19 1 7-1',
  14: 'M16 2 2 16l2 5 12 9 12-9 2-5ZM16 2 7 16l4 4 5-4 5 4 4-4ZM2 16h5l-3 5m7-1 5 10 5-10m4-4h5m-5 0 3 5M16 2v14',
  20: 'M16 2 3 9v14l13 7 13-7V9ZM3 9h26L16 30ZM16 2 3 23h26Z',
  30: 'M16 2 7 5 2 13l1 9 7 7 12 0 7-7 1-9-5-8ZM16 2l-5 8 5 8 5-8ZM2 13l9-3M7 5l4 5m10 0 4-5m-4 5 9 3M3 22l6-3 2-9m-2 9 7-1 7 1-2-9m2 9 6 3M10 29l-1-10m7-1 6 11 1-10m-7-1-6 11',
};
function symbol(sides, index) {
  const path = silhouettes[sides];
  const edge = path.indexOf('Z') + 1;
  return `<svg class="shape" viewBox="0 0 32 32" aria-hidden="true" style="--die:${dieColor(index)}">
    <path d="${path.slice(0, edge)}"/><path fill="none" d="${path.slice(edge)}"/></svg>`;
}

// Die Startaufstellung ist keine Stichprobe. Eine Fläche waagerecht
// ausrichten, dann die Körper bis auf den Boden absenken.
function initialPose(die, i) {
  const { vertices, faces } = dieGeometry(die.sides);
  const target = die.sides === 6 ? 5 : die.sides;
  const normal = faces.find(face => face.value === target).normal;
  const up = new Vector3(0, 1, 0);
  const q = new Quaternion().setFromUnitVectors(new Vector3(...normal), die.sides === 4 ? up.clone().negate() : up);
  q.premultiply(new Quaternion().setFromAxisAngle(up, .32 - .62 * (i % 2)));
  const y = -Math.min(...vertices.map(p => new Vector3(...p).applyQuaternion(q).y));
  const twoRows = dice.length > 3;
  const columns = twoRows ? 3 : dice.length;
  const row = Math.floor(i / columns);
  const n = Math.min(columns, dice.length - row * columns);
  return { position: [(i % columns - (n - 1) / 2) * 2.45, y, twoRows ? row * 2.4 - 1.2 : 0],
    quaternion: q.toArray() };
}

function configure(next) {
  dice = next;
  stats = createStats(dice);
  lastRoll = null;
  announce('');
  $('outcome').replaceChildren();
  preview = dice.map(initialPose);
  const same = dice.every(d => d.sides === dice[0].sides);
  $('selection').innerHTML = same
    ? symbol(dice[0].sides, 0) + `<strong>${dice.length} × W${dice[0].sides}</strong>`
    : dice.map(({ sides }, i) => `<span>${symbol(sides, i)}W${sides}</span>`).join('');
  $('selection').setAttribute('role', 'img');
  $('selection').setAttribute('aria-label', dice.map(describe).join(', '));
  const weighted = dice.flatMap(({ bias }, i) => bias ? [dice.length > 1
    ? `<span><b style="--die:${dieColor(i)}">#${i + 1}</b> auf ${bias}</span>` : 'auf ' + bias] : []);
  for (const note of [$('bias'), $('weighted')]) {
    note.hidden = !weighted.length;
    note.innerHTML = 'Gezinkt ' + weighted.join(' ');
  }
  $('tetra').hidden = !dice.some(d => d.sides === 4);
  $('distribution').replaceChildren();
  if (dice.length > 1) $('distribution').add(new Option('Summe aller Würfel', 'sum'));
  dice.forEach((die, i) => $('distribution').add(new Option(`Würfel ${i+1} · W${die.sides}`, i)));
  render();
}

function draw() {
  const pose = playback ? playback.roll.frames[playback.index] : lastRoll?.frames.at(-1) ?? preview;
  scene.draw(dice, pose);
}

function showResult() {
  const values = lastRoll.values;
  const total = values.reduce((a, b) => a + b);
  const single = values.length === 1;
  const result = values.map((value, i) =>
    `<b style="--die:${dieColor(i)}" title="${describe(dice[i], i)}">${value}</b>`).join('<span>+</span>');
  $('outcome').innerHTML = single ? 'Augenzahl ' + result : `<div>${result}</div><strong>Summe ${total}</strong>`;
  announce(single ? 'Augenzahl ' + total : values.map((v, i) => `Würfel ${i+1} zeigt ${v}`).join(', ') + ', Summe ' + total);
}

function render() {
  const busy = Boolean(playback || series);
  const paused = playback?.paused;
  $('count').textContent = $('sample').textContent = plural(stats.rolls.length);
  $('hint').hidden = Boolean(playback || lastRoll);
  $('outcome').hidden = Boolean(playback || !lastRoll);
  if (!$('outcome').hidden) showResult();
  $('transport').hidden = !playback;
  $('step').hidden = !paused;
  $('roll').querySelector('span').textContent = !playback ? 'Würfeln' : paused ? 'Weiter' : 'Pause';
  $('rollIcon').toggleAttribute('hidden', Boolean(playback));
  $('pauseIcon').toggleAttribute('hidden', !playback || paused);
  $('playIcon').toggleAttribute('hidden', !paused);
  $('replay').hidden = busy || !lastRoll;
  $('replay').title = 'Letzten Wurf ohne neue Wertung ansehen';
  $('plus').disabled = busy || dice.length === 6;
  $('minus').disabled = busy || dice.length === 1;
  $('edit').disabled = $('stats').disabled = $('quiet').disabled = busy;
  $('board').setAttribute('aria-disabled', String(busy));
  $('roll').disabled = Boolean(series);
  $('reset').disabled = !lastRoll;
  if (playback) {
    $('playing').textContent = (playback.replay ? 'Wiederholung' : 'Wurf') + (paused ? ' · Pause' : '');
    $('timeline').max = playback.roll.frames.length - 1;
    $('timeline').value = playback.index;
  }
  draw();
}

function stopFrame() {
  cancelAnimationFrame(frameId);
}

function finish() {
  stopFrame();
  if (!playback.replay) {
    lastRoll = playback.roll;
    stats.record(lastRoll.values);
  }
  playback = null;
  render();
  if (document.activeElement === document.body) $('roll').focus({ preventScroll: true });
}

function advance(index) {
  if (index >= playback.roll.frames.length - 1) return finish();
  playback.index = index;
  $('timeline').value = index;
  draw();
}

function tick(now) {
  const { index, roll } = playback;
  playback.start ??= now - index * roll.dt * 1000;
  const next = Math.floor((now - playback.start) / (roll.dt * 1000));
  if (next > index) advance(next);
  if (playback) frameId = requestAnimationFrame(tick);
}

function pause() {
  if (!playback || playback.paused) return;
  stopFrame();
  playback.paused = true;
  render();
}

function begin(replay = false) {
  if (playback || series) return;
  let roll;
  try {
    roll = replay ? lastRoll : simulateRoll(dice);
  } catch (error) {
    return report(error.message);
  }
  playback = { roll, index: 0, paused: $('quiet').checked, replay };
  if (!replay && playback.paused) return finish();
  announce(replay ? 'Wiederholung' : 'Wurf läuft');
  render();
  if (replay) $('roll').focus();
  if (!playback.paused) frameId = requestAnimationFrame(tick);
}

let lastPress = -Infinity;
function rollOrPause(event) {
  const pointer = event.type === 'pointerup' || event.detail > 0;
  if (pointer && (event.detail > 1 || event.timeStamp - lastPress < 260)) return;
  lastPress = pointer ? event.timeStamp : -Infinity;
  if (!playback) return begin();
  if (!playback.paused) return pause();
  playback.paused = false;
  playback.start = null;
  render();
  frameId = requestAnimationFrame(tick);
}

$('roll').onclick = rollOrPause;
$('replay').onclick = () => begin(true);
$('step').onclick = () => advance(playback.index + 1);
$('finish').onclick = finish;
$('quiet').checked = reduced.matches;
reduced.addEventListener('change', () => {
  $('quiet').checked = reduced.matches;
  if (reduced.matches) pause();
});

// Bei einem Wisch entfällt auf Touchgeräten der Klick. Pointer bis zum
// Loslassen einfangen und Klicks nur für Tastatur und Bedienhilfen nutzen.
let gesture;
$('board').onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0 || playback || series) return;
  gesture = event.pointerId;
  $('board').setPointerCapture(gesture);
};
$('board').onlostpointercapture = () => { gesture = null; };
$('board').onpointerup = event => {
  if (gesture !== event.pointerId) return;
  gesture = null;
  if (!playback && !series) rollOrPause(event);
};
$('board').onclick = event => {
  if (!event.detail && !playback && !series) rollOrPause(event);
};

function confirmAction(title, text, action, callback) {
  $('confirmTitle').textContent = title;
  $('explain').textContent = text;
  $('agree').textContent = action;
  $('agree').onclick = () => {
    $('confirm').close();
    callback();
  };
  $('confirm').showModal();
}
function report(text) {
  $('confirmTitle').textContent = 'Hinweis';
  $('explain').textContent = text;
  $('agree').hidden = true;
  $('confirm').addEventListener('close', () => { $('agree').hidden = false; }, { once: true });
  $('confirm').showModal();
}

function adjust(next) {
  const apply = () => {
    configure(next);
    if (document.activeElement === document.body) $('edit').focus();
  };
  if (!lastRoll) return apply();
  confirmAction('Würfel ändern?', 'Damit beginnt ein neues Protokoll. Die bisherigen Ergebnisse gehen verloren.',
    'Ändern', apply);
}
$('minus').onclick = () => adjust(dice.slice(0, -1));
$('plus').onclick = () => adjust([...dice, { sides: dice.at(-1).sides, bias: 0 }]);

let draft, selected;
function editDie(index) {
  selected = index;
  const die = draft[index];
  $('draft').innerHTML = draft.map((item, i) =>
    `<button data-index="${i}" aria-label="${describe(item, i)}" aria-pressed="${index === i}">
      ${symbol(item.sides, i)}<span>${i+1}${item.bias ? '★' : ''}</span></button>`
  ).join('') + '<button id="addDie" aria-label="Würfel hinzufügen">+</button>';
  $('addDie').disabled = draft.length === 6;
  $('dieTitle').textContent = 'Würfel ' + (index + 1);
  $('remove').disabled = draft.length === 1;
  $('shapes').innerHTML = SIDES.map(s =>
    `<button data-sides="${s}" aria-pressed="${die.sides === s}">${symbol(s, index)}W${s}</button>`
  ).join('');
  $('favorite').replaceChildren(new Option('Fair', 0));
  for (let n = 1; n <= die.sides; n++) $('favorite').add(new Option('Gezinkt auf ' + n, n));
  $('favorite').value = die.bias;
  $('help').textContent = die.bias ? 'Der Schwerpunkt ist verschoben. Die ' + die.bias + ' ist damit nicht garantiert.'
    : 'Zum Zinken eine bevorzugte Zahl auswählen.';
  $('changeNote').hidden = !lastRoll || JSON.stringify(draft) === JSON.stringify(dice);
  $('changeNote').textContent = 'Beim Übernehmen werden die bisherigen Ergebnisse gelöscht.';
}

$('edit').onclick = () => {
  draft = dice.map(die => ({ ...die }));
  editDie(0);
  $('settings').showModal();
};
$('draft').onclick = event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  if (button.id === 'addDie') {
    draft.push({ sides: draft[selected].sides, bias: 0 });
    editDie(draft.length - 1);
  } else editDie(Number(button.dataset.index));
  $('draft').children[selected].focus();
};
$('shapes').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  const sides = Number(button.dataset.sides);
  if (draft[selected].sides === sides) return;
  draft[selected] = { sides, bias: 0 };
  editDie(selected);
  $('shapes').children[SIDES.indexOf(sides)].focus();
};
$('favorite').onchange = () => {
  draft[selected].bias = Number($('favorite').value);
  editDie(selected);
};
$('remove').onclick = () => {
  draft.splice(selected, 1);
  editDie(Math.min(selected, draft.length - 1));
  $('draft').children[selected].focus();
};
$('apply').onclick = () => {
  $('settings').close();
  if (JSON.stringify(draft) !== JSON.stringify(dice)) configure(draft);
};

// Pro Durchlauf genau ein vollständiger physikalischer Wurf. Dazwischen
// erhält der Browser Zeit für Eingaben, insbesondere für „Serie stoppen“.
function seriesTick() {
  let roll;
  try {
    roll = simulateRoll(dice);
  } catch (error) {
    stopSeries();
    return report(error.message);
  }
  stats.record(roll.values);
  lastRoll = roll;
  series.done++;
  if (series.done === series.total) return stopSeries();
  $('progress').textContent = series.done + ' von ' + series.total + ' Würfen';
  $('sample').textContent = plural(stats.rolls.length);
  populate();
  frameId = requestAnimationFrame(seriesTick);
}

function stopSeries() {
  if (!series) return;
  stopFrame();
  const opener = series.opener;
  const restoreFocus = document.activeElement === $('stop');
  series = null;
  $('startBatch').hidden = false;
  $('runBatch').hidden = true;
  render();
  populate();
  if ($('analysis').open && restoreFocus) opener.focus();
}

$('startBatch').onclick = event => {
  const opener = event.target.closest('[data-series]');
  if (!opener || series) return;
  series = { total: Number(opener.dataset.series), done: 0, opener };
  offset = 0;
  $('startBatch').hidden = true;
  $('runBatch').hidden = false;
  $('progress').textContent = '0 von ' + series.total + ' Würfen';
  populate();
  $('stop').focus();
  frameId = requestAnimationFrame(seriesTick);
};
$('stop').onclick = stopSeries;
$('analysis').addEventListener('close', stopSeries);
$('analysis').addEventListener('cancel', stopSeries);

const percentage = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 });
function percent(p) {
  if (p === null) return '–';
  if (p > 0 && p < .001) return '&lt;0,1 %';
  if (p < 1 && p > .999) return '&gt;99,9 %';
  return percentage.format(p);
}

let offset = 0;
const pageSize = 20;
function logPage() {
  const end = stats.rolls.length - offset;
  const start = Math.max(0, end - pageSize);
  $('range').textContent = end ? (start + 1) + '–' + end : 'Noch kein Wurf';
  $('newer').disabled = offset === 0 || Boolean(series);
  $('older').disabled = !start || Boolean(series);
  const head = dice.map(({ sides }, i) => `<th><span style="--die:${dieColor(i)}">#${i + 1}</span> W${sides}</th>`).join('');
  const many = dice.length > 1;
  $('records').innerHTML = '<thead><tr><th>Nr.</th>' + head + (many ? '<th>Σ</th>' : '') + '</tr></thead><tbody>' +
    stats.rolls.slice(start, end).reverse().map((values, i) => `<tr><th scope="row">${end - i}</th>${
      values.map(v => '<td>' + v + '</td>').join('')
    }${many ? '<td>' + values.reduce((a, b) => a + b) + '</td>' : ''}</tr>`).join('') + '</tbody>';
}

function populate() {
  const history = $('history').getAttribute('aria-pressed') === 'true';
  $('log').hidden = !history;
  $('chart').hidden = history;
  if (history) return logPage();
  const key = $('distribution').value;
  const sum = key === 'sum';
  const { rows, total } = sum ? stats.sum : stats.single[key];
  const twoSix = dice.length === 2 && dice.every(d => d.sides === 6);
  $('variable').textContent = sum ? 'Summe' : 'Zahl';
  $('question').textContent = sum ? twoSix ? 'Wie viele Paare ergeben 7, wie viele 12?'
    : 'Welche Summe lässt sich auf die meisten Arten werfen?'
    : 'Welche Anteile ändern sich bei weiteren Würfen?';
  $('rows').innerHTML = rows.map(({ value, ways, count, frequency }) => {
    const chance = ways / total;
    return `<tr><th scope="row">${value}</th><td>${count}</td>
      <td><div class="measure">${percent(frequency)}
        <div class="bar" aria-hidden="true">
          <i style="width:${100 * (frequency ?? 0)}%"></i><b style="left:${100 * chance}%"></b>
        </div>
      </div></td>
      <td>${percent(chance)} <small>${ways}/${total}</small></td>
    </tr>`;
  }).join('');
}
function showStats(history = false) {
  $('history').setAttribute('aria-pressed', String(history));
  offset = 0;
  populate();
  $('analysis').querySelector('.scroll').scrollTop = 0;
}
$('stats').onclick = () => {
  showStats();
  $('analysis').showModal();
};
$('distribution').onchange = () => showStats();
$('history').onclick = () => showStats($('log').hidden);
$('newer').onclick = () => { offset -= pageSize; logPage(); };
$('older').onclick = () => { offset += pageSize; logPage(); };
$('reset').onclick = () => {
  if (!lastRoll) return;
  confirmAction('Auswertung zurücksetzen?', 'Alle Ergebnisse werden gelöscht. Die Würfel bleiben gleich.',
    'Zurücksetzen', () => {
      configure(dice);
      showStats();
      $('analysis').querySelector('.close').focus();
    });
};

document.querySelectorAll('dialog .close').forEach(button => {
  button.onclick = () => {
    if (button.closest('dialog') === $('analysis')) stopSeries();
    button.closest('dialog').close();
  };
});
const modes = setupModes({
  getOptions: () => ({ quiet: $('quiet').checked, dice: dice.map(die => ({ ...die })) }),
  pause, draw, confirmAction,
});
document.querySelector('[data-studio-home]').addEventListener('click', event => {
  if (!lastRoll && !playback && !modes.hasProgress()) return;
  event.preventDefault();
  interrupt();
  const href = event.currentTarget.href;
  confirmAction('Zum Studio zurück?', 'Beim Verlassen gehen die Würfe und der aktuelle Stand verloren.', 'Zum Studio', () => location.assign(href));
});
$('theme').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
};
function themeLabel() {
  const light = document.documentElement.dataset.theme === 'light';
  $('theme').title = light ? 'Dunkle Ansicht' : 'Helle Ansicht';
  $('theme').setAttribute('aria-label', $('theme').title);
}
new MutationObserver(themeLabel).observe(document.documentElement, { attributeFilter: ['data-theme'] });
themeLabel();
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    pause();
    report('Vollbild ist in diesem Fenster nicht verfügbar.');
  }
};
document.addEventListener('fullscreenchange', () =>
  $('full').setAttribute('aria-pressed', String(Boolean(document.fullscreenElement))));
document.addEventListener('keydown', event => {
  lastPress = -Infinity;
  if (event.key === 'Enter' && event.repeat && event.target.closest('button')) event.preventDefault();
  if (event.key === 'Escape' && !document.querySelector('dialog[open]')) pause();
});
function interrupt() {
  modes.suspend();
  pause();
  stopSeries();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
window.addEventListener('pagehide', event => {
  interrupt();
  if (!event.persisted) modes.destroy();
  scene.destroy();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  scene = createScene($('scene'));
  draw();
});
configure([{ sides: 6, bias: 0 }]);
