import { arcPath, point } from '../../src/math/angles.js';
import { createNumberPad } from '../../src/ui/number-pad.js';
import { defs } from './field.js';
import { landscape } from './garden.js';
import { newRound, checkResearch, advanceResearch, sectorAngles } from './research-model.js';
import './research.css';

export { researchCourse } from './research-model.js';

const topics = {
  scheitelwinkel: {
    question: 'Wo liegt der Scheitelwinkel zum gelben Winkel?',
    hint: 'Bleib am selben Schnittpunkt. Verlängere beide Schenkel über den Punkt hinaus.',
    reason: 'Scheitelwinkel liegen sich am selben Schnittpunkt genau gegenüber. Sie sind immer gleich groß.',
  },
  stufenwinkel: {
    question: 'Wo liegt der Stufenwinkel zum gelben Winkel?',
    hint: 'Verschiebe die gelbe Ecke entlang der Schlaglinie zum anderen Schnittpunkt. Behalte ihre Lage bei.',
    reason: 'Stufenwinkel liegen an beiden Schnittpunkten in derselben Lage. Hier sind die Geraden parallel, also sind die Winkel gleich groß.',
  },
  wechselwinkel: {
    question: 'Wo liegt der innere Wechselwinkel zum gelben Winkel?',
    hint: 'Bleib zwischen den Parallelen. Wechsle am anderen Schnittpunkt die Seite der Schlaglinie.',
    reason: 'Beide Winkel liegen innen auf verschiedenen Seiten der Schlaglinie. Wegen der parallelen Geraden sind sie gleich groß.',
  },
  counter: {
    question: 'Wie groß ist der blaue Nebenwinkel?',
    hint: 'Beide Winkel zusammen bilden einen gestreckten Winkel.',
  },
  lot: {
    question: 'Wie groß sind beide Winkel zum Lot?',
    hint: 'Wie weit ist der Abschlag von 90° entfernt?',
  },
};

function position(t, code) {
  const { base, direction, angle } = sectorAngles(t, code);
  const [x, y] = point(base + direction * angle / 2, 1);
  return `${code[0] === 'S' ? 'am Start' : 'an der Bande'} ${x > 0 ? 'rechts' : 'links'} ${y > 0 ? 'unten' : 'oben'}`;
}

function badge([x, y], label, width, css) {
  return `<g class="rg-tag ${css}" transform="translate(${x} ${y})">
    <rect x="${-width / 2}" y="-25" width="${width}" height="50" rx="18"/>
    <text y="1">${label}</text></g>`;
}

function wedge(at, pose, label, css, letter, radius = 113) {
  const marker = point(pose.base + pose.direction * pose.angle / 2, radius);
  const path = arcPath(pose, 80);
  const data = letter ? ` data-letter="${letter}"` : '';
  return `<g class="rg-wedge ${css}" transform="translate(${at})"${data}>
    <path d="${path}L0 0Z"/><path class="rg-arc" d="${path}"/>
    ${letter ? `<circle cx="${marker[0]}" cy="${marker[1]}" r="32"/><text x="${marker[0]}" y="${marker[1] + 1}">${label}</text>`
      : badge(marker, label, label.length >= 4 ? 88 : 72, '')}</g>`;
}

function diagram(round, animate) {
  const { task: t, solved } = round;
  const lot = t.kind === 'lot';
  const a = t.angle;
  const d = t.direction;
  const half = lot ? 152 : 126;
  const shift = half / Math.tan(a * Math.PI / 180);
  const S = [450 - shift * (lot ? 2 : 1), 270 + d * half];
  const B = [lot ? 450 : 450 + shift, 270 - d * half];
  const target = [450 + shift * 2, S[1]];
  const line = (p, q, css) => `<path d="M${p}L${q}" class="${css}"/>`;
  // Das Hauptfeld bleibt im Dokument. Eigene SVG-IDs für die gemeinsame Gartenillustration.
  let art = (defs + landscape(t.garden)).replace(/(id="|href="#|url\(#)/g, '$1rg-');
  // Die Schenkel trennen auch zwei direkt benachbarte farbige Flächen.
  let lines = '';
  for (const [pos, style] of [[S, 'rg-parallel'], [B, 'rg-rail']]) {
    const p = [0, pos[1]], q = [900, pos[1]];
    lines += line(p, q, style + '-rim') + line(p, q, style);
  }
  if (lot) {
    lines += line(B, target, 'rg-route-rim') + line(B, target, 'rg-out');
    lines += line(B, [450, S[1]], 'rg-extension') + badge([450, S[1]], 'Lot', 86, 'rg-label');
    lines += `<path d="M450 ${B[1] - 8 * d}v${-28 * d}h36v${28 * d}" class="rg-square"/>`;
    const normal = -d * 90;
    const turn = -d * Math.sign(90 - a);
    for (const side of [1, 2]) {
      const pose = { base: normal, direction: side === 1 ? turn : -turn, angle: t.expected };
      art += wedge(B, pose, solved ? t.expected + '°' : String(side), 'rg-side-' + side, null, 148);
    }
    lines += `<ellipse cx="${target[0]}" cy="${target[1]}" rx="27" ry="17" fill="#133b31" stroke="#f6ffcc" stroke-width="4"/>
      <use href="#rg-pin" transform="translate(${target}) scale(${shift < 0 ? -.9 : .9} .9)"/>`;
  } else {
    for (const [at, sign] of [[S, -1], [B, 1]]) {
      const tail = point(d * a, sign * 175);
      lines += line(at, [at[0] + tail[0], at[1] + tail[1]], 'rg-extension');
    }
    lines += badge([S[0] < 450 ? 790 : 110, S[1]], 'Start', 120, 'rg-label');
    lines += badge([B[0] < 450 ? 790 : 110, B[1]], 'Bande', 136, 'rg-label');
    if (t.kind === 'pair') {
      t.choices.forEach((code, i) => {
        const letter = 'ABCD'[i];
        const selected = letter === round.choice;
        const css = selected ? (solved ? 'rg-found' : 'rg-miss') : 'rg-option';
        art += wedge(code[0] === 'S' ? S : B, sectorAngles(t, code), letter, css, letter);
      });
    } else {
      art += wedge(t.target[0] === 'S' ? S : B, sectorAngles(t, t.target), solved ? t.expected + '°' : '?', 'rg-side-1');
    }
  }
  const ref = t.reference || 'S0';
  art += wedge(ref[0] === 'S' ? S : B, sectorAngles(t, ref), (lot ? a : t.given) + '°', 'rg-given');
  art += lines + line(S, B, 'rg-route-rim') + line(S, B, 'rg-in');
  art += `<circle cx="${B[0]}" cy="${B[1]}" r="10" fill="#113d37" stroke="#f8fff1" stroke-width="3"/>`;
  if (lot && solved && animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    art += `<g><animateMotion path="M${S}L${B}L${target}" begin="indefinite" dur=".85s" fill="freeze"/>
      <use href="#rg-golf-ball"/></g>`;
  } else {
    const ball = lot && solved ? target : S;
    art += `<use href="#rg-golf-ball" x="${ball[0]}" y="${ball[1]}"/>`;
  }
  return art;
}

function stars(round) {
  return [0, 1, 2].map(i => {
    const state = round.results[i] ? 'won' : round.results[i] === false ? 'corrected' : '';
    return `<svg viewBox="0 0 32 32" class="${state}" aria-hidden="true">
      <path d="M16 2 20.5 11 30 12.5 23 19.5 25 29 16 24.5 7 29 9 19.5 2 12.5 11.5 11Z"/></svg>`;
  }).join('');
}

function earnedStars(round) {
  return round ? round.results.filter(Boolean).length : 0;
}

function summary(round) {
  const { task: t } = round;
  if (t.kind === 'pair') return `${t.expected} passt! Beide Winkel messen ${t.given}°.`;
  if (t.kind === 'counter') return `${t.given}° + ${t.expected}° = 180°`;
  return `${Math.max(90, t.angle)}° − ${Math.min(90, t.angle)}° = ${t.expected}°`;
}

function explanation(round) {
  if (round.task.kind === 'pair') return topics[round.id].reason;
  if (round.task.kind === 'counter') return 'Die beiden Nebenwinkel ergeben zusammen einen gestreckten Winkel.';
  return 'Der Startstrahl ist parallel zur Bande. Einfalls- und Ausfallswinkel sind am Lot gleich groß.';
}

export function createResearch({ onExit, onComplete, onNext }) {
  const levels = new Map();
  const dialog = document.createElement('dialog');
  dialog.id = 'research';
  dialog.setAttribute('aria-labelledby', 'research-title');
  dialog.innerHTML = `
    <div class="rg-head">
      <div><span class="eyebrow">Winkel erforschen</span><h2 id="research-title"></h2></div>
      <div class="rg-progress"><strong></strong><span class="stars" role="img"></span></div>
      <button type="button" class="rg-back" aria-label="Zurück" title="Zurück">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg><span>Zurück</span>
      </button>
    </div>
    <div class="rg-layout">
      <figure>
        <div class="rim"><svg class="rg-field" viewBox="0 0 900 540" role="img"></svg></div>
        <figcaption></figcaption>
      </figure>
      <section class="rg-task" aria-labelledby="rg-question">
        <div class="rg-question"><span class="eyebrow"></span><h3 id="rg-question" tabindex="-1"></h3></div>
        <div class="rg-interaction"></div>
        <p role="status" aria-live="polite"></p>
        <div class="rg-actions"></div>
      </section>
    </div>`;
  document.body.append(dialog);
  const el = selector => dialog.querySelector(selector);
  const field = el('.rg-field');
  const controls = el('.rg-interaction');
  const status = el('[role=status]');
  const actions = el('.rg-actions');
  let round;

  // Nach dem Wechsel kann genau unter „Weiter“ eine Ziffer liegen.
  // Zwei Tipper auf dieselbe noch vorhandene Taste bleiben möglich.
  let lastTap;
  dialog.addEventListener('click', event => {
    if (!event.detail) return;
    if (lastTap && !lastTap.target.isConnected && event.timeStamp - lastTap.timeStamp < 430 &&
        Math.hypot(event.clientX - lastTap.clientX, event.clientY - lastTap.clientY) < 16) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    lastTap = event;
  }, true);

  function leave(next) {
    if (!dialog.open) return;
    dialog.close();
    if (next) onNext(round.id);
    else onExit();
  }
  el('.rg-back').onclick = () => leave(false);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    leave(false);
  });

  function markChoice() {
    const t = round.task;
    const letter = round.choice;
    const error = t.choices['ABCD'.indexOf(letter)];
    const samePoint = error[0] === t.reference[0];
    const hint = samePoint && round.id !== 'scheitelwinkel'
      ? 'Schau am anderen Schnittpunkt nach.'
      : samePoint ? 'Das ist ein Nebenwinkel. Er teilt einen Schenkel mit dem gelben Winkel.' : topics[round.id].hint;
    status.textContent = `${letter} passt noch nicht. ${hint}`;
    for (const b of controls.querySelectorAll('button')) b.classList.toggle('rg-miss', b.dataset.letter === letter);
  }

  function submit(answers) {
    if (round.solved) return;
    let correct;
    try {
      correct = checkResearch(round, answers);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      const inputs = [...controls.querySelectorAll('input')];
      const invalid = inputs.find(i => !/^\d+$/.test(i.value.trim()) || Number(i.value) > 180);
      status.textContent = 'Trage in jedes Feld eine ganze Zahl von 0 bis 180 ein.';
      invalid?.focus();
      invalid?.select();
      return;
    }
    if (correct) {
      render(true);
      if (round.results.length === 3 && !round.practice) onComplete(round.id, earnedStars(round));
    } else if (round.task.kind === 'pair') {
      field.innerHTML = diagram(round);
      markChoice();
    } else {
      status.textContent = 'Versuch es noch einmal. ' + topics[round.task.kind].hint;
      const first = el('input');
      first.focus({ preventScroll: true });
      first.select();
    }
  }

  function pick(letter) {
    if (!round.solved && round.task.kind === 'pair') submit([letter]);
  }
  field.addEventListener('click', event => {
    const hit = event.target.closest('[data-letter]');
    if (hit) pick(hit.dataset.letter);
  });
  dialog.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.repeat && event.key === 'Enter') event.preventDefault();
    if (!event.repeat && /^[a-d]$/i.test(event.key) && round.task.kind === 'pair') {
      event.preventDefault();
      pick(event.key.toUpperCase());
    }
  });

  function choose() {
    const t = round.task;
    controls.innerHTML = `<div class="rg-options">${t.choices.map((code, i) => {
      const letter = 'ABCD'[i];
      return `<button type="button" data-letter="${letter}" aria-description="Winkel ${position(t, code)}">${letter}</button>`;
    }).join('')}</div>`;
    for (const b of controls.querySelectorAll('button')) b.onclick = () => pick(b.dataset.letter);
    if (round.choice) markChoice();
    el('#rg-question').focus({ preventScroll: true });
  }

  function numbers() {
    const labels = round.task.kind === 'lot' ? ['Einfallswinkel', 'Ausfallswinkel'] : ['Nebenwinkel'];
    controls.innerHTML = `<form novalidate>
      <div class="rg-inputs">${labels.map((label, i) => `
        <label><span>${labels.length === 2 ? `<b class="rg-side-${i + 1}">${i + 1}</b>` : ''}${label}</span>
          <span class="rg-number"><input type="text" inputmode="none" autocomplete="off" placeholder="?"
            maxlength="3" aria-label="${label} in Grad"><b aria-hidden="true">°</b></span>
        </label>`).join('')}</div>
      <div class="rg-pad"></div>
      <button class="primary" type="submit">Prüfen</button>
    </form>`;
    const inputs = [...controls.querySelectorAll('input')];
    const pad = el('.rg-pad');
    function activate(input) {
      for (const field of inputs) field.closest('label').classList.toggle('rg-active', field === input);
      pad.replaceChildren(createNumberPad(input));
    }
    inputs.forEach((input, i) => {
      input.value = round.inputs[i] ?? '';
      input.oninput = () => {
        round.inputs[i] = input.value;
        status.textContent = '';
      };
      input.onfocus = () => {
        if (!input.closest('label').classList.contains('rg-active')) activate(input);
      };
      input.onkeydown = event => {
        if (event.key === 'Enter' && inputs[i + 1] && !inputs[i + 1].value) {
          event.preventDefault();
          inputs[i + 1].focus();
        }
      };
    });
    controls.querySelector('form').onsubmit = event => {
      event.preventDefault();
      submit(inputs.map(i => i.value));
    };
    const first = inputs.find(i => !i.value) ?? inputs[0];
    activate(first);
    first.focus({ preventScroll: true });
  }

  function result(finished) {
    status.textContent = explanation(round);
    if (finished) {
      const count = earnedStars(round);
      controls.innerHTML = `<strong class="rg-score">${round.practice ? 'Übung' : 'Level'} geschafft · ${count} von 3 Sternen</strong>`;
    }
    actions.innerHTML = `${finished ? '<button class="rg-again">Noch einmal üben</button>' : ''}
      <button class="rg-next primary">Weiter</button>`;
    if (finished) el('.rg-again').onclick = () => {
      round = newRound(round.id, round.practice + 1);
      levels.set(round.id, round);
      render();
    };
    const next = el('.rg-next');
    next.onclick = () => {
      if (finished) leave(true);
      else if (advanceResearch(round)) render();
    };
    next.focus({ preventScroll: true });
  }

  function render(animate = false) {
    const { task: t, solved, practice, index, results } = round;
    const topic = topics[t.kind === 'pair' ? round.id : t.kind];
    const finished = results.length === 3;
    el('#research-title').textContent = round.name;
    el('.rg-progress strong').textContent = (practice ? 'Übung ' : 'Aufgabe ') + (index + 1) + ' / 3';
    el('.stars').innerHTML = stars(round);
    el('.stars').setAttribute('aria-label', earnedStars(round) + ' von 3 Sternen');
    el('.rg-task').classList.toggle('rg-solved', solved);
    el('.rg-question .eyebrow').textContent = t.name + (t.kind === 'counter' ? ' · Gegenprobe' : '');
    el('#rg-question').textContent = solved ? summary(round) : topic.question;
    field.innerHTML = diagram(round, animate);
    field.querySelector('animateMotion')?.beginElement();
    const description = t.kind === 'lot'
      ? `Abschlag ${t.angle} Grad. Winkel 1 führt vom einlaufenden Weg zum Lot, Winkel 2 vom Lot zur Fahne.`
      : `Gelber Winkel ${t.given} Grad ${position(t, t.reference)}.`;
    field.setAttribute('aria-label', description);
    el('figcaption').textContent = t.kind === 'lot'
      ? `Abschlag ${t.angle}° · Das Lot steht senkrecht zur Bande.`
      : 'Die gestrichelte Linie verlängert die Schlaglinie. Startgerade und Bande sind parallel.';
    controls.replaceChildren();
    actions.replaceChildren();
    status.textContent = '';
    if (solved) result(finished);
    else if (t.kind === 'pair') {
      actions.innerHTML = '<button class="rg-hint">Tipp</button>';
      el('.rg-hint').onclick = () => { status.textContent = topic.hint; };
      choose();
    } else numbers();
    dialog.scrollTop = 0;
  }

  return {
    open(id) {
      round = levels.get(id) ?? newRound(id);
      levels.set(id, round);
      if (!dialog.open) dialog.showModal();
      render();
    },
    reset() {
      levels.clear();
      if (dialog.open) dialog.close();
      lastTap = null;
      round = null;
    },
    earned(id) {
      return earnedStars(levels.get(id));
    },
    hasProgress() {
      return [...levels.values()].some(r => r.solved || r.mistake || r.index || r.practice || r.inputs.some(Boolean));
    },
  };
}
