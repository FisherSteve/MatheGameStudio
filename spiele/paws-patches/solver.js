// Zeilen, Spalten und Felder (Zeile * n + Spalte) beginnen intern bei 0.
function partition(board) {
  const n = board?.length;
  if (!Array.isArray(board) || n < 1 || n > 10 ||
      !Array.from(board).every(row => typeof row === 'string' && row.length === n)) {
    throw new RangeError('Erwartet wird ein quadratisches Brett mit 1 bis 10 Zeilen.');
  }
  const cells = board.join('');
  if (new Set(cells).size !== n) throw new RangeError('Die Anzahl der Gebiete muss der Zeilenzahl entsprechen.');
  return cells;
}

// Die Gebietsregel selbst gilt auch für nicht zusammenhängende Partitionen.
export function connected(board) {
  const cells = partition(board);
  const n = board.length;
  const visited = new Set();
  const labels = new Set();
  for (let start = 0; start < cells.length; start++) {
    if (visited.has(start)) continue;
    const label = cells[start];
    if (labels.has(label)) return false;
    labels.add(label);
    const todo = [start];
    while (todo.length) {
      const i = todo.pop();
      if (visited.has(i) || cells[i] !== label) continue;
      visited.add(i);
      if (i % n > 0) todo.push(i - 1);
      if (i % n < n - 1) todo.push(i + 1);
      if (i >= n) todo.push(i - n);
      if (i < n * (n - 1)) todo.push(i + n);
    }
  }
  return true;
}

// Rekursion (6) der Arbeit. cap = 1 für Existenz, 2 für Eindeutigkeit,
// Infinity für die vollständige Zählung. Der erste Treffer ist ein Zeuge.
export function solve(board, { cap = 2, fixed = [], blocked = [] } = {}) {
  const cells = partition(board);
  const n = board.length;
  if (cap !== Infinity && (!Number.isInteger(cap) || cap < 1)) throw new RangeError('Ungültige Zählgrenze.');
  for (const i of [...fixed, ...blocked]) {
    if (!Number.isInteger(i) || i < 0 || i >= cells.length) throw new RangeError('Feld außerhalb des Bretts.');
  }

  const full = (1 << n) - 1;
  const allowed = Array(n).fill(full);
  for (const i of blocked) allowed[Math.floor(i / n)] &= ~(1 << (i % n));
  // Vorgaben vorab auf frühere Zeilen übertragen. Das verkleinert die Suche
  // insbesondere beim Test von Grenzänderungen in den unteren Zeilen.
  for (const i of fixed) {
    const row = Math.floor(i / n);
    const bit = 1 << (i % n);
    allowed[row] &= bit;
    for (let r = 0; r < n; r++) {
      if (r === row) continue;
      allowed[r] &= ~bit;
      if (Math.abs(r - row) === 1) allowed[r] &= ~((bit << 1) | (bit >> 1));
      for (let c = 0; c < n; c++) {
        if (board[r][c] === cells[i]) allowed[r] &= ~(1 << c);
      }
    }
  }

  // Welche Gebiete können ab Zeile r überhaupt noch erreicht werden?
  const labelBits = new Map();
  const colors = new Uint16Array(cells.length);
  const suffix = new Uint16Array(n + 1);
  for (let r = n - 1; r >= 0; r--) {
    suffix[r] = suffix[r + 1];
    for (let c = 0; c < n; c++) {
      const label = board[r][c];
      if (!labelBits.has(label)) labelBits.set(label, 1 << labelBits.size);
      const bit = labelBits.get(label);
      colors[r * n + c] = bit;
      if (allowed[r] & (1 << c)) suffix[r] |= bit;
    }
  }

  const cache = new Map();
  const path = [];
  let solution = null;
  function countFrom(r, columns, regions, last) {
    if (r === n) {
      solution ??= path.slice();
      return 1;
    }
    if ((regions | suffix[r]) !== full) return 0;
    // r ist durch die Zahl gesetzter Spaltenbits bestimmt. last ist ein
    // einzelnes Spaltenbit (0 am Anfang), insgesamt höchstens 30 Schlüsselbits.
    const key = (columns << (2 * n)) | (regions << n) | last;
    const known = cache.get(key);
    if (known !== undefined) return known;
    let free = allowed[r] & ~(columns | (last << 1) | (last >> 1));
    let count = 0;
    while (free) {
      const bit = free & -free;
      free ^= bit;
      const c = 31 - Math.clz32(bit);
      const region = colors[r * n + c];
      if (regions & region) continue;
      path[r] = c;
      count += countFrom(r + 1, columns | bit, regions | region, bit);
      if (count >= cap) {
        count = cap;
        break;
      }
    }
    cache.set(key, count);
    return count;
  }
  const count = countFrom(0, 0, 0, 0);
  return { count, solution };
}
