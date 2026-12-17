import { reduceFraction } from '../../src/math/rational.js';

export const MAX_DIVISION = 12;
const MAX_GRID = 60;
const MAX_WHOLES = 3;

function checkDivision(division) {
  if (!Number.isInteger(division) || division < 1 || division > MAX_DIVISION) {
    throw new RangeError('Wähle für das Material 1 bis 12 Teile.');
  }
}

// a · (b / ggT(a, b)). Alle Faktoren sind auf höchstens 60 begrenzt.
function lcm(a, b) {
  return a * reduceFraction(b, a).numerator;
}

export function commonGrid(a, b) {
  const denominator = lcm(a.denominator, b.denominator);
  return {
    left: a.numerator * (denominator / a.denominator),
    right: b.numerator * (denominator / b.denominator),
    denominator,
  };
}

// Leere Flächen folgen der Materialteilung. Schon gelegte Stücke bleiben davon unabhängig.
export function measure({ pieces, division }) {
  const denominator = pieces.length ? pieces.reduce((n, p) => lcm(n, p.denominator), 1) : division;
  const numerator = pieces.reduce((n, p) => n + denominator / p.denominator, 0);
  return {
    numerator, denominator,
    value: reduceFraction(numerator, denominator),
    wholes: Math.max(1, Math.ceil(numerator / denominator)),
    mixed: pieces.some(p => p.denominator !== denominator),
  };
}

// Ein Teil kann über die Grenze eines Ganzen reichen. Beide sichtbaren Abschnitte
// behalten dieselbe ID und werden stets gemeinsam zurückgelegt.
export function layout(board) {
  const { denominator, wholes } = measure(board);
  const rows = Array.from({ length: wholes }, () => []);
  let offset = 0;
  for (const piece of board.pieces) {
    const start = offset % denominator;
    const size = denominator / piece.denominator;
    const end = start + size;
    const split = end > denominator;
    rows[piece.whole].push({ piece, start, end: Math.min(end, denominator), split, first: true });
    if (split) {
      rows[piece.whole + 1].push({ piece, start: 0, end: end - denominator, split, first: false });
    }
    offset += size;
  }
  return rows;
}

function pack(board, pieces) {
  const { denominator, numerator } = measure({ pieces, division: board.division });
  if (denominator > MAX_GRID) {
    throw new RangeError('Dafür bräuchtest du ' + denominator + ' Teile pro Ganzem. Höchstens 60 sind möglich. Wähle eine andere Teilung oder lege ein Stück zurück.');
  }
  if (numerator > MAX_WHOLES * denominator) {
    throw new RangeError('Auf die Legefläche passen höchstens drei Ganze. Lege erst ein Stück zurück.');
  }
  let offset = 0;
  const placed = pieces.map(piece => {
    const whole = Math.floor(offset / denominator);
    offset += denominator / piece.denominator;
    return piece.whole === whole ? piece : { ...piece, whole };
  });
  return { ...board, pieces: placed };
}

function equalParts(board, count, denominator, given = false) {
  if (denominator > MAX_GRID) throw new RangeError('Diese Teilung braucht mehr als 60 Teile pro Ganzem.');
  const pieces = Array.from({ length: count }, (_, i) => ({
    id: board.nextId + i, denominator, given, whole: Math.floor(i / denominator),
  }));
  return {
    division: denominator <= MAX_DIVISION ? denominator : board.division,
    pieces, nextId: board.nextId + count,
  };
}

export function makeBoard(division, count = 0, given = false) {
  checkDivision(division);
  if (!Number.isInteger(count) || count < 0 || count > MAX_WHOLES * division) {
    throw new RangeError('Die Stückzahl muss zwischen null und drei Ganzen liegen.');
  }
  return equalParts({ nextId: 1 }, count, division, given);
}

export function move(board, action, arg) {
  const { pieces, nextId, division } = board;
  switch (action) {
    case 'divide':
      checkDivision(arg);
      return arg === division ? board : { ...board, division: arg };
    case 'add':
      return pack({ ...board, nextId: nextId + 1 }, [...pieces, { id: nextId, denominator: division, given: false }]);
    case 'remove': {
      const id = arg ?? pieces.at(-1)?.id;
      const kept = pieces.filter(p => p.given || p.id !== id);
      return kept.length === pieces.length ? board : pack(board, kept);
    }
    case 'clear': {
      const kept = pieces.filter(p => p.given);
      return kept.length === pieces.length ? board : pack(board, kept);
    }
    case 'align':
    case 'reduce':
    case 'expand': {
      if (!pieces.length || pieces.some(p => p.given)) return board;
      const { numerator, denominator, mixed, value } = measure(board);
      if (action === 'reduce') {
        if (!mixed && denominator === value.denominator) return board;
        return equalParts(board, value.numerator, value.denominator);
      }
      if (action === 'align') return mixed ? equalParts(board, numerator, denominator) : board;
      if (arg !== 2 && arg !== 3) throw new RangeError('Erweitern ist mit 2 oder 3 möglich.');
      return equalParts(board, numerator * arg, denominator * arg);
    }
    default:
      throw new Error('Unbekannte Aktion auf der Legefläche.');
  }
}

export function createTable(initial) {
  let board = initial;
  const past = [];
  const future = [];
  return {
    get board() { return board; },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    act(action, arg) {
      if (action === 'undo' || action === 'redo') {
        const [from, to] = action === 'undo' ? [past, future] : [future, past];
        if (!from.length) return false;
        to.push(board);
        board = from.pop();
      } else {
        const next = move(board, action, arg);
        if (next === board) return false;
        past.push(board);
        future.length = 0;
        board = next;
      }
      return true;
    },
  };
}
