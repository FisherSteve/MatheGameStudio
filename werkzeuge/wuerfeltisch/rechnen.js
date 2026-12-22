import { Quaternion, Vector3 } from 'three';
import { createNumberPad } from '../../src/ui/number-pad.js';
import { dieGeometry, simulateRoll } from './physics.js';
import { createScene, dieColor } from './scene.js';
import { createRound, roundSize, parseAnswer, symbols, tableSet, working } from './rechnen-model.js';
import './rechnen.css';

const statusNames = { first: 'Auf Anhieb richtig', corrected: 'Verbessert', shown: 'Aufgelöst' };
const statusMarks = { first: '✓', corrected: '↻', shown: '–' };

// Nur die Auswahl auf dem Brett zeigen. Der erste Wurf beginnt per Taste.
function preview(dice) {
  return dice.map(({ sides }, i) => {
    const { faces, vertices } = dieGeometry(sides);
    const up = new Vector3(0, 1, 0);
    const q = new Quaternion().setFromUnitVectors(new Vector3(...faces[(i + 1) % sides].normal),
      sides === 4 ? up.clone().negate() : up);
    q.premultiply(new Quaternion().setFromAxisAngle(up, i % 2 ? -.3 : .28));
    const y = -Math.min(...vertices.map(v => new Vector3(...v).applyQuaternion(q).y));
    const row = Math.floor(i / 3);
    const width = Math.min(3, dice.length - row * 3);
    return { position: [(i % 3 - (width - 1) / 2) * 2.8, y, dice.length > 3 ? row * 2.6 - 1.3 : 0],
      quaternion: q.toArray() };
  });
}

const layout = `
  <div class="wr-layout">
    <div class="wr-table">
      <div class="wr-strip">
        <strong id="wr-position"></strong>
        <div id="wr-progress" aria-label="Rundenverlauf" role="list"></div>
      </div>
      <div id="wr-board" aria-hidden="true"></div>
      <div id="wr-math" aria-live="polite" aria-atomic="true"></div>
    </div>
    <div class="wr-panel">
      <div id="wr-setup">
        <h2>Fünf Aufgaben</h2>
        <div class="wr-modes" role="group" aria-label="Rechenart">
          <button data-op="sum" aria-pressed="true"><b aria-hidden="true">+</b>Summe</button>
          <button data-op="product" aria-pressed="false"><b aria-hidden="true">·</b>Produkt</button>
          <button data-op="mixed" aria-pressed="false"><b aria-hidden="true">+ / ·</b>Gemischt</button>
        </div>
        <div class="wr-pickers">
          <label>Anzahl<select id="wr-count"><option>2</option><option>3</option><option>4</option></select></label>
          <label>Würfel<select id="wr-sides"><option value="6">W6</option><option value="10">W10</option>
            <option value="12">W12</option><option value="20">W20</option></select></label>
        </div>
        <label class="wr-toggle" id="wr-own-label"><input type="checkbox" id="wr-own">Würfel vom Tisch übernehmen</label>
        <p id="wr-summary"></p>
        <label class="wr-toggle"><input type="checkbox" id="wr-quiet">Ohne Bewegung</label>
        <p id="wr-warning" hidden>Mit dem nächsten Wurf beginnt eine neue Runde.</p>
        <button id="wr-roll" class="primary">Würfeln</button>
        <button id="wr-back" hidden>Runde fortsetzen</button>
      </div>
      <div id="wr-flight" hidden>
        <h2 id="wr-running"></h2>
        <progress id="wr-timeline" aria-label="Wurfverlauf"></progress>
        <button id="wr-pause" class="primary">Pause</button>
        <button id="wr-step" hidden>Schritt</button>
        <button id="wr-end">Zum Ende</button>
      </div>
      <div id="wr-task" hidden>
        <h2 id="wr-question"></h2>
        <p id="wr-hint" role="status" hidden></p>
        <input id="wr-input" type="text" inputmode="none" autocomplete="off" spellcheck="false"
          aria-label="Dein Ergebnis" aria-describedby="wr-question wr-error" placeholder="?">
        <p id="wr-error" role="status" hidden></p>
        <button id="wr-check" class="primary" disabled>Prüfen</button>
      </div>
      <div id="wr-result" hidden>
        <h2 id="wr-outcome" aria-live="polite"></h2>
        <p id="wr-working"></p>
        <div id="wr-score"></div>
        <button id="wr-next" class="primary">Weiter würfeln</button>
      </div>
      <p id="wr-failure" role="alert" hidden></p>
      <div class="wr-tools" hidden>
        <button id="wr-reveal" hidden>Rechenweg zeigen</button>
        <button id="wr-change">Runde ändern</button>
      </div>
    </div>
  </div>`;

export function mount(root, options = {}) {
  root.classList.add('wr');
  root.innerHTML = layout;
  const get = name => root.querySelector('#wr-' + name);
  const scene = createScene(get('board'));
  const inherited = tableSet(options.dice);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const field = get('input');
  const pad = createNumberPad(field);
  get('check').before(pad);
  get('own-label').hidden = !inherited;
  get('quiet').checked = Boolean(options.quiet || reduced.matches);
  const controller = new AbortController();
  const { signal } = controller;
  let game, config, roll, flight, animation, destroyed = false;
  let view, mode = 'sum';

  function show(next) {
    view = next;
    for (const id of ['setup', 'flight', 'task', 'result']) get(id).hidden = id !== next;
    root.querySelector('.wr-tools').hidden = !(next === 'task' || next === 'result' && !game.done);
    get('reveal').hidden = true;
    get('failure').hidden = true;
    root.scrollTop = 0;
  }
  function focus(node) {
    // Beim Auslosen im Kopfbereich bleibt der Fokus dort.
    if (!destroyed && !document.querySelector('dialog[open]') &&
        (document.activeElement === document.body || root.contains(document.activeElement))) {
      node.focus({ preventScroll: true });
    }
  }
  function progress() {
    const results = view === 'setup' ? [] : game.results;
    const position = Math.min(results.length + (view === 'result' ? 0 : 1), roundSize);
    get('position').textContent = view === 'setup' ? 'Kopfrechnen' : `Wurf ${position} von ${roundSize}`;
    get('progress').innerHTML = Array.from({ length: roundSize }, (_, i) => {
      const result = results[i];
      const current = i + 1 === position && !result && view !== 'setup';
      return `<span role="listitem" class="${result || (current ? 'current' : '')}"
        aria-label="Wurf ${i+1}, ${statusNames[result] || (current ? 'jetzt' : 'offen')}">${statusMarks[result] || i+1}</span>`;
    }).join('');
  }
  function choice() {
    const own = Boolean(inherited && get('own').checked);
    const dice = own ? inherited : Array.from({ length: Number(get('count').value) },
      () => ({ sides: Number(get('sides').value), bias: 0 }));
    return { dice, own, mode, quiet: get('quiet').checked };
  }
  function updatePreview() {
    const { dice, own } = choice();
    get('count').disabled = get('sides').disabled = own;
    root.querySelectorAll('[data-op]').forEach(button =>
      button.setAttribute('aria-pressed', String(mode === button.dataset.op)));
    get('summary').textContent = own ? dice.map(d => 'W' + d.sides + (d.bias ? ' (gezinkt auf ' + d.bias + ')' : '')).join(' · ')
      : `${dice.length} Würfel mit je ${dice[0].sides} Seiten`;
    if (dice.some(d => d.sides === 4)) get('summary').textContent += ' · Beim W4 zählt die Spitze.';
    get('math').textContent = mode === 'sum' ? 'Würfle und addiere die Augenzahlen.' :
      mode === 'product' ? 'Würfle und multipliziere die Augenzahlen.' : 'Achte bei jedem Wurf auf das Rechenzeichen.';
    scene.draw(dice, preview(dice));
  }
  function setup() {
    show('setup');
    for (const id of ['working', 'outcome', 'score', 'hint', 'error']) get(id).replaceChildren();
    const pending = Boolean(game && !game.done);
    get('back').hidden = get('warning').hidden = !pending;
    get('roll').textContent = pending ? 'Neue Runde starten' : 'Würfeln';
    progress();
    updatePreview();
  }
  function expression() {
    const { op, values, answer } = game.task;
    const separate = `<i>${symbols[op]}</i>`;
    const numbers = values.map((value, i) => `<b style="--die:${dieColor(i)}">${value}</b>`);
    const operator = op === 'sum' ? ' plus ' : ' mal ';
    get('math').innerHTML = `<div class="wr-equation" data-size="${values.length}" role="img"
      aria-label="${values.join(operator)} gleich ${answer ?? 'wie viel?'}">
      <div>${numbers.join(separate)}</div><strong>= ${answer ?? '?'}</strong></div>`;
  }
  function validate() {
    const n = parseAnswer(field.value);
    const message = field.value && n === null ? 'Gib eine ganze Zahl mit bis zu neun Ziffern ein.' :
      game.task.guesses.includes(n) ? 'Schon versucht. Ändere die Zahl.' : '';
    get('error').textContent = message;
    get('error').hidden = !message;
    get('check').disabled = n === null || Boolean(message);
  }
  function ask() {
    const { op, guesses, hint } = game.task;
    show('task');
    progress();
    expression();
    get('question').textContent = op === 'sum' ? 'Wie groß ist die Summe?' : 'Wie groß ist das Produkt?';
    get('hint').textContent = guesses.length ? `${guesses.at(-1)} stimmt noch nicht. ${hint}` : '';
    get('hint').hidden = !guesses.length;
    get('reveal').hidden = guesses.length < 2;
    get('check').textContent = guesses.length ? 'Erneut prüfen' : 'Prüfen';
    validate();
    focus(field);
  }
  function result() {
    show('result');
    progress();
    expression();
    const { status, values, op } = game.task;
    get('outcome').textContent = statusNames[status] + (status === 'shown' ? '' : '!');
    get('working').textContent = working(values, op);
    get('score').innerHTML = `<strong>${game.score} von ${game.results.length} auf Anhieb richtig</strong>`;
    if (game.done) {
      const count = key => game.results.filter(status => status === key).length;
      get('score').innerHTML += `<p>${count('corrected')} verbessert · ${count('shown')} aufgelöst</p>`;
    }
    get('next').textContent = game.done ? 'Neue Runde' : 'Weiter würfeln';
    focus(get('next'));
  }
  function check() {
    if (view !== 'task' || !game.check(field.value)) return;
    field.value = '';
    if (game.task.status) result();
    else ask();
  }
  function restore() {
    mode = config.mode;
    get('own').checked = config.own;
    get('quiet').checked = config.quiet;
    if (!config.own) {
      get('count').value = config.dice.length;
      get('sides').value = config.dice[0].sides;
    }
    scene.draw(config.dice, roll.frames.at(-1));
    if (game.task.status) result();
    else ask();
  }

  function draw(index) {
    flight.index = index;
    get('timeline').value = index;
    scene.draw(config.dice, roll.frames[index]);
  }
  function stop() {
    cancelAnimationFrame(animation);
    animation = undefined;
  }
  function finish() {
    if (!flight) return;
    stop();
    draw(roll.frames.length - 1);
    flight = null;
    game.start(roll.values);
    ask();
  }
  function tick(now) {
    if (!flight || flight.paused || destroyed) return;
    flight.start ??= now - flight.index * 1000 * roll.dt;
    const index = Math.floor((now - flight.start) / (roll.dt * 1000));
    if (index >= roll.frames.length - 1) return finish();
    if (index > flight.index) draw(index);
    animation = requestAnimationFrame(tick);
  }
  function pause(paused = true) {
    if (!flight) return;
    stop();
    flight.paused = paused;
    flight.start = null;
    get('pause').textContent = paused ? 'Weiter' : 'Pause';
    get('running').textContent = paused ? 'Wurf angehalten' : 'Die Würfel rollen …';
    get('step').hidden = !paused;
    if (!paused) animation = requestAnimationFrame(tick);
  }
  function begin() {
    if (flight || destroyed) return;
    const next = view === 'setup' ? choice() : config;
    try {
      roll = simulateRoll(next.dice);
    } catch (error) {
      get('failure').textContent = error.message;
      get('failure').hidden = false;
      return;
    }
    if (view === 'setup') game = createRound(next.mode);
    config = next;
    field.value = '';
    for (const name of ['math', 'outcome', 'working', 'score', 'hint', 'error']) get(name).replaceChildren();
    show('flight');
    progress();
    flight = { index: 0 };
    if (config.quiet) return finish();
    get('timeline').max = roll.frames.length - 1;
    draw(0);
    pause(false);
    focus(get('pause'));
  }

  let tap;
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!event.detail || !button || button.closest('.studio-pad')) {
      tap = null;
      return;
    }
    if (tap && event.timeStamp - tap.time < 300 && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 18) {
      event.stopPropagation();
      return;
    }
    tap = { time: event.timeStamp, x: event.clientX, y: event.clientY };
  }, { capture: true, signal });
  for (const button of root.querySelectorAll('[data-op]')) {
    button.onclick = () => { mode = button.dataset.op; updatePreview(); };
  }
  for (const name of ['count', 'sides', 'own']) get(name).onchange = updatePreview;
  field.oninput = validate;
  get('roll').onclick = begin;
  get('pause').onclick = () => pause(!flight.paused);
  get('end').onclick = finish;
  get('step').onclick = () => {
    if (!flight?.paused) return;
    if (flight.index + 1 >= roll.frames.length - 1) finish();
    else draw(flight.index + 1);
  };
  get('check').onclick = check;
  get('reveal').onclick = () => { if (view === 'task' && game.reveal()) result(); };
  get('next').onclick = () => {
    if (!game.done) return begin();
    game = roll = config = null;
    setup();
    focus(get('roll'));
  };
  get('change').onclick = () => { setup(); focus(get('back')); };
  get('back').onclick = restore;
  root.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
        !root.contains(document.activeElement) || document.querySelector('dialog[open]') ||
        document.activeElement?.matches('[data-turn-host]')) return;
    tap = null;
    if (event.key === 'Enter' && event.repeat) return event.preventDefault();
    if (event.key === 'Escape') {
      if (flight) pause();
      else if (view === 'setup' && game) restore();
    }
    if (event.target === field && event.key === 'Enter') {
      event.preventDefault();
      check();
    }
  }, { signal });
  reduced.addEventListener('change', () => {
    get('quiet').checked = reduced.matches;
    if (config) config.quiet = reduced.matches;
    if (reduced.matches) pause();
  }, { signal });
  setup();
  return {
    hasProgress: () => Boolean(game),
    suspend: () => pause(),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      controller.abort();
      stop();
      flight = game = roll = config = null;
      scene.destroy();
      root.replaceChildren();
      root.classList.remove('wr');
    },
  };
}
