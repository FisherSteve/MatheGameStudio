import { rules, machines, towerAnswers, value } from './model.js';

// Der Einstieg bleibt aus jedem Blickwinkel zählbar. Die Farben, Streifen
// und Pluszeichen entsprechen den Körpern in der offenen Three.js-Maschine.
function block(y, start, fresh) {
  return `<g transform="translate(0 ${y})">
    <g class="${start ? 'base-block' : fresh ? 'fresh-block' : 'old-block'}">
      <path d="M17 7 37 -1 83 3 63 12Z" fill="var(--top)"/>
      <path d="M63 12 83 3V46L63 55Z" fill="var(--side)"/>
      <path d="M17 7 63 12V55L17 50Z" fill="var(--face)"/>
      <g transform="matrix(1 .108 0 1 17 7)">
        <rect x="3" y="3" width="40" height="37" rx="3" fill="none" stroke="#fff" stroke-opacity=".46" stroke-width="1.6"/>
        ${start ? '<path d="M7 18 13 7M7 34 22 7M15 36 31 7M24 36 39 9M33 36 39 25"/>' :
          fresh ? '<path d="M13 21.5H33M23 11.5V31.5" stroke-width="5"/>' : ''}
      </g>
    </g>
  </g>`;
}

function stack(key, x, max, label, animate) {
  const rule = rules[key];
  const count = value(rule, x);
  const height = max * 44 + 26;
  const blocks = Array.from({ length: count }, (_, i) =>
    block((max - i - 1) * 44 + 4, i < rule.start, x > 0 && i >= count - rule.gain));
  const info = x > 0 ? `, davon ${rule.gain} neu` : '';
  return `<div class="stack${animate ? ' arriving' : ''}" role="img"
    aria-label="${label}, ${count} Würfel${info}">
    <svg aria-hidden="true" viewBox="0 0 100 ${height}">
      <ellipse cx="50" cy="${height - 13}" rx="45" ry="10" fill="#070e19" opacity=".23"/>
      <g fill="none" stroke="#102838" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">
        ${blocks.join('')}
      </g>
    </svg>
    <div>${label}<b>${count}</b></div>
  </div>`;
}

const arrow = '<svg aria-hidden="true" class="growth-arrow" viewBox="0 0 44 24"><path d="M2 12H40M30 2L40 12 30 22"/></svg>';
const prompts = {
  next: ['Wie viele Würfel hat jeder Turm im nächsten Schritt?', 'Der erste Schritt zeigt, wie viele Würfel jedes Mal dazukommen.'],
  gain: ['Wie viele Würfel kommen bei jedem Schritt dazu?', 'Schritt 2 ist bekannt. Erklärt den Unterschied.'],
  double: ['Wie viele Würfel hat jeder Turm zwei Schritte später?', 'Von Schritt 2 bis Schritt 4 kommt zweimal die gleiche Menge dazu.'],
  back: ['Wie wuchs der Turm von 5 auf 9 Würfel?', 'Rechnet zurück. Wie viel kam jedes Mal dazu und was war schon da?'],
};
const options = {
  next: [3, 4, 5, 6],
  gain: [0, 1, 2, 3],
  double: [5, 6, 7, 8, 9, 10],
  back: [0, 1, 2, 3, 4],
};

function picture(task, side, checked) {
  const steps = task === 'double' ? (checked ? [2, 3, 4] : [1, 2]) :
    checked || task === 'gain' ? [1, 2] : [0, 1];
  const max = value(rules.A, steps.at(-1));
  const towers = steps.map((x, i) => stack(machines[side], x, max, x ? 'Schritt ' + x : 'Start', checked && i > 0));
  return `<div class="growth">${towers.join(arrow)}</div>`;
}

function trail(complete) {
  const steps = complete ? [0, 1, 2, 3, 4] : [2, 3, 4];
  return `<div class="trail">${steps.map(x => `<div>${x ? 'Schritt ' + x : 'Start'}
    <b>${x === 3 && !complete ? '?' : value(rules.A, x)}</b></div>`).join(arrow)}</div>`;
}

export function createTowers(el, { onCompared, onMachine, onProbe }) {
  const board = el('towers');
  const submit = el('towers-submit');
  const heading = el('towers-question');
  const hint = el('towers-hint');
  const picks = [null, null];
  const reveal = el('towers-show');
  const narrow = matchMedia('(max-width: 760px)');
  const names = () => narrow.matches ? ['Oben', 'Unten'] : ['Links', 'Rechts'];
  let task = 'next', known = false, checked = false, attempts = 0;
  let previous = [];

  function correct(i) { return picks[i] === towerAnswers(task)[i]; }
  function bothCorrect() { return correct(0) && correct(1); }
  function signed(i) { return task === 'gain' || task === 'back' && i === 0; }

  function inputs(i, label) {
    const fixed = previous[i] === towerAnswers(task)[i] && !(task === 'back' && i === 1);
    return `<div class="tower-pick" role="group" aria-label="${label}">
      ${options[task].map(n => `<button type="button" data-side="${i}" data-pick="${n}" ${fixed ? 'disabled' : ''}
        aria-pressed="${picks[i] === n}">${signed(i) ? '+' : ''}${n}</button>`).join('')}
      </div>`;
  }

  function comparison(i) {
    const rule = rules[machines[i]];
    const { gain } = rule;
    const calc = task === 'double' ? `${value(rule, 2)} + ${gain} + ${gain} = ${value(rule, 4)}` :
      `${value(rule, 1)} + ${gain} = ${value(rule, 2)}`;
    const tip = (signed(i) ? '+' : '') + picks[i];
    return `<div class="tower-result"><span>${correct(i) ? '✓ ' : ''}Tipp ${tip}${correct(i) ? '' : ' passt noch nicht'}</span><b>${calc}</b></div>`;
  }

  function backward(i, solved) {
    const label = i === 0 ? 'Pro Schritt' : 'Am Start';
    let body;
    if (solved) {
      body = `<b class="calculation">${i === 0 ? '(9 − 5) : 2 = 2' : '5 − 2 − 2 = 1'}</b>`;
    } else {
      body = inputs(i, label);
    }
    return `<div class="tower-card"><strong>${label}</strong>${body}</div>`;
  }

  function updateChoice() {
    if (previous.length) {
      submit.disabled = picks.every((n, i) => n === previous[i]);
      heading.textContent = submit.disabled ? guidance()[0] : 'Passt euer neuer Tipp?';
      hint.textContent = submit.disabled ? 'Ändert euren Tipp.' : 'Erklärt die Änderung.';
      submit.textContent = 'Noch einmal prüfen';
      return;
    }
    const first = picks.indexOf(null);
    const ready = first === -1;
    submit.disabled = !ready;
    submit.textContent = 'Tipps prüfen';
    if (task === 'back') {
      hint.textContent = ready ? 'Begründet beide Zahlen.' :
        picks.every(n => n === null) ? 'Wählt je eine Zahl.' :
        first === 0 ? 'Wählt noch den Zuwachs.' : 'Wählt noch die Startmenge.';
    } else {
      hint.textContent = ready ? 'Begründet beide Tipps.' :
        picks.every(n => n === null) ? 'Wählt für jeden Turm eine Zahl.' :
        `${names()[first]} fehlt noch ein Tipp.`;
    }
  }


  function guidance() {
    if (task === 'back') {
      const [gain, start] = previous;
      const goodGain = gain === towerAnswers('back')[0];
      return goodGain ? ['Der Zuwachs stimmt. Was war am Start da?',
        `Mit ${start} am Start kommt ihr auf ${start + 2 * gain} statt 5. Geht von 5 zweimal zurück.`] :
        ['Wie groß ist ein Schritt?',
          `Mit +${gain} kommt ihr von 5 auf ${5 + 2 * gain} statt 9. Verteilt den Unterschied auf zwei Schritte.`];
    }
    const sides = names().filter((_, i) => previous[i] !== towerAnswers(task)[i]);
    const title = sides.length === 2 ? 'Beide Tipps passen noch nicht.' : `${sides[0]} passt der Tipp noch nicht.`;
    if (task === 'double') return [title, 'Zählt die markierten Würfel. Rechnet diese Menge zweimal dazu.'];
    if (task === 'gain') return [title, 'Zählt nur die markierten Würfel im zweiten Schritt.'];
    return [title, 'Zählt die markierten Würfel mit Plus. Genau so viele kommen zu den 3 dazu.'];
  }

  function targetLabel() {
    return task === 'gain' ? 'Pro Schritt' : task === 'double' ? 'Schritt 4' : 'Schritt 2';
  }

  function render(focus = true) {
    const back = task === 'back';
    const [question, prompt] = previous.length ? guidance() : prompts[task];
    heading.textContent = question;
    el('towers-prompt').textContent = prompt;
    board.dataset.task = task;
    board.innerHTML = (back ? trail(checked) : '') + names().map((name, i) => {
      if (back) return backward(i, checked);
      const target = targetLabel();
      const fixed = previous[i] === towerAnswers(task)[i];
      const inspect = previous.length && !fixed;
      return `<div class="tower-card${inspect ? ' inspect' : ''}">
        ${picture(task, i, checked)}
        ${checked ? comparison(i) : `<div class="tower-target"><strong>${fixed ? '✓ ' : ''}${target}</strong>${inputs(i, name + ', ' + target)}</div>`}
      </div>`;
    }).join('');
    el('towers-machine').hidden = !(back && checked);
    reveal.hidden = checked || attempts < 2;
    if (!checked) updateChoice();
    else {
      submit.disabled = false;
      hint.textContent = '';
      if (back) {
        heading.textContent = '2 Würfel pro Schritt, 1 Würfel am Start';
        el('towers-prompt').textContent = 'Von 5 bis 9 sind es zwei Schritte. Von 5 bis zum Start geht ihr zweimal zurück.';
        submit.textContent = 'Neuen Turm prüfen →';
      } else {
        const two = task === 'double';
        heading.textContent = two ? 'Zwei Schritte, zweimal die Zugabe' : 'Aus dem Gleichstand werden 5 und 4.';
        el('towers-prompt').textContent = two ? 'Was kommt bei jedem der beiden Schritte dazu?' :
          'Warum ist der Turm mit nur einem Würfel am Start jetzt höher?';
        submit.textContent = two ? 'Rückwärts rechnen →' : 'Zwei Schritte weiter →';
      }
    }
    if (focus) {
      heading.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  board.onclick = event => {
    const button = event.target.closest('[data-pick]');
    if (!button || button.disabled) return;
    picks[Number(button.dataset.side)] = Number(button.dataset.pick);
    for (const other of button.parentElement.children) other.setAttribute('aria-pressed', String(other === button));
    updateChoice();
  };

  function begin(next, focus = true) {
    task = next;
    checked = false;
    attempts = 0;
    previous = [];
    picks.fill(null);
    render(focus);
  }
  function finish() {
    checked = true;
    previous = [];
    if (task === 'next' || task === 'gain') onCompared();
    render();
  }
  reveal.onclick = finish;
  submit.onclick = () => {
    if (picks.includes(null)) return;
    if (!checked) {
      if (bothCorrect()) return finish();
      attempts++;
      previous = [...picks];
      render();
    } else if (task === 'back') onProbe();
    else begin(task === 'double' ? 'back' : 'double');
  };
  // Beim Drehen wechselt nur die Lage der Türme. Die fokussierte Taste
  // bleibt im Dokument, auch wenn gerade ein Tipp korrigiert wird.
  narrow.addEventListener('change', () => {
    if (task === 'back' || checked) return;
    const sides = names();
    board.querySelectorAll('.tower-pick').forEach((group, i) => {
      group.setAttribute('aria-label', sides[i] + ', ' + targetLabel());
    });
    updateChoice();
  });
  el('towers-machine').onclick = onMachine;
  return {
    reset() { begin(known ? 'gain' : 'next', false); },
    tableShown() {
      known = true;
      if (task === 'next' && !checked) begin('gain', false);
    },
  };
}
