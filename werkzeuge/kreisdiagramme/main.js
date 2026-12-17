import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/foundation.css';
import '../../src/ui/turn-picker.js';
import '../../src/ui/touch-input.js';
import { createNumberPad } from '../../src/ui/number-pad.js';
import './style.css';
import { calculate, checkAnswer, displayValue, examples, labels, planAngles, steps } from './model.js';
import { colors, draw } from './chart.js';
import { bindEditor } from './editor.js';
import { createDrawing } from './drawing.js';

const byId = id => document.getElementById(id);
const answer = byId('answer');
const example = byId('example');
const pie = byId('pie');
const showDrawing = createDrawing(pie, finishDrawing);
const stacked = matchMedia('(max-width: 1050px)');
const datasets = examples.map(calculate);
const sessions = new Map();
let data;
let session;
let selected = 0;
let practice = false;
let drawingOnly = false;
let base = 0;

function isDrawing() {
  return practice && session.progress[selected].step === steps.length && !session.order.includes(selected);
}

if (['http:', 'https:'].includes(location.protocol)) {
  byId('back').href = '../../index.html';
  byId('back').hidden = false;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

for (const [key, text] of Object.entries(labels)) {
  const label = element('label', text);
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = key;
  input.checked = ['name', 'percent'].includes(key);
  label.prepend(input);
  byId('options').append(label);
}

function plot() {
  const order = [...session.order];
  if (!practice) {
    for (const index of session.plan) if (!order.includes(index)) order.push(index);
  }
  const drawing = isDrawing();
  const { empty, fallback, origin } = draw(pie, data, {
    selected, base, order,
    arc: byId('arc').checked, ticks: !drawing && byId('ticks').checked,
    keys: drawing ? [] : [...byId('options').querySelectorAll('input:checked')].map(input => input.value),
  });
  showDrawing(origin, data.rows[selected], drawing ? session.progress[selected] : null, data.exactGeometry);
  byId('base').textContent = base + '°';
  byId('blank').hidden = !empty || drawing;
  byId('given').textContent = empty ? data.rows[selected].count + ' von ' + data.total : '';
  if (empty) {
    let note = byId('manual').checked ? 'Berechne den Winkel. Zeichne dann den ersten Sektor.'
      : 'Berechne den ersten Winkel, dann erscheint sein Sektor.';
    if (data.rows[selected].count === 0) {
      note = session.order.includes(selected) ? 'Wähle die nächste Kategorie.' : 'Wie wirkt sich eine Anzahl von 0 auf den Kreis aus?';
    }
    byId('blank-note').textContent = note;
  }
  byId('fallback').hidden = !fallback;
}

function createTable() {
  byId('rows').replaceChildren();
  for (const row of data.rows) {
    const tr = document.createElement('tr');
    tr.style.setProperty('--color', colors[row.index]);
    const th = document.createElement('th');
    th.scope = 'row';
    const button = document.createElement('button');
    button.append(element('span', '', 'dot'), element('span', row.name));
    th.append(button);
    tr.append(th, element('td', row.count));
    for (const key of steps) tr.append(element('td', '', key));
    tr.addEventListener('click', () => selectRow(row.index));
    byId('rows').append(tr);
  }
}

function updateTable() {
  let rounded = false;
  let rest;
  for (const row of data.rows) {
    const tr = byId('rows').children[row.index];
    const current = row.index === selected;
    tr.classList.toggle('selected', current);
    tr.classList.toggle('drawn', practice && session.order.includes(row.index));
    tr.querySelector('button').setAttribute('aria-pressed', String(current));
    steps.forEach((key, index) => {
      const shown = !practice || index < session.progress[row.index].step;
      const cell = tr.cells[index + 2];
      cell.textContent = shown ? displayValue(row, key) : '–';
      cell.classList.toggle('waiting', !shown);
      if (shown && row[key].approximate) rounded = true;
      if (key === 'angle' && shown && row.angle.rest) rest = row;
    });
  }
  const notes = [];
  if (rounded) notes.push('≈ gerundet');
  if (rest) notes.push('Rest für ' + rest.name + ' · 360° − ' + rest.angle.used + '° = ' + rest.angle.text);
  if (data.exactGeometry && (rounded || rest)) notes.push('Grafik nach genauen Anteilen');
  byId('rounding').hidden = !notes.length;
  byId('rounding').textContent = notes.join(' · ');
}

function fraction(n, d) {
  const value = element('span', '', 'fraction-value');
  value.append(element('span', n), element('span', '/', 'ui-visually-hidden'), element('span', d));
  return value;
}

function equation(row, key) {
  const { numerator: n, denominator: d } = row;
  const formula = element('span', '', 'formula');
  const result = element('strong', '');
  if (key === 'fraction') {
    formula.append(fraction(row.count, row.total));
    // Zeige auch dann den Übergang von der Häufigkeit zum Bruch,
    // wenn sich dieser nicht weiter kürzen lässt.
    if (row.total === d) formula.replaceChildren(row.count + ' von ' + row.total);
    result.append(fraction(n, d));
  } else if (key === 'angle' && row.angle.rest) {
    result.textContent = row.angle.text;
    formula.append('360° − ' + row.angle.used + '° = ', result);
    return formula;
  } else {
    if (key === 'decimal') formula.append(n + ' : ' + d);
    else formula.append(fraction(n, d), key === 'percent' ? ' · 100 %' : ' · 360°');
    result.textContent = row[key].text;
  }
  formula.append(row[key].approximate ? ' ≈ ' : ' = ', result);
  return formula;
}

function showSolution(row) {
  for (const [i, key] of steps.entries()) {
    const line = element('div', '', 'line');
    const label = key === 'angle' && row.angle.rest ? 'Restwinkel' : labels[key];
    line.append(element('span', i + 1, 'number'), element('span', label), equation(row, key));
    byId('solution').append(line);
  }
}

function error(text = '') {
  answer.setAttribute('aria-invalid', String(Boolean(text)));
  byId('error').textContent = text;
}

// In der einspaltigen Ansicht bleibt der nächste Schritt direkt am Kreis.
// Dieselben Tasten und Statusmeldungen behalten ihre Tastaturbedienung.
function placeResult() {
  const atChart = stacked.matches && practice && Boolean(session.progress[selected].drawResult);
  const result = byId(atChart ? 'draw-result' : 'work-result');
  if (byId('feedback').parentElement !== result) result.append(byId('feedback'), byId('next'));
  byId('draw-result').hidden = !atChart;
}
stacked.addEventListener('change', placeResult);

function render() {
  // Schon bestätigte Winkel bleiben fest, auch beim Aufschieben des
  // Zeichenschritts. Die offenen Kategorien folgen „Nächste Kategorie“.
  const fixed = drawingOnly ? session.order : session.calculated;
  if (practice && !fixed.includes(selected)) {
    const cycle = data.rows.map(row => (selected + row.index) % data.rows.length);
    session.plan = [...fixed, ...cycle.filter(index => !fixed.includes(index))];
  }
  data = planAngles(datasets[example.selectedIndex], session.plan);
  const row = data.rows[selected];
  const progress = session.progress[selected];
  const key = steps[progress.step];
  const entering = practice && Boolean(key);
  const drawing = isDrawing();
  const complete = session.order.length === data.rows.length;
  const lastSector = drawing && row.angle.rest &&
    data.rows.every(item => item.count === 0 || item === row || session.order.includes(item.index));
  if (lastSector && !progress.prepared) {
    progress.angle = row.angle.value;
    progress.prepared = true;
  }
  byId('draw-instructions').hidden = lastSector;
  byId('auto-draw').hidden = lastSector;
  const sum = byId('rest-sum');
  sum.hidden = true;
  sum.textContent = '';
  if (row.angle.rest && (!entering || key === 'angle')) {
    const previous = session.plan.slice(0, session.plan.indexOf(selected))
      .map(index => data.rows[index]).filter(item => item.count > 0);
    if (previous.length > 1) {
      sum.textContent = previous.map(item => item.angle.text).join(' + ') + ' = ' + row.angle.used + '°';
      sum.hidden = false;
    }
  }
  placeResult();
  byId('total').textContent = data.total;
  byId('show').setAttribute('aria-pressed', String(!practice));
  byId('practice').setAttribute('aria-pressed', String(practice && !drawingOnly));
  byId('draw').setAttribute('aria-pressed', String(practice && drawingOnly));
  byId('manual-option').hidden = !practice || drawingOnly;
  byId('restart').hidden = !practice;
  byId('pick').hidden = practice;
  byId('heading').style.setProperty('--color', colors[selected]);
  byId('name').textContent = row.name;
  byId('selection').textContent = row.name + ' · ' + row.count + ' von ' + data.total;
  byId('to-work').textContent = entering ? 'Zur Aufgabe ↓' : 'Rechenweg ↓';
  const drawingLabel = drawingOnly ? 'Winkel zeichnen' : 'Schritt 5 von 5';
  byId('position').textContent = entering ? 'Schritt ' + (progress.step + 1) + (byId('manual').checked ? ' von 5' : ' von 4')
    : drawing ? drawingLabel : 'Rechenweg';
  byId('exercise').hidden = !entering;
  byId('draw-task').hidden = !drawing;
  byId('solution').replaceChildren();
  byId('feedback').replaceChildren();
  byId('next').hidden = !practice || entering || drawing || complete;
  answer.value = entering ? progress.input : '';
  error();
  if (practice && progress.step) {
    const previous = steps[progress.step - 1];
    if (drawing) {
      byId('feedback').append(row.angle.rest ? 'Restwinkel' : 'Mittelpunktswinkel', equation(row, 'angle'));
    } else if (entering) {
      const status = labels[previous] + (progress.revealed ? ' aufgedeckt' : ' richtig');
      byId('feedback').append(status, equation(row, previous));
    } else {
      const result = [progress.drawResult || (progress.revealed ? 'Winkel aufgedeckt.' : 'Winkel richtig!')];
      if (row.count === 0) result.push('Bei Anzahl 0 entsteht kein Sektor.');
      else if (!complete && !progress.drawResult) result.push('Sektor eingezeichnet.');
      if (complete) result.push('Dein Diagramm ist fertig.');
      byId('feedback').textContent = result.join(' ');
    }
  }
  if (entering) {
    byId('question').textContent = {
      fraction: 'Welcher Bruch beschreibt den Anteil?',
      decimal: 'Wie lautet der Anteil als Dezimalzahl?',
      percent: 'Wie viel Prozent sind das?',
      angle: row.angle.rest ? 'Wie viele Grad bleiben übrig?' : 'Wie groß ist der Mittelpunktswinkel?',
    }[key];
    byId('hint').textContent = {
      fraction: row.count + ' von ' + data.total + ' · Schreibe Anzahl / Gesamtzahl.',
      decimal: 'Teile den Zähler durch den Nenner. Runde auf 4 Nachkommastellen.',
      percent: 'Rechne ' + row.fraction.text + ' · 100 und runde auf 2 Nachkommastellen.',
      angle: row.angle.rest
        ? 'Bisher sind es ' + row.angle.used + '°. Ziehe diese Summe von 360° ab.'
        : 'Rechne ' + row.fraction.text + ' · 360° und runde auf ganze Grad.',
    }[key];
    byId('unit').textContent = key === 'angle' ? '°' : key === 'percent' ? '%' : '';
  } else {
    byId('question').textContent = byId('hint').textContent = byId('unit').textContent = '';
    if (!drawing) showSolution(row);
  }
  updateTable();
  plot();
}

function focusWork({ navigate = false } = {}) {
  if (isDrawing()) {
    byId('grip').focus({ preventScroll: true });
    // Nur beim Wechsel von einer weiter unten liegenden Aufgabe zum Kreis
    // zurückkehren. Die Modustaste und das Zeichnen selbst scrollen nie.
    if (stacked.matches && navigate && pie.getBoundingClientRect().top < 0) {
      pie.scrollIntoView({ block: 'start' });
    }
    return;
  }
  let focus = byId('heading');
  if (practice) {
    focus = !byId('exercise').hidden ? answer : !byId('next').hidden ? byId('next') : byId('feedback');
  }
  if (!byId('draw-result').hidden && navigate) focus = byId('heading');
  focus.focus({ preventScroll: true });
  if (stacked.matches && (byId('draw-result').hidden || navigate)) {
    byId('work').scrollIntoView({ block: 'nearest' });
  }
}

function selectRow(index) {
  selected = index;
  render();
  if (practice) focusWork({ navigate: true });
}

function useSession(reset = false) {
  // Ein vorgegebenes Winkelmaß im Zeichenmodus löst keine Rechenaufgabe.
  const id = example.selectedIndex + (drawingOnly ? '-draw' : '-practice');
  if (!sessions.has(id) || reset) {
    const progress = data.rows.map(() => ({ step: drawingOnly ? steps.length : 0, input: '', angle: 0 }));
    sessions.set(id, { order: [], calculated: [], plan: data.rows.map(row => row.index), progress });
  }
  session = sessions.get(id);
}

function start(dataIndex, reset = false) {
  example.selectedIndex = dataIndex;
  data = datasets[dataIndex];
  useSession(reset);
  selected = 0;
  base = 0;
  createTable();
  render();
}

for (const item of datasets) example.add(new Option(item.title));
example.addEventListener('change', () => start(example.selectedIndex));
bindEditor(() => data, () => datasets.length > examples.length, custom => {
  const index = examples.length;
  datasets[index] = custom;
  sessions.delete(index + '-draw');
  sessions.delete(index + '-practice');
  example.options[index] = new Option('Eigene · ' + custom.title);
  start(index, true);
});

byId('to-work').addEventListener('click', () => focusWork({ navigate: true }));
byId('to-chart').addEventListener('click', () => {
  example.focus({ preventScroll: true });
  byId('board').scrollIntoView({ block: 'start' });
});
pie.addEventListener('click', event => {
  if (!isDrawing() && event.target.hasAttribute('data-index')) selectRow(Number(event.target.dataset.index));
});
for (const button of document.querySelectorAll('[data-rotate]')) {
  button.addEventListener('click', () => {
    const delta = Number(button.dataset.rotate);
    base = delta ? (base + delta + 360) % 360 : 0;
    plot();
  });
}
byId('board').addEventListener('change', event => {
  if (event.target.type === 'checkbox') plot();
});
byId('manual').addEventListener('change', () => {
  if (isDrawing() && !byId('manual').checked) finishDrawing(true);
  else render();
});
byId('show').addEventListener('click', () => {
  practice = false;
  render();
});
for (const mode of ['practice', 'draw']) {
  byId(mode).addEventListener('click', () => {
    practice = true;
    drawingOnly = mode === 'draw';
    useSession();
    render();
    focusWork();
  });
}
byId('restart').addEventListener('click', () => {
  start(example.selectedIndex, true);
  focusWork({ navigate: true });
});
byId('next').addEventListener('click', () => {
  for (let i = 1; i < data.rows.length; i++) {
    const index = (selected + i) % data.rows.length;
    if (!session.order.includes(index)) return selectRow(index);
  }
});

const pad = createNumberPad(answer, { decimal: true });
const slash = element('button', '/');
slash.type = 'button';
slash.setAttribute('aria-label', 'Bruchstrich');
slash.addEventListener('click', () => {
  if (answer.value.length - (answer.selectionEnd - answer.selectionStart) < answer.maxLength) {
    answer.setRangeText('/', answer.selectionStart, answer.selectionEnd, 'end');
    answer.dispatchEvent(new Event('input'));
  }
  answer.focus({ preventScroll: true });
});
pad.append(slash);
byId('keypad').append(pad);

answer.addEventListener('input', () => {
  error();
  session.progress[selected].input = answer.value;
});

function advance(revealed) {
  const progress = session.progress[selected];
  const key = steps[progress.step];
  if (!practice || !key) return;
  if (!revealed) {
    const problem = checkAnswer(data.rows[selected], key, answer.value);
    if (problem) {
      error(problem);
      answer.focus({ preventScroll: true });
      if (stacked.matches) byId('work').scrollIntoView({ block: 'nearest' });
      return;
    }
  }
  progress.revealed = revealed;
  progress.input = '';
  progress.step++;
  if (progress.step === steps.length) {
    session.calculated.push(selected);
    if (!byId('manual').checked) session.order.push(selected);
  }
  render();
  focusWork({ navigate: true });
}

function finishDrawing(automatic) {
  if (!isDrawing()) return;
  const progress = session.progress[selected];
  progress.drawResult = progress.prepared ? 'Rest übernommen.' : automatic ? 'Automatisch übernommen.' : 'Richtig gezeichnet!';
  session.order.push(selected);
  if (drawingOnly && data.rows[selected].count > 0) {
    // Nach dem vorletzten Sektor stehen beide Grenzen fest. Nullzeilen
    // brauchen keinen eigenen Zeichenschritt mehr, auch bei freier Reihenfolge.
    const open = data.rows.filter(row => !session.order.includes(row.index));
    const sectors = open.filter(row => row.count > 0);
    if (sectors.length === 1) {
      const [rest] = sectors;
      for (const row of open) {
        session.order.push(row.index);
        session.progress[row.index].drawResult = row === rest
          ? 'Rest automatisch ergänzt (' + displayValue(rest, 'angle') + ').' : '0°.';
      }
      selected = rest.index;
    }
  }
  render();
  focusWork();
}

byId('exercise').addEventListener('submit', event => {
  event.preventDefault();
  advance(false);
});
let previousReveal = -Infinity;
byId('reveal').addEventListener('click', event => {
  if (event.timeStamp - previousReveal < 450) return;
  previousReveal = event.timeStamp;
  advance(true);
});
byId('exercise').addEventListener('keydown', event => {
  if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
});

byId('help').addEventListener('click', () => byId('guide').showModal());
const screen = byId('fullscreen');
screen.hidden = !document.fullscreenEnabled;
screen.addEventListener('click', async () => {
  byId('screen-error').textContent = '';
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    byId('screen-error').textContent = 'Dieser Browser lässt den Vollbildwechsel gerade nicht zu.';
  }
});
document.addEventListener('fullscreenchange', () => {
  screen.title = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild';
  screen.setAttribute('aria-label', screen.title);
});

start(0);
new ResizeObserver(plot).observe(pie);
