export const PRESET_FORMAT = 'MATHE-GAME-STUDIO-PRESET';
export const PRESET_VERSION = 1;
export const MAX_PRESET_BYTES = 1024 * 1024;
export const games = Object.freeze({
  'mathematik-bingo': 'Mathematik-Bingo',
  'stadt-land-mathe': 'Stadt-Land-Mathe',
  'mathe-jeopardy': 'Mathe-Jeopardy',
  'quizduell-olymp': 'Quizduell Olymp',
  'wer-bin-ich': 'Wer bin ich?',
  'bruchatelier': 'Bruchatelier',
  'alle-sitzen': 'Alle sitzen!',
  'paws-patches': 'Paws & Patches',
});

const fields = ['format', 'schemaVersion', 'gameId', 'id', 'title', 'content', 'generator', 'configuration'];

export function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function hasFields(value, required, optional = []) {
  return isRecord(value) && required.every(key => Object.hasOwn(value, key)) &&
    Object.keys(value).every(key => required.includes(key) || optional.includes(key));
}

export function validPresetId(id) {
  return typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id);
}

function assertJsonData(value, depth = 0) {
  if (depth > 32) throw new Error('Die Vorlage ist zu tief verschachtelt.');
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) return;
  if (!Array.isArray(value) && !isRecord(value)) throw new Error('Eine Vorlage darf nur JSON-Daten enthalten.');
  for (const child of Object.values(value)) assertJsonData(child, depth + 1);
}

export function validateEnvelope(preset) {
  if (!isRecord(preset) || preset.format !== PRESET_FORMAT) throw new Error('Unbekanntes Vorlagenformat.');
  if (preset.schemaVersion !== PRESET_VERSION) throw new Error('Diese Version der Studio-Vorlage wird noch nicht unterstützt.');
  if (!hasFields(preset, fields)) throw new Error('Die Studio-Vorlage enthält fehlende oder unbekannte Felder.');
  if (typeof preset.gameId !== 'string' || !Object.hasOwn(games, preset.gameId)) throw new Error('Das Spiel dieser Vorlage ist unbekannt.');
  if (!validPresetId(preset.id)) throw new Error('Die Vorlagen-ID benötigt 1 bis 80 Kleinbuchstaben, Ziffern oder Bindestriche.');
  if (typeof preset.title !== 'string' || !preset.title.trim() || preset.title.length > 160) throw new Error('Gib der Vorlage einen Titel mit höchstens 160 Zeichen.');
  if (!isRecord(preset.content) || !isRecord(preset.configuration)) throw new Error('Inhalte und Spieleinstellungen müssen JSON-Objekte sein.');
  const generator = preset.generator;
  if (generator !== null && (!hasFields(generator, ['id', 'parameters']) || !validPresetId(generator.id) || !isRecord(generator.parameters))) {
    throw new Error('Der Generator benötigt eine registrierte ID und JSON-Parameter.');
  }
  assertJsonData(preset);
  return preset;
}

export function createPreset({ gameId, id, title, content, generator = null, configuration = {} }) {
  return validateEnvelope({ format: PRESET_FORMAT, schemaVersion: PRESET_VERSION, gameId, id, title, content, generator, configuration });
}

export function assertPresetSize(text) {
  if (typeof text !== 'string' || text.length > MAX_PRESET_BYTES || new TextEncoder().encode(text).length > MAX_PRESET_BYTES) {
    throw new Error('Die Vorlage ist zu groß. Höchstens 1 MiB JSON kann übernommen werden.');
  }
}

export function serializePreset(preset, spacing) {
  validateEnvelope(preset);
  const text = JSON.stringify(preset);
  assertPresetSize(text);
  if (!spacing) return text;
  const readable = JSON.stringify(preset, null, spacing);
  return new TextEncoder().encode(readable).length <= MAX_PRESET_BYTES ? readable : text;
}
