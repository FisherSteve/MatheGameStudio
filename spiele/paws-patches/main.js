import '../../src/ui/wall-clock.js';
import '../../src/ui/foundation.css';
import '../../src/ui/touch-input.js';
import { readStoredPreset } from '../../src/presets/storage.js';
import { levels } from './levels.js';
import { parseCode, puzzleCode, pawsAdapter } from './presets.js';
import { animals, defaults, restore, save } from './storage.js';
import { createState, isFixed, placementConflict, REJECTED } from './state.js';
import { getHint } from './deductions.js';
import { explain } from './explanations.js';
import { bindBoard } from './input.js';
import { icon } from './icons.js';
import { celebrate, colors, mountBoard, wrongMark } from './board.js';
import { setupTurns } from './turns.js';
import { setupTutorial } from './tutorial.js';
import PuzzleWorker from './worker.js?worker&inline';
import './style.css';

const ui = Object.fromEntries([...document.querySelectorAll('.game [id]')].map(el => [el.id, el]));
const game = document.querySelector('.game');
const tools = [...document.querySelectorAll('[data-tool]')];
const nextTurn = setupTurns(ui);
const { prefs, round } = restore();
const startTheme = new URLSearchParams(location.search).get('theme');
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const initial = { level: 'easy' };
const random = () => crypto.getRandomValues(new Uint32Array(1))[0];
const species = () => prefs.animal < 0 ? random() % animals.length : prefs.animal;
const levelOrder = Object.keys(levels);
let puzzle, state, draw, unbind, worker;
const getAuto = () => prefs.autoByLevel[puzzle.level];
let spent = 0, turnTimeout, mistakeNotice = false;
const exhausted = () => prefs.lives > 0 && spent >= prefs.lives;
let tool = 'cycle', animal = species(), hint, hints = 0, won = false, revealed = false;
let choosing = false, leaving = false, elapsed = 0, since, interval, noticeTimeout;

for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
if (location.protocol !== 'file:') {
  for (const link of [ui.studio, ui.return]) {
    link.href = '../../index.html';
    link.hidden = false;
  }
}
function notify(text, mistake = false) {
  mistakeNotice = mistake;
  clearTimeout(noticeTimeout);
  ui.notice.textContent = text;
  noticeTimeout = setTimeout(() => { ui.notice.textContent = ''; }, 4500);
}

function duration() {
  const seconds = Math.floor((elapsed + (since == null ? 0 : performance.now() - since)) / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function persist(passive = false) {
  if (!state || worker) return;
  const saved = save(prefs, won ? null : {
    code: puzzle.code, animal, marks: state.committed,
    hints, spent, elapsed: elapsed + (since == null ? 0 : performance.now() - since),
  }, passive);
  ui.storageStatus.textContent = saved ? '' : 'Speicher gesperrt. Dein Stand bleibt nur bis zum Verlassen erhalten.';
}

function clock() {
  const running = prefs.timer && !won && !exhausted() && !revealed && !choosing && !worker && !leaving &&
    !document.hidden && !document.querySelector('dialog[open]') &&
    (since != null || state?.canUndo || state?.hasMoves || elapsed || hints || spent);
  if (!running && since != null) {
    elapsed += performance.now() - since;
    since = null;
    clearInterval(interval);
  } else if (running && since == null) {
    since = performance.now();
    interval = setInterval(() => { ui.elapsed.textContent = duration(); }, 250);
  }
  ui.elapsed.hidden = !prefs.timer;
  ui.elapsed.textContent = duration();
}

function redraw() {
  if (!state) return;
  draw({ marks: state.marks, solution: puzzle.solution, animal, prefs, showAuto: getAuto(), hint, revealed, won });
  const count = revealed ? puzzle.board.length : state.marks.filter(m => m === 2).length;
  ui.count.textContent = count + ' / ' + puzzle.board.length;
  ui.countLabel.ariaLabel = count + ' von ' + puzzle.board.length + ' Tieren';
  ui.undo.disabled = !state.canUndo;
  ui.redo.disabled = !state.canRedo;
}

function render(passive = false) {
  clock();
  const lost = exhausted();
  const finished = won || revealed || lost;
  ui.hearts.hidden = !prefs.lives;
  ui.hearts.innerHTML = icon('heart').repeat(prefs.lives);
  for (const heart of [...ui.hearts.children].slice(prefs.lives - spent)) heart.classList.add('empty');
  ui.hearts.ariaLabel = ui.hearts.title = (prefs.lives - spent) + ' von ' + prefs.lives + ' Leben';
  const message = finished || !!hint;
  game.classList.toggle('show-message', message);
  ui.rules.hidden = ui.controls.hidden = document.querySelector('.bottom').hidden = message;
  ui.tip.hidden = !hint;
  ui.end.hidden = !finished;
  ui.level.disabled = !!hint;
  ui.reveal.disabled = finished || !!hint;
  ui.board.setAttribute('aria-disabled', String(message));
  if (hint) {
    const { title, text } = explain(hint, puzzle.board, animals[animal], colors);
    ui.tipTitle.textContent = title;
    ui.tipText.textContent = text;
  }
  if (finished) {
    const next = levelOrder[levelOrder.indexOf(puzzle.level) + 1];
    ui.outcome.textContent = lost ? 'Keine Leben mehr' : won ? 'Alle am richtigen Platz!' : 'Die Lösung';
    ui.summary.textContent = lost ? 'Versucht dasselbe Rätsel noch einmal oder wählt ein neues.' : won ? (prefs.timer ? duration() + ' · ' : '') +
      (hints === 0 ? 'Ohne Hinweis gelöst' : hints === 1 ? '1 Hinweis genutzt' : hints + ' Hinweise genutzt')
      : 'Deine Markierungen bleiben beim Weiterknobeln erhalten.';
    ui.continue.hidden = !revealed || lost;
    ui.retry.hidden = !lost;
    ui.again.classList.toggle('primary', !lost);
    ui.harder.hidden = !next || !won;
    if (next) ui.harder.innerHTML = icon('bars') + 'Schwieriger · ' + levels[next].title;
  }
  redraw();
  persist(passive);
}

function clearMistakeNotice() {
  if (!mistakeNotice) return;
  mistakeNotice = false;
  clearTimeout(noticeTimeout);
  ui.notice.textContent = '';
}

function canPlace(i) {
  const switchTurn = prefs.classroom && prefs.onError;
  const mistake = placementConflict(puzzle.board, state.committed, i, puzzle.solution);
  if (!mistake) return true;
  if (!state.apply([i], REJECTED)) return false;
  if (prefs.lives) spent++;
  const reason = {
    row: 'In dieser Zeile steht schon ein Tier.',
    column: 'In dieser Spalte steht schon ein Tier.',
    region: 'In diesem Farbgebiet steht schon ein Tier.',
    touch: 'Die Tiere würden sich über Eck berühren.',
    solution: 'Hier kann kein Tier stehen.',
  }[mistake];
  render();
  notify(reason + (prefs.lives ? ' Ein Leben verloren.' : ''), true);
  if (exhausted()) {
    ui.outcome.focus();
  } else if (switchTurn) {
    // Das rote Kreuz vor der Ziehung zeigen, auch bei ausgeschalteter Fehlerhilfe.
    game.inert = true;
    turnTimeout = setTimeout(() => {
      game.inert = false;
      nextTurn();
    }, 850);
  }
  return false;
}

function commit(preview = false) {
  if (preview) return redraw();
  clearMistakeNotice();
  const { solution } = puzzle;
  const marks = state.committed;
  won = marks.every((m, i) => (m === 2) === (solution[Math.floor(i / solution.length)] === i % solution.length));
  render();
  if (won) {
    celebrate(ui.board.parentElement);
    ui.outcome.focus();
  }
}

function setTool(value) {
  tool = value;
  for (const button of tools) button.ariaPressed = String(button.dataset.tool === tool);
  ui.gesture.textContent = {
    cycle: 'Einmal tippen setzt oder löscht ein Kreuz. Doppeltippen setzt ein Tier. Tiere bleiben stehen.',
    mark: 'Tippen oder wischen setzt und löscht nur Kreuze. Tiere bleiben stehen.',
    animal: 'Doppeltippen setzt ein Tier. Einmal tippen löscht ein Kreuz. Tiere bleiben stehen.',
  }[tool];
}
for (const button of tools) button.onclick = () => setTool(button.dataset.tool);

function applyTheme() {
  const dark = prefs.dark ?? (startTheme === 'system' ? systemDark.matches : startTheme !== 'light');
  document.documentElement.classList.toggle('dark', dark);
  ui.dark.checked = dark;
}
if (startTheme === 'system') systemDark.addEventListener('change', applyTheme);

function settings() {
  applyTheme();
  game.classList.toggle('solo', !prefs.classroom);
  ui.switches.hidden = !prefs.classroom;
  for (const key of Object.keys(defaults)) if (typeof defaults[key] === 'boolean') ui[key].checked = prefs[key];
  if (puzzle) {
    ui.auto.checked = getAuto();
    ui.autoLevel.textContent = 'Für „' + levels[puzzle.level].title + '“';
  }
  ui.lives.value = String(prefs.lives);
  ui.lifeHelp.textContent = prefs.lives ? 'Ein Fehlversuch kostet ein Leben. Das rote X bleibt stehen.'
    : prefs.classroom && prefs.onError ? 'Falsche Tiere lösen einen Wechsel aus. Ihr habt beliebig viele Versuche.'
    : 'Das rote X bleibt stehen. Ihr habt beliebig viele Versuche.';
  ui.toolName.textContent = animals[animal];
  game.style.setProperty('--pos', position(animal));
  for (const item of ui.choices.children) item.ariaPressed = String(Number(item.value) === prefs.animal);
}
function position(i) {
  return (i % 4) * 100 / 3 + '% ' + Math.floor(i / 4) * 100 + '%';
}
for (const [i, name] of [...animals, 'Zufall'].entries()) {
  const item = document.createElement('button');
  item.value = i < animals.length ? i : -1;
  item.style.setProperty('--pos', position(i));
  item.innerHTML = (i === animals.length ? icon('next') : '<span class="animal"></span>') + name;
  item.onclick = () => {
    prefs.animal = Number(item.value);
    animal = species();
    settings();
    render();
  };
  ui.choices.append(item);
}
ui.options.onchange = event => {
  const key = event.target.id;
  if (key === 'auto') {
    prefs.autoByLevel = { ...prefs.autoByLevel, [puzzle.level]: ui.auto.checked };
  } else if (key === 'lives') {
    prefs.lives = Number(ui.lives.value);
    spent = 0;
  } else if (key === 'dark' || typeof defaults[key] === 'boolean') prefs[key] = ui[key].checked;
  else return;
  settings();
  render();
};

function start({ level, seed = random(), version = 2, marks, animal: savedAnimal, hints: used = 0, elapsed: time = 0, spent: losses = 0 }) {
  worker?.terminate();
  for (const piece of game.querySelectorAll('.confetti')) piece.remove();
  ui.busy.hidden = false;
  game.querySelector('main').inert = true;
  ui.settings.disabled = true;
  function failed() {
    worker?.terminate();
    worker = null;
    ui.busy.hidden = !!state;
    ui.settings.disabled = !state;
    game.querySelector('main').inert = false;
    ui.busy.textContent = 'Erstellung fehlgeschlagen. Bitte lade die Seite neu.';
    notify('Dieses Rätsel konnte nicht erstellt werden.');
    clock();
  }
  try {
    worker = new PuzzleWorker();
    clock();
    worker.onerror = failed;
    worker.onmessage = ({ data: { board, solution, givens } }) => {
      worker.terminate();
      worker = null;
      unbind?.();
      puzzle = { board, solution, givens, level, seed, version, code: puzzleCode(level, seed, version) };
      const resume = marks?.length === board.length ** 2 &&
        !marks.every((m, i) => (m === 2 || givens.includes(i)) === (solution[Math.floor(i / board.length)] === i % board.length));
      // Alte oder beschädigte Stände dürfen keinen richtigen Platz durch ein
      // falsches Tier oder rotes Kreuz dauerhaft blockieren.
      const restored = resume ? marks.map((m, i) => isFixed(m) && wrongMark(solution, i, m) ? 0 : m) : undefined;
      state = createState(board, restored, givens);
      spent = resume ? losses : 0;
      hints = resume ? used : 0;
      elapsed = resume ? time : 0;
      animal = savedAnimal ?? species();
      hint = null;
      won = revealed = false;
      settings();
      setTool('cycle');
      draw = mountBoard(ui.board, board, 'cell', givens);
      unbind = bindBoard(ui.board, {
        state, getTool: () => tool, getAuto, canPlace, onChange: commit,
        isLocked: () => !!(worker || won || exhausted() || revealed || hint || choosing || game.inert || document.querySelector('dialog[open]')),
      });
      ui.levelLabel.textContent = levels[level].title + ' · ' + board.length + ' × ' + board.length;
      ui.share.innerHTML = icon('code') + puzzle.code;
      ui.busy.hidden = true;
      ui.settings.disabled = game.querySelector('main').inert = false;
      if (location.protocol !== 'file:' && location.search) {
        const url = new URL(location.href);
        url.searchParams.delete('vorlage');
        history.replaceState(null, '', url);
      }
      commit();
      if (pendingPreset) {
        const spec = pendingPreset;
        pendingPreset = null;
        changePuzzle(spec);
      } else if (restored?.some((m, i) => m !== marks[i])) {
        notify('Unpassende Tiere oder rote Kreuze wurden ohne Lebensverlust entfernt.');
      }
    };
    worker.postMessage({ level, seed, version });
  } catch { failed(); }
}

function open(dialog) {
  dialog.showModal();
  clock();
}
setupTutorial(ui, () => animal, open);
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => button.closest('dialog').close();
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close', clock);
function confirmAction(title, text, label, fn) {
  ui.ask.textContent = title;
  ui.details.textContent = text;
  ui.accept.textContent = label;
  ui.accept.onclick = () => {
    ui.confirm.close();
    fn();
  };
  open(ui.confirm);
}

function changePuzzle(spec) {
  ui.puzzles.close();
  if (!won && state.hasMoves) {
    confirmAction('Neues Rätsel starten?', 'Die bisherigen Markierungen gehen verloren.', 'Starten', () => start(spec));
  } else start(spec);
}
for (const [key, { title, description, weights }] of Object.entries(levels)) {
  const button = document.createElement('button');
  const sizes = Object.keys(weights);
  const size = n => n + '×' + n;
  button.innerHTML = '<strong>' + title + '</strong><span>' + description + '</span><b>' +
    size(sizes[0]) + ' – ' + size(sizes.at(-1)) + '</b>';
  button.dataset.level = key;
  button.onclick = () => changePuzzle({ level: key });
  ui.levels.append(button);
}
ui.level.onclick = ui.share.onclick = () => {
  ui.feedback.textContent = '';
  ui.code.value = puzzle.code;
  for (const button of ui.levels.children) button.ariaPressed = String(button.dataset.level === puzzle.level);
  open(ui.puzzles);
};
ui.copy.onclick = async () => {
  ui.code.select();
  try {
    await navigator.clipboard.writeText(ui.code.value);
    ui.feedback.textContent = 'Code kopiert.';
  } catch { ui.feedback.textContent = 'Kopiere den ausgewählten Code.'; }
};
ui.codeForm.onsubmit = event => {
  event.preventDefault();
  const spec = parseCode(ui.code.value);
  if (!spec) ui.feedback.textContent = 'Prüfe den Code. Beispiel L1-N';
  else changePuzzle(spec);
};
ui.new.onclick = ui.again.onclick = () => changePuzzle({ level: puzzle.level });
ui.retry.onclick = () => start({ ...puzzle, animal });
ui.harder.onclick = () => changePuzzle({ level: levelOrder[levelOrder.indexOf(puzzle.level) + 1] });
ui.restart.onclick = () => confirmAction('Von vorne beginnen?', 'Dieses Rätsel bleibt gleich. Alle Markierungen, Hinweise und die Zeit werden zurückgesetzt.',
  'Neustart', () => start({ ...puzzle, animal }));
ui.settings.onclick = ui.mascot.onclick = () => open(ui.options);
ui.reset.onclick = () => {
  ui.options.close();
  confirmAction('Spiel zurücksetzen?', 'Spielstand und Einstellungen werden durch die Startwerte ersetzt. Die Klassenziehung bleibt erhalten.',
    'Zurücksetzen', () => {
      Object.assign(prefs, defaults);
      start(initial);
    });
};
ui.reveal.onclick = () => {
  ui.options.close();
  confirmAction('Lösung wirklich zeigen?', 'Die ganze Klasse sieht danach alle Tiere. Die bisherige Arbeit bleibt erhalten.', 'Lösung zeigen', () => {
    clearMistakeNotice();
    revealed = true;
    render();
    ui.outcome.focus();
  });
};
ui.continue.onclick = () => {
  revealed = false;
  render();
  ui.board.querySelector('[tabindex="0"]').focus();
};

ui.undo.onclick = () => { if (state.undo()) commit(); };
ui.redo.onclick = () => { if (state.redo()) commit(); };
ui.hint.onclick = () => {
  clearMistakeNotice();
  hint = getHint(puzzle.board, state.committed, getAuto(), puzzle.givens);
  if (!hint) return;
  hints++;
  render();
  ui.tipTitle.focus();
};
function finishHint(apply) {
  if (!hint) return;
  if (apply) state.apply(hint.targets, hint.value);
  hint = null;
  commit();
  if (won) return;
  ui.hint.focus({ preventScroll: true });
  if (prefs.classroom && prefs.onHint) nextTurn();
}
ui.applyHint.onclick = () => finishHint(true);
ui.dismissHint.onclick = () => finishHint(false);
document.addEventListener('keydown', event => {
  if (choosing || worker || game.inert || exhausted() || document.querySelector('dialog[open]') || event.defaultPrevented) return;
  if (event.key === 'Escape') {
    if (hint) finishHint(false);
    else if (revealed) ui.continue.click();
  }
  if (!won && !hint && !revealed && (event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase())) {
    event.preventDefault();
    (event.shiftKey || event.key.toLowerCase() === 'y' ? ui.redo : ui.undo).click();
  }
});

ui.fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notify('Dieser Browser unterstützt hier kein Vollbild.'); }
};
document.addEventListener('fullscreenchange', () => {
  const active = !!document.fullscreenElement;
  ui.fullscreen.ariaLabel = ui.fullscreen.title = active ? 'Vollbild beenden' : 'Vollbild';
  ui.fullscreen.innerHTML = icon(active ? 'shrink' : 'expand');
});
document.addEventListener('studio-turn-open', () => { choosing = true; clock(); });
document.addEventListener('studio-turn-close', () => { choosing = false; clock(); });
ui.numbers.addEventListener('beforetoggle', event => { choosing = event.newState === 'open'; clock(); });
function conceal() {
  if (revealed) {
    revealed = false;
    return render(true);
  }
  clock();
  persist(true);
}
document.addEventListener('visibilitychange', () => document.hidden ? conceal() : clock());
window.addEventListener('pagehide', () => {
  leaving = true;
  conceal();
  clearTimeout(noticeTimeout);
  clearTimeout(turnTimeout);
  game.inert = false;
  clearInterval(interval);
  since = null;
  worker?.terminate();
});
window.addEventListener('pageshow', event => {
  leaving = false;
  if (event.persisted && worker) location.reload();
  else clock();
});
settings();
const preset = new URLSearchParams(location.search).get('vorlage');
let requested;
if (preset) {
  try {
    const item = pawsAdapter.getBuiltin(preset) ?? readStoredPreset(pawsAdapter.gameId, preset, pawsAdapter.validate);
    requested = { ...item.generator.parameters, version: item.generator.id === 'regionen-v1' ? 1 : 2 };
  } catch { notify('Vorlage nicht verfügbar. Das letzte Rätsel bleibt erhalten.'); }
}
if (round && requested && round.level === requested.level && round.seed === requested.seed && round.version === requested.version) requested = null;
let pendingPreset = requested && round?.marks.some(Boolean) ? requested : null;
start(pendingPreset ? round : requested ?? round ?? initial);
