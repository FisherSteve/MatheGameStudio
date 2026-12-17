import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import '../../src/ui/foundation.css';
import '../../src/ui/touch-input.js';
import { createNumberPad } from '../../src/ui/number-pad.js';
import { createCountdown } from '../../src/core/countdown.js';
import { readStoredPreset } from '../../src/presets/storage.js';
import { alleSitzenAdapter as adapter } from './presets.js';
import { LEVELS, makeProblem, createRound } from './engine.js';
import { setupClassList } from './class-list.js';
import './style.css';

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(node => [node.id, node]));
const operators = [...ui.ops.querySelectorAll('button')];
const symbols = { add: '+', sub: '−', mul: '·', div: ':' };
const roster = setupClassList(ui, report, showSetup);
let round, problem, settings;
let revealed = false;
let phase = 'setup';
let lastPass = -Infinity;
const clock = createCountdown({
  onTick(ms) {
    const s = Math.ceil(ms / 1000);
    const digits = n => String(n).padStart(2, '0');
    ui.clock.textContent = digits(Math.floor(s / 60)) + ':' + digits(s % 60);
    ui.clock.classList.toggle('urgent', s <= 10);
  },
  onExpire: () => finish(false),
});

function report(message) {
  ui.error.hidden = !message;
  ui.error.textContent = message;
  if (message) ui.error.scrollIntoView({ block: 'nearest' });
}

function updateOptions() {
  ui.duration.hidden = !ui.timed.checked;
  ui['level-hint'].textContent = LEVELS.find(level => level.id === ui.level.value).hint;
}

function readSettings() {
  let ids = roster.ids;
  if (!roster.loaded) {
    if (!ui.count.value || !ui.count.validity.valid) throw new Error('Wähle 1 bis 200 Mitspielende.');
    ids = Array.from({ length: ui.count.valueAsNumber }, (_, id) => id);
  }
  if (!ids.length) throw new Error('Wähle mindestens eine anwesende Person.');
  const ops = operators.filter(el => el.ariaPressed === 'true').map(el => el.dataset.op);
  if (!ops.length) throw new Error('Wähle mindestens eine Rechenart.');
  let seconds = 0;
  if (ui.timed.checked) {
    if (!ui.minutes.validity.valid || !ui.seconds.validity.valid) {
      throw new Error('Nutze ganze Minuten von 0 bis 99 und Sekunden von 0 bis 59.');
    }
    seconds = Number(ui.minutes.value) * 60 + Number(ui.seconds.value);
    if (!seconds) throw new Error('Gib eine Dauer ein oder schalte das Zeitlimit aus.');
  }
  if (ui.star.checked) roster.checkAward();
  return { ids, ops, level: ui.level.value, seconds, star: ui.star.checked, showCode: ui['show-code'].checked };
}

function show(screen) {
  for (const section of [ui.setup, ui.play, ui.result]) section.hidden = section !== screen;
  ui.pause.hidden = screen !== ui.play;
  ui.rules.hidden = screen === ui.play;
  roster.update();
  window.scrollTo(0, 0);
}

function showSetup() {
  clock.reset();
  if (ui.paused.open) ui.paused.close();
  revealed = false;
  phase = 'setup';
  ui.player.textContent = '';
  ui.answer.value = '';
  round = settings = problem = null;
  show(ui.setup);
  ui.heading.focus({ preventScroll: true });
}

function start() {
  if (phase !== 'setup' && phase !== 'result') return;
  try {
    settings = readSettings();
    round = createRound(settings.ids);
  } catch (error) {
    showSetup();
    report(error.message);
    return;
  }
  report('');
  roster.begin();
  problem = null;
  lastPass = -Infinity;
  ui.total.textContent = round.total;
  ui.progress.max = round.total;
  // Die Sitze zeigen nur die Anzahl, nie die Reihenfolge der Klassenliste.
  ui.chairs.replaceChildren();
  if (round.total <= 40) {
    for (let i = 0; i < round.total; i++) ui.chairs.append(document.createElement('span'));
  }
  ui.clock.textContent = 'Ohne Zeitlimit';
  ui.clock.classList.remove('urgent');
  show(ui.play);
  progress();
  draw(false);
  if (settings.seconds) clock.start(settings.seconds * 1000);
}

function progress() {
  const count = round.total - round.remaining;
  ui.seated.textContent = count;
  ui.progress.value = count;
  for (const [i, seat] of Array.from(ui.chairs.children).entries()) seat.classList.toggle('taken', i < count);
  ui.standing.textContent = round.remaining === 1 ? 'Noch eine Person steht.' : 'Noch ' + round.remaining + ' stehen.';
}

function player(open) {
  revealed = open && roster.loaded;
  ui.player.textContent = revealed ? roster.name(round.current) : 'Nr. ' + (round.current + 1);
  ui.player.classList.toggle('long', ui.player.textContent.length > 22);
  ui.reveal.textContent = revealed ? 'Verbergen' : 'Kürzel zeigen';
  ui.reveal.hidden = !roster.loaded;
}

function draw(keepProblem) {
  phase = 'solve';
  round.draw();
  if (!keepProblem) problem = makeProblem(settings.level, settings.ops, problem);
  player(settings.showCode);
  const { a, b, op } = problem;
  ui.problem.textContent = [a, symbols[op], b].join(' ');
  ui.problem.style.setProperty('--chars', String(ui.problem.textContent.length));
  ui.invalid.textContent = ui.answer.value = ui.outcome.textContent = ui.solution.textContent = '';
  ui.pass.hidden = round.remaining < 2;
  ui.feedback.hidden = true;
  ui.solve.hidden = false;
  ui.answer.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// Der Intervall-Tick kann sich verzögern. pause() prüft den Zeitpunkt der
// Abgabe unmittelbar und löst ggf. bereits vor der Wertung den Ablauf aus.
function inTime() {
  if (phase !== 'solve' || ui.paused.open) return false;
  if (settings.seconds) {
    clock.pause();
    if (phase === 'result') return false;
    clock.resume();
  }
  return true;
}

function submit(event) {
  event.preventDefault();
  if (!inTime()) return;
  const text = ui.answer.value.trim();
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text))) {
    ui.invalid.textContent = 'Gib eine ganze Zahl ab 0 ein.';
    ui.answer.focus();
    ui.answer.select();
    return;
  }
  const correct = round.submit(Number(text), problem.answer);
  progress();
  if (!round.remaining) return finish(true);
  phase = 'feedback';
  ui.player.textContent = correct ? 'Richtig!' : 'Noch nicht ganz';
  ui.player.classList.remove('long');
  ui.reveal.hidden = true;
  revealed = false;
  ui.solve.hidden = true;
  ui.answer.value = '';
  ui.feedback.hidden = false;
  ui.feedback.dataset.correct = String(correct);
  ui.outcome.textContent = correct ? 'Du darfst dich setzen.' : 'Du kommst wieder dran.';
  ui.solution.textContent = ui.problem.textContent + ' = ' + problem.answer;
  ui.next.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function finish(won) {
  if (phase !== 'solve' && phase !== 'feedback') return;
  phase = 'result';
  clock.reset();
  ui.player.textContent = ui.answer.value = '';
  revealed = false;
  const star = won && settings.star;
  if (star) roster.award();
  ui.result.dataset.outcome = won ? 'won' : 'timeout';
  ui.medal.textContent = star ? '★' : won ? '✓' : '◷';
  ui['end-title'].textContent = won ? 'Alle sitzen!' : 'Die Zeit ist um';
  const count = round.total - round.remaining;
  ui.summary.textContent = won
    ? 'Gemeinsam geschafft! ' + (round.total === 1 ? 'Eine Person sitzt.' : count + ' von ' + round.total + ' sitzen.') +
      (settings.seconds ? ' Restzeit ' + ui.clock.textContent : '')
    : count + ' von ' + round.total + ' sitzen. Probiert es noch einmal!';
  ui.award.hidden = !star;
  ui.award.textContent = star ? 'Ein Klassenstern für euch!' : '';
  show(ui.result);
  ui['end-title'].focus({ preventScroll: true });
}

function pause() {
  if (ui.paused.open || (phase !== 'solve' && phase !== 'feedback')) return;
  clock.pause();
  if (phase === 'result') return;
  if (revealed) player(false);
  ui.paused.showModal();
}
function resume() {
  if (!ui.paused.open || document.hidden) return;
  ui.paused.close();
  clock.resume();
  (phase === 'solve' ? ui.answer : ui.next).focus({ preventScroll: true });
}

for (const shape of document.querySelectorAll('.art use')) shape.setAttribute('href', '#chair');
for (const level of LEVELS) ui.level.add(new Option(level.label, level.id));
for (const button of operators) button.onclick = () => {
  button.ariaPressed = button.ariaPressed === 'true' ? 'false' : 'true';
  report('');
};
ui.ops.onkeydown = event => {
  if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
};
for (const [button, step] of [[ui.less, -1], [ui.more, 1]]) {
  button.onclick = () => { ui.count.value = Math.max(1, Math.min(200, (Number(ui.count.value) || 0) + step)); };
}
ui.setup.onchange = event => {
  if (event.target !== ui.file) { updateOptions(); report(''); }
};
ui.pad.append(createNumberPad(ui.answer));
ui.start.onclick = ui.again.onclick = start;
ui.change.onclick = showSetup;
ui.solve.onsubmit = submit;
ui.answer.oninput = () => { ui.invalid.textContent = ''; };
// Auf dem Smartboard kann ein zweiter Tipp an derselben Stelle schon die
// nächste Ansicht treffen. Ziffernfolgen wie 11 bleiben davon unberührt.
let previousTap;
document.addEventListener('click', event => {
  const action = event.target.closest('button');
  if (!event.detail || !action || ![ui.start, ui.again, ui.pass, ui.next, ui.check, ui.change].includes(action)) return;
  const { clientX: x, clientY: y, timeStamp: at } = event;
  if (previousTap && previousTap.action !== action && at - previousTap.at < 400 &&
      Math.hypot(previousTap.x - x, previousTap.y - y) < 20) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  previousTap = { action, x, y, at };
}, true);
ui.next.onclick = () => { if (phase === 'feedback' && !ui.paused.open) draw(false); };
ui.reveal.onclick = () => {
  if (phase === 'solve') {
    player(!revealed);
    ui.answer.focus({ preventScroll: true });
  }
};
ui.pass.onclick = event => {
  if (event.detail > 1 || performance.now() - lastPass < 450 || !inTime() || round.remaining < 2) return;
  lastPass = performance.now();
  round.pass();
  draw(true);
};
ui.pause.onclick = pause;
ui.resume.onclick = resume;
ui.paused.oncancel = event => { event.preventDefault(); resume(); };
ui.quit.onclick = () => { ui.paused.close(); showSetup(); };
ui.rules.onclick = () => ui.help.showModal();
ui.understood.onclick = () => ui.help.close();
ui.back.onclick = event => {
  if (ui.back.inert) {
    event.preventDefault();
    return;
  }
  if ((phase !== 'solve' && phase !== 'feedback') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  clock.pause();
  if (phase === 'result') {
    event.preventDefault();
    return;
  }
  if (!window.confirm('Laufende Runde beenden und zur Studio-Übersicht zurückkehren?')) {
    event.preventDefault();
    if (!document.hidden && !ui.paused.open) clock.resume();
  }
};
ui.fullscreen.hidden = !document.fullscreenEnabled;
ui.fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { ui.fullscreen.hidden = true; }
};
document.addEventListener('fullscreenchange', () => {
  ui.fullscreen.textContent = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild';
  if (!document.fullscreenElement && revealed) player(false);
});
document.addEventListener('keydown', event => {
  if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  if (event.key === 'Escape' && revealed && !ui.paused.open) player(false);
});
window.addEventListener('blur', () => { if (revealed) player(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => {
  ui.paused.close();
  ui.help.close();
  roster.clear();
  showSetup();
});

const requested = new URLSearchParams(location.search).get('vorlage');
show(ui.setup);
if (requested) {
  try {
    const preset = adapter.getBuiltin(requested) ?? readStoredPreset(adapter.gameId, requested, adapter.validate);
    const { level, ops } = preset.generator.parameters;
    const { seconds } = preset.configuration;
    ui.level.value = level;
    for (const button of operators) button.ariaPressed = String(ops.includes(button.dataset.op));
    ui.timed.checked = seconds > 0;
    if (seconds) {
      ui.minutes.value = Math.floor(seconds / 60);
      ui.seconds.value = seconds % 60;
    }
  } catch {
    report('Die Spielvorlage ist nicht verfügbar. Prüfe die Einstellungen vor dem Start.');
  }
}
updateOptions();
