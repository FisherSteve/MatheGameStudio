import { simulateRoll } from './physics.js';

const fairDie = [{ sides: 6, bias: 0 }];
const loadedDie = [{ sides: 6, bias: 6 }];

export function createTrial(roll = simulateRoll) {
  const fair = [], loaded = [];
  return {
    fair, loaded,
    get size() { return fair.length; },
    next() {
      // Getrennte Würfe mit eigenem Startwert, ohne gegenseitige Stöße.
      // Bei einem Fehler darf auch der andere Wurf nicht einzeln zählen.
      const a = roll(fairDie).values[0];
      const b = roll(loadedDie).values[0];
      fair.push((fair.at(-1) ?? 0) + Number(a === 6));
      loaded.push((loaded.at(-1) ?? 0) + Number(b === 6));
    },
    closer() {
      if (!fair.length) return null;
      // Beide Abstände mit 6n multiplizieren, bevor gerundet wird.
      const a = Math.abs(6 * fair.at(-1) - fair.length);
      const b = Math.abs(6 * loaded.at(-1) - loaded.length);
      return a === b ? 'equal' : a < b ? 'fair' : 'loaded';
    },
  };
}

const format = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 });
export function percent(hits, n) {
  if (!n) return '–';
  const p = hits / n;
  if (p > 0 && p < .001) return '<0,1 %';
  if (p < 1 && p > .999) return '>99,9 %';
  return format.format(p);
}

export function scaleEnd(n) {
  if (n <= 10) return 10;
  const power = 10 ** Math.floor(Math.log10(n));
  const step = Math.max(5, n <= 2 * power ? power / 5 : power / 2);
  return Math.ceil(n / step) * step;
}

// Eine Einheit auf der x-Achse entspricht einem Wurf. SVG zählt von oben.
export function points(counts) {
  return counts.map((hits, i) => (i + 1) + ',' + (100 - 100 * hits / (i + 1))).join(' ');
}
