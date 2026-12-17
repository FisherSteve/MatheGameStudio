import { commonGrid, createTable, makeBoard, measure } from './model.js';

export function evaluate(task, board) {
  const target = task.kind === 'complete' ? { numerator: 1, denominator: 1 } : task;
  const { left, right } = commonGrid(measure(board).value, target);
  if (left < right) return 'less';
  if (left > right) return 'more';
  if (task.kind !== 'value' && board.pieces.some(p => p.denominator !== task.division)) return 'form';
  return 'correct';
}

function question(task) {
  const given = task.kind === 'complete';
  // Bei Formaufträgen zum Umteilen mit der ursprünglichen Teilung beginnen.
  const initialDivision = task.kind === 'form' ? task.denominator : task.division;
  const board = makeBoard(initialDivision, given ? task.numerator : 0, given);
  return { task, table: createTable(board), feedback: null, hints: 0, attempts: 0 };
}

export function startRound(tasks) {
  return { tasks, results: [], current: question(tasks[0]) };
}

export function play(round, action, arg) {
  const q = round.current;
  if (!q) return;
  if (q.feedback === 'correct') {
    if (action !== 'next') return;
    round.results.push({ task: q.task, attempts: q.attempts, hints: q.hints });
    const next = round.tasks[round.results.length];
    round.current = next ? question(next) : null;
    return;
  }
  if (action === 'check') {
    if (q.feedback) return;
    q.feedback = evaluate(q.task, q.table.board);
    q.attempts++;
  } else if (action === 'hint') {
    q.hints = Math.min(3, q.hints + 1);
  } else if (['add', 'remove', 'clear', 'divide', 'undo', 'redo'].includes(action)) {
    if (q.task.kind === 'complete' && action === 'divide') return;
    if (q.table.act(action, arg)) q.feedback = null;
  }
}

export function summarize(results) {
  const first = results.filter(r => r.attempts === 1).length;
  const helped = results.filter(r => r.hints > 0).length;
  const count = results.length;
  const retry = results.filter(r => r.attempts > 1 || r.hints > 0).map(r => r.task);
  const stars = count === 0 ? 0 : 1 + Number(first * 5 >= count * 4) + Number(!retry.length);
  return { first, corrected: count - first, helped, retry, stars };
}
