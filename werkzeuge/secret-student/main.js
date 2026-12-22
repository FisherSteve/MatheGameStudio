import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import '../../src/ui/foundation.css';
import '../../src/ui/touch-input.js';
import { downloadClass } from '../../src/ui/class-download.js';
import './style.css';
import { createCountdown } from '../../src/core/countdown.js';
import { classFolder } from '../../src/core/studio-class.js';
import {
  CLASS_FILE_LIMIT, CLASS_REWARD_LIMIT, addClassStar, chooseStudent, createClass, earnedClassReward, readClassFile,
  recordResult, remainingStars, rememberTask, removeClassStar, setRewardSettings,
} from './model.js';
import { taskPresets } from './task-presets.js';
import { prepareJingle, showReminder, stopReminder } from './reminder.js';

const app = document.getElementById('secret-app');
const back = document.getElementById('ss-back');
const classes = new Map();
const unsaved = new Set();
const pendingSaves = new Set();
const draws = new Set();
const customTask = '';
const builtinTasks = new Set(Object.values(taskPresets).flatMap(preset => preset.tasks));
let activeTitle = '';
let taskPresetId = 'klassenfuehrung';
let student = '';
let stage = null;
let elements;
let importRevision = 0;
let sessionPause = false;
let visibleSince = -Infinity;
let timerOptions = { enabled: true, lesson: '60', reserve: '5', reminder: '27', sound: true, confetti: true };
let shared = null;
let closedId = null;
let folderRevision = 0;
let saving = false;
let folderProblem = '';
let folderConnected = false;
let classDraft = null;


function show(template) {
  stopReminder();
  app.replaceChildren(document.getElementById(template).content.cloneNode(true));
  elements = Object.fromEntries([...app.querySelectorAll('[id^="ss-"]')].map(element => [element.id.slice(3), element]));
}

function currentClass() {
  return classes.get(activeTitle);
}

function warnBeforeLeaving(event) {
  event.preventDefault();
  event.returnValue = true;
}

function hasClassDraft() {
  return Boolean(classDraft || elements['class-title']?.value || elements.names?.value);
}

function updateLeaveWarning() {
  if (saving || unsaved.size || hasClassDraft() || hasRewardDraft(true)) {
    window.addEventListener('beforeunload', warnBeforeLeaving);
  } else window.removeEventListener('beforeunload', warnBeforeLeaving);
}

function markClassChanged(data) {
  classes.set(data.title, data);
  unsaved.add(data.title);
  pendingSaves.delete(data.title);
  window.addEventListener('beforeunload', warnBeforeLeaving);
}

function clearSaveWarning(title) {
  unsaved.delete(title);
  pendingSaves.delete(title);
  updateLeaveWarning();
}

function message(text = '') {
  elements['setup-error'].textContent = text;
  elements['setup-error'].hidden = !text;
}

function status(text = '') {
  elements['class-summary'].textContent = text;
}

function listOptions(select, values, placeholder) {
  select.replaceChildren(new Option(placeholder, ''), ...values.map(value => new Option(value, value)));
}

function classStarText(count) {
  return `Klassenstand: ${count} ${count === 1 ? 'Stern' : 'Sterne'}`;
}

function goalProgressText(missing) {
  if (missing === null) return '';
  if (missing === 0) return 'Sternziel erreicht! Die Klasse hat die Belohnung verdient.';
  return `Noch ${missing} ${missing === 1 ? 'Stern' : 'Sterne'} bis zur Belohnung.`;
}

function renderClassStars(data) {
  elements['star-panel'].hidden = !data;
  elements.stars.textContent = data ? classStarText(data.classStars) : '';
  elements['remove-star'].disabled = !data || data.classStars === 0;
  const missing = data ? remainingStars(data) : null;
  elements['goal-progress'].textContent = goalProgressText(missing) || 'Kein Sternziel gesetzt.';
  const meter = elements['goal-meter'];
  meter.hidden = missing === null;
  if (missing !== null) {
    meter.max = data.starGoal;
    meter.value = data.starGoal - missing;
  }
  elements['show-reward'].hidden = !earnedClassReward(data);
}

function rewardSettingsError(text = '', field = null) {
  elements['goal-error'].textContent = text;
  elements['goal-error'].hidden = !text;
  elements['star-goal'].setAttribute('aria-invalid', field === elements['star-goal'] ? 'true' : 'false');
  elements['class-reward'].setAttribute('aria-invalid', field === elements['class-reward'] ? 'true' : 'false');
}

function renderSaveStatus() {
  elements['save-confirmation'].hidden = !pendingSaves.has(activeTitle);
  elements.unsaved.hidden = !unsaved.size;
  elements.unsaved.textContent = unsaved.size ? `Noch zu speichern: ${[...unsaved].join(', ')}` : '';
  renderFolder();
}

function isShared() {
  return shared?.data.title === activeTitle;
}

function renderFolder(notice = '') {
  if (!classFolder || stage) return;
  elements.folder.hidden = false;
  elements['folder-save'].hidden = !folderConnected || !currentClass();
  elements['folder-reload'].textContent = isShared() ? 'Neu laden' : 'Studio-Klasse laden';
  elements['folder-error'].textContent = folderProblem;
  elements['folder-error'].hidden = !folderProblem;
  elements['file-note'].hidden = true;
  elements.save.textContent = isShared() ? 'Kopie herunterladen' : 'Klasse als Datei speichern';
  const help = isShared()
    ? 'Studio-Klasse · Änderungen vor dem Wechsel im Klassenordner speichern.'
    : currentClass()
      ? 'Diese Klasse ist nur hier geöffnet. Beim Speichern im Klassenordner wird sie im Studio ausgewählt.'
      : 'Wähle die Klasse in der Studio-Übersicht oder lege hier eine Klasse an.';
  elements['folder-status'].textContent = !folderConnected
    ? 'Verbinde zuerst auf der Studio-Startseite einen Klassenordner.'
    : notice || help;
}

function hasRewardDraft(validGoalOnly = false) {
  if (stage || !currentClass()) return false;
  const goal = elements['star-goal'];
  const changed = goal.validity.badInput || goal.value !== String(currentClass().starGoal ?? '');
  return (changed && (!validGoalOnly || goal.validity.valid)) ||
    elements['class-reward'].value !== (currentClass().reward ?? '');
}

function updateGoalDraft() {
  elements['reset-goal'].hidden = !hasRewardDraft();
  updateLeaveWarning();
}

function resetGoalDraft() {
  const data = currentClass();
  elements['star-goal'].value = data?.starGoal ?? '';
  elements['class-reward'].value = data?.reward ?? '';
  rewardSettingsError();
  updateGoalDraft();
}

function needsGoalDecision() {
  if (!hasRewardDraft()) return false;
  rewardSettingsError('Übernimm zuerst das Sternziel und die Belohnung oder verwirf deine Änderungen.');
  elements['save-goal'].focus();
  return true;
}

function interruptStage() {
  // Ein automatischer Wechsel darf die private Vorbereitung nie auf dem Board öffnen.
  clock.reset();
  sessionPause = false;
  stage = { phase: 'interrupted' };
  show('ss-interrupted-template');
  elements.again.addEventListener('click', () => setup(true));
  elements['stage-title'].focus();
}

function switchSharedClass(title) {
  student = '';
  draws.clear();
  if (stage) {
    activeTitle = title;
    interruptStage();
  } else {
    selectClass(title);
    message();
  }
}

function applyFolderRecord(next, force) {
  if (next && next.id === closedId && !force) return;
  closedId = null;
  const previous = shared?.data;
  const same = next && next.id === shared?.id;
  if (!force && same && next.revision === shared.revision) return;
  if (!force && !shared && !next) return;

  const local = classes.get(previous?.title);
  const dirty = unsaved.has(previous?.title);
  // Nur eine reine Erhöhung von außen kann ohne Verlust in einen unveränderten
  // lokalen Sternestand übernommen werden. Andere Änderungen brauchen eine Wahl.
  if (!force && same && next.data.classStars > previous.classStars &&
      local.classStars === previous.classStars &&
      JSON.stringify({ ...next.data, classStars: previous.classStars }) === JSON.stringify(previous)) {
    shared = next;
    classes.set(previous.title, { ...local, classStars: next.data.classStars });
    folderProblem = '';
    if (isShared() && !stage) {
      renderClassStars(currentClass());
      renderFolder('Klassensterne aus dem Studio aktualisiert.');
    } else if (isShared() && stage?.phase === 'result') {
      elements['result-stars'].textContent = classStarText(currentClass().classStars);
      elements['result-goal'].textContent = goalProgressText(remainingStars(currentClass()));
    }
    return;
  }

  const conflict = dirty && (same || next?.data.title === previous.title);
  const draft = hasRewardDraft() || document.querySelector('.studio-editor[open]');
  if (conflict || draft) {
    if (!force) {
      folderProblem = 'Die Studio-Klasse hat sich geändert. Sichere deinen eigenen Stand als Datei oder lade die Studio-Klasse erneut.';
      if (stage && isShared()) interruptStage();
      else if (!stage) {
        student = '';
        draws.clear();
        elements.manual.value = '';
        renderStudent();
        renderFolder();
      }
      return;
    }
    if (!window.confirm('Ungesicherte Änderungen für diese Klasse verwerfen und den Stand aus dem Studio laden?')) return;
  }

  const wasSelected = isShared();
  if (previous && (!dirty || conflict)) {
    classes.delete(previous.title);
    clearSaveWarning(previous.title);
  }
  shared = null;
  folderProblem = '';
  if (next && classes.has(next.data.title)) {
    folderProblem = 'Eine gleichnamige Klasse ist hier bereits geöffnet. Sichere und schließe sie zuerst, dann lade die Studio-Klasse erneut.';
    next = null;
  }
  if (next) {
    shared = next;
    classes.set(next.data.title, next.data);
  }
  if (wasSelected || (next && (!same || force))) switchSharedClass(next?.data.title ?? '');
  else if (!stage) {
    listOptions(elements.class, [...classes.keys()], 'Klasse auswählen');
    elements.class.value = activeTitle;
    elements.class.disabled = !classes.size;
    renderFolder(force && !next ? 'Wähle zuerst eine Klasse in der Studio-Übersicht.' : '');
  }
}

async function refreshFolder(force = false) {
  if (!classFolder || saving) return;
  const request = ++folderRevision;
  try {
    const record = await classFolder.active();
    const availability = record ? null : await classFolder.status();
    if (request !== folderRevision) return;
    folderConnected = !!record || availability.connected;
    applyFolderRecord(record, force);
    if (!record) {
      if (availability.problem) folderProblem = availability.problem;
      renderFolder();
    }
  } catch (problem) {
    if (request !== folderRevision) return;
    folderProblem = problem.message;
    if (stage && isShared()) interruptStage();
    renderFolder();
  }
}

async function saveToFolder() {
  const data = currentClass();
  if (!data || saving || stage || needsGoalDecision()) return false;
  const button = elements['folder-save'];
  const focused = document.activeElement === button;
  folderRevision++;
  importRevision++;
  saving = true;
  app.inert = true;
  folderProblem = '';
  renderFolder('Speichern im Klassenordner …');
  window.addEventListener('beforeunload', warnBeforeLeaving);
  try {
    const record = isShared() ? await classFolder.save(shared, data) : await classFolder.create(data);
    if (shared && !isShared() && !unsaved.has(shared.data.title)) classes.delete(shared.data.title);
    shared = record;
    closedId = null;
    classes.set(data.title, record.data);
    clearSaveWarning(data.title);
    listOptions(elements.class, [...classes.keys()], 'Klasse auswählen');
    elements.class.value = activeTitle;
    renderSaveStatus();
    renderFolder('Im Klassenordner gespeichert.');
    return true;
  } catch (problem) {
    folderProblem = problem.message;
    renderFolder();
    return false;
  } finally {
    saving = false;
    app.inert = false;
    updateLeaveWarning();
    if (focused) button.focus({ preventScroll: true });
  }
}

function renderTaskOptions(data) {
  const tasks = taskPresets[taskPresetId].tasks;
  elements.task.replaceChildren(...tasks.map(task => new Option(task, task)));
  const ownTasks = data?.tasks.filter(task => !builtinTasks.has(task));
  if (ownTasks?.length) {
    const group = document.createElement('optgroup');
    group.label = 'Eigene Aufgaben dieser Klasse';
    for (const task of ownTasks) group.append(new Option(task, task));
    elements.task.append(group);
  }
  elements.task.append(new Option('Eigene Aufgabe', customTask));
  renderTask();
}

function renderTask() {
  const custom = elements.task.value === customTask;
  elements['task-form'].hidden = !custom;
  elements['custom-task'].disabled = !custom;
  elements['task-preview'].textContent = elements.task.value;
}

function renderStudent() {
  elements.selected.textContent = student || 'Noch niemand ausgewählt.';
  elements.selected.hidden = !currentClass();
  elements.prepare.disabled = !student;
  elements['clear-draw'].hidden = draws.size === 0;
}

function renderClass() {
  const data = currentClass();
  listOptions(elements.class, [...classes.keys()], 'Klasse auswählen');
  elements.class.disabled = classes.size === 0;
  elements.class.value = activeTitle;
  listOptions(elements.manual, data?.names ?? [], 'Manuell auswählen');
  elements.manual.disabled = !data;
  elements.draw.disabled = !data;
  elements.save.disabled = !data;
  elements.remove.disabled = !data;
  renderTaskOptions(data);
  renderStudent();
  resetGoalDraft();
  renderClassStars(data);
  renderSaveStatus();
  status(data
    ? `${data.title} · ${data.names.length} ${data.names.length === 1 ? 'Name' : 'Namen'}`
    : 'Lade eine Klassenliste oder lege eine Klasse an.');
}

function selectClass(title) {
  activeTitle = title;
  student = '';
  draws.clear();
  renderClass();
}

function addClass(data, needsSave = false) {
  if (classes.has(data.title)) throw new Error(`„${data.title}“ ist bereits geladen. Speichere und entferne diese Klasse, bevor du sie erneut lädst.`);
  if (needsSave) markClassChanged(data);
  else classes.set(data.title, data);
}

async function loadFiles(event) {
  const files = Array.from(event.target.files);
  event.target.value = '';
  const revision = ++importRevision;
  const loaded = [];
  const errors = [];
  for (const file of files) {
    try {
      if (file.size > CLASS_FILE_LIMIT) throw new Error('Die Datei überschreitet 1 MiB.');
      const data = readClassFile(await file.text(), file.name);
      if (revision !== importRevision || stage) return;
      addClass(data);
      loaded.push(data.title);
    } catch (problem) {
      errors.push(`${file.name} · ${problem.message}`);
    }
  }
  if (revision !== importRevision || stage) return;
  if (loaded.length && needsGoalDecision()) {
    // Während des Einlesens kann bereits ein neuer Entwurf entstanden sein.
    listOptions(elements.class, [...classes.keys()], 'Klasse auswählen');
    elements.class.value = activeTitle;
  } else if (loaded.length) selectClass(loaded[0]);
  message(errors.join('\n'));
}

function saveClass() {
  const data = currentClass();
  const filename = downloadClass(data);
  if (!isShared() && unsaved.has(data.title)) pendingSaves.add(data.title);
  renderSaveStatus();
  status('Download gestartet · ' + filename);
}

function reminderOptions() {
  return {
    sound: elements['reminder-sound'].checked,
    confetti: elements['reminder-confetti'].checked,
  };
}

function updateTimerOptions() {
  stopReminder();
  elements['reminder-sample'].hidden = true;
  elements['timer-options'].hidden = !elements['use-timer'].checked;
  elements['reminder-options'].disabled = !elements['use-timer'].checked || !(elements.reminder.valueAsNumber > 0);
}

function previewReminder() {
  if (elements['reminder-options'].disabled || document.hidden) return;
  stopReminder();
  const options = reminderOptions();
  if (options.sound) prepareJingle();
  const sample = elements['reminder-sample'];
  sample.hidden = false;
  showReminder(sample, options);
  sample.scrollIntoView({ block: 'nearest' });
}

function readTimer() {
  timerOptions = {
    enabled: elements['use-timer'].checked,
    lesson: elements['lesson-minutes'].value,
    reserve: elements['finish-before'].value,
    reminder: elements.reminder.value,
    ...reminderOptions(),
  };
  if (!timerOptions.enabled) return { duration: 0, reminder: 0 };
  const lesson = Number(timerOptions.lesson);
  const reserve = Number(timerOptions.reserve);
  const reminder = Number(timerOptions.reminder);
  if (!timerOptions.lesson || !timerOptions.reserve || !timerOptions.reminder ||
    ![lesson, reserve, reminder].every(Number.isInteger) || lesson < 1 || lesson > 180 ||
    reserve < 0 || reserve >= lesson || reminder < 0) {
    throw new Error('Gib 1 bis 180 Minuten für die Stunde an. Die Zeit für die Auswertung muss kürzer als die Stunde sein.');
  }
  const active = lesson - reserve;
  if (reminder >= active) throw new Error('Die Erinnerung muss vor der Auswertung liegen. Mit 0 schaltest du sie aus.');
  return { duration: active * 60_000, reminder: reminder * 60_000 };
}

function prepare() {
  const data = currentClass();
  if (!data || !student || needsGoalDecision()) return;
  try {
    const own = elements.task.value === customTask;
    const task = own ? elements['custom-task'].value.trim().replace(/\s+/gu, ' ') : elements.task.value;
    if (!task || task.length > 300) throw new Error('Wähle eine Aufgabe oder gib eine eigene Aufgabe mit bis zu 300 Zeichen ein.');
    const timing = readTimer();
    const proposedClass = own && elements['remember-task'].checked ? rememberTask(data, task) : data;
    // Prüfe vor der Projektion, ob die Klassendatei Platz für die Auswertung hat.
    recordResult(proposedClass, { student, task, awarded: true });
    if (proposedClass !== data) markClassChanged(proposedClass);
    stage = { ...timing, student, task, phase: 'ready', paused: false, reminded: false };
    importRevision++;
    student = '';
    draws.clear();
    showStage();
  } catch (problem) {
    message(problem.message);
  }
}

function adjustClassStars(update, action) {
  const data = currentClass();
  if (!data) return;
  try {
    const updatedClass = update(data);
    if (updatedClass === data) return;
    const moveFocusToCount = updatedClass.classStars === 0 && document.activeElement === elements['remove-star'];
    markClassChanged(updatedClass);
    renderClassStars(updatedClass);
    if (moveFocusToCount) elements.stars.focus();
    renderSaveStatus();
    status(`Klassenstern für „${updatedClass.title}“ ${action}.`);
    message();
  } catch (problem) {
    message(problem.message);
  }
}

function saveRewardSettings(event) {
  event.preventDefault();
  const data = currentClass();
  if (!data) return;
  const goalField = elements['star-goal'];
  const rewardField = elements['class-reward'];
  const goal = goalField.value === '' && !goalField.validity.badInput ? null : goalField.valueAsNumber;
  const reward = rewardField.value.trim() || null;
  try {
    const updatedClass = setRewardSettings(data, goal, reward);
    if (updatedClass !== data) markClassChanged(updatedClass);
    resetGoalDraft();
    if (updatedClass === data) return;
    renderClassStars(updatedClass);
    renderSaveStatus();
    status(`Einstellungen für „${data.title}“ übernommen.`);
  } catch (problem) {
    const field = goalField.validity.valid ? rewardField : goalField;
    rewardSettingsError(problem.message, field);
    field.focus();
  }
}

function wireSetup() {
  if (classFolder) {
    elements['folder-save'].addEventListener('click', saveToFolder);
    elements['folder-reload'].addEventListener('click', () => refreshFolder(true));
  }
  elements.class.addEventListener('change', event => {
    if (needsGoalDecision()) {
      elements.class.value = activeTitle;
      return;
    }
    selectClass(event.target.value);
    message();
  });
  elements.file.addEventListener('click', event => { if (needsGoalDecision()) event.preventDefault(); });
  elements.file.addEventListener('change', loadFiles);
  elements['class-form'].addEventListener('input', updateLeaveWarning);
  elements['class-form'].addEventListener('submit', event => {
    event.preventDefault();
    if (needsGoalDecision()) return;
    try {
      const data = createClass(elements['class-title'].value, elements.names.value);
      addClass(data, true);
      event.target.reset();
      selectClass(data.title);
      message();
    } catch (problem) {
      message(problem.message);
    }
  });
  elements.save.addEventListener('click', () => {
    if (needsGoalDecision()) return;
    try { saveClass(); message(); }
    catch (problem) { message(problem.message); }
  });
  elements['confirm-save'].addEventListener('click', () => {
    if (!pendingSaves.has(activeTitle)) return;
    clearSaveWarning(activeTitle);
    renderSaveStatus();
    status(`Klassendatei für „${activeTitle}“ gespeichert.`);
    elements.save.focus();
  });
  elements['add-star'].addEventListener('click', () => adjustClassStars(addClassStar, 'nachgetragen'));
  elements['remove-star'].addEventListener('click', () => adjustClassStars(removeClassStar, 'abgezogen'));
  elements['goal-form'].addEventListener('input', () => {
    rewardSettingsError();
    updateGoalDraft();
  });
  elements['goal-form'].addEventListener('submit', saveRewardSettings);
  elements['reset-goal'].addEventListener('click', () => {
    resetGoalDraft();
    elements['star-goal'].focus();
  });
  elements['show-reward'].addEventListener('click', showClassReward);
  elements.remove.addEventListener('click', () => {
    const warning = unsaved.has(activeTitle) || hasRewardDraft() ? ' Seit dem letzten Speichern gab es Änderungen.' : '';
    if (!window.confirm(`Klasse „${activeTitle}“ aus der Sitzung entfernen?${warning}`)) return;
    if (isShared()) {
      closedId = shared.id;
      shared = null;
      folderRevision++;
    }
    folderProblem = '';
    classes.delete(activeTitle);
    clearSaveWarning(activeTitle);
    selectClass(classes.keys().next().value ?? '');
    message();
  });
  elements['task-preset'].addEventListener('change', event => {
    taskPresetId = event.target.value;
    renderTaskOptions(currentClass());
  });
  elements.task.addEventListener('change', renderTask);
  elements['use-timer'].addEventListener('change', updateTimerOptions);
  elements['timer-options'].addEventListener('input', updateTimerOptions);
  elements['reminder-preview'].addEventListener('click', previewReminder);
  elements.draw.addEventListener('click', () => {
    student = chooseStudent(currentClass(), [...draws]) || '';
    if (student) draws.add(student);
    elements.manual.value = '';
    message(student ? '' : 'Alle Namen wurden in dieser Runde schon gezogen. Setze die Ziehung zurück oder wähle manuell.');
    renderStudent();
  });
  elements.manual.addEventListener('change', () => {
    student = elements.manual.value;
    message();
    renderStudent();
  });
  elements['clear-draw'].addEventListener('click', () => {
    student = '';
    draws.clear();
    elements.manual.value = '';
    message();
    renderStudent();
  });
  elements.prepare.addEventListener('click', prepare);
}

function setup(moveFocus = false) {
  clock.reset();
  stage = null;
  sessionPause = false;
  show('ss-setup-template');
  if (classDraft) {
    elements['class-title'].value = classDraft.title;
    elements.names.value = classDraft.names;
    classDraft = null;
  }
  if (classFolder) {
    // Sichtbare Reihenfolge und Tab-Reihenfolge stimmen auch am Smartboard überein.
    elements.folder.after(elements['active-class'], elements.unsaved, elements['star-panel']);
  }
  elements['class-reward'].maxLength = CLASS_REWARD_LIMIT;
  back.hidden = !back.hasAttribute('href');
  elements['task-preset'].replaceChildren(...Object.entries(taskPresets).map(([id, preset]) => new Option(preset.label, id)));
  elements['task-preset'].value = taskPresetId;
  elements['use-timer'].checked = timerOptions.enabled;
  elements['lesson-minutes'].value = timerOptions.lesson;
  elements['finish-before'].value = timerOptions.reserve;
  elements.reminder.value = timerOptions.reminder;
  elements['reminder-sound'].checked = timerOptions.sound;
  elements['reminder-confetti'].checked = timerOptions.confetti;
  updateTimerOptions();
  renderClass();
  wireSetup();
  if (moveFocus) elements['setup-heading'].focus();
}

function timeText(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

const clock = createCountdown({
  onTick(remaining) {
    if (!stage || stage.phase !== 'running') return;
    elements.time.textContent = timeText(remaining);
    const elapsed = stage.duration - remaining;
    if (stage.reminder && !stage.reminded && remaining > 0 && elapsed >= stage.reminder) {
      stage.reminded = true;
      // Im Hintergrund kann selbst der erste fällige Tick bis zur Rückkehr warten.
      const dueAt = performance.now() - (elapsed - stage.reminder);
      const silent = stage.paused || sessionPause || document.hidden || dueAt <= visibleSince;
      if (silent) stopReminder();
      showReminder(elements['reminder-note'].closest('.ss-stage'), silent ? {} : timerOptions);
    }
  },
  onExpire() { evaluate(); },
});

function renderStage() {
  const { phase, duration, paused } = stage;
  const heading = {
    ready: 'Heute kann die Klasse einen Stern verdienen',
    running: 'Arbeitsphase',
    evaluate: 'Wurde das Ziel erreicht?',
    result: 'Auswertung abgeschlossen',
    reward: 'Sternziel erreicht!',
  };
  elements['stage-title'].textContent = heading[phase];
  elements.start.hidden = phase !== 'ready';
  elements.pause.hidden = phase !== 'running' || !duration;
  elements.pause.textContent = paused ? 'Timer fortsetzen' : 'Timer pausieren';
  elements.finish.hidden = phase !== 'running';
  elements.evaluate.hidden = phase !== 'evaluate';
  elements.time.hidden = !duration || phase === 'evaluate' || phase === 'result';
  elements['reminder-note'].hidden = phase !== 'running' || !stage.reminded;
  elements.result.hidden = phase !== 'result';
  const reward = phase === 'result' || phase === 'reward' ? earnedClassReward(currentClass()) : '';
  elements['stage-task'].hidden = !stage.task || Boolean(reward);
  elements['reward-text'].textContent = reward;
  elements['stage-reward'].hidden = !reward;
  elements['stage-reward'].closest('.ss-stage').classList.toggle('ss-stage--with-reward', Boolean(reward));
  elements.return.hidden = !['ready', 'result', 'reward'].includes(phase);
}

function evaluate() {
  if (!stage || stage.phase !== 'running') return;
  stopReminder();
  clock.reset();
  stage.phase = 'evaluate';
  renderStage();
  elements['stage-title'].focus();
}

function finish(awarded) {
  if (stage?.phase !== 'evaluate') return;
  const { student, task } = stage;
  const updatedClass = recordResult(currentClass(), { student, task, awarded });
  markClassChanged(updatedClass);
  stage.student = null;
  stage.phase = 'result';
  elements['result-text'].textContent = awarded
    ? `Die Klasse bekommt einen Stern! ${student} hat dazu beigetragen.`
    : 'Heute gibt es keinen neuen Stern für die Klasse. Der Name bleibt geheim.';
  elements['result-stars'].textContent = classStarText(updatedClass.classStars);
  const reward = earnedClassReward(updatedClass);
  const goalText = reward ? 'Sternziel erreicht!' : goalProgressText(remainingStars(updatedClass));
  elements['result-goal'].textContent = goalText;
  elements['result-goal'].hidden = !goalText;
  renderStage();
  (reward ? elements['stage-reward'] : elements['stage-title']).focus();
}

function showClassReward() {
  if (!earnedClassReward(currentClass()) || needsGoalDecision()) return;
  importRevision++;
  stage = { phase: 'reward', task: '', duration: 0 };
  showStage();
}

function showStage() {
  // Nur im Arbeitsspeicher aufbewahren. In der Projektion gibt es keine
  // Formularfelder mit der unfertigen Liste, auch keine ausgeblendeten.
  if (hasClassDraft()) classDraft = { title: elements['class-title'].value, names: elements.names.value };
  show('ss-show-template');
  back.hidden = true;
  elements['stage-task'].textContent = stage.task;
  elements.time.textContent = timeText(stage.duration);
  elements.start.addEventListener('click', () => {
    if (stage.phase !== 'ready') return;
    stage.phase = 'running';
    if (stage.reminder && timerOptions.sound) prepareJingle();
    renderStage();
    if (stage.duration) clock.start(stage.duration);
    elements['stage-title'].focus();
  });
  elements.pause.addEventListener('click', () => {
    if (stage.phase !== 'running') return;
    stage.paused = !stage.paused;
    if (stage.paused) {
      if (stage.reminded) stopReminder();
      clock.pause();
    } else clock.resume();
    renderStage();
  });
  elements.finish.addEventListener('click', evaluate);
  elements.award.addEventListener('click', () => finish(true));
  elements['no-award'].addEventListener('click', () => finish(false));
  elements.again.addEventListener('click', () => setup(true));
  const fullscreen = elements.fullscreen;
  if (fullscreen) {
    fullscreen.hidden = !document.fullscreenEnabled;
    fullscreen.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        fullscreen.textContent = 'Vollbild derzeit nicht verfügbar';
      }
    });
  }
  renderStage();
  elements['stage-title'].focus();
}

document.addEventListener('fullscreenchange', () => {
  if (stage && elements.fullscreen) {
    elements.fullscreen.textContent = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild';
  }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) visibleSince = performance.now();
  else if (!stage || stage.reminded) stopReminder();
});

window.addEventListener('pagehide', event => {
  if (!event.persisted || !stage || stage.reminded) stopReminder();
  if (event.persisted) {
    sessionPause = Boolean(stage?.phase === 'running' && stage.duration && !stage.paused);
    if (sessionPause) clock.pause();
  } else {
    clock.dispose();
  }
});
window.addEventListener('pageshow', event => {
  if (event.persisted) updateLeaveWarning();
  if (event.persisted && sessionPause) {
    sessionPause = false;
    clock.resume();
  }
});

if (back && location.protocol !== 'file:') {
  const leave = document.getElementById('ss-leave');
  const save = document.getElementById('ss-leave-save');
  back.addEventListener('click', event => {
    if (saving) return event.preventDefault();
    const draft = hasClassDraft() || hasRewardDraft();
    if (!unsaved.size && !draft) return;
    event.preventDefault();
    save.hidden = !folderConnected || unsaved.size !== 1 || !unsaved.has(activeTitle) || draft;
    leave.showModal();
  });
  document.getElementById('ss-leave-cancel').onclick = () => leave.close();
  document.getElementById('ss-leave-discard').onclick = () => {
    leave.close();
    window.removeEventListener('beforeunload', warnBeforeLeaving);
    location.assign(back.href);
  };
  save.onclick = async () => {
    leave.close();
    if (await saveToFolder() && !unsaved.size) location.assign(back.href);
    else if (!stage) elements['folder-save'].focus();
  };
}

classFolder?.subscribe(() => refreshFolder());
setup();
refreshFolder();
