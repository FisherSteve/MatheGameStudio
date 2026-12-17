const names = ['', 'Ganzes', 'Hälften', 'Drittel', 'Viertel', 'Fünftel', 'Sechstel', 'Siebtel',
  'Achtel', 'Neuntel', 'Zehntel', 'Elftel', 'Zwölftel'];

export function fraction({ numerator, denominator }) {
  return numerator + '/' + denominator;
}

export function alignLabel(denominator) {
  const parts = names[denominator] ?? ('Stücke zu 1/' + denominator);
  return 'In ' + parts + ' teilen';
}

export function assignment(task) {
  const target = task.numerator === 1 && task.denominator === 2 ? 'die Hälfte' : fraction(task);
  if (task.kind === 'complete') return 'Ergänze ' + fraction(task) + ' zu einem Ganzen.';
  if (task.kind === 'value') return 'Lege ' + target + '. Du wählst die Teilung.';
  const parts = names[task.division] + (task.division === 2 ? '' : 'n');
  return 'Lege ' + target + ' mit ' + parts + '.';
}

export function response(q, sum) {
  const { task, feedback } = q;
  if (!feedback) {
    if (task.kind === 'complete') return 'Die schraffierten Teile bleiben liegen. Fülle die Lücke.';
    if (task.kind === 'form') return 'Achte auch auf die Größe der einzelnen Stücke.';
    return 'Verschiedene Stücke können zusammen gleich viel ergeben.';
  }
  const placed = fraction(sum);
  if (feedback === 'less') return placed + ' ist zu wenig. Lege noch etwas dazu.';
  if (feedback === 'more') return placed + ' ist zu viel. Nimm etwas zurück.';
  if (feedback === 'form') {
    return 'Der Wert stimmt! Leere die Fläche und lege nur Stücke der Größe 1/' + task.division + '.';
  }
  if (task.kind === 'complete') {
    return 'Richtig! ' + fraction(task) + ' + ' + (task.denominator - task.numerator) + '/' +
      task.denominator + ' = 1';
  }
  if (placed !== fraction(task)) return 'Richtig! ' + placed + ' = ' + fraction(task);
  return 'Richtig! Du hast ' + placed + ' gelegt.';
}

export const rules = [
  'Tippe links auf das Material, um ein Stück zu nehmen. Das Material füllt sich wieder auf. Auf der Legefläche gibst du ein Stück durch Antippen zurück.',
  'Die Teilung unter dem Material gilt für neue Stücke. Beim Umteilen bleibt die Fläche gleich. Der Zähler zählt die gefüllten Felder der gemeinsamen Teilung. Der Nenner gibt die Felder pro Ganzem an.',
  'Mit den Pfeiltasten wechselst du zwischen gelegten Stücken. Enter oder Leertaste legt das gewählte Stück zurück. Strg + Z macht den letzten Zug rückgängig, Strg + Y stellt ihn wieder her.',
  'In „Legen und ergänzen“ prüfst du selbst. Du erhältst einen Stern fürs Abschließen, einen weiteren für mindestens 80 % richtige Erstversuche und den dritten für alle Aufgaben im ersten Versuch ohne Hilfe.',
];

export function hintContent(task, level) {
  if (level === 1) return {
    division: 1, count: 0,
    text: 'Was ist hier ein Ganzes? Der vollständige Umriss ist ein Ganzes. Vergleiche die belegte Fläche mit dem ganzen Umriss.',
  };
  const complete = task.kind === 'complete';
  if (level === 2) {
    const division = task.kind === 'form' ? task.division : task.denominator;
    return {
      division, count: complete ? task.numerator : 0,
      text: 'Die Linien teilen das Ganze in ' + division + ' gleich große Stücke. ' +
        (complete ? 'Zähle die freien Felder.' :
          'Wähle diese Teilung beim Material. Wie viele dieser Stücke brauchst du?'),
    };
  }
  // Auch in eigenen Vorlagen ein anderes Beispiel als die aktuelle Aufgabe zeigen.
  const d = task.numerator * 3 === task.denominator ? 4 : 3;
  if (complete) return {
    division: d, count: 1,
    text: `Beispiel mit ${names[d]}n. Liegt 1/${d} schon da, fehlen noch ${d - 1} ${names[d]}. 1/${d} + ${d - 1}/${d} = ${d}/${d} = 1.`,
  };
  return {
    division: 2 * d, count: 2,
    text: `Beispiel mit ${names[2 * d]}n. Je zwei dieser Stücke bilden ein ${names[d]}. 2/${2 * d} = 1/${d}.`,
  };
}
