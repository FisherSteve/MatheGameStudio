import { createPreset, hasFields, validateEnvelope } from '../../src/presets/schema.js';
import { validateProblemSettings } from './engine.js';

const gameId = 'alle-sitzen';
const generatorId = 'kopfrechnen-v1';
const builtins = [
  { id: 'kleines-einmaleins', title: 'Kleines Einmaleins', level: 'small', ops: ['mul'], seconds: 300 },
  { id: 'grosses-einmaleins', title: 'Großes Einmaleins und Umkehraufgaben', level: 'large', ops: ['mul', 'div'], seconds: 420 },
  { id: 'plus-minus-bis-100', title: 'Plus und Minus bis 100 ohne Zeitlimit', level: 'hundred', ops: ['add', 'sub'], seconds: 0 },
  { id: 'gemischt-bis-1000', title: 'Kopfrechnen bis 1.000 mit allen vier Rechenarten', level: 'thousand', ops: ['add', 'sub', 'mul', 'div'], seconds: 600 },
];

export const alleSitzenAdapter = {
  gameId,
  listBuiltins: () => builtins.map(({ id, title }) => ({ id, title })),
  builtinIds: () => builtins.map(item => item.id),
  getBuiltin(id) {
    const item = builtins.find(entry => entry.id === id);
    if (!item) return null;
    return createPreset({
      gameId, id, title: item.title, content: {},
      generator: { id: generatorId, parameters: { level: item.level, ops: [...item.ops] } },
      configuration: { seconds: item.seconds },
    });
  },
  validate(value) {
    const preset = validateEnvelope(value);
    if (preset.gameId !== gameId) throw new Error('Diese Vorlage gehört zu einem anderen Spiel.');
    const { content, generator, configuration } = preset;
    if (!hasFields(content, [])) throw new Error('Lass den Inhalt leer. Die Aufgaben entstehen beim Spielen.');
    if (generator?.id !== generatorId || !hasFields(generator.parameters, ['level', 'ops'])) {
      throw new Error('Wähle den Generator kopfrechnen-v1 mit Schwierigkeitsstufe und Rechenarten.');
    }
    validateProblemSettings(generator.parameters.level, generator.parameters.ops);
    const { seconds } = configuration;
    if (!hasFields(configuration, ['seconds']) || !Number.isInteger(seconds) || seconds < 0 || seconds > 5999) {
      throw new Error('Als Einstellung ist nur die Dauer in ganzen Sekunden von 0 bis 5999 erlaubt. 0 bedeutet ohne Zeitlimit.');
    }
    return preset;
  },
  importLegacy: () => null,
};
