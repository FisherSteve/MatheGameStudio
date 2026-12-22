// Eine neue Münze nutzt genau ein frisches Zufallsbyte. 128 Werte führen
// nach links, 128 nach rechts. Frühere Ergebnisse gehen hier nicht ein.
export function chooseExit(byte) {
  if (!Number.isInteger(byte) || byte < 0 || byte > 255) throw new RangeError('Ungültiges Zufallsbyte');
  return byte < 128 ? 'L' : 'R';
}

const randomByte = () => crypto.getRandomValues(new Uint8Array(1))[0];
export const batchSize = 20;
export const duration = 2150;
const stops = [0.19, 0.36, 0.50, 0.60, 0.80, 1];

export class Sorter {
  constructor(draw = randomByte) {
    this.draw = draw;
    this.reset();
  }
  reset() {
    this.counts = { L: 0, R: 0 };
    this.tail = [];
    this.streak = 0;
    this.flight = null;
    this.batches = [];
  }
  get total() { return this.counts.L + this.counts.R; }
  get last() { return this.tail.at(-1); }
  #record(side) {
    this.counts[side]++;
    this.streak = side === this.last ? this.streak + 1 : 1;
    this.tail.push(side);
    if (this.tail.length > 10) this.tail.shift();
  }
  start(replay = false) {
    if (this.flight || (replay && !this.last)) return false;
    const side = replay ? this.last : chooseExit(this.draw());
    this.flight = { side, replay, time: 0 };
    return true;
  }
  advance(milliseconds) {
    const flight = this.flight;
    if (!flight || !(milliseconds > 0)) return false;
    flight.time = Math.min(duration, flight.time + milliseconds);
    if (flight.time < duration) return false;
    if (!flight.replay) this.#record(flight.side);
    this.flight = null;
    return true;
  }
  step() {
    if (!this.flight) return false;
    const time = this.flight.time;
    const next = stops.find(stop => stop * duration > time);
    return this.advance(next * duration - time);
  }
  batch() {
    if (this.flight) return;
    const results = Array.from({ length: batchSize }, () => chooseExit(this.draw()));
    const start = this.total + 1;
    for (const side of results) this.#record(side);
    const left = results.filter(side => side === 'L').length;
    this.batches = [...this.batches.slice(-1), { start, L: left, R: batchSize - left }];
  }
}
