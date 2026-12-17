import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import '../../src/ui/foundation.css';
import '../../src/ui/touch-input.js';
import './style.css';
import { CLASS_FILE_LIMIT } from '../../src/core/class-file.js';
import { classFolder } from '../../src/core/studio-class.js';
import { classTickets, createRound, numberTickets, parseList, rotationFor } from './model.js';
import { createRoster } from './roster.js';
import { createWheel } from './wheel.js';

const byId = id => document.getElementById(id);
const wheel = createWheel(byId('wheel'));
const roster = createRoster(refresh);
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let source = 'numbers';
let round = createRound(numberTickets(15));
let draft = '';
let revision = 0;
let stage = false;
let revealed = false;
let angle = 0;
let frame;
let audio;
let studioId = null;
let followStudio = !!classFolder;
let folderRequest = 0;


function note(id, text = '') {
  const node = byId(id);
  node.textContent = text;
  node.hidden = !text;
}

function ask(title, warning, action, accept) {
  const dialog = byId('confirm');
  byId('question').textContent = title;
  byId('warning').textContent = warning;
  byId('yes').textContent = action;
  byId('yes').onclick = () => {
    dialog.close();
    accept();
  };
  dialog.showModal();
}

byId('no').onclick = () => byId('confirm').close();
byId('confirm').onclose = () => {
  if (!byId('confirm').open) byId('yes').onclick = null;
};
byId('help').onclick = () => byId('rules').showModal();
byId('understood').onclick = () => byId('rules').close();

function changed() {
  return round.history.length > 0 || round.activeCount !== round.tickets.length;
}

function paint(pool = round.result?.pool ?? round.pool) {
  const compact = round.tickets.length > 100;
  const numbered = source === 'class' || pool.length > 12;
  wheel.render(pool, { compact, numbered, stage, spinning: round.spinning, selected: round.result?.index, angle });
}

function refresh() {
  if (stage) return;
  const pool = round.pool;
  const valid = byId('validation').hidden;
  for (const button of byId('sources').children) {
    button.setAttribute('aria-pressed', button.dataset.source === source);
  }
  byId('numbers').hidden = source !== 'numbers';
  byId('own').hidden = source !== 'own';
  byId('entries').readOnly = changed();
  byId('edit').hidden = !changed();
  byId('less').disabled = valid && round.tickets.length <= 1;
  byId('more').disabled = valid && round.tickets.length >= 100;
  byId('without').checked = !round.replacement;
  byId('with').checked = round.replacement;
  byId('auto-reveal-option').hidden = source !== 'class';
  byId('reset').hidden = !round.history.length;
  byId('close').hidden = !['own', 'class'].includes(source);
  byId('review').disabled = !valid || !round.tickets.length;
  byId('present').disabled = !valid || !pool.length;
  const count = `${round.activeCount} von ${round.tickets.length} aktiv`;
  byId('use-class').hidden = !classFolder || followStudio;
  const origin = studioId ? 'Studio-Klasse' : 'Klassendatei';
  let notice = source === 'class' ? `${origin} · ${count} · Nummern im Rad` : '';
  if (!notice && changed()) notice = count;
  if (valid && !pool.length) {
    notice = round.activeCount
      ? 'Alle aktiven Lose sind gezogen. Wähle „Alle zurück“ für eine neue Runde.'
      : 'Kein Los aktiv. Wähle unter „Liste prüfen“ mindestens ein Los aus.';
  }
  note('source-note', notice);
  byId('odds').textContent = pool.length ? `Chance je Los  ·  1 von ${pool.length}` : 'Keine Lose im Rad';
  let info = '';
  if (pool.length > 12 && source !== 'numbers') info = 'Die Nummern entsprechen der Reihenfolge in der Liste.';
  if (round.tickets.length > 100) info = 'Über 100 Einträge · Kompakte Ziehung mit Losnummern statt einzelner Felder.';
  note('preview-info', info);
  paint(pool);
}

function setSource(next, tickets, classId = null) {
  revision++;
  folderRequest++;
  byId('setup').inert = false;
  studioId = classId;
  followStudio = !!classId;
  source = next;
  draft = '';
  byId('entries').value = '';
  byId('file').value = '';
  byId('list-summary').textContent = '';
  note('file-error');
  note('validation');
  round = createRound(tickets, round.replacement);
  angle = 0;
  if (next === 'numbers') byId('upper').value = tickets.length;
  if (next === 'own') note('validation', 'Gib mindestens ein Los ein, jeweils eines pro Zeile.');
  refresh();
  if (next === 'own') byId('entries').focus();
}

// Das Rad erhält nur die Namen der aktuellen Klasse. Solange diese Liste
// gleich bleibt, behalten Abwahlen und Ziehungen auch bei einem Stern Bestand.
async function refreshFolder(explicit = false) {
  if (!classFolder || (!followStudio && !explicit)) return;
  const request = ++folderRequest;
  if (!studioId) byId('setup').inert = true;
  let current;
  let failure;
  try {
    current = await classFolder.active();
  } catch (error) {
    failure = error.message;
  }
  if (request !== folderRequest) return;
  byId('setup').inert = false;
  if (!current && !studioId) {
    if (failure || explicit) {
      followStudio = false;
      note('file-error', failure || 'Wähle zuerst eine Klasse auf der Studio-Startseite.');
      refresh();
    }
    return;
  }
  const names = current?.data.names;
  if (current && studioId === current.id && names.length === round.tickets.length &&
      round.tickets.every((ticket, index) => ticket.label === names[index])) return;

  if (studioId) {
    byId('yes').onclick = null;
    byId('confirm').close();
    roster.hide();
    if (stage) leaveStage();
  }
  if (current) {
    setSource('class', names.map((label, index) => ({ id: index + 1, label })), current.id);
  } else {
    clearList();
    followStudio = !failure;
    note('file-error', failure || 'Keine Studio-Klasse mehr ausgewählt. Das Rad verwendet wieder Zahlen.');
    refresh();
  }
}

byId('use-class').onclick = () => {
  if (changed() || source === 'class' || draft) {
    ask('Studio-Klasse übernehmen?', 'Die aktuelle Liste und Ziehungen gehen in diesem Tab verloren.',
      'Liste ersetzen', () => refreshFolder(true));
  } else refreshFolder(true);
};

function replace(next, tickets) {
  if (stage) return;
  const accept = () => setSource(next, tickets);
  if (changed() || source === 'class' || draft) {
    ask('Liste ersetzen?', 'Die aktuelle Liste, Abwahlen und Ziehungen gehen in diesem Tab verloren.', 'Liste ersetzen', accept);
  } else accept();
}

byId('sources').onclick = event => {
  const next = event.target.dataset.source;
  if (!next || next === source) return;
  const templates = { letters: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].join('\n'), yesno: 'Ja\nNein' };
  const tickets = next === 'numbers' ? numberTickets(15) : next === 'own' ? [] : parseList(templates[next]).tickets;
  replace(next, tickets);
};

function changeLimit(limit) {
  if (stage || source !== 'numbers') return;
  followStudio = false;
  let tickets;
  try {
    tickets = numberTickets(limit);
  } catch (problem) {
    note('validation', problem.message);
    refresh();
    return;
  }
  if (changed() && limit !== round.tickets.length) {
    byId('upper').value = round.tickets.length;
    note('validation');
    refresh();
    replace('numbers', tickets);
    return;
  }
  note('validation');
  if (limit !== round.tickets.length) round = createRound(tickets, round.replacement);
  byId('upper').value = limit;
  refresh();
}

byId('less').onclick = () => changeLimit(Math.max(1, round.tickets.length - 1));
byId('more').onclick = () => changeLimit(Math.min(100, round.tickets.length + 1));
byId('upper').oninput = event => changeLimit(event.target.valueAsNumber);

byId('edit').onclick = () => ask('Liste bearbeiten?', 'Damit setzt du Abwahlen und Ziehungen zurück.', 'Bearbeiten', () => {
  round = createRound(round.tickets, round.replacement);
  refresh();
  byId('entries').focus();
});

byId('entries').oninput = event => {
  if (stage || source !== 'own' || changed()) return;
  draft = event.target.value;
  try {
    const { tickets, blanks } = parseList(draft);
    round = createRound(tickets, round.replacement);
    byId('list-summary').textContent = `${tickets.length} ${tickets.length === 1 ? 'Los' : 'Lose'} · ${blanks} ${blanks === 1 ? 'Leerzeile' : 'Leerzeilen'} übersprungen`;
    note('validation');
  } catch (problem) {
    round = createRound([], round.replacement);
    byId('list-summary').textContent = '';
    note('validation', problem.message);
  }
  refresh();
};

byId('import').onclick = () => byId('file').click();
byId('file').onchange = async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file || stage) return;
  const request = ++revision;
  note('file-error');
  if (!/\.json$/i.test(file.name)) return note('file-error', 'Wähle eine Klassendatei im JSON-Format (.json).');
  if (file.size > CLASS_FILE_LIMIT) return note('file-error', 'Die Klassendatei darf höchstens 1 MiB groß sein.');
  let text;
  try {
    text = await file.text();
  } catch {
    if (request === revision) note('file-error', 'Die Datei konnte nicht gelesen werden. Öffne sie erneut.');
    return;
  }
  if (request !== revision || stage || document.querySelector('dialog[open]')) return;
  try {
    replace('class', classTickets(text));
  } catch (problem) {
    note('file-error', problem.message);
  }
};

byId('review').onclick = () => {
  revision++;
  roster.open(round, source === 'class');
};
byId('reset').onclick = () => { round.reset(); refresh(); };
byId('close').onclick = () => ask('Liste schließen?', 'Liste und Ziehungen werden aus diesem Tab entfernt.', 'Liste schließen', clearList);

for (const id of ['with', 'without']) {
  byId(id).onchange = () => {
    if (stage) return;
    const next = id === 'with';
    if (!round.changeMode(next)) {
      ask('Ziehmodus wechseln?', 'Eine neue Runde holt alle gezogenen Lose zurück. Abgewählte Lose bleiben draußen.', 'Neue Runde', () => {
        round.changeMode(next, true);
        refresh();
      });
    }
    refresh();
  };
}

function board(message = '') {
  const { result, spinning } = round;
  const pool = round.pool;
  const empty = !pool.length && !result;
  const show = result && source === 'class';
  const compact = round.tickets.length > 100;
  const ticket = result?.ticket;
  byId('mode').textContent = round.replacement ? 'Mit Zurücklegen' : 'Ohne Zurücklegen';
  byId('remaining').textContent = `${pool.length} von ${round.activeCount} im Rad`;
  byId('motion').disabled = spinning;
  byId('spin').hidden = Boolean(result || spinning || empty);
  byId('cancel').hidden = !spinning;
  byId('next').hidden = !result;
  byId('reveal').hidden = !show;
  byId('reveal').textContent = revealed ? 'Verbergen' : 'Kürzel aufdecken';
  byId('put-back').hidden = !result || !round.isTaken(ticket.id);
  for (const id of ['again', 'switch', 'discard']) byId(id).hidden = !empty;
  byId('caption').textContent = result ? `Los ${ticket.id}` : compact ? 'Kompakte Ziehung' : 'Glücksrad';
  let value = 'Bereit?';
  let text = `Jedes Los hat die Chance 1 von ${pool.length}.`;
  if (result) {
    value = show && !revealed ? `Nr. ${ticket.id}` : ticket.label;
    if (source === 'numbers') byId('caption').textContent = 'Gezogene Zahl';
    if (show) byId('caption').textContent = revealed ? 'Du bist dran!' : 'Kürzel verdeckt';
    text = round.isTaken(ticket.id)
      ? pool.length ? 'Dieses Los ist jetzt draußen.' : 'Das war das letzte Los.'
      : 'Dieses Los bleibt im Rad.';
  } else if (spinning) {
    value = 'Es dreht sich …';
    text = '';
  } else if (empty) {
    value = 'Alle gezogen';
    text = 'Hole alle Lose zurück oder wechsle die Liste.';
  } else if (compact) {
    text = 'Über 100 Einträge. Alle verfügbaren Lose haben die gleiche Chance.';
  }
  byId('value').textContent = value;
  byId('value').classList.toggle('long', value.length > 16);
  note('explanation', message || text);
  paint(result?.pool ?? pool);
}

function showStage() {
  if (stage || byId('present').disabled || !round.pool.length) return;
  if (!studioId) followStudio = false;
  revision++;
  stage = true;
  revealed = false;
  roster.hide();
  byId('file').value = '';
  byId('entries').value = '';
  note('file-error');
  byId('top').hidden = byId('setup').hidden = true;
  byId('stage').hidden = false;
  byId('board-wheel').append(byId('wheel'));
  document.body.classList.add('presenting');
  board();
  window.scrollTo(0, 0);
  byId('spin').focus({ preventScroll: true });
}

function leaveStage() {
  revision++;
  cancelAnimationFrame(frame);
  round.cancel();
  round.proceed();
  stage = false;
  revealed = false;
  mute();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  document.body.classList.remove('presenting');
  byId('stage').hidden = true;
  byId('top').hidden = byId('setup').hidden = false;
  byId('preview-wheel').append(byId('wheel'));
  byId('value').textContent = '';
  byId('caption').textContent = '';
  byId('remaining').textContent = '';
  note('explanation');
  byId('entries').value = draft;
  note('stage-error');
  refresh();
  window.scrollTo(0, 0);
  document.querySelector('h1').focus({ preventScroll: true });
}

function clearList() {
  roster.hide();
  draft = '';
  if (stage) leaveStage();
  setSource('numbers', numberTickets(15));
  round.changeMode(false);
  refresh();
}

function cancelSpin() {
  if (!round.cancel()) return;
  cancelAnimationFrame(frame);
  angle = 0;
  board('Drehung abgebrochen. Kein Los wurde entnommen.');
  byId('spin').focus({ preventScroll: true });
}

function finish(run, target) {
  if (!stage || !round.finish(run)) return;
  angle = target % 360;
  revealed = source === 'class' && byId('auto-reveal').checked && !document.hidden && document.hasFocus();
  board();
  byId('result').focus();
  chime();
}

function spin() {
  if (!stage || round.spinning || round.result) return;
  let run;
  try {
    run = round.start();
  } catch {
    note('stage-error', 'Die Zufallsquelle ist nicht verfügbar. Öffne das Rad in einem aktuellen Browser.');
    return;
  }
  if (!run) return;
  note('stage-error');
  revealed = false;
  const duration = { normal: 2650, short: 750, off: 0 }[byId('motion').value];
  const from = angle;
  const target = rotationFor(from, run.index, run.pool.length, duration > 750 ? 4 : 1);
  if (!duration) return finish(run, target);
  board();
  byId('cancel').focus({ preventScroll: true });
  const start = performance.now();
  function tick(now) {
    if (document.hidden) return cancelSpin();
    const progress = Math.max(0, (now - start) / duration);
    if (progress >= 1) return finish(run, target);
    angle = from + (target - from) * (1 - (1 - progress) ** 3);
    wheel.rotate(angle);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

function end() {
  cancelSpin();
  revealed = false;
  board();
  ask('Zur Lehrkraftansicht?', 'Beende zuerst die Projektion. Die Liste und die bisherigen Ziehungen bleiben im Tab.', 'Zur Lehrkraftansicht', leaveStage);
}

byId('present').onclick = showStage;
byId('end').onclick = byId('switch').onclick = end;
// Unter dem zweiten Klick könnte bereits „Abbrechen“ oder „Weiter“ liegen.
let clickedSpin = false;
for (const type of ['mousedown', 'click']) {
  document.querySelector('.actions').addEventListener(type, event => {
    if (clickedSpin && event.detail > 1) {
      event.preventDefault();
      event.stopPropagation();
    } else if (type === 'click') {
      clickedSpin = event.detail > 0 && byId('spin').contains(event.target);
    }
  }, true);
}
byId('spin').onclick = byId('hub').onclick = spin;
byId('cancel').onclick = cancelSpin;
byId('reveal').onclick = () => {
  revealed = !revealed;
  board();
  byId('result').focus();
};
byId('put-back').onclick = () => {
  if (round.result && round.returnOne(round.result.ticket.id)) {
    board();
    byId('next').focus();
  }
};
byId('next').onclick = () => {
  if (!round.proceed()) return;
  revealed = false;
  board();
  if (round.pool.length) byId('spin').focus({ preventScroll: true });
  else byId('result').focus();
};
byId('again').onclick = () => {
  round.reset();
  board();
  byId('spin').focus();
};
byId('discard').onclick = () => ask('Liste schließen?', 'Beende die Projektion. Liste und Ziehungen werden aus diesem Tab entfernt.', 'Liste schließen', clearList);

function mute() {
  audio?.close().catch(() => {});
  audio = null;
  byId('sound').setAttribute('aria-pressed', 'false');
  byId('sound').querySelector('span').textContent = 'Ton aus';
}

function chime() {
  if (!audio || audio.state !== 'running') return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  const start = audio.currentTime;
  tone.frequency.value = 660;
  volume.gain.setValueAtTime(.001, start);
  volume.gain.exponentialRampToValueAtTime(.15, start + .015);
  volume.gain.exponentialRampToValueAtTime(.001, start + .45);
  tone.connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(start + .46);
}

byId('sound').onclick = async () => {
  if (audio) return mute();
  note('stage-error');
  try {
    const context = new AudioContext();
    audio = context;
    await context.resume();
    if (context !== audio) return;
    byId('sound').setAttribute('aria-pressed', 'true');
    byId('sound').querySelector('span').textContent = 'Ton an';
    chime();
  } catch {
    mute();
    note('stage-error', 'Dieser Browser kann gerade keinen Ton abspielen.');
  }
};

byId('fullscreen').onclick = async () => {
  note('stage-error');
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    note('stage-error', 'Vollbild ist in diesem Browser nicht verfügbar. Die Präsentation bleibt geöffnet.');
  }
};

function cover() {
  if (stage && revealed) {
    revealed = false;
    board();
  }
}

document.addEventListener('fullscreenchange', () => {
  byId('fullscreen').querySelector('span').textContent = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild';
  cover();
});

document.addEventListener('keydown', event => {
  if (stage && event.key === 'Escape' && !byId('confirm').open) {
    cover();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  if (stage && event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
});

function protectDraw() {
  roster.hide();
  cover();
  cancelSpin();
}

window.addEventListener('blur', () => {
  if (source === 'class') protectDraw();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  protectDraw();
  mute();
});

window.addEventListener('pagehide', () => {
  byId('yes').onclick = null;
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  clearList();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    clearList();
    followStudio = !!classFolder;
    refreshFolder();
  }
});

function adaptMotion() {
  byId('motion').value = motionPreference.matches ? 'off' : 'normal';
}
motionPreference.addEventListener('change', adaptMotion);
adaptMotion();
byId('preview-wheel').append(byId('wheel'));
new ResizeObserver(() => paint()).observe(byId('wheel'));
refresh();
if (classFolder) {
  classFolder.subscribe(() => refreshFolder());
  refreshFolder();
}
