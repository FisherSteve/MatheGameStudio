import './muenze.css';
import { SIDES, toss, coinPose } from './muenze-model.js';
import { makeFace } from './muenze-art.js';
import { createCoinScene } from './muenze-scene.js';

const duration = 1800;
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const flip = icon('M4 13V5m-3 3 3-3 3 3M5 18c5 4 14 2 16-2m-13-5a6 6 0 1 1 12 0 6 6 0 1 1-12 0Z');
const replay = icon('M3 11a9 9 0 1 1 3 8M3 5v6h6M11 8l5 4-5 4Z');

export function mount(root, options = {}) {
  const events = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const faces = SIDES.map((_, side) => makeFace(side));
  root.classList.add('coin');
  root.innerHTML = `
    <div class="coin-layout">
      <div class="coin-table">
        <button type="button" class="coin-board" aria-label="Münze auf dem Tisch werfen"></button>
        <p>Tippe oder wische über den Tisch.</p>
      </div>
      <div class="coin-panel">
        <div class="coin-outcome" role="status" aria-atomic="true">
          <span class="coin-state"></span>
          <h2 class="coin-result"></h2>
        </div>
        <p class="coin-model">Bei jedem Wurf hat jede Seite die Chance&nbsp;<strong>½</strong>. Die Würfe sind unabhängig.</p>
        <button class="coin-play primary"></button>
        <button class="coin-replay">${replay} Wiederholen</button>
        <div class="coin-transport" hidden>
          <button class="coin-step">Schritt</button>
          <button class="coin-end">Zum Ende</button>
        </div>
        <label><input class="coin-quiet" type="checkbox"> Ohne Bewegung</label>
        <div class="coin-tally">
          <div class="coin-caption">
            <h3 class="coin-count"></h3>
            <button class="coin-reset">${icon('M4 11a8 8 0 1 1 3 7M4 4v7h7')} Zurücksetzen</button>
          </div>
          <dl>${SIDES.map(side => `<div><dt><canvas width="96" height="96" aria-hidden="true"></canvas>${side}</dt><dd>0</dd></div>`).join('')}</dl>
        </div>
      </div>
    </div>
    <dialog aria-label="Würfe zurücksetzen?">
      <h2>Würfe zurücksetzen?</h2>
      <p>Beide Zähler beginnen wieder bei null.</p>
      <form method="dialog">
        <button autofocus>Abbrechen</button>
        <button class="coin-clear primary">Zurücksetzen</button>
      </form>
    </dialog>`;
  const part = name => root.querySelector('.coin-' + name);
  const board = part('board'), play = part('play'), quiet = part('quiet');
  const dialog = root.querySelector('dialog');
  const totals = root.querySelectorAll('dd');
  root.querySelectorAll('dt canvas').forEach((el, i) => el.getContext('2d').drawImage(faces[i].color, 0, 0, 96, 96));
  const scene = createCoinScene(board, faces);
  const counts = [0, 0];
  const initial = { from: 0, side: 0, turns: 0, direction: 1 };
  let last, run, frame, gesture, replayShown;
  let lastPress = -Infinity;
  quiet.checked = Boolean(options.quiet || reduced.matches);

  function render() {
    const total = counts[0] + counts[1];
    const number = total + Number(!!run);
    part('state').textContent = replayShown ? 'Wiederholung · zählt nicht'
      : number ? 'Wurf ' + number.toLocaleString('de-DE') : 'Faires Modell';
    part('result').textContent = run ? run.paused ? 'Pausiert' : 'In der Luft …'
      : last ? SIDES[last.side] : 'Adler oder Zahl?';
    play.innerHTML = run ? run.paused ? 'Weiter' : 'Pause' : flip + ' Münze werfen';
    board.setAttribute('aria-disabled', String(!!run));
    quiet.disabled = !!run;
    part('replay').hidden = !!run;
    part('replay').disabled = !last;
    part('transport').hidden = !run;
    part('step').disabled = !run?.paused;
    part('reset').disabled = !!run || !total;
    part('count').textContent = total === 1 ? '1 Wurf' : total.toLocaleString('de-DE') + ' Würfe';
    totals.forEach((value, i) => { value.textContent = counts[i].toLocaleString('de-DE'); });
  }

  function show(time) {
    run.time = Math.min(duration, time);
    scene.show(coinPose(run.plan, run.time / duration));
    if (run.time < duration) return;
    cancelAnimationFrame(frame);
    if (!replayShown) {
      last = run.plan;
      counts[last.side]++;
    }
    run = null;
    if (part('transport').contains(document.activeElement)) play.focus({ preventScroll: true });
    render();
  }

  function tick(now) {
    run.start ??= now - run.time;
    show(now - run.start);
    if (run) frame = requestAnimationFrame(tick);
  }

  function suspend() {
    gesture = null;
    if (!run || run.paused) return;
    cancelAnimationFrame(frame);
    run.paused = true;
    render();
  }

  function begin(isReplay, direction = 1) {
    if (run || (isReplay && !last)) return;
    replayShown = isReplay;
    run = {
      plan: isReplay ? last : toss(last?.side ?? 0, direction),
      paused: quiet.checked, time: 0
    };
    if (quiet.checked && !isReplay) return show(duration);
    show(0);
    render();
    if (!run.paused) frame = requestAnimationFrame(tick);
  }

  function activate(event, direction = 1) {
    const pointer = event.type === 'pointerup' || event.detail > 0;
    if (pointer && (event.detail > 1 || event.timeStamp - lastPress < 260)) return;
    lastPress = pointer ? event.timeStamp : -Infinity;
    if (!run) return begin(false, direction);
    if (!run.paused) return suspend();
    run.paused = false;
    run.start = null;
    render();
    frame = requestAnimationFrame(tick);
  }

  board.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || run) return;
    gesture = { id: event.pointerId, y: event.clientY };
    board.setPointerCapture(event.pointerId);
  };
  // Nach schnellem Wischen kann Chrome den nächsten Tipp auf „Wiederholen“
  // als Ende einer Scrollgeste behandeln. Nur den aktiven Tisch abfangen.
  board.addEventListener('touchstart', event => {
    if (!run && event.cancelable) event.preventDefault();
  }, { passive: false, signal: events.signal });
  board.onlostpointercapture = () => { gesture = null; };
  board.onpointerup = event => {
    if (gesture?.id !== event.pointerId) return;
    const direction = event.clientY > gesture.y + 10 ? -1 : 1;
    gesture = null;
    if (!run) activate(event, direction);
  };
  board.onclick = event => { if (!event.detail && !run) activate(event); };
  play.onclick = activate;
  part('replay').onclick = () => {
    play.focus({ preventScroll: true });
    begin(true);
  };
  part('step').onclick = () => show(run.time + duration / 60);
  part('end').onclick = () => show(duration);
  part('reset').onclick = () => dialog.showModal();
  part('clear').onclick = () => {
    last = null;
    replayShown = false;
    counts.fill(0);
    scene.show(coinPose(initial, 0));
    render();
    dialog.close();
    play.focus({ preventScroll: true });
  };
  root.addEventListener('keydown', event => {
    if (!root.contains(document.activeElement) || document.querySelector('dialog[open]') ||
        document.activeElement?.matches('[data-turn-host]')) return;
    if (event.key === 'Escape') suspend();
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
  }, { signal: events.signal });
  reduced.addEventListener('change', () => {
    quiet.checked = reduced.matches;
    if (reduced.matches) suspend();
  }, { signal: events.signal });
  scene.show(coinPose(initial, 0));
  render();
  play.focus({ preventScroll: true });
  return {
    hasProgress: () => Boolean(run || last),
    suspend,
    destroy() {
      cancelAnimationFrame(frame);
      events.abort();
      scene.destroy();
      root.replaceChildren();
      root.classList.remove('coin');
    }
  };
}
