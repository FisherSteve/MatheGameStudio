import { deductionTrace } from './deductions.js';

// Relative Kosten pro Denkschritt, unabhängig von der Anzahl gleichzeitig
// gestrichener Felder. Ein früher Stillstand der lokalen Regeln wiegt extra.
const costs = {
  'single-region': 1, 'single-row': 1, 'single-column': 1,
  lock: 2, contradiction: 3, pair: 5, triple: 7, chain: 9, exact: 12,
};

export function evaluateDifficulty(board, givens = []) {
  const { trace, remaining } = deductionTrace(board, givens);
  const strongest = trace.length ? trace.reduce((a, b) => costs[a] >= costs[b] ? a : b) : null;
  const exactSteps = trace.filter(technique => technique === 'exact').length;
  const score = trace.reduce((sum, technique) => sum + costs[technique], remaining);
  const level = givens.length && trace.every(step => step.startsWith('single-')) ? 'intro'
    : exactSteps || strongest === 'chain' || score > 46 ? 'expert'
    : score > 33 ? 'hard' : score > 20 ? 'medium' : 'easy';
  return { level, score, strongest, trace, remaining, exactSteps };
}
