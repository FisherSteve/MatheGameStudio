// Mathematische Themen, Rechensätze und Aufgabenpools aus der HTML-Referenz.

import { reduceFraction } from '../../src/math/rational.js';

export const integerOrDecimal = new Intl.NumberFormat('de-DE', {
  useGrouping: false,
  maximumFractionDigits: 2
});


function fractionText(numerator, denominator) {
  const { numerator: reducedNumerator, denominator: reducedDenominator } = reduceFraction(numerator, denominator);
  return reducedDenominator === 1 ? String(reducedNumerator) : `${reducedNumerator}/${reducedDenominator}`;
}

export function pointText(x, y) {
  return `(${x} | ${y})`;
}

const NATURAL_LIMITS = [100, 1000];

export const NATURAL_OPERATIONS = {
  add: { label: 'Plus', symbol: '+', compute: (number, operand) => number + operand },
  subtract: { label: 'Minus', symbol: '−', compute: (number, operand) => number - operand },
  multiply: { label: 'Mal', symbol: '·', compute: (number, operand) => number * operand },
  divide: { label: 'Geteilt', symbol: ':', compute: (number, operand) => number / operand }
};

const NATURAL_SETS = [
  {
    id: 'standard',
    name: 'Kopfrechnen',
    operations: [
      { kind: 'add', operand: 7 },
      { kind: 'subtract', operand: 4 },
      { kind: 'multiply', operand: 3 },
      { kind: 'divide', operand: 2 }
    ]
  },
  {
    id: 'thirds',
    name: 'Verdoppeln und dritteln',
    operations: [
      { kind: 'add', operand: 9 },
      { kind: 'subtract', operand: 5 },
      { kind: 'multiply', operand: 2 },
      { kind: 'divide', operand: 3 }
    ]
  },
  {
    id: 'quarters',
    name: 'Verdoppeln und vierteln',
    operations: [
      { kind: 'add', operand: 8 },
      { kind: 'subtract', operand: 4 },
      { kind: 'multiply', operand: 2 },
      { kind: 'divide', operand: 4 }
    ]
  }
];

function isNaturalOperand(operand, limit) {
  return Number.isInteger(operand) && operand >= 1 && operand <= limit;
}

function naturalCandidates(operations, limit) {
  if (!NATURAL_LIMITS.includes(limit) || !Array.isArray(operations) || operations.length === 0) return [];

  for (const operation of operations) {
    if (!operation || !Object.hasOwn(NATURAL_OPERATIONS, operation.kind)) return [];
    if (!isNaturalOperand(operation.operand, limit)) return [];
  }

  const rounds = [];
  for (let number = 1; number <= limit; number++) {
    const answers = operations.map(({ kind, operand }) => NATURAL_OPERATIONS[kind].compute(number, operand));
    if (answers.every(answer => Number.isInteger(answer) && answer >= 1 && answer <= limit)) {
      rounds.push({ prompt: String(number), answers: answers.map(String) });
    }
  }
  return rounds;
}

const NATURAL_RANDOM_LEVELS = {
  basic: {
    hint: 'Kleine Plus- und Minuszahlen. Malnehmen und teilen mit 2, 3 oder 4.',
    addends: [2, 3, 4, 5, 6, 7, 8, 9], subtrahends: [1, 2, 3, 4, 5],
    factorPairs: [[2, 2], [2, 3], [2, 4], [3, 2], [4, 2]]
  },
  practice: {
    hint: 'Zweistellige Pluszahlen und größere Minuszahlen, oft mit Zehnerübergang.',
    addends: [13, 16, 19, 23, 27, 34], subtrahends: [6, 7, 8, 9, 12, 14, 16],
    factorPairs: [[2, 2], [2, 3], [2, 4], [3, 2], [4, 2]]
  },
  challenge: {
    hint: 'Größere zweistellige Plus- und Minuszahlen. Malzahlen und Teiler bleiben klein, damit genügend Runden in den Zahlenraum passen.',
    addends: [24, 29, 36, 43, 47, 54, 59], subtrahends: [12, 16, 18, 21, 24, 27, 29],
    factorPairs: [[2, 2], [2, 3], [2, 4], [3, 2]],
    widerRange: {
      hint: 'Auch dreistellige Pluszahlen und größere Minuszahlen. Malzahlen und Teiler bis 9.',
      addends: [75, 96, 125, 147, 189, 210, 275, 348, 396], subtrahends: [24, 36, 45, 54, 62, 73],
      factorPairs: [[4, 3], [5, 4], [6, 5], [7, 4], [8, 5], [9, 6], [9, 8], [6, 9], [7, 7], [8, 8]]
    }
  }
};

const DECIMAL_LIMITS = [10, 100];

const DECIMAL_SETS = [
  {
    id: 'tenths', name: 'Kleine Zehntel',
    operations: [{ kind: 'add', operand: '0,3' }, { kind: 'subtract', operand: '0,2' },
      { kind: 'multiply', operand: 2 }, { kind: 'divide', operand: 2 }]
  },
  {
    id: 'by-ten', name: 'Mit Zehnern rechnen',
    operations: [{ kind: 'add', operand: '0,5' }, { kind: 'subtract', operand: '0,1' },
      { kind: 'multiply', operand: 10 }, { kind: 'divide', operand: 10 }]
  },
  {
    id: 'hundredths', name: 'Zehntel und Hundertstel',
    operations: [{ kind: 'add', operand: '0,25' }, { kind: 'subtract', operand: '0,15' },
      { kind: 'multiply', operand: 2 }, { kind: 'divide', operand: 5 }]
  },
  {
    id: 'four-and-two', name: 'Vervierfachen und halbieren',
    operations: [{ kind: 'add', operand: '0,4' }, { kind: 'subtract', operand: '0,3' },
      { kind: 'multiply', operand: 4 }, { kind: 'divide', operand: 2 }]
  }
];

function decimalUnits(value) {
  const text = String(value).trim();
  if (!/^(?:[0-9]+(?:[.,][0-9]{1,2})?|[.,][0-9]{1,2})$/.test(text)) return NaN;
  const [whole, fraction = ""] = text.split(/[.,]/);
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function decimalOperand(units, limit) {
  return Number.isInteger(units) && units >= 1 && units <= limit * 100;
}

function decimalText(units) {
  return integerOrDecimal.format(units / 100);
}

function decimalCandidates(operations, limit, tenthsOnly = false) {
  if (!DECIMAL_LIMITS.includes(limit) || operations.some(({ operand }) => !decimalOperand(operand, limit))) return [];
  // Every quantity is an integer count of hundredths. A fractional count would require rounding.
  const calculate = {
    add: (value, operand) => value + operand,
    subtract: (value, operand) => value - operand,
    multiply: (value, operand) => value * operand / 100,
    divide: (value, operand) => value * 100 / operand
  };
  const rounds = [];
  const step = operations.some(({ operand }) => operand % 10 !== 0) ? 5 : 10;
  for (let units = step; units <= limit * 100; units += step) {
    const answers = operations.map(({ kind, operand }) => calculate[kind](units, operand));
    if (answers.every(answer => Number.isInteger(answer) && answer >= 0 && answer <= limit * 100
      && (!tenthsOnly || answer % 10 === 0))) {
      rounds.push({ prompt: decimalText(units), answers: answers.map(decimalText) });
    }
  }
  return rounds;
}

const DECIMAL_RANDOM_LEVELS = {
  basic: {
    hint: 'Startzahlen und Ergebnisse haben höchstens eine Nachkommastelle.',
    tenthsOnly: true,
    addends: ['0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '0,8'], subtrahends: ['0,1', '0,2', '0,3', '0,4', '0,5'],
    factorPairs: [[2, 2], [2, 4], [4, 2], [5, 2], [2, 3]]
  },
  practice: {
    hint: 'Plus und minus mit Hundertsteln. Malzahlen und Teiler sind ganze Zahlen.',
    addends: ['0,25', '0,35', '0,65', '0,75', '1,25', '1,35', '1,85'],
    subtrahends: ['0,15', '0,25', '0,35', '0,45', '0,65', '0,85'],
    factorPairs: [[2, 2], [2, 4], [3, 2], [3, 4], [4, 5], [5, 2], [5, 5]]
  },
  challenge: {
    hint: 'Größere Plus- und Minuszahlen. Auch mal und geteilt durch Dezimalzahlen, zum Beispiel mal 1,5 oder geteilt durch 0,25.',
    addends: ['1,35', '1,75', '2,25', '2,65', '3,15', '3,75', '4,35'],
    subtrahends: ['0,95', '1,15', '1,35', '1,65', '1,85', '2,15'],
    factorPairs: [['1,2', '0,25'], ['1,2', '2,5'], ['1,5', '0,25'], ['1,5', '0,5'],
      ['1,5', '1,25'], ['2,5', '0,5'], ['2,5', '1,25'], ['2,5', '2,5']]
  }
};

const PRESETS_56 = [
  {
    id: 'place-value',
    grade: 5,
    level: 'basic',
    name: 'Stellenwerte und Runden',
    description: 'Ziffern in dreistelligen Zahlen bestimmen und auf Zehner runden.',
    inputLabel: 'Zahl',
    columns: [
      { title: 'Hunderterziffer' },
      { title: 'Zehnerziffer' },
      { title: 'Einerziffer' },
      { title: 'Auf Zehner runden' }
    ],
    items: () => [108, 117, 129, 145, 152, 196, 204, 215, 230, 264, 297, 309, 341, 385, 407, 458, 501, 555, 682, 799]
      .map(number => {
        const prompt = String(number);
        return { prompt, answers: [...prompt, String(Math.round(number / 10) * 10)] };
      })
  },
  {
    id: 'arithmetic-chains',
    grade: 5,
    level: 'challenge',
    name: 'Rechenketten',
    description: 'In jeder Spalte zwei Rechenschritte nacheinander ausführen.',
    inputLabel: 'Startzahl',
    columns: [
      { title: '· 2, dann + 7' },
      { title: '+ 6, dann : 3' },
      { title: ': 2, dann − 3' },
      { title: '− 4, dann · 3' }
    ],
    items: () => Array.from({ length: 20 }, (_, index) => {
      const number = 12 + index * 6;
      return {
        prompt: String(number),
        answers: [number * 2 + 7, (number + 6) / 3, number / 2 - 3, (number - 4) * 3].map(String)
      };
    })
  },
  {
    id: 'decimal-numbers',
    grade: 6,
    level: 'basic',
    name: 'Rechnen mit Dezimalzahlen',
    description: 'Wähle die Rechenaufträge für Dezimalzahlen. Alle zugelassenen Ergebnisse haben höchstens zwei Nachkommastellen.',
    inputLabel: 'Zahl'
  },
  {
    id: 'fraction-decimal-percent',
    grade: 6,
    level: 'practice',
    name: 'Bruch, Dezimalzahl und Prozent',
    description: 'Anteile in verschiedenen Darstellungen angeben und zum Ganzen ergänzen.',
    inputLabel: 'Bruch',
    columns: [
      { title: 'Bruch mit Nenner 100' },
      { title: 'Als Dezimalzahl' },
      { title: 'Als Prozentzahl' },
      { title: 'Ergänze auf 100 %', detail: 'Wie viel Prozent fehlen?' }
    ],
    items: () => [5, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]
      .map(percent => ({
        prompt: fractionText(percent, 100),
        answers: [`${percent}/100`, integerOrDecimal.format(percent / 100), `${percent} %`, `${100 - percent} %`]
      }))
  },
  {
    id: 'length-units',
    grade: 6,
    level: 'practice',
    name: 'Längen umrechnen',
    description: 'Zwischen Millimetern, Zentimetern, Dezimetern und Metern wechseln.',
    inputLabel: 'Länge',
    columns: [
      { title: 'In Millimetern' },
      { title: 'In Dezimetern' },
      { title: 'In Metern' },
      { title: 'Ergänze auf 2 m', detail: 'Wie viele Zentimeter fehlen?' }
    ],
    items: () => [7, 12, 16, 19, 20, 25, 38, 47, 50, 62, 70, 75, 90, 105, 110, 125, 140, 159, 175, 195]
      .map(centimeters => ({
        prompt: `${centimeters} cm`,
        answers: [
          `${centimeters * 10} mm`,
          `${integerOrDecimal.format(centimeters / 10)} dm`,
          `${integerOrDecimal.format(centimeters / 100)} m`,
          `${200 - centimeters} cm`
        ]
      }))
  },
  {
    id: 'fractions-advanced',
    grade: 6,
    level: 'challenge',
    name: 'Brüche mit verschiedenen Nennern',
    description: 'Brüche gleichnamig machen, rechnen und mit Vergleichsbrüchen arbeiten.',
    inputLabel: 'Bruch',
    columns: [
      { title: '+ 3/4' },
      { title: '− 1/6' },
      { title: 'Ergänze zu 1 1/2', detail: 'Welcher Bruch fehlt?' },
      { title: 'Vergleiche mit 3/4', detail: 'Schreibe <, = oder >.' }
    ],
    items: () => Array.from({ length: 20 }, (_, index) => {
      const numerator = index + 4;
      let comparison = '=';
      if (numerator < 18) comparison = '<';
      if (numerator > 18) comparison = '>';
      return {
        prompt: fractionText(numerator, 24),
        answers: [
          fractionText(numerator + 18, 24),
          fractionText(numerator - 4, 24),
          fractionText(36 - numerator, 24),
          comparison
        ]
      };
    })
  }
];

const PRESETS_78 = [
  {
    id: 'signed-integers',
    grade: 7,
    level: 'basic',
    name: 'Ganze Zahlen',
    description: 'Mit positiven und negativen ganzen Zahlen rechnen, Gegenzahl und Betrag bestimmen.',
    inputLabel: 'Ganze Zahl',
    columns: [
      { title: '+ 6' },
      { title: '− 4' },
      { title: 'Gegenzahl' },
      { title: 'Betrag' }
    ],
    items: () => Array.from({ length: 31 }, (_, index) => {
      const number = index - 15;
      return {
        prompt: String(number),
        answers: [number + 6, number - 4, -number, Math.abs(number)].map(String)
      };
    })
  },
  {
    id: 'proportional-notebooks',
    grade: 7,
    level: 'practice',
    name: 'Heftpreise zuordnen',
    description: 'Alle Hefte kosten gleich viel. Aus dem Preis für vier Hefte berechnest du weitere Preise.',
    context: 'Alle Hefte kosten gleich viel.',
    inputLabel: 'Preis für 4 Hefte',
    columns: [
      { title: 'Preis für 1 Heft' },
      { title: 'Preis für 3 Hefte' },
      { title: 'Preis für 6 Hefte' },
      { title: 'Preis für 10 Hefte' }
    ],
    items: () => {
      const money = cents => (cents / 100).toLocaleString('de-DE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }) + ' €';
      return [60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125].map(cents => ({
        prompt: money(4 * cents),
        answers: [1, 3, 6, 10].map(count => money(count * cents))
      }));
    }
  },
  {
    id: 'simple-equations',
    grade: 7,
    level: 'practice',
    name: 'Einfache Gleichungen',
    description: 'Setze die aufgedeckte Zahl für n ein. Bestimme für jede Gleichung den Wert von x.',
    context: 'Setzt die aufgedeckte Zahl für n ein und bestimmt jeweils x.',
    inputLabel: 'Zahl n',
    columns: [
      { title: 'x + 5 = n', detail: 'Bestimme x.' },
      { title: 'x − 6 = n', detail: 'Bestimme x.' },
      { title: '2x = n', detail: 'Bestimme x.' },
      { title: '3x + 4 = n', detail: 'Bestimme x.' }
    ],
    items: () => Array.from({ length: 15 }, (_, index) => {
      const rightSide = 6 * (index - 7) + 4;
      return {
        prompt: String(rightSide),
        answers: [rightSide - 5, rightSide + 6, rightSide / 2, (rightSide - 4) / 3].map(String)
      };
    })
  },
  {
    id: 'fraction-transfer',
    grade: 7,
    level: 'challenge',
    name: 'Brüche und Anteile',
    description: 'Multipliziere und dividiere Brüche. Berechne einen Anteil und finde den Faktor bis 1.',
    inputLabel: 'Bruch',
    columns: [
      { title: '· 2/3' },
      { title: ': 1/2' },
      { title: 'Anteil von 3/4 l', detail: 'Gib den Bruchteil in Litern an.' },
      { title: 'Faktor bis 1', detail: 'Bruch · x = 1. Bestimme x.' }
    ],
    items: () => [[1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5],
      [1, 6], [5, 6], [3, 8], [5, 8], [7, 8], [7, 10]].map(([numerator, denominator]) => ({
        prompt: fractionText(numerator, denominator),
        answers: [
          fractionText(2 * numerator, 3 * denominator),
          fractionText(2 * numerator, denominator),
          fractionText(3 * numerator, 4 * denominator) + ' l',
          fractionText(denominator, numerator)
        ]
      }))
  },
  {
    id: 'intro-percent',
    grade: 8,
    level: 'basic',
    name: 'Einstieg Prozentrechnung',
    description: 'Berechne vier Prozentwerte zum gleichen Grundwert.',
    inputLabel: 'Grundwert',
    columns: [
      { title: '5 % vom Grundwert' },
      { title: '10 % vom Grundwert' },
      { title: '50 % vom Grundwert' },
      { title: '75 % vom Grundwert' }
    ],
    items: () => Array.from({ length: 16 }, (_, index) => {
      const base = 20 * (index + 2);
      return {
        prompt: String(base),
        answers: [base / 20, base / 10, base / 2, base * 3 / 4].map(String)
      };
    })
  },
  {
    id: 'inverse-pumps',
    grade: 8,
    level: 'practice',
    name: 'Pumpen und Zeit',
    description: 'Gleich starke Pumpen leeren ein Becken. Berechne die Zeit für dieselbe Wassermenge bei anderer Pumpenzahl.',
    context: 'Die Pumpen sind gleich stark. Sie pumpen immer dieselbe Wassermenge ab.',
    inputLabel: 'Zeit bei 6 Pumpen',
    columns: [
      { title: 'Zeit bei 2 Pumpen' },
      { title: 'Zeit bei 3 Pumpen' },
      { title: 'Zeit bei 4 Pumpen' },
      { title: 'Zeit bei 12 Pumpen' }
    ],
    items: () => Array.from({ length: 16 }, (_, index) => {
      const minutes = 4 * (index + 3);
      return {
        prompt: `${minutes} min`,
        answers: [2, 3, 4, 12].map(pumps => `${6 * minutes / pumps} min`)
      };
    })
  },
  {
    id: 'substitute-terms',
    grade: 8,
    level: 'practice',
    name: 'Werte in Terme einsetzen',
    description: 'Setze denselben Wert für x in vier verschiedene Terme ein.',
    context: 'Setzt die aufgedeckte Zahl für x ein und berechnet die Werte der vier Terme.',
    inputLabel: 'Wert für x',
    columns: [
      { title: '3x − 5' },
      { title: '4 − 2x' },
      { title: 'x² + 2' },
      { title: '2(x − 1) − x' }
    ],
    items: () => Array.from({ length: 17 }, (_, index) => {
      const x = index - 8;
      return {
        prompt: String(x),
        answers: [3 * x - 5, 4 - 2 * x, x * x + 2, 2 * (x - 1) - x].map(String)
      };
    })
  },
  {
    id: 'percent-inverse',
    grade: 8,
    level: 'challenge',
    name: 'Grundwert und Prozentsatz',
    description: 'Der Prozentwert W ist gegeben. Berechne je nach Auftrag den Grundwert G oder den Prozentsatz.',
    inputLabel: 'Prozentwert W',
    columns: [
      { title: 'Grundwert bei 20 %', detail: 'W entspricht 20 %.' },
      { title: 'Grundwert bei 25 %', detail: 'W entspricht 25 %.' },
      { title: 'Satz bei G = 80', detail: 'Gib den Prozentsatz an.' },
      { title: 'Satz bei G = 200', detail: 'Gib den Prozentsatz an.' }
    ],
    items: () => Array.from({ length: 15 }, (_, index) => {
      const part = 4 * (index + 1);
      return {
        prompt: String(part),
        answers: [
          String(5 * part),
          String(4 * part),
          `${part * 5 / 4} %`,
          `${part / 2} %`
        ]
      };
    })
  }
];

const PRESETS_910 = [
  {
    id: 'powers',
    grade: 9,
    level: 'basic',
    name: 'Potenzen lesen und berechnen',
    description: 'Lies Basis und Exponent ab und berechne den Wert der Potenz.',
    inputLabel: 'Potenz',
    columns: [
      { title: 'Basis' },
      { title: 'Exponent' },
      { title: 'Potenzwert' },
      { title: 'Potenz (Exp. + 1)', detail: 'Erhöhe den Exponenten um 1.' }
    ],
    items: () => {
      const superscripts = ['⁰', '¹', '²', '³', '⁴', '⁵'];
      const powers = [[2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [3, 4],
        [4, 2], [4, 3], [5, 2], [5, 3], [6, 2], [7, 2]];
      return powers.map(([base, exponent]) => ({
        prompt: `${base}${superscripts[exponent]}`,
        answers: [String(base), String(exponent), String(base ** exponent), `${base}${superscripts[exponent + 1]}`]
      }));
    }
  },
  {
    id: 'pythagoras',
    grade: 9,
    level: 'challenge',
    name: 'Satz des Pythagoras',
    description: 'Berechne die fehlende Seite, den Umfang und den Flächeninhalt eines rechtwinkligen Dreiecks.',
    context: 'c ist die Hypotenuse. Die gesuchte Seitenlänge ist eine ganze Zahl.',
    inputLabel: 'Zwei Seiten',
    columns: [
      { title: '(Fehlende Seite)²', detail: 'Gib das Ergebnis in cm² an.' },
      { title: 'Fehlende Seitenlänge', detail: 'Gib die Länge in cm an.' },
      { title: 'Umfang', detail: 'Gib den Umfang in cm an.' },
      { title: 'Fläche', detail: 'Gib die Fläche in cm² an.' }
    ],
    items: () => [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17]].flatMap(([a, b, c]) => {
      const sides = [a, b, c];
      const given = [`a = ${a} cm`, `b = ${b} cm`, `c = ${c} cm`];
      return sides.map((length, missing) => ({
        prompt: given.filter((_, position) => position !== missing).join(', '),
        answers: [`${length ** 2} cm²`, `${length} cm`, `${a + b + c} cm`, `${a * b / 2} cm²`]
      }));
    })
  },
  {
    id: 'exponential-growth',
    grade: 10,
    level: 'basic',
    name: 'Exponentielles Wachstum',
    description: 't zählt die Schritte. Lies Startwert und Wachstumsfaktor ab und berechne die Zunahme.',
    context: 't gibt an, wie viele Schritte vergangen sind.',
    inputLabel: 'Funktionsterm',
    columns: [
      { title: 'Startwert' },
      { title: 'Wachstumsfaktor' },
      { title: 'Zunahme in %', detail: 'Gib die Zunahme je Schritt an.' },
      { title: 'Wert nach 1 Schritt', detail: 'Berechne f(1).' }
    ],
    items: () => [20, 40, 60, 80].flatMap(start => [10, 25, 50, 100].map(rate => {
      const factor = integerOrDecimal.format((100 + rate) / 100);
      return {
        prompt: `f(t) = ${start} · ${factor}ᵗ`,
        answers: [String(start), factor, `${rate} %`, integerOrDecimal.format(start * (100 + rate) / 100)]
      };
    }))
  },
  {
    id: 'parabola-expression',
    grade: 10,
    level: 'practice',
    name: 'Parabeln am Term',
    description: 'Lies Eigenschaften am Funktionsterm ab und berechne die Koordinaten eines Punkts der Parabel.',
    inputLabel: 'Funktionsterm',
    columns: [
      { title: 'Öffnung', detail: 'Schreibe oben oder unten.' },
      { title: 'Scheitelpunkt', detail: 'Schreibe die Koordinaten.' },
      { title: 'Symmetrieachse', detail: 'Gib die Gleichung der Achse an.' },
      { title: 'Punkt auf y-Achse', detail: 'Schreibe die Koordinaten.' }
    ],
    items: () => [-1, 1].flatMap(a => [-2, -1, 1, 2].flatMap(h => [-3, 0, 2].map(k => {
      const sign = a < 0 ? '−' : '';
      const square = `(x ${h < 0 ? '+' : '−'} ${Math.abs(h)})²`;
      const verticalShift = k === 0 ? '' : ` ${k < 0 ? '−' : '+'} ${Math.abs(k)}`;
      return {
        prompt: `f(x) = ${sign}${square}${verticalShift}`,
        answers: [a < 0 ? 'unten' : 'oben', pointText(h, k), `x = ${h}`, pointText(0, a * h ** 2 + k)]
      };
    })))
  },
  {
    id: 'trigonometry',
    grade: 10,
    level: 'challenge',
    name: 'Trigonometrie im Dreieck',
    description: 'Gib Sinus, Kosinus und Tangens als Brüche an und vergleiche die spitzen Winkel.',
    context: 'Der rechte Winkel liegt bei C. Seite a liegt dem Winkel bei A gegenüber.',
    inputLabel: 'Seitenlängen',
    columns: [
      { title: 'Sinus bei A', detail: 'Gib einen Bruch an.' },
      { title: 'Kosinus bei A', detail: 'Gib einen Bruch an.' },
      { title: 'Tangens bei A', detail: 'Gib einen Bruch an.' },
      { title: 'Größerer spitzer Winkel', detail: 'Gib A oder B an.' }
    ],
    items: () => [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29]]
      .flatMap(([first, second, c]) => [[first, second], [second, first]].map(([a, b]) => ({
        prompt: `a = ${a}, b = ${b}, c = ${c}`,
        answers: [fractionText(a, c), fractionText(b, c), fractionText(a, b), a > b ? 'A' : 'B']
      })))
  }
];

const SCHOOL_WAYS_V08 = [
  { label: 'Fahrrad', task: 'Mit dem Fahrrad' },
  { label: 'Bus', task: 'Mit dem Bus' },
  { label: 'Auto', task: 'Mit dem Auto' },
  { label: 'zu Fuß', task: 'Zu Fuß' }
];

const MARBLE_COLORS_V08 = ['rot', 'blau', 'grün'];

function v08SchoolWays(countIndex, first, second) {
  const pairLabel = `${SCHOOL_WAYS_V08[first].label} + ${SCHOOL_WAYS_V08[second].label}`;
  return {
    columns: [
      { title: SCHOOL_WAYS_V08[countIndex].task, detail: 'Wie viele Kinder?' },
      { title: 'Kinder insgesamt' },
      { title: 'Häufigster Schulweg' },
      { title: pairLabel, detail: 'Wie viele zusammen?' }
    ],
    items: () => [[3, 5, 7, 9], [4, 7, 6, 10], [2, 6, 8, 7], [5, 8, 7, 4]].flatMap(counts =>
      counts.map((_, shift) => {
        const values = counts.map((_, index) => counts[(index + shift) % counts.length]);
        const winner = values.indexOf(Math.max(...values));
        const series = SCHOOL_WAYS_V08.map(({ label }, index) => ({ label, value: values[index] }));
        const measured = series.map(({ label, value }) => `${label} ${value}`);
        return {
          prompt: measured.join(' · '),
          graph: { type: 'bar', label: `Säulendiagramm zu Schulwegen. ${measured.join(', ')}.`, series, winner },
          answers: [String(values[countIndex]), String(values.reduce((sum, value) => sum + value, 0)),
            SCHOOL_WAYS_V08[winner].label, String(values[first] + values[second])]
        };
      }))
  };
}

function v08MarbleProbability(single, excluded, last, other = null) {
  const color = index => MARBLE_COLORS_V08[index];
  const lastEvent = other === null ? color(last) : `${color(last)} oder ${color(other)}`;
  return {
    columns: [
      { title: 'Kugeln insgesamt' },
      { title: `P(${color(single)})`, detail: 'Gib einen Bruch an.' },
      { title: `P(nicht ${color(excluded)})`, detail: 'Gib einen Bruch an.' },
      { title: `P(${lastEvent})`, detail: 'Gib einen Bruch an.' }
    ],
    items: () => [[2, 3, 5], [2, 4, 6], [1, 3, 4], [4, 6, 10], [3, 4, 5]].flatMap(counts =>
      counts.map((_, shift) => {
        const values = counts.map((_, index) => counts[(index + shift) % counts.length]);
        const total = values.reduce((sum, value) => sum + value, 0);
        const favorable = values[last] + (other === null ? 0 : values[other]);
        return {
          prompt: values.map((value, index) => `${value} ${color(index)}`).join(' · '),
          answers: [String(total), fractionText(values[single], total), fractionText(total - values[excluded], total),
            fractionText(favorable, total)]
        };
      }))
  };
}

function v08Contingency(row, column, givenColumn = false) {
  const rowEvent = row === 0 ? 'R' : 'kein R';
  const colEvent = column === 0 ? 'V' : 'kein V';
  const event = givenColumn ? rowEvent : colEvent;
  const condition = givenColumn ? colEvent : rowEvent;
  return {
    columns: [
      { title: 'Personen insgesamt' },
      { title: `P(${rowEvent} und ${colEvent})`, detail: 'Zufällige Person, als Bruch.' },
      { title: `P(${event})`, detail: 'Zufällige Person, als Bruch.' },
      { title: `P(${event} | ${condition})`, detail: 'Nur in der Gruppe rechts vom Strich.' }
    ],
    items: () => [
      [2, 4, 3, 3], [3, 3, 2, 4], [4, 2, 4, 6], [2, 6, 4, 4], [5, 5, 2, 8], [2, 8, 6, 4],
      [6, 4, 3, 7], [4, 4, 2, 6], [3, 5, 3, 9], [4, 8, 2, 6], [5, 3, 4, 4], [4, 6, 6, 4],
      [2, 3, 9, 6], [6, 2, 4, 8], [4, 5, 6, 5], [4, 2, 5, 9]
    ].map(([radVerein, radOhne, ohneVerein, ohneOhne]) => {
      const cells = [[radVerein, radOhne], [ohneVerein, ohneOhne]];
      const rowTotals = [radVerein + radOhne, ohneVerein + ohneOhne];
      const columnTotals = [radVerein + ohneVerein, radOhne + ohneOhne];
      const total = rowTotals[0] + rowTotals[1];
      const overlap = cells[row][column];
      const marginal = givenColumn ? rowTotals[row] : columnTotals[column];
      const conditionedTotal = givenColumn ? columnTotals[column] : rowTotals[row];
      return {
        prompt: `Verein ja/nein · Rad ${radVerein}|${radOhne} · ohne Rad ${ohneVerein}|${ohneOhne}`,
        graph: {
          type: 'contingency',
          label: `Vierfeldertafel zu Rad und Verein. Mit Rad: ${radVerein} im Verein, ${radOhne} ohne Verein. Ohne Rad: ${ohneVerein} im Verein, ${ohneOhne} ohne Verein.`,
          cells, rowTotals, columnTotals, total
        },
        answers: [String(total), fractionText(overlap, total), fractionText(marginal, total), fractionText(overlap, conditionedTotal)]
      };
    })
  };
}

const PRESETS_V08 = [
  {
    id: 'bar-data', grade: 6, level: 'practice', name: 'Säulendiagramme lesen',
    description: 'Lies ab, wie die Kinder zur Schule kommen, und fasse die Daten zusammen.',
    inputLabel: 'Säulendiagramm',
    ...v08SchoolWays(1, 2, 3)
  },
  {
    id: 'laplace-marbles', grade: 8, level: 'practice', name: 'Wahrscheinlichkeit beim Ziehen',
    description: 'Berechne bei einem Zug Wahrscheinlichkeiten als Brüche.',
    context: 'Du ziehst eine Kugel. Jede Kugel hat die gleiche Chance. P steht für Wahrscheinlichkeit.',
    inputLabel: 'Kugeln im Beutel',
    ...v08MarbleProbability(0, 1, 2)
  },
  {
    id: 'contingency-table', grade: 10, level: 'challenge', name: 'Vierfeldertafeln',
    description: 'Berechne aus einer Vierfeldertafel Anzahlen und Wahrscheinlichkeiten aus der Gesamtgruppe und aus Teilgruppen.',
    context: 'R steht für Schulweg mit dem Rad, V für Mitgliedschaft im Verein. In P(… | …) steht rechts vom Strich die Bedingung.',
    inputLabel: 'Vierfeldertafel',
    ...v08Contingency(0, 0)
  }
];

const TASK_ROLLS_V08 = {
  'bar-data': [{
    count: 4,
    build: index => v08SchoolWays(...[[0, 1, 3], [2, 0, 1], [3, 0, 2], [1, 0, 2]][index])
  }],
  'laplace-marbles': [{
    count: 5,
    build: index => v08MarbleProbability(...[[0, 2, 1], [1, 0, 2], [0, 1, 0, 1], [1, 2, 1, 2], [2, 0, 2, 0]][index])
  }],
  'contingency-table': [{
    count: 4,
    build: index => v08Contingency(...[[0, 1], [1, 0], [1, 1], [0, 0, true]][index])
  }]
};


function angleKindV09(angle) {
  if (angle === 90) return "recht";
  return angle < 90 ? "spitz" : "stumpf";
}

const PRESETS_V09 = [
  {
    id: 'rectangles-v09',
    grade: 5,
    level: 'practice',
    name: 'Umfang und Fläche am Rechteck',
    description: 'Berechne mit den Seiten eines Rechtecks den Umfang, die Fläche und zwei weitere Maße.',
    context: 'a ist die Länge des Rechtecks, b ist die Breite.',
    inputLabel: 'Seiten des Rechtecks',
    columns: [
      { title: 'Umfang', detail: 'Gib den Umfang in cm an.' },
      { title: 'Flächeninhalt', detail: 'Gib die Fläche in cm² an.' },
      { title: 'Breite in mm' },
      { title: 'Fläche bei 2 · b', detail: 'Länge bleibt gleich. In cm².' }
    ],
    items: () => [[3, 2], [4, 2], [4, 3], [5, 2], [5, 3], [5, 4], [6, 2], [6, 3],
      [6, 4], [6, 5], [7, 2], [7, 3], [7, 4], [8, 3], [8, 4], [9, 5]].map(([a, b]) => ({
        prompt: `a = ${a} cm, b = ${b} cm`,
        answers: [`${2 * (a + b)} cm`, `${a * b} cm²`, `${10 * b} mm`, `${2 * a * b} cm²`]
      }))
  },
  {
    id: 'cuboids-v09',
    grade: 6,
    level: 'practice',
    name: 'Maße am Quader',
    description: 'Berechne Grundfläche, Volumen, Oberflächeninhalt und die Länge aller Kanten zusammen.',
    context: 'Die Grundfläche hat die Seiten a und b. Die Höhe ist c.',
    inputLabel: 'Kanten des Quaders',
    columns: [
      { title: 'Grundfläche', detail: 'Gib die Fläche in cm² an.' },
      { title: 'Volumen', detail: 'Gib das Volumen in cm³ an.' },
      { title: 'Oberflächeninhalt', detail: 'Gib die Fläche in cm² an.' },
      { title: 'Alle Kanten zusammen', detail: 'Gib die Gesamtlänge in cm an.' }
    ],
    items: () => [[2, 2, 2], [3, 2, 2], [4, 2, 2], [5, 2, 2], [3, 3, 2], [4, 3, 2],
      [5, 3, 2], [5, 4, 2], [3, 3, 3], [4, 3, 3], [4, 4, 3], [5, 4, 3], [6, 3, 3],
      [6, 4, 3], [6, 4, 4], [5, 5, 4]].map(([a, b, c]) => ({
        prompt: `a = ${a} cm, b = ${b} cm, c = ${c} cm`,
        answers: [`${a * b} cm²`, `${a * b * c} cm³`,
          `${2 * (a * b + a * c + b * c)} cm²`, `${4 * (a + b + c)} cm`]
      }))
  },
  {
    id: 'crossing-angles-v09',
    grade: 7,
    level: 'practice',
    name: 'Winkel an einer Geradenkreuzung',
    description: 'Bestimme Nebenwinkel und Scheitelwinkel an zwei sich schneidenden Geraden.',
    inputLabel: 'Zeichnung',
    columns: [
      { title: 'Winkel B', detail: 'Gib die Größe in Grad an.' },
      { title: 'Winkel C', detail: 'Gib die Größe in Grad an.' },
      { title: 'Winkel D', detail: 'Gib die Größe in Grad an.' },
      { title: 'Winkelart von B', detail: 'Schreibe spitz, recht oder stumpf.' }
    ],
    items: () => [30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 90, 100, 105, 115, 125, 135].map(angleA => {
      const adjacent = 180 - angleA;
      return {
        prompt: `A = ${angleA}°`,
        graph: {
          type: 'angles', kind: 'crossing', angleA,
          label: `Zwei Geraden schneiden sich. Die Winkel heißen im Uhrzeigersinn A, B, C und D. Winkel A misst ${angleA} Grad.`
        },
        answers: [`${adjacent}°`, `${angleA}°`, `${adjacent}°`, angleKindV09(adjacent)]
      };
    })
  },
  {
    id: 'triangle-angles-v09',
    grade: 8,
    level: 'practice',
    name: 'Winkel im Dreieck',
    description: 'Berechne Innen- und Außenwinkel. Ordne Winkel C ein und vergleiche die Innenwinkel.',
    inputLabel: 'Zeichnung',
    columns: [
      { title: 'Innenwinkel C', detail: 'Gib die Größe in Grad an.' },
      { title: 'Außenwinkel D', detail: 'Gib die Größe in Grad an.' },
      { title: 'Winkelart von C', detail: 'Schreibe spitz, recht oder stumpf.' },
      { title: 'Größter Innenwinkel', detail: 'Schreibe A, B oder C.' }
    ],
    items: () => [[30, 40], [25, 55], [35, 45], [35, 55], [40, 50], [30, 60], [50, 60],
      [45, 60], [55, 65], [60, 70], [65, 70], [50, 75], [40, 65], [70, 60], [75, 50], [65, 55]]
      .map(([angleA, angleB]) => {
        const angleC = 180 - angleA - angleB;
        const largest = [angleA, angleB, angleC].indexOf(Math.max(angleA, angleB, angleC));
        return {
          prompt: `A = ${angleA}°, B = ${angleB}°`,
          graph: {
            type: 'angles', kind: 'triangle', angleA, angleB,
            label: `Die Innenwinkel eines Dreiecks heißen A, B und C. A misst ${angleA} Grad und B misst ${angleB} Grad. D ist der eingezeichnete Nebenwinkel zu B.`
          },
          answers: [`${angleC}°`, `${180 - angleB}°`, angleKindV09(angleC), 'ABC'[largest]]
        };
      })
  }
];

export function lineSlopeTriangle(graph, root) {
  const { slope, intercept, run, rise, targetX } = graph;
  const markedAbscissae = [0, root, targetX];
  const choices = [];
  for (let leftX = -4; leftX + run <= 4; leftX += 1) {
    const rightX = leftX + run;
    const leftY = slope * leftX + intercept;
    const rightY = leftY + rise;
    if (!Number.isInteger(leftY) || Math.abs(leftY) > 4 || Math.abs(rightY) > 4) continue;
    const touchesAxis = leftY === 0 || rightX === 0;
    const touchesPoint = Number(markedAbscissae.includes(leftX)) + Number(markedAbscissae.includes(rightX));
    const proximityToCenter = Math.abs((leftX + rightX) / 2);
    const cost = Number(touchesAxis) * 12 + touchesPoint * 4 + proximityToCenter;
    choices.push({ leftX, leftY, rightX, rightY, cost });
  }
  return choices.sort((first, second) => first.cost - second.cost)[0];
}

function lineGraphTasks(targetX) {
  const label = String(targetX).replace("-", "−");
  return {
    columns: [
      { title: "Steigung m", detail: "Gib eine Zahl oder einen Bruch an." },
      { title: "y-Achsenabschnitt b", detail: "Lies den y-Wert bei x = 0 ab." },
      { title: "Nullstelle", detail: "Lies den x-Wert bei y = 0 ab." },
      { title: `Wert f(${label})`, detail: `Lies den y-Wert bei x = ${label} ab.` }
    ],
    items: () => [[-2, 1], [-1, 1], [-1, 2], [1, 2], [1, 1], [2, 1]].flatMap(([rise, run]) => {
      const slope = rise / run;
      return [-4, -3, -2, -1, 1, 2, 3, 4].flatMap(root => {
        const intercept = -slope * root;
        const value = slope * targetX + intercept;
        if (root === targetX || !Number.isInteger(intercept) || Math.abs(intercept) > 4 || Math.abs(value) > 4) return [];
        return [{
          prompt: "Gerade",
          graph: { type: "line", label: "Gerade im Koordinatensystem", slope, intercept, rise, run, targetX },
          answers: [fractionText(rise, run), String(intercept), String(root), String(value)]
        }];
      });
    })
  };
}

const PRESETS_V10 = [{
  id: "linear-graph", grade: 9, level: "practice", name: "Geraden am Graphen ablesen",
  description: "Lies Steigung, y-Achsenabschnitt, Nullstelle und einen Funktionswert am Graphen ab.",
  context: "m ist die Steigung. b ist der Schnittwert auf der y-Achse. f(x) steht für den y-Wert beim angegebenen x.",
  inputLabel: "Graph",
  ...lineGraphTasks(2)
}];

function portionsOfMeasures(unit, step, fractions) {
  return {
    columns: fractions.map(([numerator, denominator]) => ({ title: `${numerator}/${denominator}` })),
    items: () => Array.from({ length: 14 }, (_, index) => {
      const measure = step * (index + 1);
      return {
        prompt: `${measure} ${unit}`,
        answers: fractions.map(([numerator, denominator]) => `${measure / denominator * numerator} ${unit}`)
      };
    })
  };
}

const PORTION_SETS = [
  {
    label: "Fünftel und Zehntel",
    context: "Die ganze Größe ist ein Geldbetrag. Berechne die vier Bruchteile in Euro.",
    ...portionsOfMeasures("€", 10, [[1, 2], [1, 5], [3, 5], [7, 10]])
  },
  {
    label: "Zähler größer als 1",
    context: "Berechne die vier Bruchteile der ganzen Länge. Die Ergebnisse sind in Metern.",
    ...portionsOfMeasures("m", 12, [[2, 3], [3, 4], [5, 6], [7, 12]])
  }
];

export const PRESETS = [
  {
    id: 'natural',
    grade: 5,
    level: 'basic',
    name: 'Vier Grundrechenarten',
    description: 'Mit natürlichen Zahlen rechnen. Die vier Aufträge bleiben das ganze Spiel gleich.',
    inputLabel: 'Zahl'
  },
  {
    id: 'divisibility',
    grade: 5,
    level: 'practice',
    name: 'Malnehmen und Teilbarkeit',
    description: 'Vervielfache Zahlen und prüfe sie auf Teilbarkeit.',
    inputLabel: 'Zahl',
    columns: [
      { title: '· 2' },
      { title: '· 3' },
      { title: 'Teilbar durch 2?' },
      { title: 'Teilbar durch 3?' }
    ],
    items: () => Array.from({ length: 24 }, (_, index) => {
      const number = 7 + index;
      return {
        prompt: String(number),
        answers: [String(2 * number), String(3 * number), number % 2 === 0 ? 'Ja' : 'Nein', number % 3 === 0 ? 'Ja' : 'Nein']
      };
    })
  },
  {
    id: 'fractions',
    grade: 6,
    level: 'practice',
    name: 'Mit Brüchen rechnen',
    description: 'Einfache Brüche addieren, subtrahieren, ergänzen und vergleichen.',
    inputLabel: 'Bruch',
    columns: [
      { title: '+ 1/4' },
      { title: '− 1/4' },
      { title: 'Ergänze zur 1', detail: 'Welcher Bruch fehlt bis 1?' },
      { title: 'Vergleiche mit 1/2', detail: 'Schreibe <, = oder >.' }
    ],
    items: () => {
      const rounds = new Map();
      for (const denominator of [4, 8, 12, 16]) {
        const quarter = denominator / 4;
        for (let numerator = quarter; numerator <= 3 * quarter; numerator++) {
          const prompt = fractionText(numerator, denominator);
          const twiceNumerator = 2 * numerator;
          const comparison = twiceNumerator < denominator ? '<' : twiceNumerator === denominator ? '=' : '>';
          rounds.set(prompt, {
            prompt,
            answers: [
              fractionText(numerator + quarter, denominator),
              fractionText(numerator - quarter, denominator),
              fractionText(denominator - numerator, denominator),
              comparison
            ]
          });
        }
      }
      return [...rounds.values()];
    }
  },
  {
    id: 'signed',
    grade: 7,
    level: 'practice',
    name: 'Rechnen mit Vorzeichen',
    description: 'Positive und negative Dezimalzahlen mit allen vier Grundrechenarten.',
    inputLabel: 'Zahl',
    columns: [
      { title: '+ 1,5' },
      { title: '− 2,5' },
      { title: '· (−2)' },
      { title: ': (−2)' }
    ],
    items: () => Array.from({ length: 25 }, (_, index) => {
      const number = (index - 12) / 5;
      return {
        prompt: integerOrDecimal.format(number),
        answers: [number + 1.5, number - 2.5, -2 * number, number / -2]
          .map(result => integerOrDecimal.format(result === 0 ? 0 : result))
      };
    })
  },
  {
    id: 'percent',
    grade: 8,
    level: 'practice',
    name: 'Prozente und Preise',
    description: 'Prozentwerte berechnen und Preise mit Rabatt oder Aufschlag bestimmen.',
    inputLabel: 'Alter Preis',
    columns: [
      { title: '10 % vom Preis' },
      { title: '25 % vom Preis' },
      { title: 'Preis − 20 %' },
      { title: 'Preis + 10 %' }
    ],
    items: () => Array.from({ length: 20 }, (_, index) => {
      const price = (index + 1) * 20;
      return {
        prompt: `${price} €`,
        answers: [price / 10, price / 4, price * 4 / 5, price * 11 / 10].map(result => `${result} €`)
      };
    })
  },
  {
    id: 'roots',
    grade: 9,
    level: 'practice',
    name: 'Quadratwurzeln',
    description: 'Bestimme die ganzzahlige Wurzel und die beiden benachbarten Quadratzahlen.',
    inputLabel: 'Zahl',
    columns: [
      { title: 'Quadratwurzel' },
      { title: 'Doppelte Wurzel' },
      { title: 'Quadratzahl davor', detail: 'Größte Quadratzahl unter der Zahl.' },
      { title: 'Quadratzahl danach', detail: 'Kleinste Quadratzahl über der Zahl.' }
    ],
    items: () => Array.from({ length: 12 }, (_, index) => {
      const root = index + 2;
      return {
        prompt: String(root ** 2),
        answers: [root, 2 * root, (root - 1) ** 2, (root + 1) ** 2].map(String)
      };
    })
  },
  {
    id: 'linear',
    grade: 9,
    level: 'practice',
    name: 'Lineare Funktionen',
    description: 'Steigung und y-Achsenabschnitt erkennen und Funktionswerte berechnen.',
    inputLabel: 'Funktionsterm',
    columns: [
      { title: 'Steigung m' },
      { title: 'y-Achsenabschnitt b' },
      { title: 'Funktionswert f(2)' },
      { title: 'Funktionswert f(−1)' }
    ],
    items: () => [-3, -2, -1, 1, 2, 3].flatMap(slope => [-4, -2, 1, 3].map(intercept => {
      const coefficient = Math.abs(slope) === 1 ? '' : Math.abs(slope);
      const slopeTerm = `${slope < 0 ? '−' : ''}${coefficient}x`;
      const interceptTerm = `${intercept < 0 ? '−' : '+'} ${Math.abs(intercept)}`;
      return {
        prompt: `f(x) = ${slopeTerm} ${interceptTerm}`,
        answers: [slope, intercept, 2 * slope + intercept, -slope + intercept].map(String)
      };
    }))
  },
  {
    id: 'parabola',
    grade: 10,
    level: 'practice',
    name: 'Parabeln ablesen',
    description: 'Achsenschnittpunkte, Scheitelpunkt und Symmetrieachse aus Graphen ablesen.',
    inputLabel: 'Graph',
    columns: [
      { title: 'Schnittpunkte x-Achse', detail: 'Lies beide Punkte ab.' },
      { title: 'Schnittpunkt y-Achse' },
      { title: 'Scheitelpunkt' },
      { title: 'Symmetrieachse', detail: 'Gib die Gleichung der Achse an.' }
    ],
    items: () => [-1, 1].flatMap(a => [-2, -1, 0, 1, 2].flatMap(h => [1, 2].map(d => ({
      prompt: 'Parabel',
      graph: { a, h, d },
      answers: [
        `${pointText(h - d, 0)}, ${pointText(h + d, 0)}`,
        pointText(0, a * (h ** 2 - d ** 2)),
        pointText(h, -a * d ** 2),
        `x = ${h}`
      ]
    }))))
  },
  ...PRESETS_56,
  ...PRESETS_78,
  ...PRESETS_910,
  ...PRESETS_V08,
  ...PRESETS_V09,
  ...PRESETS_V10,
  {
    id: "parts-of-measures", grade: 6, level: "practice", name: "Bruchteile von Größen",
    description: "Berechne vier Bruchteile derselben Länge oder Geldsumme. Gib die Einheiten an.",
    context: "Die ganze Größe ist links vorgegeben. Berechne zu jedem Bruch den passenden Teil in derselben Einheit.",
    inputLabel: "Ganze Größe",
    ...portionsOfMeasures("m", 12, [[1, 2], [1, 3], [1, 4], [3, 4]])
  }
];

export const TITLE = "Stadt-Land-Mathe";
export const KLP = "https://lehrplannavigator.nrw.de/system/files/media/document/file/rs_m_klp_2022_06_17.pdf";
export const MODES = {
  call: { label: "Stopp-Ruf", instruction: "Wer zuerst alle vier Felder ausgefüllt hat, ruft „Stopp!“. Die Spielleitung stoppt die Runde." },
  timed: { label: "Zeitlimit", instruction: "Die Runde endet automatisch, sobald die Zeit abgelaufen ist." },
  manual: { label: "Ohne Zeitlimit", instruction: "Die Spielleitung entscheidet, wann die Runde endet." }
};
export const MULTI_STEP_TOPICS = ["arithmetic-chains", "simple-equations", "substitute-terms", "pythagoras", "trigonometry"];
export const LEVELS = { basic: "Einstieg", practice: "Übung", challenge: "Vertiefung" };
export const OPERATION_MODELS = {
  natural: {
    limits: NATURAL_LIMITS, sets: NATURAL_SETS, initialLimit: 100, limitLabel: "Natürliche Zahlen", minimum: 1,
    parse: value => value === "" ? NaN : Number(value),
    valid: isNaturalOperand, format: String, candidates: naturalCandidates, randomLevels: NATURAL_RANDOM_LEVELS,
    invalidMessage: limit => `Gib für jeden Auftrag eine ganze Zahl von 1 bis ${limit.toLocaleString("de-DE")} ein.`
  },
  "decimal-numbers": {
    limits: DECIMAL_LIMITS, sets: DECIMAL_SETS, initialLimit: 10, limitLabel: "Dezimalzahlen", minimum: 0,
    parse: decimalUnits, valid: decimalOperand, format: decimalText, candidates: decimalCandidates, randomLevels: DECIMAL_RANDOM_LEVELS,
    invalidMessage: limit => `Gib positive Zahlen bis ${limit} mit höchstens zwei Nachkommastellen ein.`
  }
};
const TASK_SET_PERCENTAGES_56 = [5, 8, 10, 12, 15, 20, 24, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 95];

function grade56Comparison(left, right) {
  if (left < right) return '<';
  return left > right ? '>' : '=';
}

const TASK_SETS_56 = {
  'place-value': [
    {
      label: 'Hunderter und Quersumme',
      description: 'Bestimme die Nachbarhunderter, runde die Zahl und berechne ihre Quersumme.',
      columns: [
        { title: 'Hunderter davor' },
        { title: 'Hunderter danach' },
        { title: 'Auf Hunderter runden' },
        { title: 'Quersumme', detail: 'Addiere die Ziffern.' }
      ],
      items: () => [108, 117, 129, 145, 152, 196, 204, 215, 230, 264, 297, 309, 341, 385, 407, 458, 501, 555, 682, 799]
        .map(number => ({
          prompt: String(number),
          answers: [
            Math.floor(number / 100) * 100,
            Math.ceil(number / 100) * 100,
            Math.round(number / 100) * 100,
            Math.floor(number / 100) + Math.floor(number / 10) % 10 + number % 10
          ].map(String)
        }))
    },
    {
      label: 'Ziffern tauschen und ergänzen',
      description: 'Vertausche Ziffern, rechne mit Zehnern und Hundertern und ergänze zum Zielwert.',
      columns: [
        { title: 'H und E vertauschen', detail: 'Tausche Hunderter- und Einerziffer.' },
        { title: '+ 1 Zehner' },
        { title: '− 1 Hunderter' },
        { title: 'Ergänze zu 1.000', detail: 'Welche Zahl fehlt?' }
      ],
      items: () => [108, 117, 129, 145, 152, 196, 204, 215, 231, 264, 297, 309, 341, 385, 407, 458, 501, 547, 682, 793]
        .map(number => {
          const prompt = String(number);
          return { prompt, answers: [[...prompt].reverse().join(''), String(number + 10), String(number - 100), String(1000 - number)] };
        })
    }
  ],
  'arithmetic-chains': [
    {
      label: 'Vorwärts rechnen',
      columns: [
        { title: '· 3, dann − 4' },
        { title: '+ 8, dann : 4' },
        { title: ': 2, dann + 9' },
        { title: '− 4, dann · 2' }
      ],
      items: () => Array.from({ length: 20 }, (_, index) => {
        const number = 8 + 4 * index;
        return { prompt: String(number), answers: [number * 3 - 4, (number + 8) / 4, number / 2 + 9, (number - 4) * 2].map(String) };
      })
    },
    {
      label: 'Rückwärts zur Startzahl',
      inputLabel: 'Ergebnis',
      description: 'Vom Ergebnis aus zurückrechnen und für jede Kette die Startzahl finden.',
      context: 'Links steht das Ergebnis. Finde für jede Rechenkette die Startzahl.',
      columns: [
        { title: 'Start zu + 6, dann · 2' },
        { title: 'Start zu · 2, dann + 8' },
        { title: 'Start zu : 2, dann + 3' },
        { title: 'Start zu − 3, dann · 3' }
      ],
      items: () => Array.from({ length: 20 }, (_, index) => {
        const result = 18 + 6 * index;
        return { prompt: String(result), answers: [result / 2 - 6, (result - 8) / 2, (result - 3) * 2, result / 3 + 3].map(String) };
      })
    }
  ],
  divisibility: [
    {
      label: 'Teilbarkeit durch 2, 5 und 10',
      columns: [
        { title: '· 5' },
        { title: 'Teilbar durch 2?' },
        { title: 'Teilbar durch 5?' },
        { title: 'Teilbar durch 10?' }
      ],
      items: () => Array.from({ length: 24 }, (_, index) => {
        const number = 16 + index;
        const divisibility = [2, 5, 10].map(divisor => number % divisor === 0 ? 'Ja' : 'Nein');
        return { prompt: String(number), answers: [String(number * 5), ...divisibility] };
      })
    },
    {
      label: 'Teilbarkeit durch 3, 6 und 15',
      columns: [
        { title: '· 4' },
        { title: 'Teilbar durch 3?' },
        { title: 'Teilbar durch 6?', detail: 'Prüfe auf Teilbarkeit durch 2 und 3.' },
        { title: 'Teilbar durch 15?', detail: 'Prüfe auf Teilbarkeit durch 3 und 5.' }
      ],
      items: () => [12, 14, 15, 18, 19, 20, 21, 24, 25, 27, 30, 32, 33, 36, 39, 40, 42, 45, 48, 50]
        .map(number => {
          const divisibility = [3, 6, 15].map(divisor => number % divisor === 0 ? 'Ja' : 'Nein');
          return { prompt: String(number), answers: [String(number * 4), ...divisibility] };
        })
    }
  ],
  'fraction-decimal-percent': [
    {
      label: 'Von der Dezimalzahl aus',
      inputLabel: 'Dezimalzahl',
      columns: [
        { title: 'Bruch mit Nenner 100' },
        { title: 'Ganz gekürzter Bruch' },
        { title: 'Als Prozentzahl' },
        { title: 'Ergänze zur 1', detail: 'Gib eine Dezimalzahl an.' }
      ],
      items: () => TASK_SET_PERCENTAGES_56.map(percent => ({
        prompt: integerOrDecimal.format(percent / 100),
        answers: [`${percent}/100`, fractionText(percent, 100), `${percent} %`, integerOrDecimal.format((100 - percent) / 100)]
      }))
    },
    {
      label: 'Von der Prozentzahl aus',
      inputLabel: 'Prozentzahl',
      description: 'Gib den Anteil als Bruch und als Dezimalzahl an und vergleiche ihn mit dem angegebenen Prozentsatz.',
      columns: [
        { title: 'Bruch mit Nenner 100' },
        { title: 'Als Dezimalzahl' },
        { title: 'Ganz gekürzter Bruch' },
        { title: 'Vergleiche mit 50 %', detail: 'Schreibe <, = oder >.' }
      ],
      items: () => TASK_SET_PERCENTAGES_56.map(percent => ({
        prompt: `${percent} %`,
        answers: [`${percent}/100`, integerOrDecimal.format(percent / 100), fractionText(percent, 100), grade56Comparison(percent, 50)]
      }))
    }
  ],
  'length-units': [
    {
      label: 'Von Millimetern aus',
      columns: [
        { title: 'In Zentimetern' },
        { title: 'In Dezimetern' },
        { title: 'In cm und mm', detail: 'Ganze cm, Rest in mm.' },
        { title: 'Ergänze auf 50 cm', detail: 'Wie viele Millimeter fehlen?' }
      ],
      items: () => [7, 12, 16, 23, 38, 45, 57, 76, 82, 95, 106, 115, 129, 139, 151, 185, 231, 298, 307, 415]
        .map(millimeters => ({
          prompt: `${millimeters} mm`,
          answers: [
            `${integerOrDecimal.format(millimeters / 10)} cm`,
            `${integerOrDecimal.format(millimeters / 100)} dm`,
            `${Math.floor(millimeters / 10)} cm ${millimeters % 10} mm`,
            `${500 - millimeters} mm`
          ]
        }))
    },
    {
      label: 'Von Metern aus',
      columns: [
        { title: 'In Millimetern' },
        { title: 'In Zentimetern' },
        { title: 'In m und cm', detail: 'Ganze m, Rest in cm.' },
        { title: 'Ergänze auf 3 m', detail: 'Wie viele Zentimeter fehlen?' }
      ],
      items: () => [105, 109, 112, 115, 119, 124, 137, 142, 150, 161, 168, 175, 186, 195, 205, 217, 225, 238, 250, 278]
        .map(centimeters => ({
          prompt: `${integerOrDecimal.format(centimeters / 100)} m`,
          answers: [
            `${centimeters * 10} mm`,
            `${centimeters} cm`,
            `${Math.floor(centimeters / 100)} m ${centimeters % 100} cm`,
            `${300 - centimeters} cm`
          ]
        }))
    }
  ],
  'fractions-advanced': [
    {
      label: 'Brüche größer als 1',
      description: 'Schreibe den Bruch als gemischte Zahl, addiere, subtrahiere und ergänze zum Zielwert.',
      columns: [
        { title: 'Als gemischte Zahl' },
        { title: '− 3/4' },
        { title: '+ 1/6' },
        { title: 'Ergänze zur 3', detail: 'Welcher Bruch fehlt?' }
      ],
      items: () => Array.from({ length: 22 }, (_, index) => 13 + index).filter(numerator => numerator !== 24)
        .map(numerator => ({
          prompt: fractionText(numerator, 12),
          answers: [
            `${Math.floor(numerator / 12)} ${fractionText(numerator % 12, 12)}`,
            fractionText(numerator - 9, 12),
            fractionText(numerator + 2, 12),
            fractionText(36 - numerator, 12)
          ]
        }))
    },
    {
      label: 'Abstand und Vergleich',
      columns: [
        { title: '+ 3/10' },
        { title: '− 1/5' },
        { title: 'Abstand zu 1/2', detail: 'Gib den Abstand als Bruch an.' },
        { title: '1/4 < Bruch < 3/4?', detail: 'Antworte mit ja oder nein.' }
      ],
      items: () => [5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19].map(numerator => ({
        prompt: fractionText(numerator, 20),
        answers: [
          fractionText(numerator + 6, 20),
          fractionText(numerator - 4, 20),
          fractionText(Math.abs(numerator - 10), 20),
          numerator > 5 && numerator < 15 ? 'Ja' : 'Nein'
        ]
      }))
    }
  ],
  fractions: [
    {
      label: 'Brüche addieren und vergleichen',
      description: 'Addiere und subtrahiere Brüche. Bestimme einen Abstand und vergleiche Brüche.',
      columns: [
        { title: '+ 1/8' },
        { title: '− 1/8' },
        { title: 'Abstand zu 1/2', detail: 'Gib den Abstand als Bruch an.' },
        { title: 'Vergleiche mit 3/4', detail: 'Schreibe <, = oder >.' }
      ],
      items: () => [3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14].map(numerator => ({
        prompt: fractionText(numerator, 16),
        answers: [
          fractionText(numerator + 2, 16),
          fractionText(numerator - 2, 16),
          fractionText(Math.abs(numerator - 8), 16),
          grade56Comparison(numerator, 12)
        ]
      }))
    },
    {
      label: 'Kürzen und erweitern',
      description: 'Kürze und erweitere Brüche. Ergänze einen Bruch bis zur 1.',
      columns: [
        { title: 'Kürze mit 2' },
        { title: 'Kürze vollständig' },
        { title: 'Erweitere mit 3' },
        { title: 'Ergänze zur 1', detail: 'Welcher Bruch fehlt?' }
      ],
      items: () => [[4, 12], [8, 12], [4, 16], [8, 16], [12, 16], [4, 20], [8, 20], [12, 20], [16, 20],
        [4, 24], [8, 24], [12, 24], [16, 24], [20, 24], [6, 18], [12, 18], [6, 24], [18, 24]]
        .map(([numerator, denominator]) => ({
          prompt: `${numerator}/${denominator}`,
          answers: [
            `${numerator / 2}/${denominator / 2}`,
            fractionText(numerator, denominator),
            `${numerator * 3}/${denominator * 3}`,
            fractionText(denominator - numerator, denominator)
          ]
        }))
    }
  ]
};

const TASK_SETS_78 = (() => {
  const steps = Array.from({ length: 16 }, (_, index) => index + 1);
  const signedValues = steps.map(value => value - 8);
  const smallFractions = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5],
    [3, 5], [4, 5], [1, 6], [5, 6], [3, 8], [5, 8]];
  const decimal = value => integerOrDecimal.format(value === 0 ? 0 : value);
  const money = cents => (cents / 100).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }) + ' €';
  const euros = amount => `${amount} €`;
  const minutes = value => `${value} min`;
  const percent = value => `${value} %`;
  const showFraction = ([numerator, denominator]) => fractionText(numerator, denominator);

  function makeSet(label, values, fields, { formatPrompt = String, ...metadata } = {}) {
    return {
      label,
      ...metadata,
      columns: fields.map(([title, , detail]) => detail ? { title, detail } : { title }),
      items: () => values.map(value => ({
        prompt: formatPrompt(value),
        answers: fields.map(([, solve]) => String(solve(value)))
      }))
    };
  }

  function notebookSet(referenceCount, targetCounts) {
    const centsPerHeft = steps.map(value => 45 + value * 5);
    return makeSet(`Ausgehend von ${referenceCount} Heften`, centsPerHeft,
      targetCounts.map(count => [
        `Preis für ${count} ${count === 1 ? 'Heft' : 'Hefte'}`,
        cents => money(cents * count)
      ]), {
        inputLabel: `Preis für ${referenceCount} Hefte`,
        description: `Berechne aus dem Preis für ${referenceCount} Hefte die Preise für andere Anzahlen.`,
        formatPrompt: cents => money(cents * referenceCount)
      });
  }

  function pumpSet(referenceCount, targetCounts, times) {
    return makeSet(`Ausgehend von ${referenceCount} Pumpen`, times,
      targetCounts.map(count => [
        `Zeit bei ${count} ${count === 1 ? 'Pumpe' : 'Pumpen'}`,
        time => minutes(time * referenceCount / count)
      ]), {
        inputLabel: `Zeit bei ${referenceCount} Pumpen`,
        formatPrompt: minutes
      });
  }

  return {
    'signed-integers': [
      makeSet('Abstände und Vergleiche', signedValues, [
        ['Abstand zu −3', value => Math.abs(value + 3)],
        ['Abstand zu 4', value => Math.abs(value - 4)],
        ['Kleiner als −2?', value => value < -2 ? 'Ja' : 'Nein'],
        ['Größer als 3?', value => value > 3 ? 'Ja' : 'Nein']
      ], { description: 'Bestimme Abstände auf der Zahlengeraden und vergleiche ganze Zahlen.' }),
      makeSet('Rechnen mit ganzen Zahlen', signedValues.map(value => 2 * value), [
        ['+ (−7)', value => value - 7],
        ['− (−3)', value => value + 3],
        ['· (−2)', value => -2 * value],
        [': 2', value => value / 2]
      ], { description: 'Rechne in allen vier Grundrechenarten mit ganzen Zahlen.' })
    ],
    'proportional-notebooks': [
      notebookSet(5, [1, 2, 4, 15]),
      notebookSet(2, [1, 4, 5, 8])
    ],
    'simple-equations': [
      makeSet('Gleichungen mit 2x und 4x', signedValues.map(value => 4 * value), [
        ['x − 4 = n', value => value + 4, 'Bestimme x.'],
        ['x + 7 = n', value => value - 7, 'Bestimme x.'],
        ['2x − 4 = n', value => (value + 4) / 2, 'Bestimme x.'],
        ['4x = n', value => value / 4, 'Bestimme x.']
      ]),
      makeSet('Dreifache und Klammern', signedValues.map(value => 6 * value), [
        ['3x = n', value => value / 3, 'Bestimme x.'],
        ['x − 8 = n', value => value + 8, 'Bestimme x.'],
        ['3(x + 1) = n', value => value / 3 - 1, 'Bestimme x.'],
        ['2x + 2 = n', value => (value - 2) / 2, 'Bestimme x.']
      ])
    ],
    'fraction-transfer': [
      makeSet('Drittel und Ergänzen', smallFractions, [
        ['· 3/4', ([a, b]) => fractionText(3 * a, 4 * b)],
        [': 1/3', ([a, b]) => fractionText(3 * a, b)],
        ['Anteil von 1/2 l', ([a, b]) => fractionText(a, 2 * b) + ' l', 'Gib den Bruchteil in Litern an.'],
        ['Ergänze zu 1', ([a, b]) => fractionText(b - a, b), 'Schreibe den fehlenden Bruch.']
      ], {
        description: 'Multipliziere und dividiere Brüche. Berechne einen Anteil und ergänze den Bruch bis 1.',
        formatPrompt: showFraction
      }),
      makeSet('Viertel und Faktor bis 1/2', smallFractions, [
        ['· 3/2', ([a, b]) => fractionText(3 * a, 2 * b)],
        [': 1/4', ([a, b]) => fractionText(4 * a, b)],
        ['Anteil von 1/4 l', ([a, b]) => fractionText(a, 4 * b) + ' l', 'Gib den Bruchteil in Litern an.'],
        ['Faktor bis 1/2', ([a, b]) => fractionText(b, 2 * a), 'Bruch · x = 1/2. Bestimme x.']
      ], {
        description: 'Multipliziere und dividiere Brüche. Berechne einen Anteil und finde den Faktor bis 1/2.',
        formatPrompt: showFraction
      })
    ],
    'intro-percent': [
      makeSet('Zehntel und Viertel', steps.map(value => 20 * value),
        [10, 20, 25, 40].map(rate => [
          `${rate} % vom Grundwert`, base => base * rate / 100
        ])),
      makeSet('Prozentsätze ab 15 %', steps.map(value => 20 * value),
        [15, 30, 60, 90].map(rate => [
          `${rate} % vom Grundwert`, base => base * rate / 100
        ]))
    ],
    'inverse-pumps': [
      pumpSet(4, [1, 2, 8, 12], steps.map(value => 6 * value)),
      pumpSet(12, [2, 3, 6, 8], steps.map(value => 2 * (value + 3)))
    ],
    'substitute-terms': [
      makeSet('Summen und Klammern', signedValues, [
        ['2x + 7', x => 2 * x + 7],
        ['9 + 3x', x => 9 + 3 * x],
        ['(x + 2)²', x => (x + 2) ** 2],
        ['5(x + 1) − x', x => 5 * (x + 1) - x]
      ]),
      makeSet('Vorzeichen und Produkte', signedValues, [
        ['−3x + 2', x => -3 * x + 2],
        ['7 − 4x', x => 7 - 4 * x],
        ['x(x + 1)', x => x * (x + 1)],
        ['4 − 2(x + 3)', x => 4 - 2 * (x + 3)]
      ])
    ],
    'percent-inverse': [
      makeSet('Hälfte und Zehntel', steps.map(value => 2 * value), [
        ['Grundwert bei 10 %', value => 10 * value, 'W entspricht 10 %.'],
        ['Grundwert bei 50 %', value => 2 * value, 'W entspricht 50 %.'],
        ['Satz bei G = 40', value => percent(5 * value / 2), 'Gib den Prozentsatz an.'],
        ['Satz bei G = 50', value => percent(2 * value), 'Gib den Prozentsatz an.']
      ]),
      makeSet('Drei Viertel und zwei Fünftel', steps.slice(0, 10).map(value => 6 * value), [
        ['Grundwert bei 75 %', value => 4 * value / 3, 'W entspricht 75 %.'],
        ['Grundwert bei 40 %', value => 5 * value / 2, 'W entspricht 40 %.'],
        ['Satz bei G = 60', value => percent(5 * value / 3), 'Gib den Prozentsatz an.'],
        ['Satz bei G = 150', value => percent(2 * value / 3), 'Gib den Prozentsatz an.']
      ])
    ],
    signed: [
      makeSet('Zehntel und Teilen durch 4', signedValues.map(value => 4 * value), [
        ['+ (−0,7)', tenths => decimal((tenths - 7) / 10)],
        ['− (−0,4)', tenths => decimal((tenths + 4) / 10)],
        ['· 5', tenths => decimal(tenths / 2)],
        [': 4', tenths => decimal(tenths / 40)]
      ], { formatPrompt: tenths => decimal(tenths / 10) }),
      makeSet('Vorzeichen und Zehner', signedValues.map(value => 3 * value), [
        ['+ 0,3', tenths => decimal((tenths + 3) / 10)],
        ['− 1,2', tenths => decimal((tenths - 12) / 10)],
        ['· 10', tenths => decimal(tenths)],
        [': (−3)', tenths => decimal(-tenths / 30)]
      ], { formatPrompt: tenths => decimal(tenths / 10) })
    ],
    percent: [
      makeSet('Ein Viertel weniger oder mehr', steps.map(value => 20 * value), [
        ['5 % vom Preis', value => euros(value / 20)],
        ['50 % vom Preis', value => euros(value / 2)],
        ['Preis − 25 %', value => euros(3 * value / 4)],
        ['Preis + 25 %', value => euros(5 * value / 4)]
      ], { formatPrompt: euros }),
      makeSet('Fünftel, Rabatt und Aufschlag', steps.map(value => 20 * value), [
        ['20 % vom Preis', value => euros(value / 5)],
        ['40 % vom Preis', value => euros(2 * value / 5)],
        ['Preis − 30 %', value => euros(7 * value / 10)],
        ['Preis + 50 %', value => euros(3 * value / 2)]
      ], { formatPrompt: euros })
    ]
  };
})();

function taskSetPower(base, exponent) {
  return String(base) + Array.from(String(exponent), digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(digit)]).join('');
}

function taskSetParabolaTerm(a, h, k) {
  const shift = h === 0 ? 'x²' : `(x ${h < 0 ? '+' : '−'} ${Math.abs(h)})²`;
  const vertical = k === 0 ? '' : ` ${k < 0 ? '−' : '+'} ${Math.abs(k)}`;
  return `f(x) = ${a < 0 ? '−' : ''}${shift}${vertical}`;
}

function taskSetLinearTerm(m, b) {
  const coefficient = Math.abs(m) === 1 ? '' : Math.abs(m);
  const intercept = b === 0 ? '' : ` ${b < 0 ? '−' : '+'} ${Math.abs(b)}`;
  return `f(x) = ${m < 0 ? '−' : ''}${coefficient}x${intercept}`;
}

const TASK_SETS_910 = {
  powers: [
    {
      label: 'Quadrate und Abstände',
      inputLabel: 'Zahl a',
      description: 'Berechne die drei angegebenen Quadratzahlen und bestimme den gefragten Abstand.',
      columns: [
        { title: 'Quadrat von a' },
        { title: 'Quadrat von a − 1' },
        { title: 'Quadrat von a + 1' },
        { title: 'Abstand zum nächsten', detail: 'Rechne (a + 1)² − a².' }
      ],
      items: () => Array.from({ length: 10 }, (_, index) => {
        const a = index + 3;
        return { prompt: `a = ${a}`, answers: [a ** 2, (a - 1) ** 2, (a + 1) ** 2, 2 * a + 1].map(String) };
      })
    },
    {
      label: 'Potenzgesetze mit gleicher Basis',
      inputLabel: 'Zwei Potenzen',
      description: 'Multipliziere, dividiere und potenziere. Gib alle Ergebnisse als Potenzen an.',
      context: 'Die erste Potenz steht links. Verwende dieselbe Basis wie in der Vorgabe.',
      columns: [
        { title: 'Produkt', detail: 'Multipliziere die beiden Potenzen.' },
        { title: 'Quotient', detail: 'Teile die erste durch die zweite.' },
        { title: 'Erste Potenz quadriert' },
        { title: 'Zweite Potenz hoch 3' }
      ],
      items: () => [2, 3].flatMap(base => [3, 4, 5].flatMap(first => [1, 2].map(second => ({
        prompt: `${taskSetPower(base, first)} und ${taskSetPower(base, second)}`,
        answers: [first + second, first - second, 2 * first, 3 * second].map(exponent => taskSetPower(base, exponent))
      }))))
    }
  ],
  pythagoras: [
    {
      label: 'Rechten Winkel prüfen',
      inputLabel: 'Drei Seiten',
      description: 'Prüfe mit der Umkehrung des Satzes des Pythagoras, ob das Dreieck rechtwinklig ist.',
      context: 'c ist die längste Seite. Die drei Längen sind in cm angegeben.',
      columns: [
        { title: 'a²', detail: 'Gib das Ergebnis in cm² an.' },
        { title: 'a² + b²', detail: 'Gib das Ergebnis in cm² an.' },
        { title: 'c²', detail: 'Gib das Ergebnis in cm² an.' },
        { title: 'Rechtwinklig?', detail: 'Schreibe ja oder nein.' }
      ],
      items: () => [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]]
        .flatMap(([a, b, hypotenuse]) => [hypotenuse, hypotenuse + 1].map(c => ({
          prompt: `a = ${a}, b = ${b}, c = ${c}`,
          answers: [`${a ** 2} cm²`, `${a ** 2 + b ** 2} cm²`, `${c ** 2} cm²`, c === hypotenuse ? 'Ja' : 'Nein']
        })))
    },
    {
      label: 'Rechteck mit Diagonale',
      description: 'Bestimme aus einer Seite und der Diagonale die zweite Seite des Rechtecks.',
      context: 'a und b sind die Rechteckseiten. d ist die Diagonale.',
      inputLabel: 'Seite und Diagonale',
      columns: [
        { title: 'b²', detail: 'Gib das Ergebnis in cm² an.' },
        { title: 'Seite b', detail: 'Gib die Länge in cm an.' },
        { title: 'Umfang', detail: 'Gib die Länge in cm an.' },
        { title: 'Fläche', detail: 'Gib das Ergebnis in cm² an.' }
      ],
      items: () => [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]]
        .flatMap(([first, second, diagonal]) => [[first, second], [second, first]].map(([a, b]) => ({
          prompt: `a = ${a} cm, d = ${diagonal} cm`,
          answers: [`${b ** 2} cm²`, `${b} cm`, `${2 * (a + b)} cm`, `${a * b} cm²`]
        })))
    }
  ],
  'exponential-growth': [
    {
      label: 'Verdoppeln und Halbieren',
      description: 'Erkenne Verdopplung oder Halbierung und berechne die Werte nach mehreren Schritten.',
      context: 't gibt die Zahl der Schritte an.',
      columns: [
        { title: 'Faktor pro Schritt' },
        { title: 'Wert f(2)' },
        { title: 'Wert f(3)' },
        { title: 'Änderung in %', detail: 'Gib das Vorzeichen mit an.' }
      ],
      items: () => [8, 16, 24, 32, 40, 48].flatMap(start => [0.5, 2].map(factor => ({
        prompt: `f(t) = ${start} · ${integerOrDecimal.format(factor)}ᵗ`,
        answers: [integerOrDecimal.format(factor), String(start * factor ** 2), String(start * factor ** 3), factor === 2 ? '+100 %' : '−50 %']
      })))
    },
    {
      label: 'Wachstumsfaktor aus zwei Werten',
      inputLabel: 'Zwei Funktionswerte',
      description: 'Ermittle den Wachstumsfaktor aus Startwert und Folgewert.',
      context: 'Der Faktor bleibt in jedem Schritt gleich.',
      columns: [
        { title: 'Faktor pro Schritt' },
        { title: 'Änderung in %', detail: 'Gib das Vorzeichen mit an.' },
        { title: 'Wert f(2)' },
        { title: 'Funktionsterm', detail: 'Gib f(t) an.' }
      ],
      items: () => [16, 32, 48].flatMap(start => [2, 3, 5, 6].map(quarters => {
        const factor = integerOrDecimal.format(quarters / 4);
        const rate = (quarters - 4) * 25;
        return {
          prompt: `f(0) = ${start}, f(1) = ${start * quarters / 4}`,
          answers: [factor, `${rate > 0 ? '+' : '−'}${Math.abs(rate)} %`, String(start * quarters ** 2 / 16), `f(t) = ${start} · ${factor}ᵗ`]
        };
      }))
    }
  ],
  'parabola-expression': [
    {
      label: 'Scheitelpunkt und Wertetabelle',
      description: 'Lies den Scheitelpunkt aus dem Term ab und setze drei kleine x-Werte ein.',
      columns: [
        { title: 'Scheitelpunkt' },
        { title: 'Wert f(−1)' },
        { title: 'Wert f(0)' },
        { title: 'Wert f(1)' }
      ],
      items: () => [-1, 1].flatMap(a => [-2, 0, 2].flatMap(h => [-2, 1].map(k => ({
        prompt: taskSetParabolaTerm(a, h, k),
        answers: [pointText(h, k), ...[-1, 0, 1].map(x => String(a * (x - h) ** 2 + k))]
      }))))
    },
    {
      label: 'Term aus dem Scheitelpunkt',
      inputLabel: 'Scheitel und Öffnung',
      description: 'Stelle den Term aus Scheitelpunkt und Öffnungsrichtung auf.',
      context: 'Alle Parabeln sind gleich breit wie die Normalparabel.',
      columns: [
        { title: 'Funktionsterm', detail: 'Gib f(x) an.' },
        { title: 'Symmetrieachse', detail: 'Gib die Gleichung der Achse an.' },
        { title: 'Punkt auf y-Achse' },
        { title: 'Wert f(2)' }
      ],
      items: () => [-1, 1].flatMap(a => [-1, 1, 2].flatMap(h => [-2, 1].map(k => ({
        prompt: `S${pointText(h, k)}, Öffnung ${a < 0 ? 'unten' : 'oben'}`,
        answers: [taskSetParabolaTerm(a, h, k), `x = ${h}`, pointText(0, a * h ** 2 + k), String(a * (2 - h) ** 2 + k)]
      }))))
    }
  ],
  trigonometry: [
    {
      label: 'Seiten aus Sinus und Kosinus',
      inputLabel: 'Verhältnisse und c',
      description: 'Bestimme die beiden Katheten aus Sinus, Kosinus und Hypotenuse.',
      context: 'C ist der rechte Winkel, α der Winkel bei A. a liegt gegenüber von A, c ist die Hypotenuse.',
      columns: [
        { title: 'Gegenkathete a', detail: 'Gib die Länge in cm an.' },
        { title: 'Ankathete b', detail: 'Gib die Länge in cm an.' },
        { title: 'Tangens bei A', detail: 'Gib einen gekürzten Bruch an.' },
        { title: 'Umfang', detail: 'Gib die Länge in cm an.' }
      ],
      items: () => [[3, 4, 5, [1, 2, 3]], [5, 12, 13, [1, 2]]]
        .flatMap(([first, second, c, scales]) => [[first, second], [second, first]].flatMap(([a, b]) => scales.map(scale => ({
          prompt: `sin α = ${fractionText(a, c)}, cos α = ${fractionText(b, c)}, c = ${scale * c} cm`,
          answers: [`${scale * a} cm`, `${scale * b} cm`, fractionText(a, b), `${scale * (a + b + c)} cm`]
        }))))
    },
    {
      label: 'Tangens und 45°',
      inputLabel: 'Tangens und Seite b',
      description: 'Nutze den Tangens, um die Gegenkathete zu berechnen und den Winkel mit 45° zu vergleichen.',
      context: 'C ist der rechte Winkel. α liegt bei A, β bei B. a liegt gegenüber von A, b gegenüber von B.',
      columns: [
        { title: 'Gegenkathete a', detail: 'Gib die Länge in cm an.' },
        { title: 'Tangens bei B', detail: 'Gib den genauen Wert an.' },
        { title: 'Winkel A zu 45°', detail: 'Schreibe <, = oder >.' },
        { title: 'Fläche', detail: 'Gib das Ergebnis in cm² an.' }
      ],
      items: () => [[1, 2], [2, 1], [2, 3], [3, 2], [1, 1]].flatMap(([a, b]) => [3, 4].map(scale => ({
        prompt: `tan α = ${fractionText(a, b)}, b = ${scale * b} cm`,
        answers: [`${scale * a} cm`, fractionText(b, a), a === b ? '=' : a > b ? '>' : '<', `${integerOrDecimal.format(scale ** 2 * a * b / 2)} cm²`]
      })))
    }
  ],
  roots: [
    {
      label: 'Mit zwei Quadratwurzeln rechnen',
      inputLabel: 'Zwei Wurzeln',
      description: 'Bestimme beide Wurzeln und rechne mit ihren ganzzahligen Werten.',
      context: 'Die erste Wurzel steht links. Ziehe bei der Differenz die zweite von der ersten ab.',
      columns: [
        { title: 'Summe' },
        { title: 'Differenz' },
        { title: 'Produkt' },
        { title: 'Quotient', detail: 'Teile die erste durch die zweite.' }
      ],
      items: () => [4, 6, 8, 10, 12].flatMap(first => [2, 3].map(second => ({
        prompt: `√${first ** 2} und √${second ** 2}`,
        answers: [String(first + second), String(first - second), String(first * second), fractionText(first, second)]
      })))
    },
    {
      label: 'Quadratgleichungen mit zwei Lösungen',
      inputLabel: 'Zahl n',
      description: 'Bestimme beide Lösungen von x² = n und nutze sie für verwandte Aufgaben.',
      context: 'Löst x² = n. In der letzten Spalte geht es um die Gleichung x² = 9 · n.',
      columns: [
        { title: 'Positive Lösung' },
        { title: 'Negative Lösung' },
        { title: 'Abstand der Lösungen', detail: 'Bestimme den Abstand auf der Zahlengeraden.' },
        { title: 'Positiv bei 9 · n', detail: 'Löse x² = 9 · n für x > 0.' }
      ],
      items: () => Array.from({ length: 10 }, (_, index) => {
        const root = index + 2;
        return { prompt: `n = ${root ** 2}`, answers: [root, -root, 2 * root, 3 * root].map(String) };
      })
    }
  ],
  linear: [
    {
      label: 'Gerade aus zwei Werten',
      inputLabel: 'Zwei Funktionswerte',
      description: 'Ermittle aus zwei Funktionswerten die Steigung und den Term der Geraden.',
      context: 'Die Funktion ist linear.',
      columns: [
        { title: 'Steigung m' },
        { title: 'Achsenabschnitt b' },
        { title: 'Funktionsterm', detail: 'Gib f(x) an.' },
        { title: 'Wert f(1)' }
      ],
      items: () => [-3, -2, -1, 1, 2, 3].flatMap(m => [-2, 1, 3].map(b => ({
        prompt: `f(0) = ${b}, f(2) = ${2 * m + b}`,
        answers: [String(m), String(b), taskSetLinearTerm(m, b), String(m + b)]
      })))
    },
    {
      label: 'Nullstelle und Verlauf',
      description: 'Bestimme die Nullstelle, einen Achsenschnittpunkt und den Verlauf der Geraden.',
      columns: [
        { title: 'Nullstelle', detail: 'Gib den x-Wert für f(x) = 0 an.' },
        { title: 'Punkt auf y-Achse' },
        { title: 'Wert f(1)' },
        { title: 'Verlauf', detail: 'Schreibe steigt oder fällt.' }
      ],
      items: () => [-2, -1, 1, 2].flatMap(m => [-2, -1, 1, 2].map(root => {
        const b = -m * root;
        return {
          prompt: taskSetLinearTerm(m, b),
          answers: [String(root), pointText(0, b), String(m + b), m > 0 ? 'steigt' : 'fällt']
        };
      }))
    }
  ],
  parabola: [
    {
      label: 'Scheitel und Öffnung ablesen',
      description: 'Lies Scheitelpunkt, Symmetrie und Öffnungsrichtung am Graphen ab.',
      columns: [
        { title: 'Scheitelpunkt' },
        { title: 'Öffnung', detail: 'Schreibe oben oder unten.' },
        { title: 'Symmetrieachse', detail: 'Gib die Gleichung der Achse an.' },
        { title: 'Linker Schnittpunkt', detail: 'Linker Punkt auf der x-Achse.' }
      ],
      items: () => [-1, 1].flatMap(a => [-2, -1, 0, 1, 2].flatMap(h => [1, 2].map(d => ({
        prompt: 'Parabel',
        graph: { a, h, d },
        answers: [pointText(h, -a * d ** 2), a > 0 ? 'oben' : 'unten', `x = ${h}`, pointText(h - d, 0)]
      }))))
    },
    {
      label: 'Nullstellen und Werte ablesen',
      description: 'Lies die beiden Nullstellen und die y-Werte an zwei festen x-Stellen ab.',
      columns: [
        { title: 'Kleinere Nullstelle', detail: 'Gib nur den x-Wert an.' },
        { title: 'Größere Nullstelle', detail: 'Gib nur den x-Wert an.' },
        { title: 'Wert f(0)', detail: 'Lies den y-Wert bei x = 0 ab.' },
        { title: 'Wert f(1)', detail: 'Lies den y-Wert bei x = 1 ab.' }
      ],
      items: () => [-1, 1].flatMap(a => [-1, 0, 1, 2].flatMap(h => [1, 2].map(d => ({
        prompt: 'Parabel',
        graph: { a, h, d },
        answers: [h - d, h + d, a * (h ** 2 - d ** 2), a * ((1 - h) ** 2 - d ** 2)].map(String)
      }))))
    }
  ]
};

export const TASK_SETS = { ...TASK_SETS_56, ...TASK_SETS_78, ...TASK_SETS_910, "parts-of-measures": PORTION_SETS };
const TASK_ROLLS_56 = (() => {
  const withChoices = (choices, build) => ({
    count: choices.length,
    build: (index, base) => build(choices[index], base)
  });
  const combinations = (...groups) => groups.reduce((tuples, group) =>
    tuples.flatMap(tuple => group.map(choice => [...tuple, choice])), [[]]);
  const span = (first, last) => Array.from({ length: last - first + 1 }, (_, index) => first + index);
  const columns = (...titles) => titles.map(title => ({ title }));
  const formatDecimal = value => integerOrDecimal.format(value);
  const numericPrompt = item => Number(item.prompt.split(' ')[0].replace(',', '.'));
  const decision = condition => condition ? 'Ja' : 'Nein';
  const percentageGoals = [45, 50, 55, 60, 65, 70, 75, 80, 85, 90];

  function adjustedRows(base, titles, solve) {
    return {
      columns: base.columns.map((column, index) => titles[index] ? { ...column, title: titles[index] } : column),
      items: () => base.items().flatMap(item => {
        const answers = solve(item);
        return answers ? [{ ...item, answers }] : [];
      })
    };
  }

  function fractionRounds(denominator, numerators, solve) {
    return numerators.map(numerator => ({
      prompt: fractionText(numerator, denominator),
      answers: solve(numerator)
    }));
  }

  function fourDigitPrompts(base) {
    return base.items().map((item, index) => (1 + index % 8) * 1000 + Number(item.prompt));
  }

  function percentageFromFraction(goal) {
    return {
      columns: [
        ...columns('Bruch mit Nenner 100', 'Als Dezimalzahl', 'Als Prozentzahl'),
        { title: `Ergänze auf ${goal} %`, detail: 'Wie viel Prozent fehlen?' }
      ],
      description: 'Wechsle die Darstellung und ergänze bis zum angegebenen Prozentsatz.',
      items: () => TASK_SET_PERCENTAGES_56.filter(percent => percent < goal).map(percent => ({
        prompt: fractionText(percent, 100),
        answers: [`${percent}/100`, formatDecimal(percent / 100), `${percent} %`, `${goal - percent} %`]
      }))
    };
  }

  function lengthGoal(targets, goalUnit, answerUnit, goalFactor, inputFactor = 1) {
    return withChoices(targets, (target, base) => {
      const targetAmount = Math.round(target * goalFactor);
      return adjustedRows(base, { 3: `Ergänze auf ${formatDecimal(target)} ${goalUnit}` }, item => {
        const length = Math.round(numericPrompt(item) * inputFactor);
        if (length >= targetAmount) return null;
        return [...item.answers.slice(0, 3), `${targetAmount - length} ${answerUnit}`];
      });
    });
  }

  return {
    'place-value': [
      withChoices([
        [[0, 1, 2], ['Tausenderziffer', 'Hunderterziffer', 'Zehnerziffer'], 10, 'Zehner'],
        [[0, 2, 3], ['Tausenderziffer', 'Zehnerziffer', 'Einerziffer'], 100, 'Hunderter'],
        [[0, 1, 3], ['Tausenderziffer', 'Hunderterziffer', 'Einerziffer'], 1000, 'Tausender']
      ], ([positions, names, step, unit], base) => ({
        columns: columns(...names, `Auf ${unit} runden`),
        description: 'Ziffern in vierstelligen Zahlen bestimmen und runden.',
        items: () => fourDigitPrompts(base).map(number => {
          const prompt = String(number);
          return { prompt, answers: [...positions.map(position => prompt[position]), String(Math.round(number / step) * step)] };
        })
      })),
      withChoices([[10, 'Zehner', 1], [100, 'Hunderter', 2], [1000, 'Tausender', 1]], ([step, unit, factor], base) => ({
        columns: [
          ...columns('Hunderter davor', 'Hunderter danach', `Auf ${unit} runden`),
          factor === 1 ? { title: 'Quersumme', detail: 'Addiere die Ziffern.' }
            : { title: 'Quersumme · 2', detail: 'Verdopple die Quersumme.' }
        ],
        description: 'Nachbarhunderter bestimmen, runden und die Quersumme nutzen.',
        items: () => fourDigitPrompts(base).map(number => {
          const prompt = String(number);
          const digitSum = [...prompt].reduce((sum, digit) => sum + Number(digit), 0);
          return {
            prompt,
            answers: [Math.floor(number / 100) * 100, Math.ceil(number / 100) * 100,
              Math.round(number / step) * step, digitSum * factor].map(String)
          };
        })
      })),
      withChoices([[2, 1, 1000], [3, 2, 700], [4, 1, 900]], ([tens, hundreds, goal], base) => {
        const subtractLabel = hundreds === 1 ? '− 1 Hunderter' : `− ${hundreds} Hunderter`;
        return {
          ...adjustedRows(base, { 1: `+ ${tens} Zehner`, 2: subtractLabel, 3: `Ergänze zu ${goal.toLocaleString('de-DE')}` }, item => {
            const number = numericPrompt(item);
            if (number <= hundreds * 100 || number >= goal) return null;
            return [item.answers[0], String(number + tens * 10), String(number - hundreds * 100), String(goal - number)];
          }),
          description: 'Ziffern vertauschen, mit Zehnern und Hundertern rechnen und zum Zielwert ergänzen.'
        };
      })
    ],
    'arithmetic-chains': [
      withChoices([[3, 5], [4, 6], [5, 8]], ([factor, addend], base) =>
        adjustedRows(base, { 0: `· ${factor}, dann + ${addend}` }, item =>
          [String(numericPrompt(item) * factor + addend), ...item.answers.slice(1)])),
      withChoices([[4, 7], [12, 5], [16, 8]], ([first, second], base) =>
        adjustedRows(base, { 1: `+ ${first}, dann : 4`, 2: `: 2, dann + ${second}` }, item => {
          const number = numericPrompt(item);
          return [item.answers[0], String((number + first) / 4), String(number / 2 + second), item.answers[3]];
        })),
      withChoices([[4, 4], [5, 6], [7, 10]], ([first, second], base) =>
        adjustedRows(base, { 0: `Start zu + ${first}, dann · 2`, 1: `Start zu · 2, dann + ${second}` }, item => {
          const result = numericPrompt(item);
          return [String(result / 2 - first), String((result - second) / 2), ...item.answers.slice(2)];
        }))
    ],
    divisibility: [
      withChoices([4, 5, 6], (factor, base) => ({
        ...adjustedRows(base, { 1: `· ${factor}` }, item =>
          [item.answers[0], String(numericPrompt(item) * factor), ...item.answers.slice(2)]),
        description: 'Verdoppeln, vervielfachen und auf Teilbarkeit durch 2 und 3 prüfen.'
      })),
      withChoices([2, 3, 4], (factor, base) =>
        adjustedRows(base, { 0: `· ${factor}` }, item => [String(numericPrompt(item) * factor), ...item.answers.slice(1)])),
      withChoices([2, 3, 5], (factor, base) =>
        adjustedRows(base, { 0: `· ${factor}` }, item => [String(numericPrompt(item) * factor), ...item.answers.slice(1)]))
    ],
    'fraction-decimal-percent': [
      withChoices(percentageGoals, percentageFromFraction),
      withChoices(percentageGoals, (goal, base) => ({
        ...adjustedRows(base, { 3: `Ergänze zu ${formatDecimal(goal / 100)}` }, item => {
          const percent = Math.round(numericPrompt(item) * 100);
          if (percent >= goal) return null;
          return [...item.answers.slice(0, 3), formatDecimal((goal - percent) / 100)];
        }),
        description: 'Wechsle die Darstellung und ergänze bis zur angegebenen Dezimalzahl.'
      })),
      withChoices([20, 25, 35, 40, 60, 70, 75, 80], (goal, base) => ({
        ...adjustedRows(base, { 3: `Vergleiche mit ${goal} %` }, item =>
          [...item.answers.slice(0, 3), grade56Comparison(numericPrompt(item), goal)]),
        description: 'Wechsle die Darstellung und vergleiche mit dem angegebenen Prozentsatz.'
      }))
    ],
    'length-units': [
      lengthGoal([1, 1.2, 1.5, 1.8, 2.1, 2.5], 'm', 'cm', 100),
      lengthGoal([20, 25, 30, 35, 45, 60, 75], 'cm', 'mm', 10),
      lengthGoal([1.8, 1.9, 2, 2.2, 2.4, 2.5, 2.8, 3.2], 'm', 'cm', 100, 100)
    ],
    'fractions-advanced': [
      withChoices(combinations([9, 12, 16, 18], [3, 6, 8], [30, 33, 39, 42], [12, 16, 18]), ([plus, minus, goal, compare]) => {
        const text = value => fractionText(value, 24);
        const whole = Math.floor(goal / 24);
        return {
          columns: [
            ...columns(`+ ${text(plus)}`, `− ${text(minus)}`),
            { title: `Ergänze zu ${whole} ${text(goal % 24)}`, detail: 'Welcher Bruch fehlt?' },
            { title: `Vergleiche mit ${text(compare)}`, detail: 'Schreibe <, = oder >.' }
          ],
          items: () => fractionRounds(24, span(Math.max(4, minus + 1), 23), numerator =>
            [text(numerator + plus), text(numerator - minus), text(goal - numerator), grade56Comparison(numerator, compare)])
        };
      }),
      withChoices(combinations([4, 6, 8], [1, 3, 4], [3, 4]), ([minus, plus, goal]) => {
        const text = value => fractionText(value, 12);
        return {
          columns: [
            ...columns('Als gemischte Zahl', `− ${text(minus)}`, `+ ${text(plus)}`),
            { title: `Ergänze zur ${goal}`, detail: 'Welcher Bruch fehlt?' }
          ],
          items: () => fractionRounds(12, span(13, 34).filter(numerator => numerator !== 24), numerator => [
            `${Math.floor(numerator / 12)} ${text(numerator % 12)}`, text(numerator - minus),
            text(numerator + plus), text(goal * 12 - numerator)
          ])
        };
      }),
      withChoices(combinations([2, 4, 6, 7], [3, 4, 5], [5, 8, 10, 12, 15], [[4, 14], [5, 16], [6, 15], [8, 18]]),
        ([plus, minus, anchor, [low, high]]) => {
        const text = value => fractionText(value, 20);
        return {
          columns: [
            ...columns(`+ ${text(plus)}`, `− ${text(minus)}`),
            { title: `Abstand zu ${text(anchor)}`, detail: 'Gib den Abstand als Bruch an.' },
            { title: `${text(low)} < Bruch < ${text(high)}?`, detail: 'Antworte mit ja oder nein.' }
          ],
          items: () => fractionRounds(20, span(minus + 1, 19).filter(numerator => numerator !== anchor), numerator => [
            text(numerator + plus), text(numerator - minus), text(Math.abs(numerator - anchor)),
            decision(numerator > low && numerator < high)
          ])
        };
      })
    ],
    fractions: [
      withChoices(combinations([2, 3, 4, 6], [8, 10, 12, 16, 18]).filter(([step, compare]) => step !== 6 || compare !== 12),
        ([step, compare]) => {
        const text = value => fractionText(value, 24);
        return {
          columns: [
            ...columns(`+ ${text(step)}`, `− ${text(step)}`),
            { title: 'Ergänze zur 1', detail: 'Welcher Bruch fehlt bis 1?' },
            { title: `Vergleiche mit ${text(compare)}`, detail: 'Schreibe <, = oder >.' }
          ],
          items: () => fractionRounds(24, span(Math.max(6, step + 1), 20), numerator =>
            [text(numerator + step), text(numerator - step), text(24 - numerator), grade56Comparison(numerator, compare)])
        };
      }),
      withChoices(combinations([2, 4, 6], [2, 4, 6], [4, 6, 8, 10, 12, 14], [4, 6, 8, 10, 12, 14])
        .filter(([plus, minus, anchor, compare]) => anchor !== compare
          && (plus !== 2 || minus !== 2 || anchor !== 8 || compare !== 12)),
        ([plus, minus, anchor, compare]) => {
        const text = value => fractionText(value, 16);
        return {
          columns: [
            ...columns(`+ ${text(plus)}`, `− ${text(minus)}`),
            { title: `Abstand zu ${text(anchor)}`, detail: 'Gib den Abstand als Bruch an.' },
            { title: `Vergleiche mit ${text(compare)}`, detail: 'Schreibe <, = oder >.' }
          ],
          items: () => fractionRounds(16, span(Math.max(3, minus), 16).filter(numerator => numerator !== anchor), numerator => [
            text(numerator + plus), text(numerator - minus), text(Math.abs(numerator - anchor)), grade56Comparison(numerator, compare)
          ])
        };
      }),
      withChoices(combinations([2, 3, 4, 5], [2, 3, 4, 5]).filter(([reduceBy, expandBy]) => reduceBy !== 2 || expandBy !== 3),
        ([reduceBy, expandBy]) => ({
        columns: [
          ...columns(`Kürze mit ${reduceBy}`, 'Kürze vollständig', `Erweitere mit ${expandBy}`),
          { title: 'Ergänze zur 1', detail: 'Welcher Bruch fehlt?' }
        ],
        items: () => [[2, 4], [2, 6], [4, 6], [2, 8], [4, 8], [6, 8], [2, 10], [4, 10], [6, 10], [8, 10], [4, 12], [8, 12]]
          .map(([numerator, denominator]) => ({
            prompt: `${numerator * reduceBy}/${denominator * reduceBy}`,
            answers: [
              `${numerator}/${denominator}`, fractionText(numerator, denominator),
              `${numerator * reduceBy * expandBy}/${denominator * reduceBy * expandBy}`,
              fractionText(denominator - numerator, denominator)
            ]
          }))
      }))
    ]
  };
})();

const TASK_ROLLS_78 = (() => {
  const number = prompt => Number.parseFloat(prompt.replace(',', '.'));
  const minus = value => String(value).replace('-', '−');
  const decimal = value => integerOrDecimal.format(value === 0 ? 0 : value);
  const operand = value => value < 0 ? `(${minus(decimal(value))})` : decimal(value);
  const euro = value => `${value} €`;
  const money = cents => (cents / 100).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }) + ' €';

  function combine(...pools) {
    return pools.reduce((combinations, pool) =>
      combinations.flatMap(combination => pool.map(choice => [...combination, choice])), [[]]);
  }

  function choose(pool, size) {
    if (size === 0) return [[]];
    return pool.flatMap((first, index) =>
      choose(pool.slice(index + 1), size - 1).map(rest => [first, ...rest]));
  }

  function without(choices, excluded) {
    return choices.filter(choice => choice.some((value, index) => value !== excluded[index]));
  }

  function variants(choices, build) {
    return {
      count: choices.length,
      build(index, base) {
        return build(base, choices[index]);
      }
    };
  }

  function replaceFields(base, ...fields) {
    const columns = [...base.columns];
    for (const [index, title, , detail] of fields) {
      columns[index] = { ...columns[index], title, ...(detail === undefined ? {} : { detail }) };
    }
    return {
      columns,
      items: () => base.items().map(item => {
        const answers = [...item.answers];
        for (const [index, , solve] of fields) answers[index] = String(solve(item.prompt));
        return { ...item, answers };
      })
    };
  }

  function notebooks(reference, choices) {
    return variants(choices, (base, counts) => replaceFields(base, ...counts.map((count, index) => [
      index, `Preis für ${count} ${count === 1 ? 'Heft' : 'Hefte'}`,
      prompt => money(Math.round(100 * number(prompt)) / reference * count)
    ])));
  }

  function pumps(reference, choices) {
    return variants(choices, (base, counts) => replaceFields(base, ...counts.map((count, index) => [
      index, `Zeit bei ${count} ${count === 1 ? 'Pumpe' : 'Pumpen'}`,
      prompt => `${number(prompt) * reference / count} min`
    ])));
  }

  function fractions(choices) {
    return variants(choices, (base, [[p, q], [r, s], [t, u]]) => {
      function part(prompt, numerator, denominator) {
        const [a, b = 1] = prompt.split('/').map(Number);
        return fractionText(a * numerator, b * denominator);
      }
      return replaceFields(base,
        [0, `· ${p}/${q}`, prompt => part(prompt, p, q)],
        [1, `: ${r}/${s}`, prompt => part(prompt, s, r)],
        [2, `Anteil von ${t}/${u} l`, prompt => part(prompt, t, u) + ' l']);
    });
  }

  function fractionChoices(multipliers, divisors, litres) {
    return combine(multipliers, divisors, litres)
      .filter(([[a, b], , [c, d]]) => a * d !== b * c);
  }

  function percentValues(choices) {
    return variants(choices, (base, rates) => replaceFields(base, ...rates.map((rate, index) => [
      index, `${rate} % vom Grundwert`, prompt => number(prompt) * rate / 100
    ])));
  }

  function percentInverse(choices) {
    return variants(choices, (base, [firstRate, secondRate, firstBase, secondBase]) =>
      replaceFields(base,
        [0, `Grundwert bei ${firstRate} %`, prompt => number(prompt) * 100 / firstRate, `W entspricht ${firstRate} %.`],
        [1, `Grundwert bei ${secondRate} %`, prompt => number(prompt) * 100 / secondRate, `W entspricht ${secondRate} %.`],
        [2, `Satz bei G = ${firstBase}`, prompt => `${number(prompt) * 100 / firstBase} %`],
        [3, `Satz bei G = ${secondBase}`, prompt => `${number(prompt) * 100 / secondBase} %`]));
  }

  function percentPrices(choices) {
    return variants(choices, (base, [firstRate, secondRate, discount, increase]) =>
      replaceFields(base,
        [0, `${firstRate} % vom Preis`, prompt => euro(number(prompt) * firstRate / 100)],
        [1, `${secondRate} % vom Preis`, prompt => euro(number(prompt) * secondRate / 100)],
        [2, `Preis − ${discount} %`, prompt => euro(number(prompt) * (100 - discount) / 100)],
        [3, `Preis + ${increase} %`, prompt => euro(number(prompt) * (100 + increase) / 100)]));
  }

  return {
    'signed-integers': [
      variants(combine([2, 3, 4, 5, 7, 8], [2, 3, 5, 6, 7, 8]), (base, [a, b]) => replaceFields(base,
        [0, `+ ${a}`, prompt => number(prompt) + a],
        [1, `− ${b}`, prompt => number(prompt) - b])),
      variants(combine([-6, -5, -4, -2, -1], [1, 2, 3, 5, 6]), (base, [a, b]) => replaceFields(base,
        [0, `Abstand zu ${minus(a)}`, prompt => Math.abs(number(prompt) - a)],
        [1, `Abstand zu ${b}`, prompt => Math.abs(number(prompt) - b)])),
      variants(combine([3, 4, 5, 6, 8], [2, 3, 4, 5, 6], [3, 4, 5, 6]), (base, [a, b, c]) => replaceFields(base,
        [0, `+ (−${a})`, prompt => number(prompt) - a],
        [1, `− (−${b})`, prompt => number(prompt) + b],
        [2, `· (−${c})`, prompt => -c * number(prompt)]))
    ],
    'proportional-notebooks': [
      notebooks(4, choose([2, 3, 5, 7, 8, 9, 10], 3).map(counts => [1, ...counts])),
      notebooks(5, choose([2, 3, 4, 6, 7, 8, 10], 3).map(counts => [1, ...counts])),
      notebooks(2, choose([3, 4, 5, 6, 7, 9, 10], 3).map(counts => [1, ...counts]))
    ],
    'simple-equations': [
      variants(combine([2, 3, 4, 6, 7, 8], [2, 3, 5, 7, 8], [1, 7, 10]), (base, [a, b, c]) => replaceFields(base,
        [0, `x + ${a} = n`, prompt => number(prompt) - a],
        [1, `x − ${b} = n`, prompt => number(prompt) + b],
        [3, `3x + ${c} = n`, prompt => (number(prompt) - c) / 3])),
      variants(combine([2, 3, 5, 6, 7], [2, 3, 5, 8, 9], [2, 6, 8]), (base, [a, b, c]) => replaceFields(base,
        [0, `x − ${a} = n`, prompt => number(prompt) + a],
        [1, `x + ${b} = n`, prompt => number(prompt) - b],
        [2, `2x − ${c} = n`, prompt => (number(prompt) + c) / 2])),
      variants(combine([2, 3, 4, 5, 7, 9], [2, 3, 4], [4, 6, 8]), (base, [a, b, c]) => replaceFields(base,
        [1, `x − ${a} = n`, prompt => number(prompt) + a],
        [2, `3(x + ${b}) = n`, prompt => number(prompt) / 3 - b],
        [3, `2x + ${c} = n`, prompt => (number(prompt) - c) / 2]))
    ],
    'fraction-transfer': [
      fractions(fractionChoices(
        [[1, 2], [1, 3], [3, 4], [2, 5], [2, 3]], [[1, 3], [1, 4], [1, 5]],
        [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4]])),
      fractions(fractionChoices(
        [[1, 2], [2, 3], [3, 2], [1, 4], [2, 5]], [[1, 3]],
        [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4]])),
      fractions(fractionChoices(
        [[1, 2], [2, 3], [3, 4], [1, 3], [2, 5]], [[1, 4]],
        [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4]]))
    ],
    'intro-percent': [
      percentValues(choose([5, 10, 15, 20, 25, 40, 50, 60], 4)),
      percentValues(choose([5, 15, 30, 50, 60, 75, 80], 2).map(rates =>
        [10, 25, ...rates].sort((a, b) => a - b))),
      percentValues(choose([15, 20, 30, 35, 45, 80, 85], 4))
    ],
    'inverse-pumps': [
      pumps(6, without(choose([1, 2, 3, 4, 8, 12], 4), [2, 3, 4, 12])),
      pumps(4, without(choose([1, 2, 3, 6, 8, 12], 4), [1, 2, 8, 12])),
      pumps(12, without(choose([1, 2, 3, 4, 6, 8, 24], 4), [2, 3, 6, 8]))
    ],
    'substitute-terms': [
      variants(combine([2, 3, 4, 5], [2, 3, 4, 6], [1, 3, 4, 5], [2, 3, 4]), (base, [a, b, c, d]) => replaceFields(base,
        [0, `${a}x − ${b}`, prompt => a * number(prompt) - b],
        [2, `x² + ${c}`, prompt => number(prompt) ** 2 + c],
        [3, `2(x − ${d}) − x`, prompt => 2 * (number(prompt) - d) - number(prompt)])),
      variants(combine([2, 3, 4, 5], [2, 3, 5, 8], [1, 2, 3, 4])
        .filter(([a, b]) => a !== 4 || b !== 5), (base, [a, b, c]) => replaceFields(base,
        [0, `${a}x + ${b}`, prompt => a * number(prompt) + b],
        [2, `(x + ${c})²`, prompt => (number(prompt) + c) ** 2])),
      variants(combine([2, 3, 4, 5], [1, 3, 4, 5], [2, 3, 4, 5]), (base, [a, b, c]) => replaceFields(base,
        [0, `−${a}x + ${b}`, prompt => -a * number(prompt) + b],
        [2, `x(x + ${c})`, prompt => number(prompt) * (number(prompt) + c)]))
    ],
    'percent-inverse': [
      percentInverse(without(combine(choose([10, 20, 25, 50], 2), choose([80, 100, 200, 400], 2))
        .map(choice => choice.flat()), [20, 25, 80, 200])),
      percentInverse(without(choose([40, 50, 100, 200], 2), [40, 50]).map(bases => [10, 50, ...bases])),
      percentInverse(without(choose([60, 75, 120, 150, 300, 600], 2), [60, 150]).map(bases => [75, 40, ...bases]))
    ],
    signed: [
      variants(combine([0.5, 0.7, 1.2, -0.4, -0.8], [0.4, 0.6, 1.5, -0.3, -0.4], [3, 4, 5])
        .filter(([a, b]) => a !== -b), (base, [a, b, c]) => replaceFields(base,
        [0, `+ ${operand(a)}`, prompt => decimal(number(prompt) + a)],
        [1, `− ${operand(b)}`, prompt => decimal(number(prompt) - b)],
        [2, `· (−${c})`, prompt => decimal(-c * number(prompt))])),
      variants(combine([-0.5, -0.7, -0.9, -1.1], [-0.2, -0.4, -0.6, -0.8], [2, 3, 4]), (base, [a, b, c]) => replaceFields(base,
        [0, `+ ${operand(a)}`, prompt => decimal(number(prompt) + a)],
        [1, `− ${operand(b)}`, prompt => decimal(number(prompt) - b)],
        [2, `· ${c}`, prompt => decimal(c * number(prompt))])),
      variants(combine([0.2, 0.6, 0.8, 1.2, -0.4, -0.7], [0.3, 0.5, 1.5, -0.4, -0.6, -0.9])
        .filter(([a, b]) => a !== -b), (base, [a, b]) => replaceFields(base,
        [0, `+ ${operand(a)}`, prompt => decimal(number(prompt) + a)],
        [1, `− ${operand(b)}`, prompt => decimal(number(prompt) - b)]))
    ],
    percent: [
      percentPrices(combine(choose([5, 10, 20, 25, 40, 50, 75], 2), [10, 15, 25, 30], [5, 10, 15, 20, 25])
        .map(choice => choice.flat())),
      percentPrices(without(choose([5, 10, 20, 25, 40, 50, 75], 2), [5, 50])
        .map(rates => [...rates, 25, 25])),
      percentPrices(combine([25, 35, 40, 50, 60, 75], [10, 15, 20, 25], [10, 20, 25, 50])
        .map(choices => [20, ...choices]))
    ]
  };
})();

function taskRollParameters910(parameters, build) {
  return {
    count: parameters.length,
    build(index, base) { return build(parameters[index], base); }
  };
}

function replaceTaskColumn910(base, index, column, calculate) {
  const columns = base.columns.map((oldColumn, position) => position === index ? column : oldColumn);
  return {
    columns,
    items: () => base.items().map(item => ({
      ...item,
      answers: item.answers.map((answer, position) => position === index ? String(calculate(item)) : answer)
    }))
  };
}

function signedNumber910(number) {
  return String(number).replace('-', '−');
}

function readTaskPoint910(text) {
  const [, x, y] = text.match(/\((-?\d+) \| (-?\d+)\)/);
  return [Number(x), Number(y)];
}

function readTaskMeasure910(text) {
  return Number(text.split(' ')[0].replace(',', '.'));
}

function graphValue910({ a, h, d }, x) {
  return a * ((x - h) ** 2 - d ** 2);
}

const areaTaskRoll910 = taskRollParameters910([
  { title: 'Fläche in mm²', factor: 100, unit: 'mm²' },
  { title: 'Fläche in dm²', factor: 0.01, unit: 'dm²' },
  { title: 'Doppelte Fläche', factor: 2, unit: 'cm²' }
], ({ title, factor, unit }, base) => replaceTaskColumn910(base, 3, { title }, ({ answers }) =>
  `${integerOrDecimal.format(readTaskMeasure910(answers[3]) * factor)} ${unit}`
));

const TASK_ROLLS_910 = {
  powers: [
    taskRollParameters910([2, 3, -1], (change, base) => replaceTaskColumn910(base, 3, {
      title: `Potenz (Exp. ${change > 0 ? '+' : '−'} ${Math.abs(change)})`,
      detail: 'Schreibe die neue Potenz auf.'
    }, ({ answers }) => taskSetPower(answers[0], Number(answers[1]) + change))),

    taskRollParameters910([2, 3, 4], (steps, base) => ({
      columns: [
        ...base.columns.slice(0, 2),
        { title: `Quadrat von a + ${steps}` },
        { title: 'Abstand der Quadrate', detail: `Rechne (a + ${steps})² − a².` }
      ],
      items: () => base.items().map(({ prompt, answers }) => {
        const a = Number(prompt.split(' = ')[1]);
        const square = (a + steps) ** 2;
        return { prompt, answers: [answers[0], answers[1], String(square), String(square - a ** 2)] };
      })
    })),

    taskRollParameters910([2, 4, 5], (power, base) => replaceTaskColumn910(base, 3, {
      title: `Zweite Potenz hoch ${power}`
    }, ({ prompt }) => {
      const [number, exponent] = prompt.split(' und ')[1];
      return taskSetPower(number, power * '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(exponent));
    }))
  ],
  pythagoras: [
    areaTaskRoll910,

    taskRollParameters910([
      { title: 'b²', value: (_, b) => b ** 2 },
      { title: 'c² − a²', value: (a, _, c) => c ** 2 - a ** 2 },
      { title: 'c² − b²', value: (_, b, c) => c ** 2 - b ** 2 }
    ], ({ title, value }, base) => replaceTaskColumn910(base, 0, {
      title,
      detail: 'Gib das Ergebnis in cm² an.'
    }, ({ prompt }) => `${value(...prompt.match(/\d+/g).map(Number))} cm²`)),

    areaTaskRoll910
  ],
  'exponential-growth': [
    taskRollParameters910([
      { title: 'Zuwachs nach 1 Schritt', value: (start, next) => next - start },
      { title: 'f(1) bei doppeltem Start', detail: 'Gleicher Faktor.', value: (_, next) => 2 * next },
      { title: 'f(1) bei halbem Start', detail: 'Gleicher Faktor.', value: (_, next) => next / 2 }
    ], ({ title, detail, value }, base) => replaceTaskColumn910(base, 3, { title, detail }, ({ answers }) =>
      integerOrDecimal.format(value(Number(answers[0]), Number(answers[3].replace(',', '.'))))
    )),

    taskRollParameters910([1, 4, 5], (step, base) => replaceTaskColumn910(base, 2, { title: `Wert f(${step})` }, ({ answers }) => {
      const factor = Number(answers[0].replace(',', '.'));
      return integerOrDecimal.format(Number(answers[1]) * factor ** (step - 2));
    })),

    taskRollParameters910([
      { title: 'f(2) bei doppeltem Start', detail: 'Gleicher Faktor.', value: (_, atTwo) => 2 * atTwo },
      { title: 'f(2) bei halbem Start', detail: 'Gleicher Faktor.', value: (_, atTwo) => atTwo / 2 },
      { title: 'Änderung bis f(2)', detail: 'Rechne f(2) − f(0).', value: (start, atTwo) => atTwo - start }
    ], ({ title, detail, value }, base) => replaceTaskColumn910(base, 2, { title, detail }, ({ prompt, answers }) => {
      const [, start] = prompt.match(/^f\(0\) = (\d+)/);
      return integerOrDecimal.format(value(Number(start), Number(answers[2])));
    }))
  ],
  'parabola-expression': [
    taskRollParameters910([-2, -1, 1], (x, base) => replaceTaskColumn910(base, 3, {
      title: `Punkt bei x = ${signedNumber910(x)}`,
      detail: 'Schreibe die Koordinaten.'
    }, ({ answers }) => {
      const [h, k] = readTaskPoint910(answers[1]);
      const a = answers[0] === 'oben' ? 1 : -1;
      return pointText(x, a * (x - h) ** 2 + k);
    })),

    taskRollParameters910([-2, 2, 3], (x, base) => replaceTaskColumn910(base, 3, { title: `Wert f(${signedNumber910(x)})` }, ({ prompt, answers }) => {
      const [h, k] = readTaskPoint910(answers[0]);
      const a = prompt.startsWith('f(x) = −') ? -1 : 1;
      return a * (x - h) ** 2 + k;
    })),

    taskRollParameters910([-2, -1, 3], (x, base) => replaceTaskColumn910(base, 3, { title: `Wert f(${signedNumber910(x)})` }, ({ prompt }) => {
      const [h, k] = readTaskPoint910(prompt);
      const a = prompt.endsWith('oben') ? 1 : -1;
      return a * (x - h) ** 2 + k;
    }))
  ],
  trigonometry: [
    taskRollParameters910([
      { title: 'Tangens bei B', value: (a, b) => fractionText(b, a) },
      { title: 'Verhältnis c zu a', value: (a, _, c) => fractionText(c, a) },
      { title: 'Verhältnis c zu b', value: (_, b, c) => fractionText(c, b) }
    ], ({ title, value }, base) => ({
      ...replaceTaskColumn910(base, 2, {
        title,
        detail: 'Gib einen gekürzten Bruch an.'
      }, ({ prompt }) => value(...prompt.match(/\d+/g).map(Number))),
      description: 'Bestimme die angezeigten Seitenverhältnisse und vergleiche die spitzen Winkel.'
    })),

    taskRollParameters910([
      { title: 'Fläche', value: (a, b) => `${integerOrDecimal.format(a * b / 2)} cm²` },
      { title: 'Tangens bei B', detail: 'Gib den genauen Wert an.', value: (a, b) => fractionText(b, a) },
      { title: 'Summe der Katheten', value: (a, b) => `${a + b} cm` }
    ], ({ title, detail, value }, base) => replaceTaskColumn910(base, 3, { title, detail }, ({ answers }) =>
      value(readTaskMeasure910(answers[0]), readTaskMeasure910(answers[1]))
    )),

    taskRollParameters910([
      { title: 'Doppelte Fläche', value: (a, b) => `${a * b} cm²` },
      { title: 'Summe der Katheten', value: (a, b) => `${a + b} cm` },
      { title: 'Kathetendifferenz', detail: 'Ziehe die kürzere von der längeren ab.', value: (a, b) => `${Math.abs(a - b)} cm` }
    ], ({ title, detail, value }, base) => replaceTaskColumn910(base, 3, { title, detail }, ({ prompt, answers }) => {
      const [, b] = prompt.match(/b = (\d+) cm$/);
      return value(readTaskMeasure910(answers[0]), Number(b));
    }))
  ],
  roots: [
    taskRollParameters910([3, 4, 5], (factor, base) => replaceTaskColumn910(base, 1, { title: `Wurzel · ${factor}` }, ({ answers }) =>
      Number(answers[0]) * factor
    )),

    taskRollParameters910([2, 3, 4], (factor, base) => replaceTaskColumn910(base, 0, {
      title: `Summe · ${factor}`,
      detail: 'Addiere die Wurzeln zuerst.'
    }, ({ answers }) => Number(answers[0]) * factor)),

    taskRollParameters910([2, 4, 5], (factor, base) => ({
      ...replaceTaskColumn910(base, 3, {
        title: `Positiv bei ${factor ** 2} · n`,
        detail: `Löse x² = ${factor ** 2} · n für x > 0.`
      }, ({ answers }) => Number(answers[0]) * factor),
      context: `Löst x² = n. In der letzten Spalte geht es um die Gleichung x² = ${factor ** 2} · n.`
    }))
  ],
  linear: [
    taskRollParameters910([-2, 3, 4], (x, base) => replaceTaskColumn910(base, 2, {
      title: `Wert f(${signedNumber910(x)})`
    }, ({ answers }) => Number(answers[0]) * x + Number(answers[1]))),

    taskRollParameters910([-1, 3, 4], (x, base) => replaceTaskColumn910(base, 3, {
      title: `Wert f(${signedNumber910(x)})`
    }, ({ answers }) => Number(answers[0]) * x + Number(answers[1]))),

    taskRollParameters910([-1, 2, 3], (x, base) => replaceTaskColumn910(base, 2, {
      title: `Wert f(${signedNumber910(x)})`
    }, ({ answers }) => {
      const root = Number(answers[0]);
      const [, b] = readTaskPoint910(answers[1]);
      return b - b / root * x;
    }))
  ],
  parabola: [
    taskRollParameters910([
      { title: 'Linker Schnittpunkt', detail: 'Linker Punkt auf der x-Achse.', value: ({ h, d }) => pointText(h - d, 0) },
      { title: 'Rechter Schnittpunkt', detail: 'Rechter Punkt auf der x-Achse.', value: ({ h, d }) => pointText(h + d, 0) },
      { title: 'Abstand der Nullstellen', value: ({ d }) => 2 * d }
    ], ({ title, detail, value }, base) => replaceTaskColumn910(base, 0, { title, detail }, ({ graph }) => value(graph))),

    taskRollParameters910([
      { title: 'Rechter Schnittpunkt', detail: 'Rechter Punkt auf der x-Achse.', value: ({ h, d }) => pointText(h + d, 0) },
      { title: 'Abstand der Nullstellen', value: ({ d }) => 2 * d },
      { title: 'Schnittpunkt y-Achse', value: graph => pointText(0, graphValue910(graph, 0)) }
    ], ({ title, detail, value }, base) => replaceTaskColumn910(base, 3, { title, detail }, ({ graph }) => value(graph))),

    taskRollParameters910([-2, -1, 2], (x, base) => {
      const target = signedNumber910(x);
      const roll = replaceTaskColumn910(base, 3, { title: `Wert f(${target})`, detail: `Lies den y-Wert bei x = ${target} ab.` }, ({ graph }) =>
        graphValue910(graph, x)
      );
      return { ...roll, items: () => roll.items().filter(({ answers }) => Math.abs(Number(answers[3])) <= 5) };
    })
  ]
};

const TASK_ROLLS_V09 = {
  "rectangles-v09": [{
    count: 3,
    build(index, base) {
      const { title, value } = [
        { title: "Fläche bei 3 · a", value: (a, b) => `${3 * a * b} cm²` },
        { title: "Umfang bei 2 · a", value: (a, b) => `${2 * (2 * a + b)} cm` },
        { title: "Umfang bei 2 · b", value: (a, b) => `${2 * (a + 2 * b)} cm` }
      ][index];
      return {
        columns: [...base.columns.slice(0, 3), { title, detail: "Die andere Seite bleibt gleich." }],
        items: () => base.items().map(item => {
          const sides = item.prompt.match(/\d+/g).map(Number);
          return { ...item, answers: [...item.answers.slice(0, 3), value(...sides)] };
        })
      };
    }
  }],
  "cuboids-v09": [{
    count: 3,
    build(index, base) {
      const { title, value } = [
        { title: "Volumen bei 2 · c", value: (a, b, c) => `${2 * a * b * c} cm³` },
        { title: "Grundfläche bei 2 · a", value: (a, b) => `${2 * a * b} cm²` },
        { title: "Volumen bei 3 · b", value: (a, b, c) => `${3 * a * b * c} cm³` }
      ][index];
      return {
        columns: [...base.columns.slice(0, 3), { title, detail: "Die anderen Kanten bleiben gleich." }],
        items: () => base.items().map(item => {
          const sides = item.prompt.match(/\d+/g).map(Number);
          return { ...item, answers: [...item.answers.slice(0, 3), value(...sides)] };
        })
      };
    }
  }]
};

export const TASK_ROLLS = {
  ...TASK_ROLLS_56, ...TASK_ROLLS_78, ...TASK_ROLLS_910, ...TASK_ROLLS_V08, ...TASK_ROLLS_V09,
  "linear-graph": [{ count: 3, build: index => lineGraphTasks([-4, -2, 4][index]) }],
  "parts-of-measures": [
    { count: 3, build: i => portionsOfMeasures("m", 12, [
      [[1, 2], [1, 3], [1, 4], [2, 3]],
      [[1, 2], [1, 3], [1, 6], [3, 4]],
      [[1, 2], [1, 4], [1, 6], [5, 6]]
    ][i]) },
    { count: 3, build: i => portionsOfMeasures("€", 10, [
      [[1, 10], [2, 5], [3, 5], [9, 10]],
      [[1, 5], [1, 2], [3, 10], [4, 5]],
      [[1, 10], [1, 5], [3, 5], [4, 5]]
    ][i]) },
    { count: 3, build: i => portionsOfMeasures("m", 12, [
      [[2, 3], [3, 4], [5, 6], [11, 12]],
      [[2, 3], [3, 4], [5, 12], [7, 12]],
      [[3, 4], [5, 6], [7, 12], [11, 12]]
    ][i]) }
  ]
};

export const ROUND_COUNTS = [5, 8, 10];
