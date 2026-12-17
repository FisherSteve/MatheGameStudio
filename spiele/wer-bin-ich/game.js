import { shuffle } from '../../src/core/choice-order.js';
import { geometryProperties } from './geometry.js';
import { validateSettings, werBinIchAdapter } from './presets.js';

const colorQuestion = {
  id: 'farbe-blau',
  label: 'Ist meine Kartenfigur blau?',
  property: 'colorBlue',
};
const rotationQuestion = {
  id: 'drehung',
  label: 'Wurde meine Kartenfigur um 30° gedreht?',
  property: 'rotated',
};

function expandCards(cards, settings) {
  const colors = settings.color ? ['blue', 'orange'] : [null];
  const angles = settings.rotation ? [0, 30] : [0];
  return cards.flatMap(base => {
    const points = base.points.map(point => point.slice());
    const geometry = geometryProperties(points);
    return colors.flatMap(color => angles.map(angle => {
      const colorSuffix = color ? '-' + color : '';
      const angleSuffix = settings.rotation ? (angle ? '-gedreht' : '-gerade') : '';
      return {
        ...base,
        id: base.id + colorSuffix + angleSuffix,
        baseId: base.id,
        points,
        color,
        angle,
        properties: { ...geometry, colorBlue: color === 'blue', rotated: angle > 0 },
      };
    }));
  });
}

function chooseTargets(cards, rounds, random) {
  const ids = cards.map(card => card.id);
  const targets = [];
  while (targets.length < rounds) {
    const batch = shuffle(ids, random);
    if (batch[0] === targets.at(-1)) batch.push(batch.shift());
    targets.push(...batch);
  }
  return targets.slice(0, rounds);
}

function createRound(match) {
  return {
    targetId: match.targets[match.roundNumber - 1],
    candidateIds: match.cards.map(card => card.id),
    history: [],
    resolution: null,
  };
}

export function createMatch(preset, settings = preset?.configuration, random = Math.random) {
  werBinIchAdapter.validate(preset);
  validateSettings(settings);
  const cards = expandCards(preset.content.cards, settings);
  const questions = preset.content.questions.map(question => ({ ...question }));
  if (settings.color) questions.push({ ...colorQuestion });
  if (settings.rotation) questions.push({ ...rotationQuestion });
  const match = {
    settings: { ...settings },
    cards,
    questions,
    targets: chooseTargets(cards, settings.rounds, random),
    roundNumber: 1,
    correctGuesses: 0,
    finished: false,
  };
  match.round = createRound(match);
  return match;
}

function requireOpenRound(match) {
  if (match.finished || match.round.resolution) {
    throw new Error('Diese Runde wurde bereits aufgelöst.');
  }
}

export function askQuestion(match, id) {
  requireOpenRound(match);
  const question = match.questions.find(question => question.id === id);
  if (!question) throw new Error('Diese Frage ist für die Runde nicht verfügbar.');
  if (match.round.history.some(entry => entry.questionId === id)) {
    throw new Error('Diese Frage wurde bereits gestellt.');
  }

  const target = match.cards.find(card => card.id === match.round.targetId);
  const answer = target.properties[question.property];
  const previous = match.round.candidateIds;
  const remaining = previous.filter(cardId =>
    match.cards.find(card => card.id === cardId).properties[question.property] === answer);
  const entry = { questionId: id, answer, before: previous.length, after: remaining.length };
  match.round.candidateIds = remaining;
  match.round.history.push(entry);
  return entry;
}

export function getHint(match) {
  if (match.finished || match.round.resolution || !match.settings.hints) return null;
  const candidates = match.cards.filter(card => match.round.candidateIds.includes(card.id));
  const asked = new Set(match.round.history.map(entry => entry.questionId));
  let best = null;
  let bestImbalance = candidates.length;
  for (const question of match.questions) {
    if (asked.has(question.id)) continue;
    const yes = candidates.filter(card => card.properties[question.property]).length;
    const imbalance = Math.abs(candidates.length - 2 * yes);
    if (imbalance < bestImbalance) {
      best = question;
      bestImbalance = imbalance;
    }
  }
  return best;
}

export function resolveRound(match, reason, guessId) {
  requireOpenRound(match);
  if (!['guess', 'reveal', 'timeout'].includes(reason)) throw new Error('Unbekannte Auflösung.');
  if (reason === 'guess' && !match.round.candidateIds.includes(guessId)) {
    throw new Error('Wähle für deine Vermutung eine verbleibende Karte aus.');
  }
  const targetId = match.round.targetId;
  const correct = reason === 'guess' ? targetId === guessId : null;
  const resolution = { targetId, reason, guessId: reason === 'guess' ? guessId : null, correct };
  match.round.resolution = resolution;
  if (correct) match.correctGuesses++;
  return resolution;
}

export function nextRound(match) {
  if (match.finished) return false;
  if (!match.round.resolution) throw new Error('Löse die aktuelle Runde zuerst auf.');
  if (match.roundNumber === match.settings.rounds) {
    match.finished = true;
    return false;
  }
  match.roundNumber++;
  match.round = createRound(match);
  return true;
}
