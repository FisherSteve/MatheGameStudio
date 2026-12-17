// Felder ab 0 in Leserichtung. 0 = leer, 1 = eigenes Kreuz, 2 = Tier, 3 = rotes X.
export const REJECTED = 3;
export const isFixed = value => value === 2 || value === REJECTED;
export const isMark = value => value === 0 || value === 1 || isFixed(value);

function conflictType(board, a, b) {
  const n = board.length;
  const r = Math.floor(a / n), c = a % n;
  const s = Math.floor(b / n), d = b % n;
  if (r === s) return 'row';
  if (c === d) return 'column';
  if (board[r][c] === board[s][d]) return 'region';
  if (Math.abs(r - s) === 1 && Math.abs(c - d) === 1) return 'touch';
  return null;
}

export function conflicts(board, a, b) {
  return conflictType(board, a, b) !== null;
}

// Nur die ursprüngliche Gebietsgröße zählt für die Kennzeichnung.
// Ein letzter freier Platz nach Ausschlüssen ist kein Einzelfeldgebiet.
export function singleCells(board) {
  const labels = board.join('');
  const cells = [];
  for (const label of new Set(labels)) {
    const i = labels.indexOf(label);
    if (i === labels.lastIndexOf(label)) cells.push(i);
  }
  return cells;
}

// Nur für einen ausdrücklichen Setzversuch. Kreuze sind freie Notizen.
export function placementConflict(board, marks, cell, solution) {
  for (let i = 0; i < marks.length; i++) {
    if (marks[i] !== 2 || i === cell) continue;
    const reason = conflictType(board, cell, i);
    if (reason) return reason;
  }
  const n = board.length;
  return solution && solution[Math.floor(cell / n)] !== cell % n ? 'solution' : null;
}

// Automatische Kreuze sind nur eine Ansicht. Nach jeder Korrektur ergeben
// sie sich neu aus den noch gesetzten Tieren, auch bei mehreren Ursachen.
export function autoMarks(board, marks) {
  const animals = [];
  marks.forEach((value, i) => { if (value === 2) animals.push(i); });
  return marks.map((value, i) => value || Number(animals.some(j => conflicts(board, i, j))));
}

const sameMarks = (a, b) => a.every((value, i) => value === b[i]);

function checkCell(i, size) {
  if (!Number.isInteger(i) || i < 0 || i >= size) throw new RangeError('Feld außerhalb des Bretts.');
}

export function withGivens(board, marks = Array(board.length ** 2).fill(0), givens = []) {
  const size = board.length ** 2;
  if (!Array.isArray(marks) || marks.length !== size || ![...marks].every(isMark)) {
    throw new TypeError('Spielstand und Spielfeld passen nicht zusammen.');
  }
  const start = [...marks];
  for (const i of givens) {
    checkCell(i, size);
    start[i] = 2;
  }
  return start;
}

export function createState(board, initialMarks, givens = []) {
  const startingAnimals = new Set(givens);
  // Ein Schnappschuss hat höchstens 100 Felder. Ein Strich bleibt bis zum
  // Loslassen eine Vorschau und kann auch den Wiederholen-Zweig nicht löschen.
  let history = [Object.freeze(withGivens(board, initialMarks, startingAnimals))];
  let cursor = 0;
  let preview = null;
  return {
    board,
    get marks() { return preview ?? history[cursor]; },
    get committed() { return history[cursor]; },
    get hasMoves() { return history[cursor].some((mark, i) => mark && !startingAnimals.has(i)); },
    get canUndo() { return cursor > 0; },
    get canRedo() { return cursor + 1 < history.length; },
    undo() {
      if (!this.canUndo) return false;
      preview = null;
      cursor--;
      return true;
    },
    redo() {
      if (!this.canRedo) return false;
      preview = null;
      cursor++;
      return true;
    },
    discardPreview() {
      const changed = preview !== null;
      preview = null;
      return changed;
    },
    apply(cells, value, temporary = false) {
      if (!isMark(value)) throw new TypeError('Ungültige Markierung.');
      const next = [...history[cursor]];
      for (const i of cells) {
        checkCell(i, next.length);
        if (!isFixed(next[i])) next[i] = value;
      }
      if (sameMarks(next, history[cursor])) return false;
      if (temporary) {
        preview = Object.freeze(next);
      } else {
        preview = null;
        history.length = cursor + 1;
        if (isFixed(value)) {
          // Tiere und rote Kreuze gelten in allen Ständen der Runde.
          // Züge, die nur Notizen auf diesen Feldern ändern, entfallen.
          history = history
            .map(step => Object.freeze(step.map((mark, i) => isFixed(next[i]) ? next[i] : mark)))
            .filter((step, i, steps) => i === 0 || !sameMarks(step, steps[i - 1]));
        } else {
          history.push(Object.freeze(next));
        }
        cursor = history.length - 1;
      }
      return true;
    },
  };
}
