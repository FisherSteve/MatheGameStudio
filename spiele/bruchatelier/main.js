import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/foundation.css';
import '../../src/ui/turn-picker.js';
import './style.css';
import { readStoredPreset } from '../../src/presets/storage.js';
import { bruchatelierAdapter as adapter, builtinId } from './presets.js';
import { MAX_DIVISION, createTable, makeBoard, measure } from './model.js';
import { startRound, play, summarize } from './round.js';
import { alignLabel, assignment, fraction, hintContent, response, rules } from './instructions.js';
import { drawings, material } from './diagram.js';

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el => [el.id, el]));
const free = createTable(makeBoard(4, 2));
let freeModel = 'circle';
let model = freeModel;
let round = null;
let preset = adapter.getBuiltin(builtinId);
let retryTasks = [];

function text(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function pressed(button, on) {
  button.setAttribute('aria-pressed', String(on));
}

function disable(button, off) {
  // So bleibt auch nach dem letzten rückgängig gemachten Zug der Fokus auf der Taste.
  button.setAttribute('aria-disabled', String(off));
}

function notice(message = '') {
  ui.notice.hidden = !message;
  ui.notice.textContent = message;
  if (message) ui.notice.scrollIntoView({ block: 'nearest' });
}

function updateFraction(board, sum) {
  const { numerator, denominator, value, mixed } = sum;
  const empty = !board.pieces.length;
  const reducible = value.denominator !== denominator;
  ui.numerator.textContent = numerator;
  ui.denominator.textContent = denominator;
  ui.equivalent.textContent = empty ? 'Noch nichts gelegt' :
    value.denominator === 1 ? '= ' + value.numerator + (value.numerator === 1 ? ' Ganzes' : ' Ganze') :
    reducible ? 'Gekürzt ' + fraction(value) : 'Vollständig gekürzt';
  ui.align.hidden = !mixed;
  ui.align.textContent = alignLabel(denominator);
  disable(ui.reduce, empty || !reducible);
  disable(ui.double, empty);
  disable(ui.triple, empty);
  ui.speech.textContent = fraction(sum) + ' gelegt. Material in ' + board.division + ' Teilen.';
}

function updateExercise(q, sum, locked) {
  ui.progress.textContent = 'Aufgabe ' + (round.results.length + 1) + ' von ' + round.tasks.length;
  ui.prompt.textContent = assignment(q.task);
  ui.response.textContent = response(q, sum);
  ui.response.dataset.feedback = q.feedback ?? '';
  ui.next.hidden = !locked;
  ui.next.textContent = round.results.length + 1 === round.tasks.length ? 'Zur Auswertung' : 'Weiter';
  ui.hint.hidden = ui.check.hidden = locked;
  ui.hint.title = q.hints ? 'Hilfe erneut ansehen' : 'Hilfe anzeigen';
  disable(ui.check, Boolean(q.feedback));
}

function render() {
  const q = round?.current;
  const table = q?.table ?? free;
  const { board } = table;
  const sum = measure(board);
  const locked = q?.feedback === 'correct';
  const fixed = q?.task.kind === 'complete';
  const { division, pieces } = board;
  const canRemove = pieces.some(p => !p.given);
  ui.challenge.hidden = ui.review.hidden = !q;
  ui.result.hidden = Boolean(q);
  ui.bench.dataset.wholes = sum.wholes;
  ui.bench.dataset.model = model;
  ui.bench.classList.toggle('practice', Boolean(q));
  pressed(ui.free, !q);
  pressed(ui.practice, Boolean(q));
  pressed(ui.circle, model === 'circle');
  pressed(ui.strip, model === 'strip');
  ui.pieceSize.textContent = division === 1 ? 'Ein Ganzes' : 'Ein Stück = 1/' + division;
  ui.count.textContent = q ? (fixed ? 'Schraffiert = vorgegeben' : 'Deine Lösung') :
    pieces.length === 1 ? '1 Stück gelegt' : pieces.length + ' Stücke gelegt';
  ui.source.replaceChildren(material(model, division));
  ui.source.setAttribute('aria-label', '1/' + division + ' vom Material nehmen');
  ui.target.replaceChildren(...drawings(board, model, locked));
  ui.division.value = division;
  ui.division.disabled = locked || fixed;
  disable(ui.minus, locked || fixed || division === 1);
  disable(ui.plus, locked || fixed || division === MAX_DIVISION);
  disable(ui.undo, locked || !table.canUndo);
  disable(ui.redo, locked || !table.canRedo);
  disable(ui.clear, locked || !canRemove);
  disable(ui.remove, locked || !canRemove);
  disable(ui.add, locked);
  disable(ui.source, locked);
  ui.caption.textContent = ui.target.querySelector('.split') ?
    'Gepunktete Abschnitte über zwei Flächen gehören zu einem Stück. Du legst beide gemeinsam zurück.' :
    'Tippe auf das Material zum Dazulegen und auf ein gelegtes Stück zum Zurücklegen.';
  ui.caption.hidden = locked;
  if (q) updateExercise(q, sum, locked);
  else updateFraction(board, sum);
}

function act(action, arg) {
  if (ui.dialog.open || ui.workspace.hidden) return;
  const focus = document.activeElement;
  const oldIndex = Array.from(ui.target.querySelectorAll('[tabindex]')).indexOf(focus);
  notice();
  try {
    if (round) play(round, action, arg);
    else free.act(action, arg);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    notice(error.message);
    return;
  }
  render();
  if (action === 'check' && !ui.next.hidden) ui.next.focus();
  else if (oldIndex >= 0) {
    const pieces = ui.target.querySelectorAll('[tabindex]');
    selectPiece(pieces[Math.min(oldIndex, pieces.length - 1)]);
  } else if (focus === ui.align && ui.align.hidden) ui.remove.focus();
}

function selectPiece(piece) {
  if (!piece) return ui.add.focus();
  ui.target.querySelector('[tabindex="0"]').setAttribute('tabindex', '-1');
  piece.setAttribute('tabindex', '0');
  piece.focus();
}

function chooseModel(choice) {
  model = choice;
  if (!round) freeModel = model;
  render();
}

function start(tasks) {
  round = startRound(tasks);
  ui.summary.hidden = true;
  ui.workspace.hidden = false;
  ui.speech.textContent = '';
  notice();
  nextQuestion();
}

function nextQuestion() {
  const first = preset.configuration.firstModel;
  const other = first === 'circle' ? 'strip' : 'circle';
  const index = preset.content.tasks.indexOf(round.current.task);
  model = index % 2 ? other : first;
  render();
  ui.prompt.focus();
}

function toFree() {
  round = null;
  ui.summary.hidden = true;
  ui.workspace.hidden = false;
  notice();
  chooseModel(freeModel);
  ui.free.focus();
}

function finish() {
  const { first, corrected, helped, retry, stars } = summarize(round.results);
  retryTasks = retry;
  ui.workspace.hidden = true;
  ui.summary.hidden = false;
  ui.stars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  ui.stars.setAttribute('aria-label', stars + ' von 3 Sternen');
  ui.score.textContent = first + ' im ersten Versuch · ' + corrected + ' korrigiert · ' + helped + ' mit Hilfe';
  ui.details.replaceChildren(...round.results.map(({ task, attempts, hints }) => {
    const row = text('li', assignment(task));
    row.append(text('span', (attempts === 1 ? 'Direkt gelöst' : 'Korrigiert') + (hints ? ' · mit Hilfe' : '')));
    return row;
  }));
  ui.retry.hidden = !retry.length;
  ui.finished.focus();
}

function dialog(title, content, close, confirm, callback) {
  ui.dialogTitle.textContent = title;
  ui.dialogBody.replaceChildren(...content.map(item => typeof item === 'string' ? text('p', item) : item));
  ui.cancel.textContent = close;
  ui.confirm.hidden = !callback;
  ui.confirm.textContent = confirm ?? '';
  ui.confirm.onclick = () => {
    ui.dialog.close();
    callback?.();
  };
  ui.dialog.showModal();
}

function prepare(warning = '') {
  const intro = [
    'Fünf Aufgaben ohne Zeitlimit. Lege Bruchteile und ergänze bis zum Ganzen.',
    'Ändere die Teilung bei Bedarf. Wenn du zufrieden bist, wähle „Prüfen“. Nach einem Fehlversuch kannst du weiterbauen.',
    'Deine freie Legefläche bleibt erhalten.',
  ];
  if (warning) intro.unshift(warning);
  dialog(preset.title, intro, 'Freies Bauen', 'Runde starten', () => start(preset.content.tasks));
}

function hint(level) {
  const q = round.current;
  if (q.hints < level) play(round, 'hint');
  const { task } = q;
  const { division, count, text } = hintContent(task, level);
  const [image] = drawings(makeBoard(division, count, task.kind === 'complete'), model, true);
  image.setAttribute('aria-hidden', 'true');
  dialog('Hilfe ' + level + ' von 3', [text, image], 'Weiterbauen',
    level === 1 ? 'Teilung zeigen' : 'Musterbeispiel', level < 3 ? () => hint(level + 1) : null);
}

function leave(next) {
  if (round?.current) {
    dialog('Runde verlassen?', ['Die bisherigen Versuche dieser Runde gehen verloren.'], 'Weiterspielen', 'Verlassen', next);
  } else next();
}

function activate(id, handler) {
  const button = ui[id];
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') !== 'true') handler();
  });
}

for (const svg of document.querySelectorAll('button > svg, a > svg')) svg.setAttribute('viewBox', '0 0 24 24');
for (let d = 1; d <= MAX_DIVISION; d++) ui.division.add(new Option(d === 1 ? '1 Teil' : d + ' Teile', d));
ui.division.onchange = () => act('divide', Number(ui.division.value));
activate('minus', () => act('divide', Number(ui.division.value) - 1));
activate('plus', () => act('divide', Number(ui.division.value) + 1));
activate('source', () => act('add'));
activate('double', () => act('expand', 2));
activate('triple', () => act('expand', 3));
for (const id of ['circle', 'strip']) activate(id, () => chooseModel(id));
for (const id of ['add', 'remove', 'clear', 'undo', 'redo', 'align', 'reduce', 'check']) activate(id, () => act(id));
activate('next', () => {
  play(round, 'next');
  if (round.current) nextQuestion();
  else finish();
});
activate('free', () => leave(toFree));
activate('practice', () => { if (!round?.current) prepare(); });
activate('guide', () => dialog('So geht’s', rules, 'Schließen'));
activate('hint', () => hint(1));
activate('leave', () => leave(toFree));
activate('restart', () => dialog('Runde neu starten?', ['Die bisherigen Versuche dieser Runde gehen verloren.'],
  'Weiterspielen', 'Neu starten', () => start(round.tasks)));
activate('retry', () => start(retryTasks));
activate('again', () => start(preset.content.tasks));
activate('back', toFree);
activate('cancel', () => ui.dialog.close());
ui.target.onclick = event => {
  const piece = event.target.closest('.removable');
  if (piece) act('remove', Number(piece.dataset.id));
};
ui.target.onkeydown = event => {
  const pieces = [...ui.target.querySelectorAll('[tabindex]')];
  const index = pieces.indexOf(event.target);
  if (index < 0) return;
  const keys = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  if (Object.hasOwn(keys, event.key)) {
    event.preventDefault();
    selectPiece(pieces[(index + keys[event.key] + pieces.length) % pieces.length]);
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) act('remove', Number(event.target.dataset.id));
  }
};
document.addEventListener('keydown', event => {
  if (ui.dialog.open || ui.workspace.hidden || !(event.ctrlKey || event.metaKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key !== 'z' && key !== 'y') return;
  event.preventDefault();
  act(key === 'y' || event.shiftKey ? 'redo' : 'undo');
});

ui.full.hidden = !document.fullscreenEnabled;
activate('full', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    notice('Vollbild ist hier nicht verfügbar.');
  }
});
document.addEventListener('fullscreenchange', () => pressed(ui.full, Boolean(document.fullscreenElement)));

if (location.protocol !== 'file:') {
  ui.studio.href = '../../index.html';
  ui.studio.hidden = false;
  ui.studio.onclick = event => {
    event.preventDefault();
    leave(() => location.assign(ui.studio.href));
  };
}
render();
const requested = new URLSearchParams(location.search).get('vorlage');
if (requested) {
  let warning = '';
  try {
    preset = adapter.getBuiltin(requested) ?? readStoredPreset(adapter.gameId, requested, adapter.validate);
  } catch {
    warning = 'Die lokale Vorlage ist nicht verfügbar oder ungültig. Du kannst mit der eingebauten Runde spielen.';
  }
  prepare(warning);
}
