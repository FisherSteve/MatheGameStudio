import { prepare, shuffle } from '../../src/core/choice-order.js';
import { finalOutcome, score } from './engine.js';

export const roundCount = 6;
export const questionsPerRound = 3;

export function newGame(data) {
  const orders = prepare(data.categories.flatMap(category => category.questions));
  const bank = data.categories.map(category => ({
    title: category.title,
    questions: category.questions.map(question => {
      const order = orders.get(question.id);
      return {
        ...question,
        options: order.map(index => question.response.options[index]),
        correct: order.indexOf(question.response.correct[0]),
      };
    }),
  }));
  return {
    view: 'setup', bank, usedCategories: [], offers: [], category: null,
    teamName: data.teams[0], olympName: data.teams[1],
    round: 0, qIndex: 0, teamScore: 0, olympScore: 0,
    roundTeamStart: 0, roundOlympStart: 0, phase: '', olympAnswer: null, teamAnswer: null, final: null,
  };
}

export function offerCategories(state) {
  state.view = 'category';
  state.qIndex = 0;
  state.category = null;
  const available = state.bank.map((_, index) => index).filter(index => !state.usedCategories.includes(index));
  state.offers = shuffle(available).slice(0, 3);
}

function beginQuestion(state) {
  state.view = 'question';
  state.phase = 'olymp';
  state.olympAnswer = null;
  state.teamAnswer = null;
}

export function chooseCategory(state, index) {
  if (state.view !== 'category' || !state.offers.includes(index)) return false;
  state.category = index;
  state.usedCategories.push(index);
  state.roundTeamStart = state.teamScore;
  state.roundOlympStart = state.olympScore;
  beginQuestion(state);
  return true;
}

export function currentQuestion(state) {
  return state.bank[state.category].questions[state.qIndex];
}

export function gradeTeamAnswer(state) {
  if (state.view !== 'question' || state.phase !== 'team' || state.teamAnswer === null) return null;
  const { correct } = currentQuestion(state);
  state.phase = 'reveal';
  const teamPoints = score(correct, state.teamAnswer);
  state.teamScore += teamPoints;
  state.olympScore += score(correct, state.olympAnswer);
  return teamPoints === 1;
}

export function advanceQuestion(state) {
  if (state.view !== 'question' || state.phase !== 'reveal') return false;
  if (state.qIndex + 1 < questionsPerRound) {
    state.qIndex++;
    beginQuestion(state);
  } else {
    state.view = 'roundEnd';
  }
  return true;
}

export function prepareFinal(state, questions) {
  const first = state.teamScore <= state.olympScore ? 'team' : 'olymp';
  state.final = {
    first, order: first === 'team' ? ['team', 'olymp'] : ['olymp', 'team'],
    turnIndex: 0, qIndex: 0, correct: { team: 0, olymp: 0 },
    questions: { team: state.teamScore, olymp: state.olympScore },
    bank: shuffle(questions), bankPos: 0, question: null, stage: 'intro', time: 0,
  };
  state.view = 'finalIntro';
}

export function activeSide(state) {
  return state.final.order[state.final.turnIndex];
}

export function finishGame(state, winner) {
  state.winner = winner;
  state.view = 'winner';
}

function finishSide(state) {
  const final = state.final;
  if (final.turnIndex === 0) {
    final.turnIndex = 1;
    final.qIndex = 0;
    final.stage = 'ready';
    final.question = null;
    if (final.questions[activeSide(state)] > 0) return;
  }
  const { team, olymp } = final.correct;
  if (team === olymp) {
    state.view = 'tiebreak';
    state.tieQuestion = final.bank[final.bankPos++];
    state.tieRevealed = false;
  } else {
    finishGame(state, team > olymp ? 'team' : 'olymp');
  }
}

export function beginFinal(state) {
  state.view = 'finalGame';
  state.final.stage = 'ready';
  if (state.final.questions[activeSide(state)] === 0) finishSide(state);
}

export function drawFinalQuestion(state, seconds) {
  if (state.view !== 'finalGame' || state.final.stage !== 'ready') return false;
  const final = state.final;
  final.question = final.bank[final.bankPos++];
  final.stage = 'asking';
  final.time = seconds;
  return true;
}

export function gradeFinalAnswer(state, correct) {
  const final = state.final;
  if (state.view !== 'finalGame' || final.stage !== 'judging') return false;
  const side = activeSide(state);
  if (correct) final.correct[side]++;
  final.qIndex++;

  if (final.turnIndex === 1) {
    const [first, second] = final.order;
    const remaining = final.questions[second] - final.qIndex;
    const outcome = finalOutcome(final.correct[first], final.correct[second], remaining);
    if (outcome === 'first' || outcome === 'second') {
      finishGame(state, outcome === 'first' ? first : second);
      return true;
    }
  }

  if (final.qIndex === final.questions[side]) finishSide(state);
  else {
    final.stage = 'ready';
    final.question = null;
  }
  return true;
}
