import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import '../../src/ui/foundation.css';
import '../../src/ui/touch-input.js';
import '../../src/ui/turn-picker.js';
import './style.css';
import { createCountdown } from '../../src/core/countdown.js';
import { readStoredPreset } from '../../src/presets/storage.js';
import {
  askQuestion, checkEliminations, createMatch, getHint, nextRound, resolveRound, toggleElimination,
} from './game.js';
import { werBinIchAdapter } from './presets.js';

const ui = Object.fromEntries([...document.querySelectorAll('[id^="wbi-"]')]
  .map(node => [node.id.slice(4), node]));
const builtinId = 'vierecke';
const topics = new Map(werBinIchAdapter.listBuiltins().map(({ id }) => [id, werBinIchAdapter.getBuiltin(id)]));
const namespace = 'http://www.w3.org/2000/svg';
const colorNames = { blue: 'Blau', orange: 'Orange' };
const outcomes = {
  reveal: 'Die Runde wurde aufgelöst.',
  timeout: 'Die Zeit ist abgelaufen.',
};
const cardButtons = new Map();
const questionButtons = new Map();
let match = null;
let selection = null;

const clock = createCountdown({
  onTick(remaining) {
    const seconds = Math.ceil(remaining / 1000);
    ui.clock.textContent = `${seconds} s`;
    ui.clock.classList.toggle('ui-timer--urgent', seconds <= 5);
  },
  onExpire() {
    if (match && !match.round.resolution) settle('timeout');
  },
});

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function figure(card) {
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 100 76');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('wbi-svg');
  const polygon = document.createElementNS(namespace, 'polygon');
  polygon.classList.add('wbi-shape');
  const xs = card.points.map(([x]) => x);
  const ys = card.points.map(([, y]) => y);
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
  const scale = 32 / Math.max(...card.points.map(([x, y]) => Math.hypot(x - midX, y - midY)));
  const points = card.points.map(([x, y]) => `${50 + (x - midX) * scale},${38 - (y - midY) * scale}`);
  polygon.setAttribute('points', points.join(' '));
  if (card.angle) polygon.setAttribute('transform', `rotate(${card.angle} 50 38)`);
  if (card.color) polygon.dataset.color = card.color;
  svg.append(polygon);
  return svg;
}

function setupError(message = '') {
  ui['setup-error'].textContent = message;
  ui['setup-error'].hidden = !message;
}

function updateSetupPreview() {
  const { content } = topics.get(ui.preset.value);
  const count = content.cards.length * (ui.color.checked ? 2 : 1) * (ui.rotation.checked ? 2 : 1);
  ui['deck-size'].textContent = `${count} mögliche Karten`;
  ui.preview.replaceChildren(...content.cards.slice(0, 3).map((card, index) => figure({
    ...card,
    color: ui.color.checked ? (index === 0 ? 'blue' : 'orange') : null,
    angle: ui.rotation.checked && index !== 0 ? 30 : 0,
  })));
}

function updateRules() {
  ui['manual-rule'].hidden = ui.auto.checked;
  ui['check-rule'].hidden = ui.auto.checked;
  ui['auto-rule'].hidden = !ui.auto.checked;
}

function setTopic(id) {
  const preset = topics.get(id);
  ui.preset.value = id;
  ui.rounds.value = preset.configuration.rounds;
  ui.timer.value = preset.configuration.timerSeconds;
  ui.hints.checked = preset.configuration.hints;
  ui.color.checked = preset.configuration.color;
  ui.rotation.checked = preset.configuration.rotation;
  ui.auto.checked = preset.configuration.autoEliminate ?? false;
  updateRules();
  ui['geometry-note'].hidden = !preset.content.cards.some(card => card.points.length === 4);
  updateSetupPreview();
}

function configureTopics() {
  let initialId = builtinId;
  let notice = '';
  if (location.protocol !== 'file:') {
    const requested = new URLSearchParams(location.search).get('vorlage');
    if (requested) {
      try {
        if (!topics.has(requested)) {
          topics.set(requested, readStoredPreset(werBinIchAdapter.gameId, requested, werBinIchAdapter.validate));
        }
        initialId = requested;
      } catch {
        notice = 'Die verlinkte Vorlage konnte nicht geladen werden. „Vierecke“ ist ausgewählt.';
      }
    }
  }
  for (const [id, { title }] of topics) ui.preset.add(new Option(title, id));
  setTopic(initialId);
  setupError(notice);
}

function settings() {
  return {
    rounds: ui.rounds.valueAsNumber,
    timerSeconds: Number(ui.timer.value),
    hints: ui.hints.checked,
    color: ui.color.checked,
    rotation: ui.rotation.checked,
    autoEliminate: ui.auto.checked,
  };
}

function cardDetails(card) {
  return [
    colorNames[card.color],
    match.settings.rotation ? (card.angle ? 'Um 30° gedreht' : 'Normallage') : null,
  ].filter(Boolean);
}

function buildBoard() {
  cardButtons.clear();
  for (const card of match.cards) {
    const button = node('button', '', 'wbi-card');
    button.type = 'button';
    button.dataset.card = card.id;
    button.append(figure(card), node('strong', card.label));
    const details = cardDetails(card);
    if (details.length) button.append(node('small', details.join(' · ')));
    cardButtons.set(card.id, button);
  }
  ui.board.replaceChildren(...cardButtons.values());
  questionButtons.clear();
  for (const question of match.questions) {
    const button = node('button', question.label, 'ui-button ui-button--secondary');
    button.type = 'button';
    button.dataset.question = question.id;
    questionButtons.set(question.id, button);
  }
  ui.questions.replaceChildren(...questionButtons.values());
}

function renderCards() {
  const { candidateIds, history, pending, resolution } = match.round;
  const remaining = new Set(candidateIds);
  const canGuess = !pending && !resolution && (match.settings.autoEliminate || history.length > 0);
  if (!remaining.has(selection)) selection = null;
  ui.candidates.textContent = pending ? 'Karten streichen' : 'Kandidaten';
  ui.count.textContent = pending ? `${pending.markedIds.size} markiert` : `${remaining.size} von ${match.cards.length} Karten`;
  for (const card of match.cards) {
    const { id } = card;
    const button = cardButtons.get(id);
    const eliminated = !remaining.has(id);
    const marked = pending?.markedIds.has(id);
    button.dataset.state = eliminated ? 'eliminated' : marked ? 'marked' : 'remaining';
    button.disabled = eliminated || (!pending && !canGuess);
    button.setAttribute('aria-pressed', String(pending ? marked : id === selection));
    const label = [card.label, ...cardDetails(card)];
    if (eliminated) label.push('ausgeschlossen');
    else if (pending) label.push('streichen');
    else if (canGuess) label.push('als Vermutung auswählen');
    button.setAttribute('aria-label', label.join(', '));
  }
  ui.check.hidden = !pending;
  ui.guess.hidden = Boolean(pending);
  ui.guess.disabled = !canGuess || !selection;
  ui['check-error'].hidden = true;
}

function renderRound() {
  const { round, settings } = match;
  const { history, pending, resolution } = round;
  const asked = new Set(history.map(entry => entry.questionId));
  const solved = !settings.autoEliminate && round.candidateIds.length === 1;
  ui.round.textContent = `Runde ${match.roundNumber} von ${settings.rounds}`;
  renderCards();
  for (const [id, button] of questionButtons) {
    button.disabled = Boolean(resolution || pending) || solved || asked.has(id);
    button.setAttribute('aria-current', String(pending?.questionId === id));
  }
  ui.controls.hidden = Boolean(resolution);
  ui.task.hidden = Boolean(resolution);
  ui['to-questions'].hidden = Boolean(pending) || solved;
  ui.hint.hidden = !settings.hints || Boolean(resolution);
  ui.hint.disabled = !settings.hints || !getHint(match);
  ui.solution.hidden = !resolution;
  ui.clock.hidden = settings.timerSeconds === 0;
  ui.history.replaceChildren(...history.map(entry => {
    const question = match.questions.find(question => question.id === entry.questionId);
    const answer = entry.answer ? 'Ja' : 'Nein';
    const row = node('li');
    row.append(node('strong', answer), ` · ${question.label}`);
    if (entry.after !== undefined) {
      const report = entry.before - entry.after;
      row.append(node('small', report === 1 ? '1 Karte ausgeschlossen' : `${report} Karten ausgeschlossen`));
    }
    return row;
  }));
  ui['history-section'].hidden = history.length === 0;
}

function beginRound() {
  selection = null;
  ui['hint-text'].hidden = true;
  ui.answer.textContent = match.settings.autoEliminate
    ? 'Wähle eine Frage oder gib eine Vermutung ab.'
    : 'Stelle dem Computer eine Ja-Nein-Frage.';
  renderRound();
  if (match.settings.timerSeconds) clock.start(match.settings.timerSeconds * 1000);
  ui.round.focus();
}

function focusAnswer() {
  ui.answer.focus();
  if (matchMedia('(max-width: 54rem)').matches) ui.candidates.scrollIntoView();
}

function start() {
  const preset = topics.get(ui.preset.value);
  try {
    match = createMatch(preset, settings());
  } catch (problem) {
    setupError(problem.message);
    return;
  }
  setupError();
  ui.setup.hidden = true;
  ui.finish.hidden = true;
  ui.play.hidden = false;
  buildBoard();
  beginRound();
}

const geometricNames = {
  square: 'Quadrat',
  rectangle: 'Rechteck',
  rhombus: 'Raute',
  parallelogram: 'Parallelogramm',
  trapezoid: 'Trapez',
  kite: 'Drachenviereck',
};

function settle(reason) {
  const resolution = resolveRound(match, reason, reason === 'guess' ? selection : undefined);
  clock.reset();
  renderRound();
  const card = match.cards.find(({ id }) => id === resolution.targetId);
  ui.result.textContent = reason === 'guess'
    ? (resolution.correct ? 'Richtig geraten.' : 'Die Vermutung war falsch.')
    : outcomes[reason];
  ui['solution-name'].textContent = [card.label, ...cardDetails(card)].join(' · ');
  ui['solution-figure'].replaceChildren(figure(card));
  const classes = Object.entries(geometricNames).filter(([property]) => card.properties[property])
    .map(([, name]) => node('li', name));
  ui['solution-properties'].replaceChildren(...classes);
  ui.next.textContent = match.roundNumber === match.settings.rounds ? 'Ergebnis anzeigen' : 'Nächste Runde';
  ui['hint-text'].hidden = true;
  ui['solution-heading'].focus();
}

function reset() {
  clock.reset();
  match = null;
  selection = null;
  cardButtons.clear();
  questionButtons.clear();
  ui.board.replaceChildren();
  ui.questions.replaceChildren();
  ui.play.hidden = true;
  ui.finish.hidden = true;
  ui.setup.hidden = false;
  ui['setup-heading'].focus();
}

ui.form.addEventListener('submit', event => { event.preventDefault(); start(); });
ui.preset.addEventListener('change', () => { setupError(); setTopic(ui.preset.value); });
ui.color.addEventListener('change', updateSetupPreview);
ui.rotation.addEventListener('change', updateSetupPreview);
ui.auto.addEventListener('change', updateRules);
ui['to-questions'].addEventListener('click', () => {
  ui['question-heading'].focus();
  ui['question-heading'].scrollIntoView();
});
ui.reset.addEventListener('click', reset);
ui['finish-back'].addEventListener('click', reset);
ui.replay.addEventListener('click', start);
ui.guess.addEventListener('click', () => settle('guess'));
ui.reveal.addEventListener('click', () => settle('reveal'));

ui.board.addEventListener('click', event => {
  const button = event.target.closest('button[data-card]');
  if (!button || button.disabled) return;
  const id = button.dataset.card;
  if (match.round.pending) toggleElimination(match, id);
  else selection = id === selection ? null : id;
  renderCards();
});

ui.questions.addEventListener('click', event => {
  const button = event.target.closest('button[data-question]');
  if (!button || button.disabled) return;
  const entry = askQuestion(match, button.dataset.question);
  const answer = entry.answer ? 'Ja' : 'Nein';
  if (match.round.pending) {
    selection = null;
    ui.answer.replaceChildren(
      node('span', button.textContent, 'wbi-asked'),
      node('strong', answer, 'wbi-reply'),
      node('span', 'Streiche alle Karten, die nicht passen. Erneutes Tippen holt eine Karte zurück.', 'wbi-action'),
    );
  } else {
    ui.answer.textContent = `${answer}. ${entry.after} ${entry.after === 1 ? 'Karte passt' : 'Karten passen'} noch.`;
  }
  ui['hint-text'].hidden = true;
  renderRound();
  focusAnswer();
});

ui.check.addEventListener('click', () => {
  if (!match?.round.pending) return;
  const result = checkEliminations(match);
  if (result !== 'correct') {
    const error = ui['check-error'];
    error.textContent = result === 'extra'
      ? 'Du hast eine passende Karte gestrichen. Tippe sie erneut an.'
      : 'Mindestens eine offene Karte passt nicht zur Antwort. Welche musst du noch streichen?';
    error.hidden = false;
    error.focus({ preventScroll: true });
    error.scrollIntoView({ block: 'nearest' });
    return;
  }
  ui.answer.textContent = match.round.candidateIds.length === 1
    ? 'Richtig! Wähle die letzte Karte und bestätige deine Vermutung.'
    : 'Richtig! Stelle die nächste Frage oder wähle eine Karte für deine Vermutung.';
  renderRound();
  focusAnswer();
});

ui.hint.addEventListener('click', () => {
  const hint = getHint(match);
  if (!hint) return;
  ui['hint-text'].textContent = `Eine passende Frage ist „${hint.label}“`;
  ui['hint-text'].hidden = false;
});

ui.next.addEventListener('click', () => {
  if (nextRound(match)) {
    beginRound();
  } else {
    ui.play.hidden = true;
    ui.finish.hidden = false;
    const { correctGuesses, settings } = match;
    ui.summary.textContent = `${correctGuesses} von ${settings.rounds} ${settings.rounds === 1 ? 'Runde' : 'Runden'} richtig geraten.`;
    ui['finish-heading'].focus();
  }
});

// Die Pause endet erst, wenn der Tab sichtbar und die Ziehung geschlossen ist.
let picking = false;
function syncClock() {
  if (document.hidden || picking) clock.pause();
  else clock.resume();
}
ui.back.addEventListener('click', event => {
  if (ui.play.hidden || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  clock.pause();
  if (!window.confirm('Laufende Partie beenden und zur Studio-Übersicht zurückkehren?')) {
    event.preventDefault();
    syncClock();
  }
});
document.addEventListener('studio-turn-open', () => {
  picking = true;
  syncClock();
});
document.addEventListener('studio-turn-close', () => {
  picking = false;
  syncClock();
});
document.addEventListener('visibilitychange', syncClock);
window.addEventListener('pagehide', event => event.persisted ? clock.pause() : clock.dispose());
window.addEventListener('pageshow', event => {
  if (event.persisted) syncClock();
});

configureTopics();
