import { createPreset, hasFields, isRecord, validateEnvelope } from './schema.js';

export function createQuestionAdapter({ gameId, presets, validateGame, nativeType }) {
  const isJeopardy = nativeType === 'jeopardy';
  const configFields = isJeopardy ? ['teams', 'rules'] : ['teams'];

  function fromNative(data) {
    validateGame(data);
    const bank = Object.fromEntries(Object.entries(data).filter(([key]) => !configFields.includes(key)));
    const configuration = Object.fromEntries(configFields.map(key => [key, data[key]]));
    return createPreset({
      gameId, id: data.id, title: data.title,
      content: { kind: 'question-bank', bank, keyOrder: Object.keys(data) },
      configuration,
    });
  }

  function toNative(preset) {
    validateEnvelope(preset);
    if (preset.gameId !== gameId || preset.generator !== null) {
      throw new Error('Das Fragenpaket gehört zu einem anderen Spiel oder fordert einen unbekannten Generator an.');
    }
    const content = preset.content;
    if (!hasFields(content, ['kind', 'bank', 'keyOrder']) || content.kind !== 'question-bank' ||
        !isRecord(content.bank) || !Array.isArray(content.keyOrder) || !hasFields(preset.configuration, configFields) ||
        configFields.some(field => Object.hasOwn(content.bank, field))) {
      throw new Error('Fragenpaket und Konfiguration sind unvollständig oder ungültig.');
    }
    const values = { ...content.bank, ...preset.configuration };
    const { keyOrder } = content;
    if (keyOrder.length !== Object.keys(values).length || new Set(keyOrder).size !== keyOrder.length ||
        keyOrder.some(key => typeof key !== 'string' || !Object.hasOwn(values, key))) {
      throw new Error('Die Feldreihenfolge passt nicht zum Fragenpaket.');
    }
    // Jeopardy verwendet das genaue serialisierte Paket als Spielstandsignatur.
    return validateGame(Object.fromEntries(keyOrder.map(key => [key, values[key]])));
  }

  return {
    gameId,
    listBuiltins: () => presets.map(({ id, title }) => ({ id, title })),
    builtinIds: () => presets.map(({ id }) => id),
    getBuiltin(id) {
      const data = presets.find(candidate => candidate.id === id);
      if (!data) throw new Error('Diese Studio-Standardvorlage ist nicht vorhanden.');
      return fromNative(data);
    },
    validate(preset) {
      toNative(preset);
      return preset;
    },
    importLegacy(value) {
      if (!isRecord(value)) return null;
      const matches = value.gameType === nativeType || (isJeopardy && value.gameType === undefined &&
        Object.hasOwn(value, 'categories') && Object.hasOwn(value, 'rules'));
      return matches ? fromNative(value) : null;
    },
    toNative,
  };
}
