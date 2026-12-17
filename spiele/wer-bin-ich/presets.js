import { createPreset, hasFields, validateEnvelope, validPresetId } from '../../src/presets/schema.js';
import { geometryProperties } from './geometry.js';

const gameId = 'wer-bin-ich';
const defaults = { rounds: 3, timerSeconds: 0, hints: true, color: false, rotation: false };
const allowedTimes = [0, 30, 60, 90, 120];

const rightAngle = {
  id: 'rechter-winkel',
  label: 'Hat die Figur mindestens einen rechten Winkel?',
  property: 'rightAngle',
};

const quadrilaterals = {
  title: 'Vierecke',
  content: {
    cards: [
      { id: 'quadrat', label: 'Quadrat', points: [[-2, -2], [2, -2], [2, 2], [-2, 2]] },
      { id: 'rechteck', label: 'Rechteck', points: [[-3, -2], [3, -2], [3, 2], [-3, 2]] },
      { id: 'raute', label: 'Raute', points: [[-4, 0], [0, -3], [4, 0], [0, 3]] },
      { id: 'parallelogramm', label: 'Parallelogramm', points: [[-4, -2], [2, -2], [4, 2], [-2, 2]] },
      { id: 'drachen', label: 'Drachenviereck', points: [[0, -4], [3, -1], [0, 4], [-3, -1]] },
      { id: 'trapez', label: 'Trapez', points: [[-4, -2], [4, -2], [2, 2], [-1, 2]] },
    ],
    questions: [
      { id: 'trapez', label: 'Ist die Figur ein Trapez, hat sie also mindestens ein Paar paralleler Seiten?', property: 'trapezoid' },
      { id: 'genau-ein-parallelenpaar', label: 'Hat die Figur genau ein Paar paralleler Seiten?', property: 'oneParallelPair' },
      { id: 'parallelogramm', label: 'Sind beide Paare gegenüberliegender Seiten parallel?', property: 'parallelogram' },
      { id: 'rechteck', label: 'Ist die Figur ein Rechteck, hat sie also vier rechte Winkel?', property: 'rectangle' },
      { id: 'raute', label: 'Ist die Figur eine Raute, hat sie also vier gleich lange Seiten?', property: 'rhombus' },
      { id: 'drachen', label: 'Lassen sich die vier Seiten zu zwei Paaren gleich langer benachbarter Seiten zusammenfassen?', property: 'kite' },
      rightAngle,
    ],
  },
};

const triangles = {
  title: 'Dreiecke',
  content: {
    cards: [
      { id: 'rechtwinklig-gleichschenklig', label: 'Rechtwinklig · gleichschenklig', points: [[-3, -2], [2, -2], [-3, 3]] },
      { id: 'rechtwinklig-ungleichseitig', label: 'Rechtwinklig · ungleichseitig', points: [[-3, -2], [3, -2], [-3, 2]] },
      { id: 'spitzwinklig-gleichschenklig', label: 'Spitzwinklig · gleichschenklig', points: [[-3, 2], [3, 2], [0, -3]] },
      { id: 'spitzwinklig-ungleichseitig', label: 'Spitzwinklig · ungleichseitig', points: [[-3, 2], [3, 2], [1, -3]] },
      { id: 'stumpfwinklig-gleichschenklig', label: 'Stumpfwinklig · gleichschenklig', points: [[-4, 2], [4, 2], [0, 0]] },
      { id: 'stumpfwinklig-ungleichseitig', label: 'Stumpfwinklig · ungleichseitig', points: [[-4, 2], [4, 2], [1, 0]] },
    ],
    questions: [
      rightAngle,
      { id: 'stumpfer-winkel', label: 'Hat die Figur einen stumpfen Winkel?', property: 'obtuseAngle' },
      { id: 'spitze-winkel', label: 'Sind alle Winkel der Figur spitz?', property: 'allAnglesAcute' },
      { id: 'gleich-lange-seiten', label: 'Hat die Figur mindestens zwei gleich lange Seiten?', property: 'equalSidePair' },
    ],
  },
};

const builtins = new Map([
  ['vierecke', quadrilaterals],
  ['dreiecke', triangles],
]);
const appearanceQuestionIds = new Set(['farbe-blau', 'drehung']);

export function validateSettings(settings) {
  if (!hasFields(settings, Object.keys(defaults), ['autoEliminate'])) {
    throw new Error('Für Wer bin ich? fehlen Spieleinstellungen oder es sind unbekannte Felder vorhanden.');
  }
  const { rounds, timerSeconds, hints, color, rotation } = settings;
  if (Object.hasOwn(settings, 'autoEliminate') && typeof settings.autoEliminate !== 'boolean') {
    throw new Error('Die Automatik muss ein- oder ausgeschaltet sein.');
  }
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 10) throw new Error('Wähle 1 bis 10 Runden.');
  if (!allowedTimes.includes(timerSeconds)) throw new Error('Wähle keine Uhr oder 30, 60, 90 oder 120 Sekunden.');
  if (![hints, color, rotation].every(value => typeof value === 'boolean')) {
    throw new Error('Tippmodus, Farbe und Drehung müssen ein- oder ausgeschaltet sein.');
  }
  return settings;
}

function validateIdAndLabel(item, used, kind) {
  if (!validPresetId(item.id) || used.has(item.id)) {
    throw new Error(`Jede ${kind} braucht eine gültige, eindeutige ID.`);
  }
  if (typeof item.label !== 'string' || !item.label.trim() || item.label.length > 160) {
    throw new Error(`Jede ${kind} braucht einen Anzeigetext mit höchstens 160 Zeichen.`);
  }
  used.add(item.id);
}

function validateContent(content) {
  if (!hasFields(content, ['cards', 'questions'])) throw new Error('Erwartet werden Figurenkarten und Ja-Nein-Fragen.');
  const { cards, questions } = content;
  if (!Array.isArray(cards) || cards.length < 2 || cards.length > 12) {
    throw new Error('Eine Wer-bin-ich-Vorlage braucht 2 bis 12 Figurenkarten.');
  }
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 20) {
    throw new Error('Eine Wer-bin-ich-Vorlage braucht 1 bis 20 Ja-Nein-Fragen.');
  }

  const usedCardIds = new Set();
  const properties = Array.from(cards, card => {
    if (!hasFields(card, ['id', 'label', 'points'])) throw new Error('Die Figurenkarte braucht ID, Anzeigetext und Eckpunkte.');
    validateIdAndLabel(card, usedCardIds, 'Karte');
    return geometryProperties(card.points);
  });

  const usedQuestionIds = new Set(appearanceQuestionIds);
  for (const question of questions) {
    if (!hasFields(question, ['id', 'label', 'property'])) throw new Error('Die Frage braucht ID, Anzeigetext und Eigenschaft.');
    validateIdAndLabel(question, usedQuestionIds, 'Frage');
    if (typeof question.property !== 'string' || !Object.hasOwn(properties[0], question.property)) {
      throw new Error(`Unbekannte Figureneigenschaft in Frage „${question.label}“.`);
    }
  }

  const signatures = new Map();
  for (const [index, facts] of properties.entries()) {
    const signature = questions.map(question => Number(facts[question.property])).join('');
    const label = cards[index].label;
    if (signatures.has(signature)) {
      throw new Error(`„${signatures.get(signature)}“ und „${label}“ sind mit diesen Fragen nicht unterscheidbar.`);
    }
    signatures.set(signature, label);
  }
}

export const werBinIchAdapter = {
  gameId,
  listBuiltins: () => Array.from(builtins, ([id, { title }]) => ({ id, title })),
  builtinIds: () => Array.from(builtins.keys()),
  getBuiltin(id) {
    const fields = builtins.get(id);
    if (!fields) return null;
    return createPreset({ gameId, id, ...structuredClone(fields), configuration: { ...defaults, autoEliminate: false } });
  },
  validate(value) {
    const preset = validateEnvelope(value);
    if (preset.gameId !== gameId) throw new Error('Diese Vorlage gehört zu einem anderen Spiel.');
    if (preset.generator !== null) throw new Error('Diese Vorlage braucht ausgearbeitete Figurenkarten.');
    validateSettings(preset.configuration);
    validateContent(preset.content);
    return preset;
  },
  importLegacy: () => null,
};
