import { fresh, restore } from './engine.js';

export const timerDefaults = { 100: 30, 200: 45, 300: 60, 400: 90, 500: 120 };

export function loadGameState(data, getStorage = () => window.localStorage, presetId) {
  const storageKey = presetId ? 'jeopardy-v2:studio-preset:' + presetId : 'jeopardy-v2-' + data.id;
  const signature = JSON.stringify(data);
  const timerSettings = { enabled: false, autoWrong: true, seconds: { ...timerDefaults } };
  let state = fresh(data);
  let pendingFeedback = null;
  let notice = '';

  try {
    const raw = getStorage().getItem(storageKey);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved.timer && typeof saved.timer.enabled === 'boolean') {
        timerSettings.enabled = saved.timer.enabled;
        if (typeof saved.timer.autoWrong === 'boolean') timerSettings.autoWrong = saved.timer.autoWrong;
        for (const points of Object.keys(timerDefaults)) {
          const value = saved.timer.seconds?.[points];
          if (Number.isInteger(value) && value >= 5 && value <= 600) timerSettings.seconds[points] = value;
        }
      }
      // Auch beim bloßen Öffnen wird ein leeres Brett gespeichert. Nur die alte
      // Voreinstellung darf abweichen, alle übrigen Paketdaten müssen gleich sein.
      const oldDefault = saved.signature !== signature && !presetId &&
        data.rules.subtractOnWrong && !data.rules.allowNegativeScores &&
        saved.signature === JSON.stringify({ ...data, rules: { ...data.rules, subtractOnWrong: false } });
      // Das Einblenden einer zusätzlichen Tabelle nach der Wertung ändert keine Züge.
      const beforeTables = saved.signature !== signature && !oldDefault &&
        saved.signature === JSON.stringify(data, (key, value) => key === 'solutionTable' ? undefined : value);
      if (saved.signature === signature || oldDefault || beforeTables) {
        state = restore(data, saved.state);
        if (oldDefault && !state.history.length && !state.scoring.allowNegativeScores) {
          state.scoring.subtractOnWrong = true;
        }
        notice = 'Gespeicherter Spielstand geladen.';
        const last = state.history.at(-1);
        if (last && saved.feedbackId === last.id) pendingFeedback = last.id;
      } else {
        notice = 'Geänderte Aufgaben: neues Spiel gestartet.';
      }
    }
  } catch {
    notice = 'Kein nutzbarer Spielstand verfügbar. Neues Spiel gestartet.';
  }

  return { storageKey, signature, timerSettings, state, pendingFeedback, notice };
}

export function saveGameState(storageKey, game, getStorage = () => window.localStorage) {
  try {
    getStorage().setItem(storageKey, JSON.stringify(game));
    return true;
  } catch {
    return false;
  }
}
