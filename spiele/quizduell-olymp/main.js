import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import './style.css';
import '../../src/ui/touch-input.js';
import '../../src/ui/turn-picker.js';
import './presets.css';
import { mountQuizduell } from './app.js';
import { validate } from './engine.js';
import { quizduellPresets } from './presets.js';
import { quizduellAdapter } from './preset-adapter.js';
import { readStoredPreset } from '../../src/presets/storage.js';

function showPresetPicker(selected) {
  const bar = document.createElement('div');
  bar.className = 'preset-bar';
  const label = document.createElement('label');
  label.htmlFor = 'preset-picker';
  label.textContent = 'Fragenpaket';
  const select = document.createElement('select');
  select.id = 'preset-picker';
  for (const preset of quizduellPresets) select.add(new Option(preset.title, preset.id));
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
  if (location.protocol !== 'file:') {
    const link = document.createElement('a');
    link.href = './erstellen/index.html';
    link.textContent = 'Eigenes Quizduell erstellen';
    bar.append(link);
  }
  document.querySelector('.shell > main').before(bar);
}

try {
  const custom = document.getElementById('game-data');
  const params = new URL(location.href).searchParams;
  let preset = quizduellPresets.find(item => item.id === params.get('paket')) ?? quizduellPresets[0];
  let stored;
  let problem;
  const requested = params.get('vorlage');
  if (!custom && requested && location.protocol !== 'file:') {
    const builtin = quizduellPresets.find(item => item.id === requested);
    if (builtin) preset = builtin;
    else {
      try { stored = readStoredPreset(quizduellAdapter.gameId, requested, quizduellAdapter.validate); }
      catch (error) { problem = error.message; }
    }
  }
  const data = validate(custom ? JSON.parse(custom.textContent) : stored ? quizduellAdapter.toNative(stored) : preset);
  if (!custom && !stored) showPresetPicker(preset);
  mountQuizduell(data);
  if (problem) {
    const note = document.createElement('p');
    note.setAttribute('role', 'status');
    note.textContent = problem + ' Das Standardpaket ist geöffnet.';
    document.querySelector('.shell > main').before(note);
  }
} catch (error) {
  const message = document.getElementById('fatal');
  message.hidden = false;
  message.textContent = 'Die Spieldaten sind ungültig. ' + error.message;
}
