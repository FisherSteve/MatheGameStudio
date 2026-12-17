import { createPreset, hasFields, validateEnvelope } from '../../src/presets/schema.js';
import { levels } from './levels.js';

export function puzzleCode(level, seed, version = 2) {
  return levels[level].code + version + '-' + seed.toString(36).toUpperCase();
}
export function parseCode(text) {
  const match = /^([ALMSE])([12])-?([0-9A-Z]{1,7})$/.exec(text.trim().toUpperCase());
  if (!match) return null;
  const version = Number(match[2]);
  const seed = parseInt(match[3], 36);
  const level = Object.keys(levels).find(key => levels[key].code === match[1]);
  if (version === 1 && level === 'intro') return null;
  return seed <= 0xffffffff ? { level, seed, version } : null;
}

const gameId = 'paws-patches';
// Die vier bestehenden Vorlagen behalten ihre alten Bretter.
const builtins = Object.keys(levels).map((level, i) => ({
  id: 'pfoten-' + level, title: 'Paws & Patches · ' + levels[level].title, level, seed: 144 + i,
}));
export const pawsAdapter = {
  gameId,
  listBuiltins: () => builtins.map(({ id, title }) => ({ id, title })),
  builtinIds: () => builtins.map(item => item.id),
  getBuiltin(id) {
    const item = builtins.find(row => row.id === id);
    if (!item) return null;
    const { level, seed, title } = item;
    const generator = { id: level === 'intro' ? 'regionen-v2' : 'regionen-v1', parameters: { level, seed } };
    return createPreset({ gameId, id, title, content: {}, generator });
  },
  validate(value) {
    const preset = validateEnvelope(value);
    const { generator, content, configuration } = preset;
    if (preset.gameId !== gameId || !hasFields(content, []) || !hasFields(configuration, []) ||
        !['regionen-v1', 'regionen-v2'].includes(generator?.id) || !hasFields(generator.parameters, ['level', 'seed'])) {
      throw new Error('Diese Vorlage braucht regionen-v1 oder regionen-v2 mit Stufe und Rätselnummer.');
    }
    const { level, seed } = generator.parameters;
    if (typeof level !== 'string' || !Object.hasOwn(levels, level) || (level === 'intro' && generator.id === 'regionen-v1') ||
        !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new Error('Prüfe Stufe und Rätselnummer (ganze Zahl von 0 bis 4294967295).');
    }
    return preset;
  },
  importLegacy: () => null,
};
