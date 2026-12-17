import { readClassFile } from '../../src/core/class-file.js';

function ticket(label, index) {
  return { id: index + 1, label };
}

export function classTickets(text) {
  return readClassFile(text, 'Klasse.json').names.map(ticket);
}

export function numberTickets(maximum) {
  if (!Number.isInteger(maximum) || maximum < 1 || maximum > 100) {
    throw new RangeError('Gib als Obergrenze eine ganze Zahl von 1 bis 100 ein.');
  }
  return Array.from({ length: maximum }, (_, i) => ticket(String(i + 1), i));
}

export function parseList(text) {
  const tickets = [];
  const lines = new Map();
  let blanks = 0;
  for (const [index, raw] of text.split(/\r\n?|\n/).entries()) {
    const label = raw.trim().normalize('NFC');
    if (!label) {
      blanks++;
      continue;
    }
    const line = index + 1;
    if (label.length > 120 || /[\x00-\x1f\x7f]/.test(label)) {
      throw new Error(`Zeile ${line} braucht höchstens 120 Zeichen ohne Tabulatoren oder Steuerzeichen.`);
    }
    const key = label.toLocaleLowerCase('de');
    if (lines.has(key)) {
      throw new Error(`Zeile ${line} wiederholt Zeile ${lines.get(key)}. Unterscheide die Lose mit einem Zusatz.`);
    }
    lines.set(key, line);
    tickets.push(ticket(label, tickets.length));
  }
  if (!tickets.length) throw new Error('Gib mindestens ein Los ein, jeweils eines pro Zeile.');
  return { tickets, blanks };
}

function randomWord() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function uniformIndex(size, random = randomWord) {
  const range = 2 ** 32;
  if (!Number.isInteger(size) || size < 1 || size > range) throw new RangeError('Ungültige Losanzahl.');
  if (size === 1) return 0;
  // Nur vollständige Blöcke von jeweils "size" Werten zulassen.
  const limit = range - range % size;
  for (;;) {
    const word = random();
    if (!Number.isInteger(word) || word < 0 || word >= range) throw new RangeError('Ungültiger Zufallswert.');
    if (word < limit) return word % size;
  }
}

export function rotationFor(current, index, size, turns) {
  const middle = (index + 0.5) * 360 / size;
  const forward = (360 - (current + middle) % 360) % 360;
  return current + turns * 360 + forward;
}

export function createRound(tickets, replacement = false, random) {
  const absent = new Set();
  const taken = new Set();
  const history = [];
  let pending = null;
  let result = null;

  function reset() {
    if (pending) return false;
    taken.clear();
    history.length = 0;
    result = null;
    return true;
  }

  return {
    tickets,
    history,
    get replacement() { return replacement; },
    get result() { return result; },
    get spinning() { return Boolean(pending); },
    get activeCount() { return tickets.length - absent.size; },
    get pool() { return tickets.filter(t => !absent.has(t.id) && !taken.has(t.id)); },
    isActive(id) { return !absent.has(id); },
    isTaken(id) { return taken.has(id); },
    setActive(id, active) {
      if (pending || result || tickets[id - 1]?.id !== id) return false;
      if (active) absent.delete(id);
      else absent.add(id);
      return true;
    },
    changeMode(next, confirmed = false) {
      if (pending || (history.length && !confirmed)) return false;
      replacement = next;
      return reset();
    },
    start() {
      if (pending || result) return null;
      const pool = this.pool;
      if (!pool.length) return null;
      const index = uniformIndex(pool.length, random);
      // Das Objekt selbst ist die Laufkennung. Bis zum Stillstand bleibt der Pool unverändert.
      pending = { pool, index, ticket: pool[index] };
      return pending;
    },
    cancel() {
      if (!pending) return false;
      pending = null;
      return true;
    },
    finish(run) {
      if (!pending || pending !== run) return false;
      result = pending;
      pending = null;
      history.push(result.ticket);
      if (!replacement) taken.add(result.ticket.id);
      return true;
    },
    proceed() {
      if (!result) return false;
      result = null;
      return true;
    },
    returnOne(id) { return !pending && taken.delete(id); },
    reset,
  };
}
