import { assertPresetSize, games, serializePreset, validPresetId, validateEnvelope } from './schema.js';

const prefix = 'mathe-game-studio:preset:v1:';

function keyFor(gameId, id) {
  if (!Object.hasOwn(games, gameId) || !validPresetId(id)) throw new Error('Ungültige Kennung für eine lokale Vorlage.');
  return `${prefix}${gameId}:${id}`;
}

function parseRecord(text, key) {
  assertPresetSize(text);
  const preset = validateEnvelope(JSON.parse(text));
  if (key !== keyFor(preset.gameId, preset.id)) throw new Error('Die gespeicherte Kennung passt nicht zur Vorlage.');
  return preset;
}

export function readStoredPreset(gameId, id, validatePreset, storage = globalThis.localStorage) {
  const key = keyFor(gameId, id);
  const text = storage.getItem(key);
  if (text === null) throw new Error('Die gespeicherte Vorlage ist in diesem Browser nicht verfügbar.');
  const preset = parseRecord(text, key);
  return validatePreset(preset);
}

export function listStoredPresets(storage = globalThis.localStorage) {
  const items = [];
  let skipped = 0;
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const text = storage.getItem(key);
    if (text === null) continue;
    try { items.push(parseRecord(text, key)); }
    catch { skipped++; }
  }
  return { items, skipped };
}

export function saveStoredPreset(preset, builtinIds, storage = globalThis.localStorage) {
  const text = serializePreset(preset);
  if (builtinIds.includes(preset.id)) throw new Error('Diese ID gehört zu einer Studio-Standardvorlage. Verwende eine andere ID.');
  const key = keyFor(preset.gameId, preset.id);
  if (storage.getItem(key) !== null) throw new Error('Für dieses Spiel gibt es bereits eine lokale Vorlage mit dieser ID.');
  storage.setItem(key, text);
}

export function removeStoredPreset(gameId, id, storage = globalThis.localStorage) {
  storage.removeItem(keyFor(gameId, id));
}
