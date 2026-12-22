import '../../src/ui/foundation.css';
import '../../src/ui/appearance.js';
import '../../src/ui/studio-home.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/turn-picker.js';
import { createNumberPad } from '../../src/ui/number-pad.js';
import './style.css';
import { angleType, clampAngle } from '../../src/math/angles.js';
import { createAim } from './aim.js';
import { createSetSquare } from './set-square.js';
import './set-square.css';
import { bankCourse } from './banks.js';
import { drawBank, zoomBank } from './bank-field.js';
import { courses as intro } from './courses.js';
import { routeCourses } from './routes.js';
import { continuation, intermediate, stageIndex } from './journey.js';
import { createResearch, researchCourse } from './research.js';
import { openLevelMap } from './level-map.js';
import { score, kinds, record, statistics, describeError, finish, possibleStars } from './model.js';
import { drawField, iconDrawing, practiceDrawing, zoomDrawing } from './field.js';

const el = id => document.getElementById(id);
const field = el('guess');
el('pad').append(createNumberPad(field));
const courses = [...intro, bankCourse, ...routeCourses];
const groups = [...courses, researchCourse];
const askKind = el('ask-kind');
const aim = createAim(el('field'), field, el('aim-toggle'));
const square = createSetSquare(el('field'), el('square-toggle'));
el('aim-toggle').addEventListener('click', () => square.disable(), true);
el('square-toggle').addEventListener('click', () => {
  const toggle = el('aim-toggle');
  if (toggle.getAttribute('aria-pressed') === 'true') toggle.click();
}, true);
const records = new Map();
const drafts = new Map();
const positions = new Map();
const researchScores = new Map();
const directionName = direction => direction > 0 ? 'Gegen den Uhrzeigersinn' : 'Im Uhrzeigersinn';
let course, hole, part, choice, attempt, hints, disclosed, followingShot, practice;

function stars(n) {
  const shape = '<path d="M16 2 20.5 11 30 12.5 23 19.5 25 29 16 24.5 7 29 9 19.5 2 12.5 11.5 11Z"/>';
  return `<span class="stars" role="img" aria-label="${n} von 3 Sternen">${[1, 2, 3].map(i =>
    `<svg aria-hidden="true" viewBox="0 0 32 32" class="${i <= n ? 'won' : ''}">${shape}</svg>`).join('')}</span>`;
}

const completed = p => Boolean(records.get(p.id)?.result);
const rails = { top: 'Oben', bottom: 'Unten', left: 'Links', right: 'Rechts' };

function showProgress() {
  const played = records.get(part.id);
  if (played?.result) {
    el('progress').innerHTML = stars(played.result.stars);
  } else if (played) {
    el('progress').textContent = 'Versuch ' + (played.count + Number(!attempt));
  } else {
    el('progress').innerHTML = '<div class="track" aria-hidden="true">' + course.holes.map(item => {
      const state = item.parts.every(completed) ? 'done' : item === hole ? 'current' : '';
      return '<i class="' + state + '"></i>';
    }).join('') + '</div>';
  }
}

function updateBoard() {
  const direction = directionName(part.direction);
  const svg = el('field');
  const rail = part.bank ? 'Bande ' + rails[part.bank].toLowerCase() + ' · ' : '';
  el('direction').textContent = rail + direction;
  el('direction').previousElementSibling.classList.toggle('clockwise', part.direction < 0);
  el('switch-course').textContent = part.bank ? 'Einstieg' : 'Über Bande';
  if (part.bank) {
    const goal = intermediate(hole, part) ? 'zum blauen Zwischenziel' : 'zur Fahne';
    svg.setAttribute('aria-label', rail + direction + '. Spiele über die gelbe Bande ' + goal + '.');
    drawBank(svg, hole, part, hints, attempt, disclosed);
  } else {
    svg.setAttribute('aria-label', 'Drehe vom gestrichelten Startstrahl zur Fahne. ' + direction + '.');
    drawField(svg, hole, part, hints, attempt);
  }
  el('aim-toggle').hidden = Boolean(attempt);
  aim.update(part, Boolean(attempt));
  el('square-toggle').hidden = Boolean(attempt);
  square.update(part, Boolean(attempt));
  showProgress();
}

function rangeHint(angle) {
  if (angle <= 90) return 'Höchstens eine Vierteldrehung.';
  if (angle <= 180) return 'Mehr als eine Viertel-, höchstens eine halbe Drehung.';
  return angle > 270 ? 'Mehr als drei Viertel einer Drehung.' :
    'Mehr als eine halbe, höchstens eine Dreivierteldrehung.';
}

function showHint() {
  const message = part.bank ?
    ['', 'Drehe vom Startstrahl zur gelben Bande.', 'Die Punktlinie zeigt eine Vierteldrehung.',
      'Triff den hell markierten Abschnitt.'] :
    ['', 'Folge dem Pfeil vom Startstrahl aus.',
      'Vergleiche mit der Viertel- und der halben Drehung.', rangeHint(part.angle)];
  const task = intermediate(hole, part) ? 'Spiele zum blauen Zwischenziel.' : '';
  el('tip').textContent = attempt ? '' : message[hints] || task;
  el('hint').hidden = Boolean(attempt);
  el('hint').querySelector('span').textContent = hints ? 'Tipp ' + hints + '/3' : 'Tipp';
  el('hint').disabled = hints === 3;
}

el('hint').onclick = () => {
  if (attempt || hints >= 3) return;
  hints++;
  showHint();
  updateBoard();
};

function clearError() {
  el('error').textContent = '';
  field.removeAttribute('aria-invalid');
}
field.oninput = clearError;

function selectKind(kind) {
  choice = kind;
  clearError();
  Array.from(el('kinds').children).forEach((button, i) => button.setAttribute('aria-pressed', kinds[i] === kind));
}

for (const kind of kinds) {
  for (const id of ['kinds', 'correct']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = iconDrawing(kind.sample) + kind.label;
    button.onclick = () => {
      if (id === 'correct') return correct(kind);
      selectKind(kind);
      field.focus({ preventScroll: true });
    };
    el(id).append(button);
  }
}

function syncKind() {
  el('kinds').hidden = !askKind.checked;
  document.querySelector('.measure > span').hidden = !askKind.checked;
  clearError();
}
askKind.onchange = syncKind;

function start(group, level, target, focus = true) {
  if (part && part !== target && (!attempt || (hole.route && !disclosed))) {
    drafts.set(part.id, { choice, hints, text: field.value, attempt });
  }
  target ??= level.route ? positions.get(level.id) ?? level.parts[0] :
    level.parts.find(p => !completed(p)) ?? level.parts[0];
  if (Boolean(part?.bank) !== Boolean(target.bank)) {
    const svg = el('field');
    svg.replaceChildren();
    delete svg.dataset.garden;
  }
  course = group;
  hole = level;
  part = target;
  practice = completed(part);
  if (hole.route) positions.set(hole.id, part);
  const draft = drafts.get(part.id);
  drafts.delete(part.id);
  hints = draft?.hints ?? 0;
  attempt = draft?.attempt ?? null;
  disclosed = false;
  followingShot = null;
  field.value = draft?.text ?? '';
  selectKind(draft?.choice);
  syncKind();
  el('play-form').hidden = false;
  el('result').hidden = true;
  el('feedback').replaceChildren();
  el('correct-title').textContent = '';
  el('rewards').replaceChildren();
  el('research-link').hidden = true;
  const position = 'Bahn ' + (course.holes.indexOf(hole) + 1) + ' von ' + course.holes.length;
  const stage = hole.route ? 'Schlag' : 'Teil';
  const section = hole.parts.length === 1 ? '' : ' · ' + stage + ' ' + (stageIndex(hole, part) + 1) + '/' + hole.parts.length;
  el('location').textContent = course.name + ' · ' + position + section;
  el('name').textContent = hole.name;
  if (attempt) return showResult();
  showHint();
  updateBoard();
  if (focus) {
    (askKind.checked && !choice ? el('kinds').firstElementChild : field).focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

el('switch-course').onclick = () => {
  const group = part.bank ? courses[0] : bankCourse;
  const level = group.holes.find(l => !l.parts.every(completed)) ?? group.holes[0];
  start(group, level);
};

function comparison() {
  return `<div class="comparison">
    <span>Geschätzt <strong>${attempt.guess}°</strong></span>
    <span>Gemessen <strong>${part.angle}°</strong></span>
  </div>`;
}

function countHints(n) {
  return n === 1 ? '1 Tipp' : n + ' Tipps';
}

function nextLabel() {
  if (intermediate(hole, part)) return followingShot?.example ? 'Weiter ab Musterziel' : 'Weiter ab Ballposition';
  if (part.id !== hole.parts.at(-1).id) return 'Weiter zum nächsten Teil';
  if (hole !== course.holes.at(-1)) return 'Nächste Bahn';
  const following = courses[courses.indexOf(course) + 1];
  return following ? 'Weiter zu „' + following.name + '“' : 'Zur Auswertung';
}

function showResult() {
  const { count, result, earned } = records.get(part.id);
  const inZone = attempt.zone >= 2;
  const needsType = inZone && attempt.typeOK === false && !disclosed;
  const checkpoint = intermediate(hole, part);
  followingShot = continuation(hole, part, attempt, disclosed);
  const canAdvance = checkpoint ? Boolean(followingShot) : disclosed || (inZone && attempt.typeOK !== false);
  if (hole.route && disclosed) {
    if (followingShot) positions.set(hole.id, followingShot.part);
    else if (!checkpoint) positions.delete(hole.id);
  }
  const zoneName = attempt.zone === 3 ? 'Goldzone' : 'Silberzone';
  const headline = practice ? 'Übungsversuch' : 'Versuch ' + count;
  el('play-form').hidden = true;
  el('result').hidden = false;
  const feedback = el('feedback');
  feedback.innerHTML = '<p class="eyebrow">' + headline + ' · ' + countHints(hints) + '</p>';
  if (disclosed) {
    const far = attempt.error > 180 ?
      '<p>Die Endrichtungen liegen ' + (360 - attempt.error) + '° auseinander. Es zählt die ganze Drehung ab Start.</p>' : '';
    const type = attempt.kind ? '<p>' + angleType(part.angle) + '</p>' : '';
    const bank = part.bank ? '<p>Auf dem idealen Weg betragen Einfalls- und Ausfallswinkel zum Lot jeweils <b>' +
      Math.abs(90 - part.angle) + '°</b>.</p>' : '';
    const success = checkpoint ? 'Zwischenziel erreicht!' : 'Eingelocht!';
    feedback.innerHTML += '<h2>' + (attempt.holed && attempt.typeOK !== false ? success : 'Lösung') +
      '</h2>' + stars(result.stars) + comparison() + '<h3>' + describeError(attempt) + '</h3>' + far + type + bank;
    if (followingShot?.example) {
      feedback.innerHTML += '<p>Von hier geht es nicht weiter. Übe erneut oder starte in der Mitte des blauen Ziels.</p>';
    }
    el('rewards').textContent = practice ? 'Wertung bleibt erhalten' :
      result.revealed ? 'Wertung übernommen' : 'Aufgabe gelöst';
  } else {
    const title = attempt.holed ? (checkpoint ? 'Ball im Ziel!' : 'Ball im Loch!') : inZone ? zoneName + '!' :
      attempt.inRange ? 'Knapp vorbei!' : 'Vorbei!';
    const clue = needsType ? 'Jetzt fehlt noch die richtige Winkelart.' :
      attempt.difference > 0 ? 'Der Winkel war zu groß. Drehe etwas weniger.' :
        'Der Winkel war zu klein. Drehe etwas weiter.';
    feedback.innerHTML += '<h2>' + title + '</h2>' + stars(practice ? result.stars : earned) +
      '<p class="estimate">Dein Abschlag · ' + attempt.guess +
      '°</p><p class="clue">' + clue + '</p>';
    const remaining = possibleStars(count + 1);
    const secured = earned + (earned === 1 ? ' Stern sicher' : ' Sterne sicher');
    el('rewards').textContent = practice ? 'Wertung bleibt erhalten' : earned >= remaining ? secured :
      (earned ? secured + ' · ' : '') + 'Noch ' + remaining + (remaining === 1 ? ' Stern' : ' Sterne') + ' möglich';
  }
  el('correction').hidden = !needsType;
  el('correct-title').textContent = needsType ? 'Wähle die Winkelart erneut.' : '';
  el('retry').textContent = disclosed ? 'Noch einmal üben' : 'Nochmal versuchen';
  el('retry').classList.toggle('primary', !disclosed && !canAdvance);
  el('reveal-answer').hidden = disclosed;
  el('next').textContent = nextLabel();
  el('next').hidden = !canAdvance;
  el('research-link').hidden = hole.id !== 'kleekante' || !disclosed;
  showHint();
  updateBoard();
  feedback.focus({ preventScroll: true });
  if (el('board').getBoundingClientRect().top < 0) el('board').scrollIntoView();
}

function play(value) {
  attempt = value;
  disclosed = attempt.holed && attempt.typeOK !== false;
  drafts.delete(part.id);
  // Auf einer Route können Übungsversuche durch neue Starts andere Sollwinkel
  // haben. Die Statistik bleibt auf die gewertete Balllage bezogen.
  if (!practice || !hole.route) records.set(part.id, record(records.get(part.id), attempt));
  showResult();
}

function correct(kind) {
  if (disclosed || !attempt || attempt.zone < 2 || attempt.typeOK !== false) return;
  choice = kind;
  play(score(part, kind, String(attempt.guess), hints));
  if (disclosed) el('next').focus({ preventScroll: true });
}

el('play-form').onsubmit = event => {
  event.preventDefault();
  if (attempt) return;
  let value;
  try {
    value = score(part, choice, field.value, hints, askKind.checked);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    el('error').textContent = error.message;
    const missingKind = askKind.checked && !choice;
    if (!missingKind) field.setAttribute('aria-invalid', 'true');
    (missingKind ? el('kinds').firstElementChild : field).focus();
    return;
  }
  play(value);
};

el('reveal-answer').onclick = () => {
  if (!attempt || disclosed) return;
  disclosed = true;
  records.set(part.id, finish(records.get(part.id), true));
  showResult();
};

el('retry').onclick = () => {
  if (!attempt) return;
  if (!disclosed) drafts.set(part.id, { choice, hints, text: '' });
  start(course, hole, part);
};
el('next').onclick = () => {
  if (!attempt || el('next').hidden) return;
  if (!disclosed) {
    if (attempt.zone < 2 || attempt.typeOK === false) return;
    records.set(part.id, finish(records.get(part.id)));
    disclosed = true;
  }
  const nextPart = hole.route ? followingShot?.part : hole.parts[stageIndex(hole, part) + 1];
  if (nextPart) return start(course, hole, nextPart);
  positions.delete(hole.id);
  const next = course.holes[course.holes.indexOf(hole) + 1];
  if (next) return start(course, next);
  const following = courses[courses.indexOf(course) + 1];
  if (!following) {
    showResult();
    return showStats();
  }
  start(following, following.holes[0]);
};

// Ein Doppeltipp auf Abschlag darf nicht gleich den neu erschienenen Knopf treffen.
let lastHit;
el('hit').addEventListener('click', event => { lastHit = event; });
el('result').addEventListener('click', event => {
  if (!lastHit || !event.detail || !lastHit.detail) return;
  if (event.timeStamp - lastHit.timeStamp < 430 &&
      Math.hypot(event.clientX - lastHit.clientX, event.clientY - lastHit.clientY) < 16) {
    event.stopPropagation();
  }
}, true);
document.addEventListener('keydown', event => {
  if (event.repeat && event.key === 'Enter' && !document.querySelector('dialog[open]')) event.preventDefault();
});

function hasInput(draft) {
  return Boolean(draft?.choice || draft?.text || draft?.hints);
}

function status(level) {
  if (!level.parts) {
    const result = researchScores.get(level.id);
    return {
      done: result != null, started: researchScores.has(level.id),
      stars: result ?? research.earned(level.id), maxStars: 3,
    };
  }
  const done = level.parts.every(completed);
  const started = level.parts.some(p => records.has(p.id) || hasInput(drafts.get(p.id))) ||
    (level === hole && Boolean(choice || field.value || hints));
  const stars = level.parts.reduce((n, p) => {
    const entry = records.get(p.id);
    return n + (entry?.result?.stars ?? entry?.earned ?? 0);
  }, 0);
  return { done, started, stars, maxStars: 3 * level.parts.length };
}

function showMap(currentId = hole.id) {
  el('courses').focus({ preventScroll: true });
  openLevelMap({
    groups, currentId, status,
    select(group, level) {
      if (group === researchCourse) return openResearch(level);
      start(group, level);
    },
  });
  if (currentId !== hole.id) el('map').querySelector('[aria-current]')?.focus();
}

let researchLevel, fromBoard;
function openResearch(level, direct = false) {
  researchLevel = level.id;
  fromBoard = direct;
  if (!researchScores.has(level.id)) researchScores.set(level.id, null);
  research.open(level.id);
}

const research = createResearch({
  onExit() {
    if (fromBoard) el('research-link').focus();
    else showMap(researchLevel);
  },
  onComplete(id, stars) {
    if (researchScores.get(id) === null) researchScores.set(id, stars);
  },
  onNext(id) {
    const index = researchCourse.holes.findIndex(level => level.id === id);
    const next = researchCourse.holes[index + 1];
    if (next) openResearch(next, fromBoard);
    else showMap(id);
  },
});
el('courses').onclick = () => showMap();
el('research-link').onclick = () => {
  if (hole.id === 'kleekante' && disclosed) openResearch(researchCourse.holes[0], true);
};

function showStats() {
  // Beim erneuten Üben auch die schon gewertete Aufgabe bis zur Auflösung ausblenden.
  const hidden = disclosed ? undefined : part.id;
  const { count, assessed, correct, mean, stars: total } = statistics(records, hidden);
  const average = mean === null ? '–' : mean.toFixed(1).replace('.', ',') + '°';
  const complete = courses.every(c => c.holes.every(h => h.parts.every(completed)));
  const researchDone = researchCourse.holes.map(status).filter(s => s.done);
  const researchTotal = researchDone.reduce((sum, level) => sum + level.stars, 0);
  const type = assessed ? 'Winkelart richtig <b>' + correct + ' von ' + assessed + '</b><br>' : '';
  el('summary').innerHTML = (complete ? '<h3>Alle Bahnen abgeschlossen!</h3>' : '') +
    '<p>' + count + (count === 1 ? ' Aufgabe' : ' Aufgaben') + ' · ' + total + ' von ' + (3 * count) + ' Sternen</p>' +
    '<p>Erste Versuche<br>' + type + 'Mittlere absolute Abweichung <b>' + average + '</b></p>' +
    '<p><b>Forschung</b> · ' + researchDone.length + ' von ' + researchCourse.holes.length +
    ' Leveln abgeschlossen · ' + researchTotal + ' von ' + (3 * researchCourse.holes.length) + ' Sternen</p>';
  const describe = value => (value.kind ? value.kind.label + (value.typeOK ? ' ✓ · ' : ' ✗ · ') : '') +
    value.guess + '° · ' + describeError(value) + ' · ' + countHints(value.hints);
  el('history').innerHTML = courses.map(group => '<h3>' + group.name + '</h3>' +
    group.holes.flatMap(level => level.parts.map((target, i) => {
      const data = records.get(target.id);
      const label = level.route ? 'Schlag' : 'Teil';
      const name = level.name + (level.parts.length > 1 ? ' · ' + label + ' ' + (i + 1) : '');
      const title = '<section><b>' + name + '</b> · ';
      if (!data?.result || target.id === hidden) return title + (data ? 'in Arbeit' : 'offen') + '</section>';
      const { tries, stars, revealed } = data.result;
      return title + stars + ' ★ · ' + tries + (tries === 1 ? ' Versuch' : ' Versuche') +
        (revealed ? ' · aufgelöst' : '') + '<p>Erster · ' + describe(data.first) + '</p>' +
        (data.count > 1 ? '<p>Bester · ' + describe(data.best) + '</p><p>Letzter · ' + describe(data.last) + '</p>' : '') +
        '</section>';
    })).join('')).join('') +
    '<h3>' + researchCourse.name + '</h3>' + researchCourse.holes.map(level => {
      const { done, stars, started } = status(level);
      return '<section><b>' + level.name + '</b> · ' + (done ? stars + ' ★' : started ? 'in Arbeit' : 'offen') + '</section>';
    }).join('');
  el('stats').showModal();
  el('stats').scrollTop = 0;
}
el('statistics').onclick = showStats;
el('stats').onclose = () => {
  el('history').replaceChildren();
  el('summary').replaceChildren();
};
el('help').onclick = () => el('rules').showModal();
el('zoom').onclick = () => {
  el('detail-title').textContent = el('direction').textContent;
  const enlarged = el('enlarged');
  enlarged.innerHTML = part.bank ? zoomBank(hole, part, hints, attempt, disclosed) : zoomDrawing(part, hints, attempt);
  el('detail-note').innerHTML = disclosed ? comparison() : el('tip').textContent;
  el('detail').showModal();
  if (part.bank) return enlarged.setAttribute('viewBox', '0 0 900 540');
  const { x, y, width, height } = enlarged.getBBox();
  enlarged.setAttribute('viewBox', [x - 13, y - 13, width + 26, height + 26].join(' '));
};
el('detail').onclose = () => {
  el('detail-note').replaceChildren();
  el('enlarged').replaceChildren();
};

const demo = { base: 0, angle: 60, direction: 1 };
function updateExample() {
  el('example').innerHTML = practiceDrawing(demo);
  el('reading').textContent = demo.angle + '° · ' + angleType(demo.angle);
  el('reverse').textContent = directionName(demo.direction) + ' ⇄';
}
el('practice').onclick = () => {
  demo.angle = 60;
  demo.direction = 1;
  updateExample();
  el('model').showModal();
};
el('reverse').onclick = () => {
  demo.direction *= -1;
  updateExample();
};
for (const button of el('steps').children) {
  button.onclick = () => {
    demo.angle = clampAngle(demo.angle + Number(button.dataset.step));
    updateExample();
  };
}

for (const close of document.querySelectorAll('.close')) {
  close.onclick = () => close.closest('dialog').close();
}
function confirmLoss(question, action, callback) {
  el('question').textContent = question;
  el('yes').textContent = action;
  el('yes').onclick = () => {
    el('confirm').close();
    callback();
  };
  el('confirm').showModal();
}

el('reset').onclick = () => confirmLoss('Partie zurücksetzen?', 'Zurücksetzen', () => {
  el('stats').close();
  records.clear();
  drafts.clear();
  positions.clear();
  researchScores.clear();
  research.reset();
  part = null;
  start(courses[0], courses[0].holes[0]);
});
const home = document.querySelector('[data-studio-home]');
home.onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (!records.size && !choice && !field.value && !hints && !research.hasProgress() &&
      !Array.from(drafts.values()).some(hasInput)) return;
  event.preventDefault();
  confirmLoss('Partie beenden?', 'Zum Studio', () => location.assign(home.href));
};
el('full').hidden = !document.fullscreenEnabled;
el('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    el('tip').textContent = 'Vollbild ist hier nicht verfügbar.';
  }
};
document.addEventListener('fullscreenchange', () => {
  el('full').title = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild';
  el('full').setAttribute('aria-label', el('full').title);
});
window.addEventListener('pagehide', () => {
  for (const animation of el('field').getAnimations({ subtree: true })) animation.cancel();
});

start(courses[0], courses[0].holes[0], undefined, false);
