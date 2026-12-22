import './laplace.css';
import { numbers, comparison, even, eventOn, isChance, sector, stopAngle, drawIndex, frequency } from '../math/laplace.js';

const evenEvent = eventOn(numbers, even);
const ones = eventOn(comparison, value => value === 1);
const twos = eventOn(comparison, value => value === 2);

function point(angle, radius) {
  const rad = angle * Math.PI / 180;
  return [radius * Math.sin(rad), -radius * Math.cos(rad)];
}

function wheel(container, fields, { marked = [], toggle, pointer = false } = {}) {
  const interactive = Boolean(toggle);
  const wedges = fields.map((value, i) => {
    const { start, middle, end } = sector(i, fields.length);
    const [x, y] = point(middle, 145);
    const [cx, cy] = point(middle, 205);
    const button = interactive ? `role="button" tabindex="0" aria-label="Feld ${value}" aria-pressed="false"` : '';
    return `<g class="lp-field" ${button}>
      <path d="M0 0 L${point(start, 238)} A238 238 0 0 1 ${point(end, 238)} Z"/>
      <text x="${x}" y="${y}" dy=".35em">${value}</text>
      <path class="lp-check" transform="translate(${cx} ${cy})" d="M-11 0l8 8 15-17"/>
    </g>`;
  }).join('');
  const description = interactive ? 'Markiere alle geraden Zahlen' : 'Sechs gleich große Felder im Uhrzeigersinn, ' + fields.join(', ');
  container.innerHTML = `<svg viewBox="-270 -270 540 540" role="${interactive ? 'group' : 'img'}" aria-label="${description}">
    <circle r="245" fill="#204554"/>
    <g class="lp-rotor">${wedges}</g>
    <circle r="17" fill="#204554" stroke="#fff" stroke-width="4"/>
    ${pointer ? '<path class="lp-pointer" d="M-21-255Q-22-265-12-265H12Q22-265 21-255L0-212Z"/>' : ''}
  </svg>`;
  const rotor = container.querySelector('.lp-rotor');
  const groups = [...rotor.children];
  const digits = [...rotor.querySelectorAll('text')];
  groups.forEach((group, i) => {
    group.classList.toggle('lp-marked', !!marked[i]);
    if (!interactive) return;
    group.setAttribute('aria-pressed', !!marked[i]);
    group.onclick = () => {
      const selected = group.classList.toggle('lp-marked');
      group.setAttribute('aria-pressed', selected);
      toggle(i, selected);
    };
    group.onkeydown = event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) group.onclick();
    };
  });
  return (angle, winner) => {
    rotor.setAttribute('transform', `rotate(${angle})`);
    digits.forEach((digit, i) => {
      const x = digit.getAttribute('x');
      const y = digit.getAttribute('y');
      digit.setAttribute('transform', `rotate(${-angle} ${x} ${y})`);
      groups[i].classList.toggle('lp-hit', i === winner);
    });
  };
}

function fraction(top, bottom) {
  return `<span class="lp-frac" role="math" aria-label="${top} durch ${bottom}"><span>${top}</span><span>${bottom}</span></span>`;
}

function tally(count) {
  const fives = Math.floor(count / 5);
  const group = '<svg viewBox="0 0 36 26"><path d="M6 3v20M14 3v20M22 3v20M30 3v20M2 21L34 5"/></svg>';
  const full = fives > 3 ? fives + ' × ' + group : group.repeat(fives);
  const rest = '<i></i>'.repeat(count % 5);
  return `<span aria-hidden="true" class="lp-tally">${full}${rest}</span><strong>${count}</strong>`;
}

// Beim ersten Aufruf ersetzt der Weg zum Symbolrad die Versuchsauswahl.
// In einer laufenden Runde bleibt der Dialog ein eigener, kurzer Abstecher.
export function openLaplace({ introSlot, onClose } = {}) {
  if (document.querySelector('dialog.laplace[open]')) return;
  const opener = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'laplace';
  dialog.setAttribute('aria-label', 'Laplace-Experiment');
  dialog.innerHTML = `
    <div class="lp-bar">
      <button type="button" class="lp-exit">← Zurück</button>
      <strong>Laplace-Experiment</strong>
    </div>
    <div class="lp-body">
      <div class="lp-wheel"></div>
      <div class="lp-task">
        <p class="lp-progress"></p>
        <h2 tabindex="-1" autofocus></h2>
        <div class="lp-content"></div>
      </div>
    </div>`;
  const find = selector => dialog.querySelector(selector);
  const exit = find('.lp-exit');
  const header = introSlot?.closest('header');
  const anchor = document.createComment('Kopfzeile');
  if (header) {
    // Dieselbe Uhr, Themenwahl und Studio-Navigation bleiben im modalen Dialog erreichbar.
    header.replaceWith(anchor);
    find('.lp-bar').replaceWith(header);
    exit.textContent = 'Zum Symbolrad';
  }
  const face = find('.lp-wheel');
  const title = find('h2');
  const content = find('.lp-content');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let still = reduced.matches;
  let frame;
  let stopSeries;
  let total = 0;
  let hits = 0;
  let last;

  function task(step, name, question, html) {
    find('.lp-progress').textContent = `${step} von 5  ·  ${name}`;
    title.textContent = question;
    dialog.dataset.step = step;
    content.innerHTML = html;
    if (dialog.open) {
      dialog.scrollTop = 0;
      title.focus({ preventScroll: true });
    }
  }

  function button(label, click, primary = true) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = primary ? 'lp-primary' : '';
    node.textContent = label;
    node.onclick = click;
    content.append(node);
    return node;
  }

  function choices(options, correct, onCorrect, hint) {
    const list = document.createElement('div');
    list.className = 'lp-choices';
    const feedback = document.createElement('p');
    feedback.className = 'lp-notice';
    feedback.setAttribute('role', 'status');
    content.append(list, feedback);
    let pick;
    const check = button('Prüfen', () => {
      if (pick === correct) return onCorrect();
      feedback.textContent = hint(pick);
      check.disabled = true;
      list.children[pick].focus();
    });
    check.disabled = true;
    options.forEach((text, index) => {
      const option = button(text, () => {
        pick = index;
        feedback.textContent = '';
        check.disabled = false;
        for (const item of list.children) item.setAttribute('aria-pressed', item === option);
      }, false);
      option.setAttribute('aria-pressed', false);
      list.append(option);
    });
    return list;
  }

  function guess() {
    if (header) introSlot.before(exit);
    total = hits = 0;
    last = undefined;
    wheel(face, numbers);
    task(1, 'Vermuten', '1 oder 6 – was ist wahrscheinlicher?', '<p>Du drehst das Rad einmal. Gib deinen Tipp ab.</p>');
    choices(['Die 1', 'Die 6', 'Beide gleich wahrscheinlich'], 2, explain,
      () => 'Vergleiche die Größe der beiden Felder. Wie oft steht jede Zahl auf dem Rad?');
  }

  function explain() {
    task(2, 'Begründen', 'Warum haben 1 und 6 die gleiche Chance?',
      '<p>Das Rad bevorzugt keine Richtung.</p>');
    choices([
      'Die beiden Zahlen stehen nebeneinander.',
      'Beide haben je ein gleich großes Feld.',
      'In sechs Drehungen kommt jede Zahl einmal.',
    ], 1, () => {
      task(2, 'Begründen', 'Jede Zahl hat die gleiche Chance.',
        `<p>Sechs gleich große Felder, jede Zahl genau einmal.</p>
         <div class="lp-equation">1 von 6 = ${fraction(1, 6)}</div>
         <p>Ein Zufallsversuch mit gleich wahrscheinlichen Ergebnissen heißt <b>Laplace-Experiment</b>.</p>`);
      button('Felder markieren', mark);
    }, pick => pick === 0 ? 'Was wäre, wenn du die 1 und die 3 vertauschst?' :
      'Kann die 6 zweimal direkt hintereinander kommen?');
  }

  function mark(event) {
    task(3, 'Markieren', 'Markiere alle geraden Zahlen.',
      '<p>Tippe die Felder an. Noch einmal tippen hebt die Markierung auf.</p><p class="lp-notice" role="status"></p>');
    const selected = numbers.map(() => false);
    const feedback = find('.lp-notice');
    const check = button('Auswahl prüfen', () => {
      const odd = selected.findIndex((yes, i) => yes && !evenEvent.selected[i]);
      if (odd >= 0) {
        feedback.textContent = `Kannst du ${numbers[odd]} ohne Rest durch 2 teilen? Tippe zum Ändern auf das Feld.`;
      } else if (selected.some((yes, i) => yes !== evenEvent.selected[i])) {
        feedback.textContent = 'Da fehlt noch etwas. Welche weiteren Zahlen sind durch 2 teilbar?';
      } else {
        wheel(face, numbers, { marked: selected });
        buildFraction();
      }
    });
    check.disabled = true;
    wheel(face, numbers, { marked: selected, toggle(index, value) {
      selected[index] = value;
      check.disabled = !selected.some(Boolean);
      feedback.textContent = '';
    } });
    if (event.detail === 0) face.querySelector('[role="button"]').focus({ preventScroll: true });
  }

  function buildFraction() {
    const { hits, total, numerator, denominator } = evenEvent;
    task(3, 'Bruch bilden', `Welcher Bruch passt zu ${hits} von ${total}?`,
      `<div class="lp-builder">
         <div class="lp-slots">
           <button aria-label="Zähler" aria-pressed="true">?</button>
           <button aria-label="Nenner" aria-pressed="false">?</button>
         </div>
         <div>
           <p class="lp-instruction" aria-live="polite">Wähle den Zähler.</p>
           <div class="lp-digits">${numbers.map(n => `<button>${n}</button>`).join('')}</div>
         </div>
       </div>
       <p class="lp-notice" role="status"></p>`);
    const slots = [...find('.lp-slots').children];
    const feedback = find('.lp-notice');
    let active = 0;
    const values = [];
    function select(index) {
      active = index;
      slots.forEach((slot, i) => slot.setAttribute('aria-pressed', i === index));
      find('.lp-instruction').textContent = values[0] && values[1] ? 'Zum Ändern Feld wählen.' :
        index === 0 ? 'Wähle den Zähler.' : 'Wähle den Nenner.';
    }
    const check = button('Bruch prüfen', () => {
      const [top, bottom] = values;
      if (!isChance(evenEvent, top, bottom)) {
        feedback.textContent = top > bottom ? 'Der Bruch ist größer als 1. Hast du oben und unten vertauscht?' :
          top === bottom ? 'Das wäre sicher. Sind wirklich alle Felder markiert?' :
          'Zähle oben die markierten Felder und unten alle Felder.';
        return;
      }
      task(3, 'Berechnen', 'Die Chance auf eine gerade Zahl',
        `<p>${hits} von ${total} Feldern sind günstig.</p>
         <div class="lp-equation">${fraction(hits, total)} = ${fraction(numerator, denominator)} = 50 %</div>
         <p>Nur bei gleich wahrscheinlichen Ergebnissen gilt die Laplace-Formel.</p>
         <div class="lp-formula">P(Ereignis) = ${fraction('Anzahl günstiger Ergebnisse', 'Anzahl möglicher Ergebnisse')}</div>`);
      button('Selbst drehen', experiment);
    });
    check.disabled = true;
    slots.forEach((slot, i) => { slot.onclick = () => select(i); });
    for (const digit of find('.lp-digits').children) {
      digit.onclick = () => {
        values[active] = Number(digit.textContent);
        slots[active].textContent = digit.textContent;
        slots[active].setAttribute('aria-label', (active === 0 ? 'Zähler ' : 'Nenner ') + digit.textContent);
        feedback.textContent = '';
        check.disabled = !values[0] || !values[1];
        select(check.disabled ? 1 - active : active);
      };
    }
  }

  function compare() {
    wheel(face, comparison);
    task(5, 'Neues Rad', 'Wie groß ist jetzt die Chance auf eine 2?', '');
    choices(['1/6', '1/3', '1/2'], 1, justify, pick => pick === 0 ?
      'Kommt die 2 nur einmal vor?' : 'Ist die Hälfte der Felder mit einer 2 beschriftet?').classList.add('lp-fractions');
  }

  function justify() {
    task(5, 'Begründen', 'Warum beträgt die Chance auf eine 2 genau 1/3?', '');
    choices(['Es gibt drei verschiedene Zahlen.', 'Zwei von sechs Feldern zeigen die 2.'], 1, () => {
      wheel(face, comparison, { marked: twos.selected });
      task(5, 'Vergleichen', 'Die 2 hat eine kleinere Chance als die 1.',
        `<div class="lp-equation">P(2) = ${fraction(twos.hits, twos.total)} = ${fraction(twos.numerator, twos.denominator)}</div>
         <p>Die 1 steht auf ${ones.hits} von ${ones.total} Feldern. Ihre Chance ist ${ones.numerator}/${ones.denominator}.</p>
         <p>Alle Felder sind gleich wahrscheinlich. Für jede Zahl zählen alle ihre Felder.</p>`);
      if (header) {
        content.insertAdjacentHTML('beforeend',
          '<p><b>Am Symbolrad hat jedes Team zwei Symbole. Sind die Chancen gleich?</b></p>');
        const actions = document.createElement('div');
        actions.className = 'lp-finish';
        actions.append(exit, button('Von vorn', guess, false));
        content.append(actions);
      } else {
        button('Von vorn', guess);
        button('Experiment schließen', close, false);
      }
    }, () => 'Stehen die 1, die 2 und die 3 gleich oft auf dem Rad?');
  }
  const close = () => dialog.close();
  function experiment() {
    task(4, 'Ausprobieren', 'Wie oft fällt eine gerade Zahl?',
      `<p>Die Chance bleibt bei jedem Dreh <b>1/2 = 50 %</b>.</p>
       <div class="lp-tries">
         <button class="lp-primary lp-one">1× drehen</button>
         <button class="lp-many">10× drehen</button>
         <button class="lp-stop" hidden>Stopp</button>
         <label><input type="checkbox" ${still ? 'checked' : ''}> Ohne Bewegung</label>
       </div>
       <div class="lp-record" role="status" aria-atomic="true">
         <p class="lp-last"></p>
         <div>Gerade <span class="lp-even"></span></div>
         <div>Ungerade <span class="lp-odd"></span></div>
         <p>Relative Häufigkeit für gerade Zahlen<br><b class="lp-frequency"></b></p>
       </div>
       <div class="lp-tools">
         <button class="lp-reset">Leeren</button>
         <button class="lp-next">Auswerten →</button>
       </div>`);
    const rotate = wheel(face, numbers, { pointer: true });
    const quiet = find('.lp-tries input');
    const one = find('.lp-one');
    const many = find('.lp-many');
    const stop = find('.lp-stop');
    const reset = find('.lp-reset');
    const next = find('.lp-next');
    let angle = last === undefined ? 0 : stopAngle(0, last, numbers.length) % 360;
    let trigger;

    function display() {
      rotate(angle, last);
      find('.lp-last').textContent = total ? `Zuletzt die ${numbers[last]}  ·  ${total === 1 ? '1 Dreh' : total + ' Drehungen'}` : 'Noch kein Dreh';
      find('.lp-even').innerHTML = tally(hits);
      find('.lp-odd').innerHTML = tally(total - hits);
      find('.lp-frequency').textContent = frequency(hits, total);
      reset.disabled = next.disabled = !total || !!trigger;
    }

    stopSeries = () => {
      if (!trigger) return;
      cancelAnimationFrame(frame);
      const button = trigger;
      trigger = null;
      one.hidden = many.hidden = quiet.disabled = false;
      stop.hidden = true;
      display();
      if (dialog.open) button.focus({ preventScroll: true });
    };

    function begin(count, starter) {
      if (trigger) return;
      trigger = starter;
      one.hidden = many.hidden = quiet.disabled = next.disabled = reset.disabled = true;
      stop.hidden = false;
      stop.focus({ preventScroll: true });
      const duration = still ? 0 : count === 1 ? 1350 : 490;
      function spin(remaining) {
        let index;
        try {
          index = drawIndex();
        } catch {
          stopSeries();
          find('.lp-last').textContent = 'Zufallsquelle nicht verfügbar. Versuche es in einem anderen Browser.';
          return;
        }
        const target = stopAngle(angle, index, numbers.length);
        const start = performance.now();
        function tick(time) {
          if (!dialog.open || document.hidden) return stopSeries();
          const progress = duration ? Math.max(0, Math.min(1, (time - start) / duration)) : 1;
          if (progress < 1) {
            rotate(angle + (target - angle) * (1 - (1 - progress) ** 3));
            frame = requestAnimationFrame(tick);
            return;
          }
          angle = target % 360;
          last = index;
          total++;
          if (even(numbers[index])) hits++;
          if (remaining === 1) return stopSeries();
          display();
          if (duration) frame = requestAnimationFrame(() => spin(remaining - 1));
          else spin(remaining - 1);
        }
        tick(start);
      }
      spin(count);
    }

    quiet.onchange = () => { still = quiet.checked; };
    one.onclick = () => begin(1, one);
    many.onclick = () => begin(10, many);
    stop.onclick = () => stopSeries();
    reset.onclick = () => {
      total = hits = angle = 0;
      last = undefined;
      display();
      one.focus();
    };
    next.onclick = () => {
      stopSeries = null;
      task(4, 'Auswerten', 'Müssen bei den nächsten zehn Drehungen genau fünf gerade Zahlen fallen?',
        `<p>Bisheriger Anteil gerader Zahlen<br><b>${frequency(hits, total)}</b></p>`);
      choices(['Ja, immer', 'Nein, das kann schwanken'], 1, () => {
        task(4, 'Auswerten', 'Im Mittel sind es fünf von zehn.',
          `<p>Wir erwarten fünf Treffer in zehn Drehungen. In einer einzelnen Serie können es mehr oder weniger sein.</p>
           <p>Selbst nach mehreren ungeraden Zahlen bleibt die Chance beim nächsten Dreh <b>1/2</b>.</p>`);
        button('Neues Rad vergleichen', compare);
        button('Weiterdrehen', experiment, false);
      }, () => 'Könnte das Rad auch zehnmal hintereinander auf der 2 stehen bleiben?');
    };
    display();
  }

  function onVisibilityChange() {
    if (document.hidden) stopSeries?.();
  }
  function onMotionChange() {
    if (!reduced.matches) return;
    stopSeries?.();
    still = true;
    const input = find('.lp-tries input');
    if (input) input.checked = true;
  }
  document.addEventListener('visibilitychange', onVisibilityChange);
  reduced.addEventListener('change', onMotionChange);
  guess();
  exit.onclick = close;
  // Die Spiele haben eigene Tastenkürzel und delegierte Klicks.
  dialog.addEventListener('click', event => event.stopPropagation());
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
    if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && /^[1-6]$/.test(event.key)) {
      find('.lp-digits')?.children[Number(event.key) - 1].click();
    }
  });
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    reduced.removeEventListener('change', onMotionChange);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', close);
    if (header) {
      exit.remove();
      anchor.replaceWith(header);
    }
    dialog.remove();
    if (onClose) onClose();
    else opener?.focus({ preventScroll: true });
  }, { once: true });
  if (!header) window.addEventListener('pagehide', close);
  document.body.append(dialog);
  dialog.showModal();
}
