import { solve } from './solver.js';
import { conflicts, REJECTED, withGivens } from './state.js';

const indices = n => Array.from({ length: n }, (_, i) => i);

function unitsFor(board) {
  const n = board.length;
  const cells = indices(n * n);
  const labels = board.join('');
  const units = [];
  for (const [kind, ids, key] of [
    ['region', new Set(labels), i => labels[i]],
    ['row', indices(n), i => Math.floor(i / n)],
    ['column', indices(n), i => i % n],
  ]) {
    for (const id of ids) {
      units.push({ kind, id, cells: cells.filter(i => key(i) === id) });
    }
  }
  return units;
}

function* groups(regions, size, start = 0, selected = []) {
  if (!size) {
    yield selected;
    return;
  }
  for (let i = start; i <= regions.length - size; i++) {
    yield* groups(regions, size - 1, i + 1, [...selected, regions[i]]);
  }
}

// Lemma 6. k Regionen mit genau k möglichen Zeilen belegen diese vollständig.
// Gleiches gilt für Spalten. Gezählt werden nur noch mögliche Felder.
function reservation(n, regions, available, size) {
  for (const group of groups(regions, size)) {
    const focus = group.flatMap(region => region.candidates);
    for (const kind of ['row', 'column']) {
      const key = kind === 'row' ? i => Math.floor(i / n) : i => i % n;
      const lines = new Set(focus.map(key));
      if (lines.size !== size) continue;
      const targets = available.filter(i => lines.has(key(i)) && !focus.includes(i));
      if (targets.length) {
        return {
          technique: ['lock', 'pair', 'triple'][size - 1], focus, targets, value: 1,
          kind, lines: [...lines].sort((a, b) => a - b), regions: group.map(r => r.id),
        };
      }
    }
  }
  return null;
}

// Gegenprobe mit höchstens zwei erzwungenen Folgezügen. Die Kette nennt zu
// jedem Zug die Einheit mit dem letzten freien Feld und am Ende die leere.
function contradictionProof(board, pending, placed) {
  const forced = [];
  while (forced.length <= 2) {
    let next;
    for (const unit of pending) {
      if (placed.some(i => unit.candidates.includes(i))) continue;
      const free = unit.candidates.filter(i => !placed.some(j => conflicts(board, i, j)));
      if (!free.length) {
        const cause = unit.candidates.length ? unit.candidates : unit.cells;
        const focus = [...new Set([...cause, ...forced.flatMap(step => step.candidates)])];
        return { focus, kind: unit.kind, id: unit.id, forced };
      }
      if (!next && free.length === 1) next = { ...unit, cell: free[0] };
    }
    if (!next) break;
    forced.push(next);
    placed.push(next.cell);
  }
  return null;
}

function candidates(board, marks, units, fixed) {
  const available = indices(marks.length).filter(i =>
    !marks[i] && !fixed.some(j => conflicts(board, i, j)));
  const free = new Set(available);
  const pending = units.filter(unit => !unit.cells.some(i => marks[i] === 2));
  for (const unit of pending) unit.candidates = unit.cells.filter(i => free.has(i));
  return { available, pending };
}

// Nur für nachweislich fortsetzbare Stellungen. Die automatische Markierung
// wird aus den Tieren abgeleitet und nie als Annahme der Spielenden gelesen.
function nextStep(board, marks, units, auto, solution) {
  const n = board.length;
  const fixed = indices(marks.length).filter(i => marks[i] === 2);
  if (fixed.length === n) return null;
  if (!auto) {
    const empty = indices(marks.length).filter(i => !marks[i]);
    for (const origin of fixed) {
      const targets = empty.filter(i => conflicts(board, i, origin));
      if (targets.length) return { technique: 'neighbors', focus: [origin], targets, value: 1 };
    }
  }
  const { available, pending } = candidates(board, marks, units, fixed);
  for (const unit of pending) {
    if (unit.candidates.length === 1) {
      return {
        technique: 'single-' + unit.kind, focus: unit.cells, targets: unit.candidates,
        kind: unit.kind, id: unit.id, value: 2,
      };
    }
  }

  const regions = pending.filter(unit => unit.kind === 'region');
  const lock = reservation(n, regions, available, 1);
  if (lock) return lock;

  // Eine Annahme, die alle Kandidaten derselben Einheit blockiert, ist falsch.
  pending.sort((a, b) => a.candidates.length - b.candidates.length);
  for (const { candidates, kind, id } of pending) {
    const targets = available.filter(i =>
      !candidates.includes(i) && candidates.every(j => conflicts(board, i, j)));
    if (targets.length) {
      return { technique: 'contradiction', focus: candidates, targets, value: 1, kind, id };
    }
  }

  for (const size of [2, 3]) {
    const result = reservation(n, regions, available, size);
    if (result) return result;
  }

  const trials = new Set(pending.flatMap(unit => unit.candidates));
  let indirect;
  for (const trial of trials) {
    const proof = contradictionProof(board, pending, [trial]);
    if (!proof) continue;
    const hint = { technique: 'chain', targets: [trial], value: 1, ...proof };
    if (proof.forced.length === 1) return hint;
    indirect ??= hint;
  }
  if (indirect) return indirect;

  // Proposition 7. Einen Zeugen zu kennen genügt nicht. Ohne das Zielfeld
  // darf keine einzige Vervollständigung der aktuellen Stellung existieren.
  const blocked = indices(marks.length).filter(i => marks[i] === 1);
  for (const { candidates, kind, id } of pending) {
    const cell = candidates.find(i => solution[Math.floor(i / n)] === i % n);
    if (!solve(board, { cap: 1, fixed, blocked: [...blocked, cell] }).count) {
      return { technique: 'exact', focus: candidates, targets: [cell], value: 2, kind, id };
    }
  }
  return null;
}

export function getHint(board, marks, auto = false, givens = []) {
  const n = board.length;
  // Für den Beweis schließen schwarze und rote Kreuze dasselbe Feld aus.
  marks = withGivens(board, marks, givens).map(mark => mark === REJECTED ? 1 : mark);
  const fixed = indices(marks.length).filter(i => marks[i] === 2);
  const blocked = indices(marks.length).filter(i => marks[i] === 1);
  const { solution } = solve(board, { cap: 1, fixed, blocked });
  if (solution) return nextStep(board, marks, unitsFor(board), auto, solution);

  // Erst die Vorgaben können das Brett eindeutig machen. Nur die eigenen
  // Markierungen prüfen und auch bei mehreren Fehlern nur einen korrigieren.
  const base = solve(board, { fixed: givens });
  if (!base.count) return null;
  for (const cell of [...fixed, ...blocked]) {
    const animal = marks[cell] === 2;
    const expected = base.solution[Math.floor(cell / n)] === cell % n;
    if (animal === expected) continue;
    if (base.count > 1) {
      const trial = animal ? { fixed: [...givens, cell] } : { fixed: givens, blocked: [cell] };
      if (solve(board, { cap: 1, ...trial }).count) continue;
    }
    const error = { technique: 'mistake', focus: [cell], targets: [cell], value: 0, animal };
    if (base.count === 1) {
      // Für die anschauliche Begründung keine weiteren falschen Züge verwenden.
      const clean = marks.map((v, i) => {
        const match = base.solution[Math.floor(i / n)] === i % n;
        return i === cell || (v === 2) === match ? v : 0;
      });
      const units = unitsFor(board);
      const placed = fixed.filter(i => clean[i] === 2);
      const peer = placed.find(i => i !== cell && conflicts(board, i, cell));
      if (animal && peer !== undefined) {
        const shared = units.find(({ cells }) => cells.includes(cell) && cells.includes(peer));
        return { ...error, focus: [peer], peer, shared };
      }
      const { pending } = candidates(board, clean, units, placed);
      return { ...error, ...contradictionProof(board, pending, []) };
    }
    return error;
  }
  return null;
}

// Gleiche Strategie wie im Spiel mit aktiver Automatik. Die Reihenfolge
// folgt den Feldern, nicht den Farbnamen. Nur eindeutig lösbare Bretter werten.
export function deductionTrace(board, givens = []) {
  const { solution, count } = solve(board, { fixed: givens });
  if (count !== 1) throw new RangeError('Für die Einstufung ist eine eindeutige Lösung erforderlich.');
  const marks = withGivens(board, undefined, givens);
  const units = unitsFor(board);
  const trace = [];
  let remaining = 0;
  let left = board.length - marks.filter(mark => mark === 2).length;
  while (left) {
    const step = nextStep(board, marks, units, true, solution);
    if (step.technique === 'exact' && !remaining) remaining = left;
    for (const i of step.targets) marks[i] = step.value;
    if (step.value === 2) left--;
    trace.push(step.technique);
  }
  return { trace, remaining };
}
