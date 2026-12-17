import { bingoAdapter, isBingoGameCode } from '../../spiele/mathematik-bingo/preset-adapter.js';
import { stadtAdapter } from '../../spiele/stadt-land-mathe/preset-adapter.js';
import { jeopardyAdapter } from '../../spiele/mathe-jeopardy/preset-adapter.js';
import { quizduellAdapter } from '../../spiele/quizduell-olymp/preset-adapter.js';
import { werBinIchAdapter } from '../../spiele/wer-bin-ich/presets.js';
import { bruchatelierAdapter } from '../../spiele/bruchatelier/presets.js';
import { alleSitzenAdapter } from '../../spiele/alle-sitzen/presets.js';
import { pawsAdapter } from '../../spiele/paws-patches/presets.js';
import { assertPresetSize, isRecord, PRESET_FORMAT, validateEnvelope } from './schema.js';

const adapters = new Map([bingoAdapter, stadtAdapter, jeopardyAdapter, quizduellAdapter, werBinIchAdapter, bruchatelierAdapter, alleSitzenAdapter, pawsAdapter]
  .map(adapter => [adapter.gameId, adapter]));

export function getPresetAdapter(gameId) {
  const adapter = adapters.get(gameId);
  if (!adapter) throw new Error('Das Spiel dieser Vorlage ist unbekannt.');
  return adapter;
}

export function listBuiltinPresets() {
  return [...adapters.values()].flatMap(adapter => adapter.listBuiltins().map(({ id, title }) => ({ gameId: adapter.gameId, id, title })));
}

export function validatePreset(preset) {
  validateEnvelope(preset);
  return getPresetAdapter(preset.gameId).validate(preset);
}

export function importPreset(text) {
  assertPresetSize(text);
  const raw = text.trim();
  if (!raw) throw new Error('Füge einen Bingo-Spielcode oder eine JSON-Vorlage ein oder wähle eine Datei.');
  let value;
  if (isBingoGameCode(raw)) value = raw;
  else {
    const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    try { value = JSON.parse(json); }
    catch { throw new Error('Die Eingabe enthält weder gültiges JSON noch einen unterstützten Bingo-Spielcode.'); }
  }
  if (isRecord(value) && value.format === PRESET_FORMAT) return validatePreset(value);
  for (const adapter of adapters.values()) {
    const migrated = adapter.importLegacy(value);
    if (migrated) return validatePreset(migrated);
  }
  throw new Error('Dieses Vorlagenformat ist unbekannt. Verwende Studio-JSON, Jeopardy- oder Quizduell-JSON, eine Bingo-Satzdatei, einen Bingo-Spielcode oder das Kopfrechnen-Preset des Stadt-Land-Mathe-Piloten.');
}
