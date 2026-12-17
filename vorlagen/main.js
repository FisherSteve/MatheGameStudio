import { withAppearance } from '../src/ui/appearance.js';
import '../src/ui/studio-home.js';
import '../src/ui/foundation.css';
import '../src/ui/touch-input.js';
import './style.css';
import { getPresetAdapter, importPreset, listBuiltinPresets, validatePreset } from '../src/presets/catalog.js';
import { games, MAX_PRESET_BYTES, serializePreset } from '../src/presets/schema.js';
import { listStoredPresets, readStoredPreset, removeStoredPreset, saveStoredPreset } from '../src/presets/storage.js';

const controls = Object.fromEntries([...document.querySelectorAll('[id^="preset-"]')]
  .map(element => [element.id.slice('preset-'.length), element]));
const { game, search, catalog, count, status, error, id, open, save, export: downloadButton, remove } = controls;
const file = controls['import-file'];
const input = controls.import;
const builtins = listBuiltinPresets().map(item => ({ ...item, source: 'builtin' }));
const sourceNames = { builtin: 'Standardvorlage', stored: 'Lokal gespeichert', import: 'Geprüfter Import' };
const collator = new Intl.Collator('de', { numeric: true });
const catalogOrder = (left, right) => collator.compare(games[left.gameId], games[right.gameId]) ||
  collator.compare(left.title, right.title) || collator.compare(left.id, right.id);
let stored = [];
let selection = null;
let importRevision = 0;

for (const [gameId, name] of Object.entries(games).sort((left, right) => collator.compare(left[1], right[1]))) {
  game.add(new Option(name, gameId));
}

function message(text = '', problem = '') {
  status.textContent = text;
  error.textContent = problem;
  error.hidden = !problem;
}

function showError(problem) {
  const reason = problem?.name === 'QuotaExceededError' || problem?.name === 'SecurityError'
    ? 'Der Browser kann diese Vorlage nicht lokal speichern. Du kannst sie als JSON exportieren.'
    : problem.message;
  message('', reason);
}

function refreshStorage() {
  try {
    const records = listStoredPresets();
    stored = records.items.map(item => ({ gameId: item.gameId, id: item.id, title: item.title, source: 'stored' }));
    controls['storage-note'].textContent = records.skipped
      ? 'Einige lokale Vorlagen konnten nicht gelesen werden.' : '';
  } catch {
    stored = [];
    controls['storage-note'].textContent = 'Der lokale Vorlagenspeicher ist in diesem Browser nicht verfügbar.';
  }
}

function renderCatalog() {
  const query = search.value.trim().toLocaleLowerCase('de');
  const visible = [...builtins, ...stored].filter(item => {
    if (game.value && game.value !== item.gameId) return false;
    return !query || [item.title, item.id, games[item.gameId]].some(text => text.toLocaleLowerCase('de').includes(query));
  }).sort(catalogOrder);
  const items = document.createDocumentFragment();
  for (const item of visible) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    const meta = document.createElement('small');
    button.type = 'button';
    button.dataset.id = item.id;
    button.dataset.gameId = item.gameId;
    button.dataset.source = item.source;
    button.textContent = item.title;
    meta.textContent = `${games[item.gameId]} · ${sourceNames[item.source]}`;
    button.append(meta);
    row.append(button);
    items.append(row);
  }
  catalog.replaceChildren(items);
  count.textContent = `${visible.length} ${visible.length === 1 ? 'Vorlage' : 'Vorlagen'}`;
  markSelection();
}

function markSelection() {
  for (const button of catalog.querySelectorAll('button')) {
    const active = selection?.source === button.dataset.source &&
      selection.preset.gameId === button.dataset.gameId && selection.preset.id === button.dataset.id;
    button.setAttribute('aria-pressed', String(active));
  }
}

function select(preset, source) {
  selection = preset ? { preset, source } : null;
  controls.placeholder.hidden = Boolean(selection);
  controls.details.hidden = !selection;
  markSelection();
  if (!selection) return;
  const draft = source === 'import';
  controls.source.textContent = sourceNames[source];
  controls.title.textContent = preset.title;
  const info = [games[preset.gameId], preset.id, `Schema ${preset.schemaVersion}`];
  if (preset.content.code) info.push(preset.content.code);
  controls.info.textContent = info.join(' · ');
  controls.json.textContent = serializePreset(preset, 2);
  controls['id-field'].hidden = !draft;
  id.value = preset.id;
  save.hidden = !draft;
  remove.hidden = source !== 'stored';
  open.hidden = draft;
  if (draft) open.removeAttribute('href');
  else open.href = withAppearance(`../spiele/${preset.gameId}/index.html?vorlage=${encodeURIComponent(preset.id)}`);
}

function selectedPreset() {
  const { preset, source } = selection;
  if (source !== 'import' || id.value.trim() === preset.id) return preset;
  return validatePreset({ ...preset, id: id.value.trim() });
}

function inspectImport() {
  try {
    select(importPreset(input.value), 'import');
    message('Import geprüft. Du kannst die Vorlage speichern oder als JSON exportieren.');
  } catch (problem) {
    if (selection?.source === 'import') select(null);
    showError(problem);
  }
}

function changeStorage(work) {
  return navigator.locks?.request('mathe-game-studio-presets', work) ?? work();
}

game.addEventListener('change', renderCatalog);
search.addEventListener('input', renderCatalog);
catalog.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { gameId, id, source } = button.dataset;
  const adapter = getPresetAdapter(gameId);
  try {
    const preset = source === 'stored' ? readStoredPreset(gameId, id, adapter.validate) : adapter.getBuiltin(id);
    select(preset, source);
    if (event.detail === 0) open.focus();
    message();
  } catch (problem) {
    select(null);
    showError(problem);
  }
});

controls.read.addEventListener('click', () => {
  importRevision++;
  inspectImport();
});
input.addEventListener('input', () => {
  importRevision++;
  if (selection?.source === 'import') select(null);
  message();
});
file.addEventListener('change', async () => {
  const [picked] = file.files;
  if (!picked) return;
  file.value = '';
  const revision = ++importRevision;
  if (selection?.source === 'import') select(null);
  try {
    if (picked.size > MAX_PRESET_BYTES) throw new Error('Die Vorlage ist zu groß. Höchstens 1 MiB JSON kann übernommen werden.');
    const text = await picked.text();
    if (revision !== importRevision) return;
    input.value = text;
    inspectImport();
  } catch (problem) {
    if (revision === importRevision) showError(problem);
  }
});

save.addEventListener('click', async () => {
  if (selection?.source !== 'import' || save.disabled) return;
  const draft = selection;
  try {
    const preset = selectedPreset();
    const adapter = getPresetAdapter(preset.gameId);
    save.disabled = true;
    await changeStorage(() => saveStoredPreset(preset, adapter.builtinIds()));
    refreshStorage();
    if (selection === draft) {
      if (game.value && game.value !== preset.gameId) game.value = preset.gameId;
      search.value = '';
      select(preset, 'stored');
    }
    renderCatalog();
    message('Vorlage gespeichert.');
  } catch (problem) {
    showError(problem);
  } finally {
    save.disabled = false;
  }
});

remove.addEventListener('click', async () => {
  if (selection?.source !== 'stored' || remove.disabled) return;
  const current = selection;
  const { gameId, id, title } = current.preset;
  if (!window.confirm(`Lokale Vorlage „${title}“ aus diesem Browser entfernen?`)) return;
  try {
    remove.disabled = true;
    await changeStorage(() => removeStoredPreset(gameId, id));
    if (selection === current) select(null);
    refreshStorage();
    renderCatalog();
    message('Lokale Vorlage entfernt.');
  } catch (problem) {
    showError(problem);
  } finally {
    remove.disabled = false;
  }
});

downloadButton.addEventListener('click', () => {
  if (!selection) return;
  try {
    const preset = selectedPreset();
    const blob = new Blob([serializePreset(preset, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const download = document.createElement('a');
    download.href = url;
    download.download = `${preset.id}.preset.json`;
    document.body.append(download);
    download.click();
    download.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    message('JSON-Export gestartet.');
  } catch (problem) {
    showError(problem);
  }
});

window.addEventListener('storage', () => {
  refreshStorage();
  if (selection?.source === 'stored' && !stored.some(item => item.gameId === selection.preset.gameId && item.id === selection.preset.id)) {
    select(null);
    message('Die gewählte lokale Vorlage wurde entfernt.');
  }
  renderCatalog();
});

refreshStorage();
renderCatalog();
