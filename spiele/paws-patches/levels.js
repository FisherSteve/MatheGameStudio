// Zuerst eine Größe ziehen, dann innerhalb dieser Größe den Lösungsweg prüfen.
// So verdrängen leicht zu erzeugende Größen keine selteneren Aufgaben.
export const levels = {
  intro: {
    title: 'Einstieg', code: 'A', description: 'Ein oder zwei Tiere stehen schon fest.',
    weights: { 4: 55, 5: 35, 6: 10 },
  },
  easy: {
    title: 'Leicht', code: 'L', description: 'Finde Farben mit nur einem Feld.',
    weights: { 4: 40, 5: 40, 6: 20 },
  },
  medium: {
    title: 'Mittel', code: 'M', description: 'Kombiniere mehrere Ausschlüsse.',
    weights: { 5: 15, 6: 35, 7: 35, 8: 15 },
  },
  hard: {
    title: 'Schwer', code: 'S', description: 'Betrachte mehrere Gebiete zusammen.',
    weights: { 5: 5, 6: 15, 7: 25, 8: 35, 9: 20 },
  },
  expert: {
    title: 'Experte', code: 'E', description: 'Denke mehrere Züge voraus.',
    weights: { 5: 5, 6: 10, 7: 15, 8: 20, 9: 25, 10: 25 },
  },
};

export function chooseSize(level, random) {
  let ticket = random() * 100;
  for (const [size, weight] of Object.entries(levels[level].weights)) {
    ticket -= weight;
    if (ticket < 0) return Number(size);
  }
  throw new RangeError('Ungültige Gewichtung der Brettgrößen.');
}
