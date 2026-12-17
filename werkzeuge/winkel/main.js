import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/foundation.css';
import '../../src/ui/turn-picker.js';
import '../../src/ui/touch-input.js';
import './style.css';
import { angleType, checkAnswer, clampAngle, nextTask, parseAngle, rotate } from './model.js';
import { bindGrips, draw } from './dial.js';
import { createNumberPad } from '../../src/ui/number-pad.js';

const byId = id => document.getElementById(id);
const degrees = byId('degrees');
const answer = byId('answer');
byId('answer-pad').append(createNumberPad(answer));
const modes = document.querySelectorAll('[data-mode]');
const pose = { angle: 60, base: 0, direction: 1 };
const options = { ticks: true, guides: false, value: true, word: true };
const aids = { ticks: false, guides: false };
let mode = 'show';
let demonstration = pose.angle;
let task = null;
let result = null;
let drawn = false;

if (['http:', 'https:'].includes(location.protocol)) {
  byId('back').href = '../../index.html';
  byId('back').hidden = false;
}

function error(field, message = '') {
  field.setAttribute('aria-invalid', String(Boolean(message)));
  byId(field.id + '-error').textContent = message;
  if (message) field.focus();
}

function clearField(field) {
  field.value = '';
  error(field);
}

function change(key, next) {
  if (key === 'angle') {
    if (mode === 'estimate' || result) return;
    if (mode === 'set') {
      drawn = true;
      clearField(answer);
    } else {
      degrees.value = options.value ? next : '';
      error(degrees);
    }
  }
  pose[key] = next;
  render();
}

const stopDrag = bindGrips(pose, change);

function feedback() {
  const { difference, exact, answer } = result;
  const name = mode === 'set' ? 'Dein Winkel' : 'Deine Schätzung';
  if (exact) return 'Genau getroffen!';
  return `${name} war ${answer}°, also ${Math.abs(difference)}° zu ${difference > 0 ? 'groß' : 'klein'}.`;
}

// Bei kurzen Displays möglichst die gesamte Aufgabe bis zur Abgabe zeigen.
function showInstruction() {
  const instruction = byId('heading').parentElement;
  const top = instruction.getBoundingClientRect().top;
  const overflow = byId('exercise').getBoundingClientRect().bottom - innerHeight;
  if (top < 0 || overflow > 0) window.scrollBy(0, Math.min(top, Math.max(0, overflow)));
}

function render() {
  const demo = mode === 'show';
  const solved = Boolean(result);
  const editable = demo || (mode === 'set' && !solved);
  const view = demo ? options : { ...aids, value: solved, word: solved };
  const { base, angle, direction } = pose;
  const sense = direction === 1 ? 'Gegen den Uhrzeigersinn' : 'Im Uhrzeigersinn';

  for (const button of modes) button.setAttribute('aria-pressed', String(mode === button.dataset.mode));
  byId('adjust').hidden = !editable;
  byId('reset').hidden = !demo;
  byId('presets').hidden = !demo;
  byId('angle-form').hidden = !demo;
  byId('hints').hidden = demo;
  byId('hint').textContent = demo ? '' : solved
    ? 'Die Zeichnung zeigt jetzt die Lösung. Drehe die Basis und beobachte, was gleich bleibt.'
    : mode === 'estimate'
      ? 'Folge dem Bogen von der gestrichelten Basis zum Endschenkel. Schätze die Drehung in ganzen Grad.'
      : 'Ziehe den runden Griff oder gib deine Antwort direkt in Grad ein. Die letzte Eingabe zählt.';
  const heading = demo
    ? (view.word ? angleType(angle) : 'Winkel erkunden')
    : solved ? `${angle}° · ${angleType(angle)}` : task.prompt;
  // Während des Ziehens identische Ansagen der Live-Region vermeiden.
  const detail = solved ? feedback() : '';
  if (byId('heading').textContent !== heading) byId('heading').textContent = heading;
  if (byId('feedback').textContent !== detail) byId('feedback').textContent = detail;
  byId('end-key').textContent = editable ? 'Winkel ändern' : 'Endschenkel';
  byId('position').textContent = demo ? base + '°' : '';
  const directionButton = byId('direction');
  directionButton.querySelector('span').textContent = sense;
  directionButton.setAttribute('aria-label', 'Drehsinn wechseln · ' + sense);
  directionButton.classList.toggle('clockwise', direction === -1);

  byId('exercise').hidden = demo;
  byId('board').classList.toggle('entering', !demo && !solved);
  byId('answer-form').hidden = solved;
  byId('answer-label').textContent = mode === 'set' ? 'Ziehen oder Grad eingeben' : 'Deine Schätzung in Grad';
  byId('retry').hidden = !solved;
  byId('next').classList.toggle('ui-button', solved);
  for (const key of Object.keys(options)) {
    const field = byId(key);
    field.checked = view[key];
    if (key === 'value' || key === 'word') field.parentElement.hidden = !demo;
  }
  for (const button of byId('presets').children) {
    button.setAttribute('aria-pressed', String(demo && view.value && Number(button.value) === angle));
  }
  draw(pose, { ...view, editable });
}

function start(modeId, repeat = false) {
  stopDrag();
  if (mode === 'show') demonstration = pose.angle;
  mode = modeId;
  result = null;
  drawn = false;
  clearField(answer);
  clearField(degrees);
  if (mode === 'show') {
    task = null;
    pose.angle = demonstration;
    if (options.value) degrees.value = demonstration;
  } else {
    if (!repeat) task = nextTask(mode, task?.target ?? demonstration);
    pose.angle = mode === 'estimate' ? task.target : 0;
  }
  render();
  if (mode === 'estimate') answer.focus({ preventScroll: true });
  if (mode !== 'show') showInstruction();
}

for (const button of modes) {
  button.addEventListener('click', () => {
    if (button.dataset.mode !== mode) {
      aids.ticks = aids.guides = false;
      start(button.dataset.mode);
    }
  });
}

byId('next').addEventListener('click', () => start(mode));
byId('retry').addEventListener('click', () => {
  start(mode, true);
  if (mode === 'set') byId('end').focus({ preventScroll: true });
});
byId('reset').addEventListener('click', () => {
  Object.assign(pose, { angle: 60, base: 0, direction: 1 });
  Object.assign(options, { ticks: true, guides: false, value: true, word: true });
  start('show');
});

for (const field of [degrees, answer]) {
  field.addEventListener('input', () => {
    if (field === answer) drawn = false;
    error(field);
  });
  field.form.addEventListener('submit', event => {
    event.preventDefault();
    stopDrag();
    if (result || (field === degrees) !== (mode === 'show')) return;
    let value;
    try {
      value = drawn ? pose.angle : parseAngle(field.value);
    } catch (problem) {
      error(field, problem.message);
      return;
    }
    if (mode === 'show') {
      change('angle', value);
    } else {
      result = { answer: value, ...checkAnswer(value, task.target) };
      pose.angle = task.target;
      clearField(answer);
      render();
      byId('next').focus({ preventScroll: true });
      showInstruction();
    }
  });
}

for (const value of [0, 30, 45, 60, 90, 120, 135, 180, 270, 360]) {
  const button = document.createElement('button');
  button.textContent = value + '°';
  button.value = value;
  button.addEventListener('click', () => change('angle', value));
  byId('presets').append(button);
}
for (const button of document.querySelectorAll('[data-step]')) {
  button.addEventListener('click', () => change('angle', clampAngle(pose.angle + Number(button.dataset.step))));
}
for (const button of document.querySelectorAll('[data-rotate]')) {
  const delta = Number(button.dataset.rotate);
  button.addEventListener('click', () => change('base', delta ? rotate(pose.base, delta) : 0));
}
byId('direction').addEventListener('click', () => {
  stopDrag();
  change('direction', -pose.direction);
});
for (const key of Object.keys(options)) {
  byId(key).addEventListener('change', event => {
    const settings = mode === 'show' ? options : aids;
    settings[key] = event.target.checked;
    if (key === 'value') {
      clearField(degrees);
      if (options.value) degrees.value = pose.angle;
    }
    render();
  });
}

const tools = byId('tools');
const toggle = byId('toggle');
toggle.addEventListener('click', () => {
  stopDrag();
  tools.hidden = !tools.hidden;
  toggle.setAttribute('aria-expanded', String(!tools.hidden));
  toggle.setAttribute('aria-label', tools.hidden ? 'Leiste einblenden' : 'Leiste ausblenden');
  if (!tools.hidden && tools.getBoundingClientRect().top >= innerHeight) {
    tools.scrollIntoView({ block: 'nearest' });
  }
});
byId('help').addEventListener('click', () => document.querySelector('dialog').showModal());

const fullscreen = byId('fullscreen');
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
  byId('screen-error').textContent = '';
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    byId('screen-error').textContent = 'Dieser Browser lässt den Vollbildwechsel gerade nicht zu.';
  }
});
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild';
  fullscreen.setAttribute('aria-label', label);
  fullscreen.title = label;
});
start('show');
