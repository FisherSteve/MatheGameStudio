import '../../src/ui/foundation.css';
import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import './style.css';
import { plan, compareTiles, checkClaim } from './domain.js';
import { frame } from './motion.js';
import { createScene } from './scene.js';

const byId = id => document.getElementById(id);
const paths = {
  fence:'M4 20V5l2-2 2 2v15H4ZM16 20V5l2-2 2 2v15h-4ZM8 8h8M8 16h8M1 8h3m16 0h3M1 16h3m16 0h3',
  chat:'M3 4H21V17H11L5 21V17H3ZM7 9h10M7 13h6',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  camera:'M2 12l10-6 10 6-10 6ZM2 16l10 6 10-6M12 2v4',
  reset:'M3 12a9 9 0 1 1 3 6M3 4v8h8',
  repeat:'M20 8A9 9 0 1 0 21 15M21 2v7h-7M10 9l5 3-5 3Z',
  down:'M6 9l6 6 6-6',
  next:'M5 5v14M5 12h14M13 6l6 6-6 6',
  pause:'M7 5h3v14H7ZM14 5h3v14h-3Z',play:'M6 4l13 8-13 8Z',
  in:'M2 12h7m-5-5 5 5-5 5M22 12h-7m5-5-5 5 5 5',
  out:'M9 12H2m5-5-5 5 5 5M15 12h7m-5-5 5 5-5 5',
  idea:'M9 17c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8ZM10 21h4',
  still:'M6 3H21V17H6ZM2 7v14h15M6 14l5-5 4 4 2-2 4 4',
};
function icon(name) {
  return `<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${paths[name]}"/></svg></i>`;
}
for (const el of document.querySelectorAll('[data-icon]')) el.outerHTML = icon(el.dataset.icon);

const preference = matchMedia('(prefers-reduced-motion: reduce)');
let still = preference.matches;
let trial = plan(8, -1), step = 0, time = 0;
let top = null, grid = false, values = false;
let animation = null, raf;
const scene = createScene(byId('view'), pause);

function showFrame() {
  const view = frame(trial, time, grid, top);
  scene.draw(view);
  const walking = time > 2 && time < 3;
  const { width:w, depth:d } = trial.after;
  byId('meter').textContent = !view.closed ? (time === 1 ? 'Umbau · 22 + 2 Stücke' : 'Umbau · 24 Stücke')
    : walking ? Math.floor(view.walked) + ' von 24 m'
      : time >= 3 ? `(${w} + ${d} + ${w} + ${d}) m = 24 m` : '24 m Zaun';
  let label = view.closed
    ? `Rechteck mit 24 Zaunstücken von je 1 m. ${view.closed.width} m breit, ${view.closed.depth} m tief.`
    : 'Umbau mit 24 Zaunstücken. Der Zaun ist offen. Zwei blaue Meterstücke werden umgesteckt.';
  if (view.front) {
    const { from, to } = view.front;
    const pair = to < from ? 'vorne und hinten jeweils rechts' : 'links und rechts jeweils hinten';
    label += ` Die Pfeile zeigen, wie sich die Länge vorne und hinten von ${from} m auf ${to} m ändert. Blau markiert sind die beiden Endstücke ${pair}.`;
  }
  byId('view').setAttribute('aria-label', label + (view.tiles.length ? ' Einheitsquadrate eingeblendet.' : ''));
}

const predictions = ['bigger', 'same', 'smaller'];
const wording = { bigger:'mehr Platz', same:'gleich viel Platz', smaller:'weniger Platz' };
let prediction = null, verdict = null;

// Bei einem Meter Breitenänderung und 12 m halbem Umfang
// ist die Differenz der Flächen immer ungerade.
function actual() {
  return trial.difference > 0 ? 'bigger' : 'smaller';
}

function comparison() {
  const { removed, added, difference } = trial;
  const { moved, missing, extra } = compareTiles(trial);
  const proof = missing
    ? `${moved} ${moved === 1 ? 'Platte füllt' : 'Platten füllen'} ${moved} der ${added.length} neuen Felder. ${missing === 1 ? '1 bleibt' : missing + ' bleiben'} frei.`
    : `${moved} von ${removed.length} Platten ${moved === 1 ? 'passt' : 'passen'} hinein. ${extra === 1 ? '1 bleibt' : extra + ' bleiben'} übrig.`;
  const ask = prediction === 'same' ? 'Warum ändert sich die Fläche bei gleich langem Zaun?'
    : prediction !== actual() ? 'Was hat sich außer der Breite geändert?'
      : 'Wie seht ihr den Unterschied am Boden?';
  return [`${Math.abs(difference)} m² ${missing ? 'mehr' : 'weniger'}`, proof + ' ' + ask, 'Rechnung ausblenden'];
}

function lessonText() {
  const w = trial.after.width;
  if (animation) {
    const observe = ['', 'Zwei Stücke heben sich.', 'Achtet auf die blauen Stücke.',
      'Zählt die Meterstücke mit.', 'Der alte Rand ist gestrichelt.', 'Hier lagen die Platten.', 'Verfolgt die orangen Platten.'];
    return [observe[step], '', animation.end === 5 ? 'Direkt zu den Platten' : 'Bild sofort zeigen'];
  }
  switch (step) {
    case 0: return ['Wie viel Platz ist dann im Gehege?', 'Baut mit allen 24 m Zaun wieder ein Rechteck.', ''];
    case 1: return ['Wie tief wird das Gehege?',
      `Vorne und hinten je ${w} m. Zeigt, wohin die beiden blauen Stücke kommen.`, 'Zaun umstecken'];
    case 2: return ['Wie lang ist der Zaun?', 'Zählt die Stücke an allen vier Seiten.', 'Zaun zählen'];
    case 3: return ['Der Umfang bleibt gleich.', 'Vergleicht jetzt den Boden.', 'Platten zeigen'];
    case 4: return ['Was hat sich verändert?', 'Der alte Rand ist gestrichelt.', 'Platten zeigen'];
    case 5: return ['Wie viele Platten fehlen oder bleiben übrig?',
      'Eine Platte misst 1 m × 1 m. Vergleicht die orangen Platten mit den freien Feldern.', 'Platten umlegen'];
    case 6:
      if (verdict === actual()) return comparison();
      if (values) return ['Wie viel Platz ist es jetzt?', 'Vergleicht die Flächen.', 'Rechnung ausblenden'];
      if (verdict) {
        const check = verdict === 'same' ? 'Dann müsste es ohne Lücke und ohne Rest passen. Zählt noch einmal.'
          : trial.difference > 0 ? 'Im Gehege sind noch Felder frei. Prüft euren Tipp.'
            : 'Einige Platten liegen draußen. Prüft euren Tipp.';
        return ['Wie viel Platz ist es wirklich?', check, 'Rechnung zeigen'];
      }
      return ['Wie viel Platz ist es jetzt?', 'Begründet eure Antwort mit den Platten.', ''];
  }
}

function updateLesson() {
  const { before, after } = trial;
  const comparing = step === 6 && !animation;
  const complete = comparing && verdict === actual();
  const [title, prompt, action] = lessonText();
  byId('step').textContent = !step ? 'Vorne und hinten je 1 m ' + (before.width > after.width ? 'kürzer' : 'länger')
    : verdict && !complete ? `Prüft „${wording[verdict]}“` : 'Euer Tipp · ' + wording[prediction];
  byId('question').textContent = title;
  byId('prompt').textContent = prompt;
  byId('prompt').hidden = !prompt;
  byId('verdict').hidden = !!step && (!comparing || complete);
  for (const id of predictions) byId(id).classList.toggle('rethink', id === verdict && !complete);
  const actionButton = byId('action');
  actionButton.textContent = action;
  actionButton.hidden = !action;
  actionButton.classList.toggle('primary', !comparing && !animation);
  byId('transferNext').hidden = !complete;
  const other = 2 * before.width - after.width;
  byId('other').hidden = !complete || other < 1 || other > 11;
  byId('other').textContent = byId('other').hidden ? '' : `Vorne und hinten ${other} m testen`;
  byId('calculation').hidden = !values;
  const product = r => `${r.width} m × ${r.depth} m = ${r.area} m²`;
  byId('calculation').innerHTML = values ?
    `Vorher · ${product(before)}<br>Jetzt · ${product(after)}` : '';
  byId('prev').hidden = !step;
  byId('prev').textContent = step === 1 ? '← Tipp ändern' : '← Zurück';
  const paused = animation?.paused;
  const pauseButton = byId('pause');
  pauseButton.hidden = !animation;
  pauseButton.innerHTML = icon(paused ? 'play' : 'pause') + (paused ? 'Fortsetzen' : 'Pause');
  byId('jump').value = String(step);
  byId('playback').hidden = !step;
  byId('grid').hidden = !!animation || step < 5;
  byId('grid').textContent = grid ? 'Raster ausblenden' : 'Raster zeigen';
  byId('build').hidden = !comparing;
  byId('help').hidden = !!step;
  byId('again').disabled = still;
  byId('next').disabled = step === 6 && !animation;
  byId('motion').ariaPressed = String(still);
  byId('motion').title = still ? 'Bewegung einschalten' : 'Ohne Bewegung zeigen';
  byId('camera').hidden = !!animation || step >= 4 || step === 1;
  byId('camera').querySelector('span').textContent = top ? 'Schrägansicht' : 'Draufsicht';
}

function focusDecision() {
  // Ein weiteres Enter darf weder den Tipp wählen noch das Ergebnis verlassen.
  const id = animation ? 'pause' : step === 0 || step === 6 ? 'question' : 'action';
  byId(id).focus({preventScroll:true});
}

function render() {
  showFrame();
  updateLesson();
}

const durations = [0, 700, 1450, 2800, 700, 450, 1550];
function tick(now) {
  if (!animation || animation.paused) return;
  const { start, from, duration } = animation;
  const progress = Math.min(1, (now - start) / duration);
  time = from + (step - from) * Math.max(0, progress);
  if (progress === 1) finish(animation.end);
  else {
    showFrame();
    raf = requestAnimationFrame(tick);
  }
}
function pause() {
  if (!animation || animation.paused) return;
  cancelAnimationFrame(raf);
  animation.paused = true;
  updateLesson();
}
function finish(end = step) {
  cancelAnimationFrame(raf);
  animation = null;
  time = step;
  if (step < end) return go(step + 1, false, end);
  const active = document.activeElement;
  render();
  if (active === byId('pause') || active === byId('action')) focusDecision();
}
function go(target, direct = false, end = target) {
  cancelAnimationFrame(raf);
  step = still ? end : target;
  verdict = null;
  values = false;
  grid = step >= 5 || (!direct && !still && time > 4 && step === 4);
  top = null;
  if (still || direct || time === step) return finish();
  animation = { end, start: performance.now(), from: time, duration: durations[Math.ceil(Math.max(step, time))] };
  render();
  raf = requestAnimationFrame(tick);
}

function reset(width = 8, delta = width === 1 ? 1 : -1) {
  prediction = null;
  trial = plan(width, delta);
  go(0, true);
  focusDecision();
}

const tools = byId('tools');
byId('options').onclick = () => {
  pause();
  tools.showModal();
  byId('options').setAttribute('aria-expanded','true');
};
tools.onclose = () => byId('options').setAttribute('aria-expanded',String(tools.open));
tools.addEventListener('click', event => {
  if (event.target.closest('button')) tools.close();
}, true);

const setup = byId('setup');
let startWidth;
function showOptions(width) {
  startWidth = width;
  byId('width').value = width + ' m';
  for (const [id, delta] of [['shorter', -1], ['longer', 1]]) {
    const n = width + delta;
    const locked = n < 1 || n > 11;
    byId(id).disabled = byId(delta < 0 ? 'minus' : 'plus').disabled = locked;
    byId(id).querySelector('strong').textContent = locked ? '–' : n + ' m';
  }
}
function settings() {
  pause();
  showOptions(trial.before.width);
  setup.showModal();
}
function choose(delta) {
  setup.close();
  reset(startWidth, delta);
}
byId('settings').onclick = settings;
byId('minus').onclick = () => showOptions(startWidth - 1);
byId('plus').onclick = () => showOptions(startWidth + 1);
byId('cancel').onclick = () => setup.close();
byId('shorter').onclick = () => choose(-1);
byId('longer').onclick = () => choose(1);
byId('restart').onclick = () => reset();
byId('build').onclick = () => reset(trial.after.width);
byId('other').onclick = () => reset(trial.before.width, trial.before.width - trial.after.width);

for (const id of predictions) {
  byId(id).onclick = event => {
    if (event.detail > 1) return;
    if (!step) {
      prediction = id;
      go(1);
      focusDecision();
    } else if (step === 6 && !animation) {
      verdict = id;
      values = verdict === actual();
      updateLesson();
      focusDecision();
    }
  };
}
function forward() {
  if (animation) finish();
  else if (step < 6) go(step + 1);
}
byId('action').onclick = event => {
  if (event.detail > 1 || !prediction) return;
  if (animation) go(animation.end, true);
  else if (step === 6) {
    values = !values;
    if (verdict === actual()) verdict = null;
    updateLesson();
  }
  // Im Hauptweg bis zu den Platten. Im Menü bleiben alle Einzelbilder verfügbar.
  else if (step === 1) go(2, false, 5);
  else if (step === 3) go(4, false, 5);
  else forward();
  focusDecision();
};
byId('grid').onclick = () => {
  grid = !grid;
  render();
};
byId('jump').onchange = e => {
  tools.close();
  go(Number(e.target.value), true);
  focusDecision();
};
byId('prev').onclick = event => {
  if (event.detail > 1) return;
  if (step === 1) reset(trial.before.width, trial.after.width - trial.before.width);
  else go(step-1, !!animation);
};
byId('next').onclick = () => { forward(); focusDecision(); };
byId('again').onclick = () => {
  time = step - 1;
  go(step);
  focusDecision();
};
byId('pause').onclick = event => {
  if (!animation || (event.detail > 1 && !animation.paused)) return;
  if (!animation.paused) return pause();
  const elapsed = (time - animation.from) / (step - animation.from);
  animation.start = performance.now() - elapsed * animation.duration;
  animation.paused = false;
  updateLesson();
  raf = requestAnimationFrame(tick);
};
function changeMotion(reduced) {
  still = reduced;
  if (still) finish();
  else updateLesson();
}
byId('motion').onclick = () => changeMotion(!still);
preference.onchange = event => changeMotion(event.matches);
byId('camera').onclick = () => {
  top = 1 - (top ?? Number(step >= 4));
  render();
};

const dialog = document.querySelector('dialog[aria-labelledby="hint-title"]');
byId('help').onclick = () => {
  byId('hint-title').textContent = 'Hinweis 1';
  byId('hint').textContent = 'Wie viele Meter Zaun braucht ihr vorne und hinten zusammen?';
  byId('more').hidden = false;
  dialog.showModal();
};
byId('more').onclick = () => {
  byId('hint-title').textContent = 'Hinweis 2';
  byId('hint').textContent = 'Wie viele Stücke bleiben übrig? Verteile sie gleichmäßig auf links und rechts.';
  byId('more').hidden = true;
  byId('close').focus();
};
byId('close').onclick = () => dialog.close();

function setMode(claim) {
  if (claim === byId('workshop').hidden) return;
  pause();
  byId('transfer').hidden = !claim;
  byId('workshop').hidden = claim;
  byId('experiment').hidden = !claim;
  byId('options').hidden = claim;
  if (claim) {
    showExample();
    byId('experiment').focus();
  } else focusDecision();
}
byId('claim').onclick = () => setMode(true);
byId('transferNext').onclick = () => setMode(true);
byId('experiment').onclick = () => setMode(false);
let dimensions = { a: 6, b: 4 };
function showExample() {
  for (const key of ['a','b']) byId(key).value = dimensions[key] + ' m';
  for (const button of document.querySelectorAll('[data-change]')) {
    const next = dimensions[button.dataset.change] + Number(button.dataset.delta);
    button.disabled = next < 1 || next > 11;
  }
  byId('feedback').textContent = '';
}
function newExample() {
  dimensions = { a: 6, b: 4 };
  showExample();
}
for (const button of document.querySelectorAll('[data-change]')) {
  button.onclick = () => {
    dimensions[button.dataset.change] += Number(button.dataset.delta);
    showExample();
  };
}
byId('retry').onclick = newExample;
byId('check').onclick = () => {
  const { perimeter, area, valid } = checkClaim(dimensions.a, dimensions.b);
  const result = valid
    ? 'Die Fläche ist ' + (area === 24 ? 'gleich groß' : 'kleiner') + ', obwohl der Umfang größer ist. Ein Gegenbeispiel widerlegt „immer“.'
    : perimeter !== 22 ? 'Prüfe zuerst den Umfang. Gesucht sind genau 22 m.'
      : 'Hier ist auch die Fläche größer. Reicht ein Treffer für „immer“? Probiere andere Seiten.';
  byId('feedback').innerHTML = `<strong>${valid ? 'Behauptung widerlegt' : 'Prüfe noch einmal'}</strong>
    A · 20 m und 24 m²<br>B · ${perimeter} m und ${area} m²<br>${result}`;
};

function themeLabel() {
  const dark = document.documentElement.dataset.theme === 'dark';
  byId('theme').innerHTML = icon(dark ? 'sun' : 'moon');
  byId('theme').ariaLabel = byId('theme').title = dark ? 'Helles Design' : 'Dunkles Design';
}
byId('theme').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  themeLabel();
};
byId('full').hidden = !document.fullscreenEnabled;
byId('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    byId('full').hidden = !document.fullscreenElement;
  }
};
document.addEventListener('fullscreenchange', () => {
  byId('full').ariaLabel = byId('full').title = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild';
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', event => {
  pause();
  if (!event.persisted) scene.dispose();
});
themeLabel();
render();
