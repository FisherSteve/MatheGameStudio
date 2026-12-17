import {
  CLASS_FILE_GOAL_VERSION, CLASS_FILE_REWARD_VERSION, CLASS_FILE_VERSION, checkClassSize, readClassReward,
  readDate, readStarGoal, readTask,
} from '../../src/core/class-file.js';

export { CLASS_FILE_LIMIT, CLASS_REWARD_LIMIT, createClass, readClassFile, serializeClass } from '../../src/core/class-file.js';

export function chooseStudent(data, excluded = [], avoidRecent = true, random = Math.random) {
  const available = data.names.filter(name => !excluded.includes(name));
  if (!available.length) return null;
  const recent = avoidRecent
    ? new Set(data.history.filter(entry => entry.awarded).slice(-3).map(entry => entry.student))
    : new Set();
  const preferred = available.filter(name => !recent.has(name));
  const pool = preferred.length ? preferred : available;
  return pool[Math.floor(random() * pool.length)];
}

function nextStarCount(count) {
  if (count === Number.MAX_SAFE_INTEGER) throw new Error('Die maximale Anzahl an Klassensternen ist erreicht.');
  return count + 1;
}

export function addClassStar(data) {
  const updated = { ...data, classStars: nextStarCount(data.classStars) };
  checkClassSize(JSON.stringify(updated));
  return updated;
}

export function removeClassStar(data) {
  if (data.classStars === 0) return data;
  return { ...data, classStars: data.classStars - 1 };
}

export function setStarGoal(data, goal) {
  return setRewardSettings(data, goal, data.reward ?? null);
}

export function setRewardSettings(data, goal, reward) {
  const { starGoal: currentGoal = null, reward: currentReward = null, ...updated } = data;
  const starGoal = goal === null ? null : readStarGoal(goal);
  const classReward = reward === null ? null : readClassReward(reward);
  if (starGoal === currentGoal && classReward === currentReward) return data;

  updated.version = CLASS_FILE_VERSION;
  if (starGoal !== null) {
    updated.version = CLASS_FILE_GOAL_VERSION;
    updated.starGoal = starGoal;
  }
  if (classReward !== null) {
    updated.version = CLASS_FILE_REWARD_VERSION;
    updated.reward = classReward;
  }
  checkClassSize(JSON.stringify(updated));
  return updated;
}

export function remainingStars(data) {
  return data.starGoal === undefined ? null : Math.max(0, data.starGoal - data.classStars);
}

export function earnedClassReward(data) {
  return data && remainingStars(data) === 0 ? (data.reward ?? '') : '';
}

export function recordResult(data, { student, task, awarded, at = new Date().toISOString() }) {
  if (typeof awarded !== 'boolean' || (awarded && !data.names.includes(student))) {
    throw new Error('Ein Stern braucht eine Person aus der aktiven Klasse.');
  }
  const classStars = awarded ? nextStarCount(data.classStars) : data.classStars;
  const entry = {
    student: awarded ? student : null,
    task: readTask(task, 'Die Aufgabe'),
    awarded,
    at: readDate(at),
  };
  const updated = { ...data, classStars, history: [...data.history, entry] };
  checkClassSize(JSON.stringify(updated));
  return updated;
}

export function rememberTask(data, task) {
  const text = readTask(task, 'Die Aufgabe');
  if (data.tasks.includes(text)) return data;
  const updated = { ...data, tasks: [...data.tasks, text] };
  checkClassSize(JSON.stringify(updated));
  return updated;
}
