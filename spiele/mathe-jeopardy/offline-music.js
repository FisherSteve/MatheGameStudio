import { shuffle } from '../../src/core/choice-order.js';

// Erst alle Einstiege spielen. Beim Übergang zwischen zwei Durchgängen
// darf der gerade gespielte Einstieg nicht wieder der erste sein.
export function createMusicPicker(tracks, random = Math.random) {
  let remaining = [];
  let previous;
  return () => {
    if (!remaining.length) {
      remaining = shuffle(tracks, random);
      if (remaining.length > 1 && remaining[0] === previous) {
        const other = 1 + Math.floor(random() * (remaining.length - 1));
        [remaining[0], remaining[other]] = [remaining[other], remaining[0]];
      }
    }
    previous = remaining.shift();
    return previous;
  };
}
