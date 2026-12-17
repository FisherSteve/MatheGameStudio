import { shuffle } from '../../src/core/choice-order.js';
import { evaluateDifficulty } from './difficulty.js';
import { chooseSize, levels } from './levels.js';
import { connected, solve } from './solver.js';

const sizes = { easy: [5, 6], medium: [6, 7], hard: [8, 9], expert: [9, 10] };
const fallbackSeeds = { easy: 23, medium: 5, hard: 24, expert: 81 };
const range = n => Array.from({ length: n }, (_, i) => i);

// Mulberry32. Auch Seed 0 ist zulässig. Keine von der Laufzeit abhängigen Abbrüche.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Satz 4. Die erste Figur läge bei einem Tausch von Zeile 1 und 2
// direkt neben der Figur in Zeile 3. So wird auch das erste Paar eindeutig.
function permutation(n, random) {
  const path = [];
  let budget = 100 * n;
  function extend(columns) {
    if (!columns.length) return true;
    if (--budget < 0) return false;
    for (const c of shuffle(columns, random)) {
      if (path.length && Math.abs(c - path.at(-1)) < 2) continue;
      if (path.length === 2 && Math.abs(c - path[0]) !== 1) continue;
      path.push(c);
      if (extend(columns.filter(k => k !== c))) return true;
      path.pop();
    }
    return false;
  }
  const columns = range(n);
  if (extend(columns)) return path;
  return [1, 3, 0, ...columns.filter(c => c >= 5 && c % 2 === 1), ...columns.filter(c => c >= 2 && c % 2 === 0)];
}

function construct(n, random, animals = 0, singles = 0) {
  const solution = permutation(n, random);
  let givens = animals ? shuffle(solution.map((c, r) => n * r + c), random).slice(0, animals) : [];
  const labels = shuffle(Array.from('ABCDEFGHIJ'.slice(0, n)), random);
  const grid = range(n).map(() => Array(n).fill(labels.at(-1)));
  const areas = new Map([[labels.at(-1), n * n]]);
  for (let r = 0; r < n - 1; r++) {
    const height = Math.max(2, r + 1);
    for (let i = 0; i < height; i++) grid[i][solution[r]] = labels[r];
    areas.set(labels[r], height);
    areas.set(labels.at(-1), areas.get(labels.at(-1)) - height);
  }
  let board = grid.map(row => row.join(''));
  const movable = range(n * n).filter(i => solution[Math.floor(i / n)] !== i % n);
  for (let pass = 0; pass < n; pass++) {
    for (const cell of shuffle(movable, random)) {
      const r = Math.floor(cell / n);
      const c = cell % n;
      const old = board[r][c];
      const shrink = areas.get(old) === 2;
      if (shrink && !singles) continue;
      const neighbors = [board[r - 1]?.[c], board[r + 1]?.[c], board[r][c - 1], board[r][c + 1]];
      // Ein fertig gebildetes Einzelfeld bleibt beim weiteren Formen allein.
      const options = neighbors.filter(label => label && label !== old && areas.get(label) > 1);
      if (!options.length) continue;
      const next = options[Math.floor(random() * options.length)];
      if (!shrink && areas.get(old) <= areas.get(next) && random() > 0.15) continue;

      // Satz 5. Nur eine Lösung mit dem verschobenen Feld könnte neu sein.
      const row = board[r];
      board[r] = row.slice(0, c) + next + row.slice(c + 1);
      if (!connected(board) || solve(board, { cap: 1, fixed: [...givens, cell] }).count) {
        board[r] = row;
        continue;
      }
      areas.set(old, areas.get(old) - 1);
      areas.set(next, areas.get(next) + 1);
      if (shrink) singles--;
    }
  }
  if (random() < 0.5) {
    board.reverse();
    givens = givens.map(i => (n - 1 - Math.floor(i / n)) * n + i % n);
  }
  if (random() < 0.5) {
    board = board.map(row => [...row].reverse().join(''));
    givens = givens.map(i => i + n - 1 - 2 * (i % n));
  }
  if (random() < 0.5) {
    board = range(n).map(c => board.map(row => row[c]).join(''));
    givens = givens.map(i => i % n * n + Math.floor(i / n));
  }
  return { board, largest: Math.max(...areas.values()), givens, missing: singles };
}

function fits(level, difficulty) {
  // Auf dem Standardweg keine reinen Solver-Schritte und höchstens fünf
  // mehrstufige Widerspruchsbeweise. Leicht führt ohne Gruppen ein.
  const { trace } = difficulty;
  if (difficulty.level !== level || difficulty.exactSteps) return false;
  const chains = trace.filter(step => step === 'chain').length;
  if (chains > 5) return false;
  const advanced = chains > 0 || trace.includes('pair') || trace.includes('triple');
  if (level === 'easy') return !advanced;
  return level === 'medium' || advanced;
}

// Das Verfahren für bisherige Codes und Spielvorlagen unverändert wiederholen.
function original(level, seed) {
  let random = seeded(seed);
  // Begrenzte Suche. Der letzte Versuch verwendet einen geprüften Seed,
  // durchläuft aber dieselben Prüfungen wie jedes andere Rätsel.
  const attempts = 48;
  for (let attempt = 0; attempt <= attempts; attempt++) {
    if (attempt === attempts) random = seeded(fallbackSeeds[level]);
    const n = sizes[level][Math.floor(random() * 2)];
    const { board, largest } = construct(n, random);
    if (largest > 2 * n) continue;
    const difficulty = evaluateDifficulty(board);
    if (!fits(level, difficulty)) continue;
    const { count, solution } = solve(board);
    if (count !== 1 || !connected(board)) throw new Error('Ungültiges Rätsel.');
    return { board, solution, difficulty };
  }
  throw new Error('Kein Rätsel für diese Stufe gefunden.');
}

// Pro Größe ein geprüfter Startwert für den letzten Versuch. Bei zwei Varianten
// steht der zweite Wert für ein weiteres vorgegebenes Tier bzw. Einzelfeld.
const reserves = {
  intro: { 4: [0], 5: [1, 0], 6: [2, 0] },
  easy: { 4: [0, 7], 5: [1, 6], 6: [0, 0] },
  medium: { 5: [0], 6: [4, 1], 7: [2, 5], 8: [3, 4] },
  hard: { 5: [6], 6: [3], 7: [6], 8: [0], 9: [0] },
  expert: { 5: [41], 6: [1], 7: [14], 8: [1], 9: [2], 10: [3] },
};

function matches(level, difficulty) {
  const { trace } = difficulty;
  if (level === 'intro') return trace.every(step => step.startsWith('single-'));
  if (!fits(level, difficulty)) return false;
  if (level === 'medium') return !trace.includes('pair') && !trace.includes('triple');
  if (level === 'expert') return trace.includes('chain');
  return true;
}

export function generate(level, seed, version = 2) {
  if (![1, 2].includes(version)) throw new RangeError('Unbekannte Rätselversion.');
  if (typeof level !== 'string' || !Object.hasOwn(version === 1 ? sizes : levels, level)) throw new RangeError('Ungültige Stufe.');
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Ungültige Rätselnummer.');
  if (version === 1) return original(level, seed);

  const random = seeded(seed);
  const n = chooseSize(level, random);
  const options = reserves[level][n];
  const extra = Number(options.length > 1 && random() < (level === 'medium' ? .2 : .35));
  const animals = level === 'intro' ? 1 + extra : 0;
  const singles = level === 'easy' ? 1 + extra : level === 'medium' ? extra : 0;
  const attempts = n === 5 && (level === 'hard' || level === 'expert') ? 160 : 48;
  for (let attempt = 0; attempt <= attempts; attempt++) {
    const source = attempt === attempts ? seeded(options[extra]) : random;
    const { board, largest, givens, missing } = construct(n, source, animals, singles);
    if (missing || largest > 2 * n) continue;
    const difficulty = evaluateDifficulty(board, givens);
    if (!matches(level, difficulty)) continue;
    const { count, solution } = solve(board, { fixed: givens });
    if (count !== 1 || !connected(board)) throw new Error('Ungültiges Rätsel.');
    return { board, solution, givens, difficulty };
  }
  throw new Error('Kein Rätsel für diese Stufe gefunden.');
}
