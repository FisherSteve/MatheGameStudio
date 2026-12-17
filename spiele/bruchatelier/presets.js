import { createPreset, hasFields, validateEnvelope } from '../../src/presets/schema.js';
import { MAX_DIVISION } from './model.js';

const gameId = 'bruchatelier';
export const builtinId = 'legen-und-ergaenzen';
const title = 'Legen und ergänzen';
const tasks = [
  { kind: 'form', numerator: 2, denominator: 3, division: 3 },
  { kind: 'value', numerator: 1, denominator: 2, division: 4 },
  { kind: 'complete', numerator: 5, denominator: 8, division: 8 },
  { kind: 'form', numerator: 1, denominator: 2, division: 4 },
  { kind: 'complete', numerator: 3, denominator: 5, division: 5 },
];

function validateTask(task, index) {
  const name = 'Aufgabe ' + (index + 1);
  if (!hasFields(task, ['kind', 'numerator', 'denominator', 'division']) ||
      !['form', 'value', 'complete'].includes(task.kind)) {
    throw new Error(name + ' braucht Aufgabentyp, Zähler, Nenner und Materialteilung.');
  }
  const { kind, numerator: n, denominator: d, division } = task;
  if (![n, d, division].every(Number.isInteger) || n < 1 || n >= d || d > MAX_DIVISION ||
      division < 2 || division > MAX_DIVISION) {
    throw new Error(name + ' braucht einen positiven echten Bruch und Teilungen von 2 bis 12.');
  }
  if (kind === 'complete' && d !== division) {
    throw new Error(name + ' braucht zum Ergänzen die Teilung des vorgegebenen Bruchs.');
  }
  if (kind === 'form' && (n * division) % d !== 0) {
    throw new Error(name + ' ist mit den geforderten Teilen nicht lösbar.');
  }
}

export const bruchatelierAdapter = {
  gameId,
  listBuiltins: () => [{ id: builtinId, title }],
  builtinIds: () => [builtinId],
  getBuiltin(id) {
    return id === builtinId ? createPreset({
      gameId, id, title,
      content: { tasks: structuredClone(tasks) },
      configuration: { firstModel: 'circle' },
    }) : null;
  },
  validate(value) {
    const preset = validateEnvelope(value);
    if (preset.gameId !== gameId) throw new Error('Diese Vorlage gehört zu einem anderen Spiel.');
    if (preset.generator !== null) throw new Error('Das Bruchatelier verwendet fünf festgelegte Aufgaben.');
    if (!hasFields(preset.configuration, ['firstModel']) ||
        !['circle', 'strip'].includes(preset.configuration.firstModel)) {
      throw new Error('Wähle Kreis oder Streifen als erste Darstellung.');
    }
    const { content } = preset;
    if (!hasFields(content, ['tasks']) || !Array.isArray(content.tasks) || content.tasks.length !== 5) {
      throw new Error('Eine Runde im Bruchatelier braucht genau fünf Aufgaben.');
    }
    for (const [index, task] of content.tasks.entries()) validateTask(task, index);
    return preset;
  },
  importLegacy: () => null,
};
