import { records, transfer, traceGuess, inputs, separates } from './model.js';

// Erst eine eigene Zahl, dann eine Probe an der zweiten Messung.
// Die Zusatzfrage mit drei Türmen bleibt ein eigener Weg.
export function createTransfer(el, table, comparison) {
  let field = 'gain', choice = null, extension = false;
  const [two, four] = records.D;
  const { gain, start } = transfer.D;
  const group = el('digits');
  const feedback = el('feedback');
  const check = el('transfer-check');
  const reveal = el('transfer-reveal');
  const extra = el('extra');
  const solution = el('solution');

  function drawTrial(result) {
    const n = result.target === four ? 2 : 0;
    const trace = result.counts.map((count, i) =>
      `<span>${n+i === 0 ? 'Start' : 'Schritt ' + (n+i)}<b>${count}</b></span>`);
    el('jumps').innerHTML = trace.join(`<strong>+${result.gain} →</strong>`);
    el('jumps').hidden = false;
  }

  function select(digit) {
    choice = digit;
    check.disabled = false;
    for (const button of group.children) {
      button.setAttribute('aria-pressed', String(Number(button.textContent) === choice));
    }
    feedback.hidden = reveal.hidden = el('jumps').hidden = true;
  }

  function render() {
    const first = field === 'gain';
    feedback.hidden = reveal.hidden = el('jumps').hidden = true;
    el('jumps').replaceChildren();
    feedback.textContent = '';
    solution.replaceChildren();
    el('restart').hidden = true;
    check.hidden = group.hidden = false;
    check.disabled = choice === null;
    const rows = Object.entries(records).map(([id, pair]) => [id, ...pair]);
    el('record-title').textContent = extension ? 'Anzahl der Würfel' : 'Turm D · Anzahl der Würfel';
    el('records').innerHTML = extension
      ? table(['Turm', 'Schritt 2', 'Schritt 4'], rows)
      : table(['Schritt 2', 'Schritt 4'], [[two, four]]);
    el('transfer-question').textContent = extension ? 'Wann sind alle drei verschieden?' :
      first ? 'Wie viele Würfel kommen pro Schritt dazu?' : 'Wie viele waren am Start da?';
    el('task').textContent = extension
      ? 'Jeder Turm wächst gleichmäßig. Findet die Startwerte und die Zunahme pro Schritt. Vergleicht im Heft die Schritte 0, 1 und 2.'
      : first ? 'D wächst gleichmäßig. Findet Zuwachs und Startmenge zuerst allein im Heft.'
        : `D wächst um ${gain} Würfel pro Schritt. Rechnet im Heft zurück.`;
    group.setAttribute('aria-label', extension ? 'Schritt wählen' : first ? 'Würfel pro Schritt' : 'Würfel am Start');
    group.replaceChildren();
    for (const digit of extension ? inputs : [0,1,2,3,4,5,6,7,8,9]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = digit;
      button.setAttribute('aria-pressed', String(digit === choice));
      button.onclick = () => select(digit);
      group.append(button);
    }
    check.textContent = 'Tipp prüfen';
    if (!first && !extension) drawTrial(traceGuess('gain', gain));
    reveal.textContent = 'Rechenweg zeigen';
    extra.textContent = extension ? 'Zurück zu Turm D' : 'Zusatzrätsel mit D, E und F';
  }

  function compare() {
    feedback.hidden = group.hidden = check.hidden = true;
    reveal.hidden = false;
    reveal.textContent = 'Lösung ausblenden';
    el('restart').hidden = false;
    if (extension) {
      el('transfer-question').textContent = 'Schritt 0 passt.';
      el('task').textContent = `Euer Tipp war Schritt ${choice}. D wächst um 3, E und F wachsen je um 2 pro Schritt.`;
      solution.innerHTML = comparison(transfer, 'Schritt') +
        '<p>Bei Schritt 1 stehen D und E gleich hoch. Bei Schritt 2 sind es D und F.</p>';
    } else {
      const first = field === 'gain';
      el('transfer-question').textContent = first ? 'Zwei gleich große Schritte' : `D startet mit ${start} Würfel.`;
      el('task').textContent = first ? 'Von Schritt 2 bis Schritt 4 wächst D zweimal.' :
        'Vom zweiten Schritt geht es zweimal zurück zum Start.';
      const answer = traceGuess(field, first ? gain : start);
      drawTrial(answer);
      solution.innerHTML = `<p>Je Schritt <strong class="sum">(${four} − ${two}) : 2 = ${gain}</strong></p>`;
      if (first) {
        check.disabled = false;
        check.hidden = false;
        check.textContent = 'Weiter zum Startwert →';
        el('restart').hidden = true;
      } else {
        solution.innerHTML += `<p>Am Start <strong class="sum">${two} − ${gain} − ${gain} = ${start}</strong></p>`;
      }
    }
    reveal.focus({ preventScroll: true });
  }

  function nextQuestion() {
    field = 'start';
    choice = null;
    render();
    group.firstElementChild.focus({ preventScroll: true });
  }

  check.onclick = () => {
    if (choice === null) return;
    if (solution.childElementCount) return nextQuestion();
    if (extension) {
      if (separates(transfer, choice)) return compare();
      feedback.textContent = `Bei Schritt ${choice} sind zwei Türme gleich hoch. Welche? Probiert einen anderen Schritt.`;
    } else {
      const trial = traceGuess(field, choice);
      if (trial.matches) {
        if (field === 'start') return compare();
        return nextQuestion();
      }
      drawTrial(trial);
      feedback.textContent = field === 'gain'
        ? `Mit +${choice} landet ihr bei ${trial.counts[2]} statt bei ${four}. Wie verteilt ihr den Zuwachs auf zwei Schritte?`
        : `Mit ${choice} am Start landet ihr nach zwei Schritten bei ${trial.counts[2]} statt bei ${two}. Geht von ${two} zweimal zurück.`;
    }
    feedback.hidden = reveal.hidden = false;
    check.disabled = true;
  };
  reveal.onclick = () => {
    if (!solution.childElementCount) return compare();
    choice = null;
    render();
    group.firstElementChild.focus({ preventScroll: true });
  };
  extra.onclick = () => {
    extension = !extension;
    choice = null;
    render();
    group.firstElementChild.focus({ preventScroll: true });
  };
  function reset() {
    field = 'gain';
    extension = false;
    choice = null;
    render();
  }
  reset();
  return {
    reset,
    leave() {
      if (solution.childElementCount) reset();
    },
  };
}
