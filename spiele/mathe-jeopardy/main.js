import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import './style.css';
import '../../src/ui/touch-input.js';
import { setTurnTeams } from '../../src/ui/turn-picker.js';
import './presets.css';
import { mountJeopardy } from './app.js';
import { jeopardyPresets } from './presets.js';
import { questions, validate } from './engine.js';
import { jeopardyAdapter } from './preset-adapter.js';
import { readStoredPreset } from '../../src/presets/storage.js';

function showPresetPicker(selected, localFile) {
  const bar = document.createElement('div');
  bar.className = 'preset-bar';
  const label = document.createElement('label');
  label.textContent = 'Fragenpaket';
  label.htmlFor = 'preset-picker';
  const select = document.createElement('select');
  select.id = 'preset-picker';
  for (const preset of jeopardyPresets) select.add(new Option(preset.title, preset.id));
  select.value = selected.id;
  select.addEventListener('change', () => {
    const target = new URL(location.href);
    target.searchParams.delete('vorlage');
    target.searchParams.set('paket', select.value);
    location.assign(target);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) select.value = selected.id;
  });
  bar.append(label, select);
  if (!localFile) {
    const link = document.createElement('a');
    link.href = './erstellen/index.html';
    link.textContent = 'Eigenes Jeopardy erstellen';
    bar.append(link);
  }
  document.getElementById('turn-banner').before(bar);
}

try {
  const custom = document.getElementById('game-data');
  const localFile = location.protocol === 'file:';
  const params = new URL(location.href).searchParams;
  let preset = jeopardyPresets.find(item => item.id === params.get('paket')) ?? jeopardyPresets[0];
  let stored;
  let problem;
  const requested = params.get('vorlage');
  if (!custom && requested && !localFile) {
    const builtin = jeopardyPresets.find(item => item.id === requested);
    if (builtin) preset = builtin;
    else {
      try { stored = readStoredPreset(jeopardyAdapter.gameId, requested, jeopardyAdapter.validate); }
      catch (error) { problem = error.message; }
    }
  }
  const data = validate(custom ? JSON.parse(custom.textContent) : stored ? jeopardyAdapter.toNative(stored) : preset);
  // Ältere lokale 2.0-Importe nur für die Anzeige ergänzen. Eigene Fassungen bleiben erhalten.
  if (stored && data.id === 'ferienmodus-klasse-9-v2') {
    const standard = jeopardyPresets.find(item => item.id === 'ferienmodus-klasse-9');
    const cards = questions(data);
    for (const original of questions(standard).filter(q => q.solutionTable)) {
      const card = cards.find(q => q.id === original.id);
      if (card && !card.solutionTable && card.question === original.question && card.answer === original.answer &&
          JSON.stringify(card.response) === JSON.stringify(original.response)) {
        card.solutionTable = original.solutionTable;
      }
    }
  }
  if (!custom && !stored) showPresetPicker(preset, localFile);
  mountJeopardy(data, { presetId: stored?.id, onTurn: setTurnTeams });
  if (problem) {
    const note = document.createElement('p');
    note.setAttribute('role', 'status');
    note.textContent = problem + ' Das Standardpaket ist geöffnet.';
    document.getElementById('turn-banner').before(note);
  }
} catch (error) {
  const message = document.getElementById('fatal');
  message.hidden = false;
  message.textContent = 'Die Spieldaten sind ungültig. ' + error.message;
}
