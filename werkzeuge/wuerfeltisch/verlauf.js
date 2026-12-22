import './verlauf.css';
import { createTrial, percent, points, scaleEnd } from './verlauf-modell.js';

const integer = n => n.toLocaleString('de-DE');
const names = { fair: 'Fair', loaded: 'Gezinkt auf 6', equal: 'Gleich nah' };
const comparison = {
  fair: 'Der faire W6 liegt gerade näher an 1/6.',
  loaded: 'Der gezinkte W6 liegt gerade näher an 1/6.',
  equal: 'Beide Anteile liegen gerade gleich nah an 1/6.',
};
const types = ['fair', 'loaded'];

function reading(type) {
  return `<div class="vf-value vf-${type}">
    <span><i aria-hidden="true"></i>${names[type]}</span>
    <strong>–</strong>
    <span class="vf-ratio">– / –</span>
  </div>`;
}

function layout() {
  return `<div class="vf-layout">
    <section class="vf-chart" aria-label="Anteil der Sechsen">
      <div class="vf-caption"><strong>Sechsen / Würfe</strong><span>1/6 ≈ 16,7 %</span></div>
      <div class="vf-values">${types.map(reading).join('')}</div>
      <div class="vf-area" role="img" aria-label="Noch keine Würfe. Die gestrichelte Linie liegt bei einem Sechstel.">
        ${[0, 25, 50, 75, 100].map(y => `<div class="vf-grid" style="bottom:${y}%"><span>${y} %</span></div>`).join('')}
        <div class="vf-grid vf-ref"><span>1/6</span></div>
        ${[0, 1, 2, 3, 4, 5].map(i => `<div class="vf-tick" style="left:${20*i}%"><span></span></div>`).join('')}
        <svg preserveAspectRatio="none" aria-hidden="true">
          <polyline class="vf-fair" vector-effect="non-scaling-stroke"/>
          <polyline class="vf-loaded" vector-effect="non-scaling-stroke"/>
        </svg>
        <i class="vf-fair" hidden></i><i class="vf-loaded" hidden></i>
        <p class="vf-empty">Starte mit <b>+1</b> für je einen Wurf.</p>
      </div>
      <div class="vf-axis">Würfe je W6</div>
    </section>
    <section class="vf-actions" aria-label="Versuch steuern">
      <h2>Welcher Anteil liegt nach vielen Würfen näher bei 1/6?</h2>
      <div class="vf-guess" role="group" aria-label="Dein Tipp">
        <p>Dein Tipp</p>
        <div>
          <button data-guess="fair" aria-pressed="false">Fair</button>
          <button data-guess="loaded" aria-pressed="false">Gezinkt</button>
          <button data-guess="equal" aria-pressed="false">Gleich nah</button>
        </div>
      </div>
      <div class="vf-feedback" hidden>
        <p class="vf-prediction"></p>
        <p class="vf-compare"></p>
      </div>
      <div class="vf-series">
        <strong class="vf-counter"></strong>
        <div class="vf-add" role="group" aria-label="Weitere Würfe je W6">
          ${[1, 10, 100, 1000].map(n => `<button data-count="${n}">+${n}</button>`).join('')}
        </div>
        <div class="vf-running" hidden>
          <progress aria-label="Fortschritt der Serie"></progress>
          <button data-action="pause">Pause</button>
          <button data-action="stop">Beenden</button>
        </div>
      </div>
      <p class="vf-error" role="alert" hidden></p>
      <details hidden>
        <summary>Ist eine Sechs jetzt fällig?</summary>
        <p>Beim fairen W6 bleibt die Chance beim nächsten Wurf 1/6. Frühere Würfe ändern das nicht. Es gibt keinen garantierten Ausgleich.</p>
      </details>
      <button data-action="reset" hidden>Zurücksetzen</button>
      <div class="vf-reset" hidden>
        <p>Beide Reihen löschen?</p>
        <button data-action="cancel">Abbrechen</button>
        <button data-action="clear">Löschen</button>
      </div>
      <div class="ui-visually-hidden" role="status"></div>
    </section>
  </div>`;
}

export function mount(root, { quiet = false } = {}) {
  root.classList.add('verlauf');
  root.innerHTML = layout();
  const el = selector => root.querySelector(selector);
  const action = key => el(`[data-action="${key}"]`);
  const area = el('.vf-area');
  const ticks = root.querySelectorAll('.vf-tick span');
  const controller = new AbortController();
  const { signal } = controller;

  let trial = createTrial();
  let guess, task, timer, opener, lastDraw;
  let previousPress = -Infinity;

  function draw() {
    const n = trial.size;
    const active = task && !task.paused;
    const frozen = active && quiet;
    const stand = n ? 'Stand nach ' + (n === 1 ? '1 Wurf' : integer(n) + ' Würfen') : 'Serie läuft';
    const notice = 'Diagramm und Vergleich werden bei Pause oder am Ende aktualisiert.';
    const end = scaleEnd(n);
    const descriptions = [];
    area.querySelector('svg').setAttribute('viewBox', '0 0 ' + end + ' 100');
    ticks.forEach((tick, i) => { tick.textContent = integer(i * end / 5); });
    el('.vf-empty').hidden = n > 0 || Boolean(task);
    el('.vf-caption strong').textContent = frozen ? stand : 'Sechsen / Würfe';
    area.classList.toggle('vf-overlap', trial.fair.at(-1) === trial.loaded.at(-1));
    for (const type of types) {
      const curve = trial[type];
      const hits = curve.at(-1);
      const text = percent(hits, n);
      el('.vf-' + type + ' strong').textContent = text;
      el('.vf-' + type + ' .vf-ratio').textContent = n ? integer(hits) + ' / ' + integer(n) : '– / –';
      el('polyline.vf-' + type).setAttribute('points', points(curve));
      const mark = el('i.vf-' + type);
      mark.hidden = !n;
      if (n) {
        mark.style.left = 100 * n / end + '%';
        mark.style.bottom = 100 * hits / n + '%';
        descriptions.push(`${names[type]}, ${hits} ${hits === 1 ? 'Sechs' : 'Sechsen'} in ${n} ${n === 1 ? 'Wurf' : 'Würfen'}, ${text}.`);
      }
    }
    const description = (frozen ? stand + '. ' + notice : descriptions.join(' ') || (active ? 'Serie läuft.' : 'Noch keine Würfe.')) +
      ' Die gestrichelte Linie liegt bei einem Sechstel.';
    area.setAttribute('aria-label', description);
    if (!active) el('[role="status"]').textContent = description;
    const key = trial.closer();
    el('.vf-compare').textContent = frozen ? notice : comparison[key] ?? '';
  }

  function progress() {
    const n = trial.size;
    const label = task ? `${integer(n)} von ${integer(task.end)}` : integer(n);
    el('.vf-counter').textContent = label + (task ? ' Würfen' : n === 1 ? ' Wurf' : ' Würfe') + ' je W6';
    if (task) {
      el('progress').max = task.end - task.start;
      el('progress').value = n - task.start;
    }
  }

  function update() {
    const running = Boolean(task);
    const begun = running || trial.size > 0;
    el('.vf-guess').hidden = begun;
    el('.vf-feedback').hidden = !begun;
    el('.vf-prediction').textContent = guess ? 'Dein Tipp · ' + names[guess] : 'Beobachtung';
    el('.vf-add').hidden = running;
    el('.vf-running').hidden = !running;
    action('pause').textContent = task?.paused ? 'Fortsetzen' : 'Pause';
    action('reset').hidden = !begun || running;
    el('.vf-reset').hidden = true;
    el('details').hidden = !trial.size;
    progress();
    draw();
  }

  function stop() {
    clearTimeout(timer);
    task = null;
    const refocus = el('.vf-running').contains(document.activeElement);
    update();
    if (refocus) opener.focus({ preventScroll: true });
  }

  function suspend() {
    if (!task || task.paused) return;
    clearTimeout(timer);
    task.paused = true;
    update();
  }

  function runChunk() {
    if (signal.aborted || !task || task.paused) return;
    const deadline = performance.now() + 10;
    try {
      do {
        trial.next();
        if (trial.size === task.end) return stop();
      } while (performance.now() < deadline);
    } catch {
      suspend();
      el('.vf-error').textContent = 'Keine eindeutige Lage. Nichts doppelt gezählt. Mit „Fortsetzen“ erneut versuchen.';
      el('.vf-error').hidden = false;
      return;
    }
    if (performance.now() - lastDraw >= 90) {
      progress();
      if (!quiet) draw();
      lastDraw = performance.now();
    }
    timer = setTimeout(runChunk, 0);
  }

  function resume() {
    task.paused = false;
    el('[role="status"]').textContent = 'Serie läuft.';
    update();
    action('pause').focus({ preventScroll: true });
    lastDraw = performance.now();
    timer = setTimeout(runChunk, 0);
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !root.contains(button) || button.disabled) return;
    if (event.detail > 1 || (event.detail && button === opener && event.timeStamp - previousPress < 260)) return;
    previousPress = event.detail && button.dataset.count ? event.timeStamp : -Infinity;
    if (button.dataset.guess) {
      guess = button.dataset.guess;
      root.querySelectorAll('[data-guess]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      return;
    }
    el('.vf-error').hidden = true;
    if (button.dataset.count && !task) {
      opener = button;
      task = { start: trial.size, end: trial.size + Number(button.dataset.count) };
      resume();
      return;
    }
    switch (button.dataset.action) {
      case 'pause': return task.paused ? resume() : suspend();
      case 'stop': return stop();
      case 'reset':
        action('reset').hidden = true;
        el('.vf-reset').hidden = false;
        action('cancel').focus();
        break;
      case 'cancel':
        action('reset').hidden = false;
        el('.vf-reset').hidden = true;
        action('reset').focus();
        break;
      case 'clear':
        trial = createTrial();
        guess = null;
        el('details').open = false;
        root.querySelectorAll('[data-guess]').forEach(item => item.setAttribute('aria-pressed', 'false'));
        update();
        el('[data-guess]').focus();
        break;
    }
  }, { signal });
  root.addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]') || document.activeElement?.matches('[data-turn-host]')) return;
    if (event.repeat && event.key === 'Enter') event.preventDefault();
    if (event.key === 'Escape') {
      if (!el('.vf-reset').hidden) action('cancel').click();
      else suspend();
    }
  }, { signal });
  update();

  return {
    hasProgress: () => Boolean(guess || task || trial.size),
    suspend,
    destroy() {
      clearTimeout(timer);
      controller.abort();
      root.replaceChildren();
      root.classList.remove('verlauf');
    },
  };
}
