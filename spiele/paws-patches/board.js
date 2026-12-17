import { autoMarks, isFixed, REJECTED, singleCells } from './state.js';
import { animals } from './storage.js';
import { icon } from './icons.js';

export const colors = ['Flieder', 'Mint', 'Gelb', 'Rosa', 'Himmelblau', 'Orange', 'Lindgrün', 'Koralle', 'Türkis', 'Blau'];
const inks = ['#c5adfa', '#81dfbd', '#ffdc77', '#ffa9c9', '#8dd4fa', '#ffb371', '#c4e67e', '#fc8975', '#55cacc', '#95a1ff'];

export function wrongMark(solution, cell, value) {
  return !!value && (value === 2) !== (solution[Math.floor(cell / solution.length)] === cell % solution.length);
}

// Nur beim Hinweis den Umriss der relevanten Felder einblenden.
function outline(n, label) {
  let path = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const current = label(r * n + c);
      if (current !== (c > 0 && label(r * n + c - 1))) path += 'M' + c + ' ' + r + 'v1';
      if (current !== (r > 0 && label((r - 1) * n + c))) path += 'M' + c + ' ' + r + 'h1';
      if (current && c === n - 1) path += 'M' + n + ' ' + r + 'v1';
      if (current && r === n - 1) path += 'M' + c + ' ' + n + 'h1';
    }
  }
  return path;
}

export function mountBoard(element, board, cellKey = 'cell', givens = []) {
  const n = board.length;
  const labels = board.join('');
  const singles = singleCells(board);
  const cells = Array.from(labels, (label, i) => {
    const button = document.createElement('button');
    button.dataset[cellKey] = i;
    button.style.setProperty('--color', inks[label.charCodeAt(0) - 65]);
    button.style.setProperty('--delay', ((i % n) * 55) + 'ms');
    button.innerHTML = '<b aria-hidden="true">' + label + '</b><span class="animal"></span>' + icon('mark');
    if (givens.includes(i)) {
      button.classList.add('given');
      button.title = 'Vorgegebenes Tier';
      button.insertAdjacentHTML('beforeend', '<span class="givenBadge" aria-hidden="true">' + icon('lock') + '</span>');
    }
    return button;
  });
  element.replaceChildren(...cells);
  element.style.setProperty('--n', n);
  const borders = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  borders.setAttribute('viewBox', '0 0 ' + n + ' ' + n);
  borders.setAttribute('aria-hidden', 'true');
  borders.innerHTML = '<path/><path/>';
  element.parentElement.querySelector('svg.boundary')?.remove();
  borders.classList.add('boundary');
  element.after(borders);
  let previousHint;
  return ({ marks, solution, animal, prefs, showAuto = false, hint, revealed, won }) => {
    element.classList.toggle('won', won);
    element.classList.toggle('symbols', prefs.symbols);
    const shown = showAuto ? autoMarks(board, marks) : marks;
    const relevant = new Set(hint?.focus);
    const proposed = new Set(hint?.targets);
    if (previousHint !== hint) {
      previousHint = hint;
      const path = hint ? outline(n, i => relevant.has(i)) : '';
      for (const line of borders.children) line.setAttribute('d', path);
    }
    cells.forEach((button, i) => {
      const r = Math.floor(i / n), c = i % n;
      const rejected = marks[i] === REJECTED;
      const mark = revealed && !rejected ? (solution[r] === c ? 2 : 0) : shown[i];
      const auto = !revealed && !marks[i] && mark === 1;
      const wrong = !revealed && !!prefs.mistakes && wrongMark(solution, i, marks[i]);
      const target = proposed.has(i);
      const content = rejected ? 'rotes X, kein Tier möglich' : mark === 2 ? animals[animal]
        : auto ? 'automatisches Kreuz' : mark ? 'Kreuz' : 'leer';
      const desc = target ? ', Vorschlag ' + ['entfernen', 'Kreuz', animals[animal]][hint.value] : '';
      const color = colors[labels.charCodeAt(i) - 65];
      const feature = givens.includes(i) ? ', vorgegeben' : mark === 2 ? ', fest' : singles.includes(i) ? ', einziges Feld im Gebiet' : '';
      // Freie Felder erben eine Sperre des Bretts (Hinweis oder Rundenende).
      if (isFixed(mark) || auto) button.ariaDisabled = 'true';
      else button.removeAttribute('aria-disabled');
      button.ariaLabel = 'Zeile ' + (r + 1) + ', Spalte ' + (c + 1) + ', Gebiet ' + labels[i] +
        ' (' + color + '), ' + content + feature + (wrong ? ', Fehler' : '') + desc;
      button.dataset.mark = mark;
      button.classList.toggle('rejected', rejected);
      button.classList.toggle('automatic', auto);
      button.classList.toggle('wrong', wrong);
      button.classList.toggle('dim', !!hint && !rejected && !target && !relevant.has(i));
      button.classList.toggle('relevant', relevant.has(i));
      button.classList.toggle('target', target);
      if (target) button.dataset.suggest = hint.value;
      else delete button.dataset.suggest;
    });
  };
}

export function celebrate(element) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 36; i++) {
    const confetti = document.createElement('i');
    confetti.className = 'confetti';
    confetti.style.color = inks[i % 6];
    confetti.innerHTML = icon(i % 3 ? 'star' : 'paw');
    element.append(confetti);
    const theta = i * Math.PI / 18;
    const x = Math.cos(theta) * (38 + Math.random() * 24);
    const y = Math.sin(theta) * (40 + Math.random() * 18);
    const frame = (t, opacity) => ({
      transform: 'translate(' + t * x + 'vmin, ' + (t * y - 70 * t * (1 - t)) + 'vmin) rotate(' + t * 280 + 'deg)', opacity,
    });
    const anim = confetti.animate([frame(0, 0), frame(.35, 1), frame(.7, 1), frame(1, 0)],
      { duration: 950 + Math.random() * 430 });
    anim.onfinish = () => confetti.remove();
  }
}
