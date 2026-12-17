export const scoreboardKey = 'mb14-scoreboard';
const maxImportLength = 8 * 1024 * 1024;
const winTextFields = ['seed', 'time', 'setCode', 'roundId'];
const temporary = 'Neue Punkte bleiben nur in diesem geöffneten Fenster erhalten und gehen beim Neuladen verloren.';

function isStoredScoreboard(value) {
  return Array.isArray(value) && value.every(row => row && typeof row === 'object' && !Array.isArray(row) &&
    typeof row.name === 'string' && row.name.trim().length > 0 &&
    Number.isSafeInteger(row.points) && row.points >= 0 && Array.isArray(row.wins) &&
    row.wins.every(win => win && typeof win === 'object' && !Array.isArray(win) &&
      Number.isSafeInteger(win.card) && win.card >= 1 &&
      winTextFields.every(key => win[key] === undefined || win[key] === null || typeof win[key] === 'string')));
}

export function readStoredScoreboard(getStorage = () => window.localStorage) {
  try {
    const raw = getStorage().getItem(scoreboardKey);
    if (raw === null || raw === '') return { entries: [], canWrite: true, notice: '' };
    let parsed;
    try { parsed = JSON.parse(raw); } catch { parsed = null; }
    if (!isStoredScoreboard(parsed)) return { entries: [], canWrite: false,
      notice: `Gespeicherte Punkte sind nicht lesbar und werden nicht überschrieben. ${temporary}` };
    return { entries: parsed, canWrite: true, notice: '' };
  } catch {
    return { entries: [], canWrite: true, notice: `Der Browser erlaubt keinen Zugriff auf gespeicherte Punkte. ${temporary}` };
  }
}

export function writeStoredScoreboard(entries, getStorage = () => window.localStorage) {
  try {
    if (!isStoredScoreboard(entries)) return false;
    getStorage().setItem(scoreboardKey, JSON.stringify(entries));
    return true;
  } catch { return false; }
}

export function parseScoreboardImport(text) {
  if (typeof text !== 'string' || text.length > maxImportLength) throw new Error('Die Wertungsdatei ist zu groß.');
  let entries;
  try { entries = JSON.parse(text); } catch { throw new Error('Die Wertung enthält kein gültiges JSON.'); }
  if (!isStoredScoreboard(entries)) throw new Error('Die Datei enthält keine gültige Mathe-Bingo-Wertung.');
  return entries.map(({ name, points, wins }) => ({
    name, points,
    wins: wins.map(({ card, seed, time, setCode, roundId }) => ({ card, seed, time, setCode, roundId })),
  }));
}
