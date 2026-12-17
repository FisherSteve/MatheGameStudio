import { cardParameterFields } from './codes.js';
import { GAME_MODES } from './content.js';
import { GEOMETRY_SHAPES, GEOMETRY_SOLIDS } from './math.js';
export { paperStartCode } from './codes.js';

// Display the exact G4 fields in the same order on paper and in the load form.
// Values retained in G4 (e.g. difficulty) matter even when hidden in the editor.
const fieldLabels = {
  n: 'Seitenzahl n', grid: 'Rastergröße', cards: 'Anzahl Karten', smartLevel: 'Zahlenraum', smartFamily: 'Strategiefamilie',
  scaleMode: 'Erweiterung', k1: 'Faktor k1', k2: 'Faktor k2', k3: 'Faktor k3', fractionTaskType: 'Aufgabentyp',
  fractionShape: 'Bruchform', fractionMixedNumbers: 'Gemischte Zahlen',
  termTopic: 'Termaufgaben', termDifficulty: 'Schwierigkeit', termVariables: 'Variablen', termCoeffMax: 'Ausgangskoeffizienten bis',
  termNegatives: 'Negative Koeffizienten', termConstants: 'Konstanten', termPowers: 'Potenzen einbauen',
  eqType: 'Gleichungstyp', eqDifficulty: 'Schwierigkeit', eqMin: 'Lösung min.', eqMax: 'Lösung max.', eqAllowNegative: 'Negative Lösungen',
  eqAllowNegativeNumbers: 'Negative Ausgangswerte', eqCoeffMax: 'Koeffizient bis',
  eqConstantMax: 'Additive Ausgangszahlen bis', eqBrackets: 'Klammern im gemischten Typ', eqVariable: 'Variable',
  vertexRange: 'Bereich b/c/x bis', vertexCoeffMax: 'a bis', vertexAllowNegativeA: 'Negative a-Werte', vertexTaskType: 'Aufgabentyp',
  powerRootMaxBase: 'Basis bis', powerRootType: 'Aufgabentyp', percentMaxBase: 'Grundwerte / Startpreise bis', percentMaxRate: 'Prozentsatz bis',
  percentType: 'Aufgabentyp', linearFunctionSlopeMax: 'Steigung bis', linearFunctionXMin: 'x min.', linearFunctionXMax: 'x max.',
  linearFunctionBMax: 'b bis', linearFunctionNegativeSlopes: 'Negative Steigungen', linearFunctionNegativeIntercepts: 'Negative b-Werte',
  linearFunctionTaskType: 'Aufgabentyp', geometryTaskType: 'Aufgabentyp', geometryLabelMode: 'Figurenbeschriftung',
  geometryAnswerMode: 'Kartenantwort', geometryShapeMask: 'Figuren', geometrySolidTaskType: 'Aufgabentyp',
  geometrySolidLabelMode: 'Körperbeschriftung', geometrySolidAnswerMode: 'Kartenantwort', geometrySolidMask: 'Körper',
  pythagorasMaxSide: 'Seite bis', pythagorasTaskType: 'Aufgabentyp', pythagorasLabels: 'Buchstaben',
};

const optionLabels = {
  smartLevel: ['Zahlenraum bis 100', 'Zahlenraum bis 1000'],
  smartFamily: ['Strategien gemischt', 'Summanden geschickt zusammenfassen', 'Hilfsaufgabe Addition', 'Hilfsaufgabe Subtraktion',
    'Subtraktionsschritte bündeln', 'Kommutativgesetz', 'Assoziativgesetz', 'Klammern zuerst', 'Rechengesetze und Klammern gemischt'],
  scaleMode: ['Nur k1', 'Zufällig k1, k2 oder k3', 'Produkt aus k1, k2 und k3'],
  fractionTaskType: ['Kürzen', 'Erweitern', 'Kürzen und erweitern'],
  fractionShape: ['Bruchform beliebig', 'Zähler < Nenner', 'Zähler > Nenner'],
  termTopic: ['Gemischt', 'Gleichartige Terme', 'Zahlen und Variablen', 'Potenzen', 'Ausmultiplizieren', 'Ausklammern', 'Klammerprodukte', 'Binomische Formeln'],
  termVariables: ['Nur x', 'Variablen a und b', 'Variablen x und y', 'Zufällige Buchstaben'],
  eqType: ['Gemischt', 'x + a = b', 'ax = b', 'ax + b = c', 'ax + b = cx + d', 'Klammern', 'Negative Zahlen'],
  eqVariable: ['Variable x', 'Variable a', 'Variable t'],
  vertexTaskType: ['Scheitelpunkt', 'Vom Graphen zur Scheitelpunktsform', 'Von der Scheitelpunktsform zum Graphen', 'Vom Graphen zu den Nullstellen'],
  powerRootType: ['Quadrate und Wurzeln', 'Nur Quadrate', 'Nur Wurzeln'],
  percentType: ['Gemischt', 'Prozentwert', 'Grundwert', 'Prozentsatz', 'Rabatt', 'Erhöhung'],
  linearFunctionTaskType: ['y gesucht', 'x gesucht', 'Nullstelle', 'Vom Graphen zur Formel', 'Von der Formel zum Graphen'],
  geometryTaskType: ['Fläche und Umfang', 'Nur Fläche', 'Nur Umfang', 'Von der Formel zur Figur'],
  geometrySolidTaskType: ['Gemischt', 'Volumen', 'Oberfläche', 'Mantelfläche', 'Grundfläche'],
  geometryLabelMode: ['Buchstaben und Zahlen', 'Nur Buchstaben', 'Nur Zahlen'],
  geometrySolidLabelMode: ['Buchstaben und Zahlen', 'Nur Buchstaben', 'Nur Zahlen'],
  geometryAnswerMode: ['Rechnung und Ergebnis', 'Nur Ergebnis'],
  geometrySolidAnswerMode: ['Rechnung und Ergebnis', 'Nur Ergebnis'],
  pythagorasTaskType: ['Hypotenuse und Kathete', 'Nur Hypotenuse', 'Nur Kathete'],
  pythagorasLabels: ['a, b, c', 'x, y, z', 'Gemischt'],
};

export function paperFields(mode, values) {
  const fields = cardParameterFields(mode);
  const order = ['cards', 'grid'];
  if (mode === 'fractions') order.push('n', 'fractionTaskType', 'fractionShape', 'fractionMixedNumbers', 'scaleMode');
  const rank = key => order.includes(key) ? order.indexOf(key) : order.length;
  return fields.sort((a, b) => rank(a.key) - rank(b.key)).flatMap(field => {
    const { key } = field;
    if (key === 'geometryAnswerMode' && (values.geometryLabelMode === 'letters' || values.geometryTaskType === 'formulaToFigure')) return [];
    if (key === 'geometrySolidAnswerMode' && values.geometrySolidLabelMode === 'letters') return [];
    let label = fieldLabels[key];
    if (key === 'n' && mode === 'multiplication') label = 'Faktoren von 1 bis';
    if (key === 'n' && mode === 'primes') label = 'Primzahlen bis';
    const choices = key === 'geometryShapeMask' ? GEOMETRY_SHAPES : key === 'geometrySolidMask' ? GEOMETRY_SOLIDS : null;
    return [{ ...field, label, choices, labels: optionLabels[key] }];
  });
}

export function describeBingoSettings({ mode, params }) {
  const settings = [GAME_MODES[mode].label];
  for (const { key, label, choices, options, labels, bool } of paperFields(mode, params)) {
    const value = params[key];
    if (key === 'cards') settings.push(value === 1 ? '1 Karte' : `${value} Karten`);
    else if (key === 'grid') settings.push(`${value}×${value} Felder`);
    else if (key === 'k1') settings.push(`k1 = ${params.k1}, k2 = ${params.k2}, k3 = ${params.k3}`);
    else if (key === 'k2' || key === 'k3') continue;
    else if (choices) settings.push(choices.filter((_, i) => value & (1 << i)).map(item => item.label).join(', '));
    else if (options) settings.push(labels[options.indexOf(value)]);
    else settings.push(`${label} ${bool ? (value ? 'ja' : 'nein') : value}`);
  }
  return settings.join(' · ');
}
