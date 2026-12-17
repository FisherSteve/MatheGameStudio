import { hasFields } from '../presets/schema.js';

const FORMAT = 'secret-student-class';

export const CLASS_FILE_VERSION = 2;
export const CLASS_FILE_GOAL_VERSION = 3;
export const CLASS_FILE_REWARD_VERSION = 4;
export const CLASS_FILE_LIMIT = 1024 * 1024;
export const CLASS_REWARD_LIMIT = 160;
const NAME_LIMIT = 120;
const TITLE_LIMIT = 100;
const TASK_LIMIT = 300;

function cleanText(value, limit, label) {
  const text = typeof value === 'string' ? value.trim().normalize('NFC') : '';
  if (!text || text.length > limit || /[\x00-\x1f\x7f]/.test(text)) {
    throw new Error(`${label} muss in einer Zeile stehen und 1 bis ${limit} Zeichen lang sein.`);
  }
  return text;
}

function normalizeNames(input) {
  const lines = typeof input === 'string' ? input.split(/\r\n?|\n/) : input;
  if (!Array.isArray(lines)) throw new Error('Die Klasse braucht eine Liste mit Namen.');
  const names = lines.filter(value => typeof value !== 'string' || value.trim())
    .map(name => cleanText(name, NAME_LIMIT, 'Ein Name'));
  if (!names.length) throw new Error('Gib mindestens einen Namen ein.');

  const keys = new Set();
  for (const name of names) {
    const key = name.toLocaleLowerCase('de');
    if (keys.has(key)) {
      throw new Error('Ein Name kommt mehrfach vor. Ergänze zur Unterscheidung zum Beispiel eine Initiale.');
    }
    keys.add(key);
  }
  return names;
}

export function createClass(title, names) {
  const data = {
    format: FORMAT,
    version: CLASS_FILE_VERSION,
    title: cleanText(title, TITLE_LIMIT, 'Der Klassenname'),
    names: normalizeNames(names),
    tasks: [],
    classStars: 0,
    history: [],
  };
  checkClassSize(JSON.stringify(data));
  return data;
}

export function checkClassSize(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > CLASS_FILE_LIMIT) {
    throw new Error('Die Klassendatei darf höchstens 1 MiB groß sein.');
  }
}

export function readDate(at) {
  if (typeof at !== 'string') throw new Error('Im Verlauf fehlt ein gültiger Zeitpunkt.');
  const date = new Date(at);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== at) {
    throw new Error('Im Verlauf fehlt ein gültiger Zeitpunkt.');
  }
  return at;
}

export function readTask(task, label = 'Eine Aufgabe') {
  return cleanText(task, TASK_LIMIT, label);
}

function readTasks(tasks) {
  if (!Array.isArray(tasks)) throw new Error('Die Aufgabenvorschläge müssen eine Liste sein.');
  return [...new Set(tasks.map(task => readTask(task)))];
}

function readClassStars(count) {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error('Die Klassendatei enthält eine ungültige Anzahl an Klassensternen.');
  }
  return count;
}

export function readStarGoal(goal) {
  if (!Number.isSafeInteger(goal) || goal < 1) {
    throw new Error('Das Sternziel muss eine positive ganze Zahl sein.');
  }
  return goal;
}

export function readClassReward(reward) {
  return cleanText(reward, CLASS_REWARD_LIMIT, 'Die Belohnung');
}

function sumLegacyStars(stars, members) {
  if (!Array.isArray(stars)) throw new Error('Die Sterne müssen eine Liste sein.');
  const seen = new Set();
  let total = 0;
  for (const entry of stars) {
    const name = typeof entry?.name === 'string' ? entry.name.trim().normalize('NFC') : null;
    if (!hasFields(entry, ['name', 'count']) || !members.has(name) || seen.has(name) ||
      !Number.isSafeInteger(entry.count) || entry.count < 1) {
      throw new Error('Die Klassendatei enthält eine ungültige Sternezahl oder Namenszuordnung.');
    }
    seen.add(name);
    total += entry.count;
  }
  return readClassStars(total);
}

function readHistory(history, members) {
  if (!Array.isArray(history)) throw new Error('Der Verlauf muss eine Liste sein.');
  return history.map(entry => {
    const student = typeof entry?.student === 'string' ? entry.student.trim().normalize('NFC') : entry?.student;
    if (!hasFields(entry, ['student', 'task', 'awarded', 'at']) || typeof entry.awarded !== 'boolean' ||
      (entry.awarded ? !members.has(student) : student !== null)) {
      throw new Error('Der Verlauf enthält ein ungültiges Rundenergebnis.');
    }
    return {
      student,
      task: readTask(entry.task),
      awarded: entry.awarded,
      at: readDate(entry.at),
    };
  });
}

function readSavedClass(data) {
  if (data?.format !== FORMAT) {
    throw new Error('Diese JSON-Datei enthält keine Secret-Student-Klasse.');
  }
  if (![1, CLASS_FILE_VERSION, CLASS_FILE_GOAL_VERSION, CLASS_FILE_REWARD_VERSION].includes(data.version)) {
    throw new Error('Diese Version der Klassendatei wird nicht unterstützt.');
  }
  const hasReward = data.version === CLASS_FILE_REWARD_VERSION;
  const hasGoal = data.version === CLASS_FILE_GOAL_VERSION || (hasReward && Object.hasOwn(data, 'starGoal'));
  const starField = data.version === 1 ? 'stars' : 'classStars';
  const fields = ['format', 'version', 'title', 'names', 'tasks', 'history', starField];
  if (hasGoal) fields.push('starGoal');
  if (hasReward) fields.push('reward');
  if (!hasFields(data, fields)) {
    throw new Error('Die Klassendatei enthält fehlende oder unbekannte Felder.');
  }
  if (!Array.isArray(data.names)) throw new Error('Die gespeicherten Namen müssen eine Liste sein.');
  const names = normalizeNames(data.names);
  const members = new Set(names);
  const validated = {
    format: FORMAT,
    version: data.version === 1 ? CLASS_FILE_VERSION : data.version,
    title: cleanText(data.title, TITLE_LIMIT, 'Der Klassenname'),
    names,
    tasks: readTasks(data.tasks),
    classStars: data.version === 1 ? sumLegacyStars(data.stars, members) : readClassStars(data.classStars),
    history: readHistory(data.history, members),
  };
  if (hasGoal) validated.starGoal = readStarGoal(data.starGoal);
  if (hasReward) validated.reward = readClassReward(data.reward);
  checkClassSize(JSON.stringify(validated));
  return validated;
}

function titleFromFilename(filename) {
  const title = filename.split(/[\\/]/).at(-1).replace(/\.[^.]*$/, '').trim();
  return !title || /^students$/i.test(title) ? 'Meine Klasse' : title;
}

function readCsvNames(text) {
  const lines = text.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
  const names = lines.map(line => {
    const quoted = /^"((?:[^"]|"")*)"$/.exec(line);
    if (quoted) return quoted[1].replace(/""/g, '"');
    if (/[;,\t"]/.test(line)) throw new Error('CSV-Listen brauchen genau eine Spalte mit Namen.');
    return line;
  });
  if (names[0]?.trim().toLocaleLowerCase('de') === 'name') names.shift();
  return names;
}

export function readClassFile(text, filename = 'Klassenliste.txt') {
  checkClassSize(text);
  const raw = text.replace(/^\uFEFF/, '');
  const extension = filename.split('.').at(-1).toLowerCase();
  if (extension === 'txt') return createClass(titleFromFilename(filename), raw);
  if (extension === 'csv') return createClass(titleFromFilename(filename), readCsvNames(raw));
  if (extension !== 'json') throw new Error('Wähle eine TXT-, CSV- oder JSON-Datei.');

  let value;
  try { value = JSON.parse(raw); }
  catch { throw new Error('Die Datei enthält kein gültiges JSON.'); }
  return Array.isArray(value) ? createClass(titleFromFilename(filename), value) : readSavedClass(value);
}

export function serializeClass(data) {
  const validated = readSavedClass(data);
  const readable = JSON.stringify(validated, null, 2);
  const text = new TextEncoder().encode(readable).length <= CLASS_FILE_LIMIT ? readable : JSON.stringify(validated);
  checkClassSize(text);
  return text;
}
