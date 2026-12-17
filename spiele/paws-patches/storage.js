import { parseCode } from './presets.js';
import { isMark } from './state.js';

const key = 'mathe-game-studio:paws-patches:v1';
let lastRecord;
export const animals = ['Katze', 'Schwein', 'Roter Panda', 'Fuchs', 'Pinguin', 'Capybara', 'Axolotl', 'Eule'];
export const defaults = {
  // null lässt die Startvorgabe gelten, true und false sind persönliche Entscheidungen.
  dark: null, symbols: false, mistakes: false, timer: false, classroom: true,
  autoByLevel: Object.freeze({ intro: true, easy: true, medium: false, hard: false, expert: false }),
  onError: false, onHint: false, animal: 0, lives: 3,
};

export function restore() {
  const prefs = { ...defaults };
  try {
    lastRecord = localStorage.getItem(key);
    const saved = JSON.parse(lastRecord);
    if (typeof saved?.prefs?.dark === 'boolean') prefs.dark = saved.prefs.dark;
    for (const option of Object.keys(defaults)) {
      if (typeof defaults[option] === 'boolean' && typeof saved?.prefs?.[option] === 'boolean') prefs[option] = saved.prefs[option];
    }
    // Das frühere globale „auto“ war auch ohne bewusste Auswahl gespeichert.
    // Nur ausdrücklich je Stufe gespeicherte Werte überschreiben den Standard.
    const stored = saved?.prefs?.autoByLevel;
    if (stored) {
      prefs.autoByLevel = { ...defaults.autoByLevel };
      for (const level of Object.keys(defaults.autoByLevel)) {
        if (typeof stored[level] === 'boolean') prefs.autoByLevel[level] = stored[level];
      }
    }
    const species = saved?.prefs?.animal;
    if (Number.isInteger(species) && species >= -1 && species < animals.length) prefs.animal = species;
    if ([0, 3, 5].includes(saved?.prefs?.lives)) prefs.lives = saved.prefs.lives;
    if (!saved) return { prefs };
    const { code, marks, animal, elapsed, hints } = saved;
    if (typeof code === 'string' && parseCode(code) && Array.isArray(marks) && marks.length <= 100 &&
        marks.every(isMark) && Number.isInteger(animal) && animal >= 0 &&
        animal < animals.length && Number.isSafeInteger(hints) && hints >= 0 && Number.isFinite(elapsed) && elapsed >= 0) {
      const spent = Number.isInteger(saved.spent) && saved.spent >= 0 && saved.spent <= prefs.lives ? saved.spent : 0;
      return { prefs, round: { ...parseCode(code), marks, animal, elapsed, hints, spent } };
    }
  } catch { /* Ohne Speicher oder bei beschädigten Daten neu starten. */ }
  return { prefs };
}

export function save(prefs, round, passive = false) {
  try {
    // Beim Schließen eines älteren Tabs keinen neueren Stand überschreiben.
    if (passive && lastRecord !== localStorage.getItem(key)) return true;
    const text = JSON.stringify({ prefs, ...round });
    localStorage.setItem(key, text);
    lastRecord = text;
    return true;
  } catch { return false; }
}
