import { mountBoard } from './board.js';
import { bindBoard } from './input.js';
import { createState, placementConflict } from './state.js';
import { solve } from './solver.js';

// Ein eigenes kleines Rätsel. In Zeile 1 ist das zweite Feld vorgegeben.
// Jede folgende Zeile hat danach genau einen zulässigen Platz.
export const example = ['AABB', 'CABB', 'CAAB', 'CDDD'];
const n = example.length;
const given = 1;
const blocked = [4, 5, 6];
const rules = [
  'Die erste Zeile und die zweite Spalte sind schon belegt. Dort kann kein weiteres Tier stehen.',
  'Alle fliederfarbenen Felder gehören zu Gebiet A. Auch das Feld unten rechts in diesem Gebiet scheidet aus.',
  'Diese beiden Felder berühren das Tier über Eck. Mit Abstand dürfen Tiere auf derselben Diagonalen stehen.',
];
const reasons = {
  column: 'Diese Spalte ist schon belegt.',
  region: 'In diesem Farbgebiet steht schon ein Tier.',
  touch: 'Hier würden sich zwei Tiere über Eck berühren.',
};

function startingMarks() {
  const marks = Array(n * n).fill(0);
  marks[given] = 2;
  return marks;
}

export function setupTutorial(ui, getAnimal, open) {
  const { tutorial, practice, guideNext, guideBack, guideHeading, guideText, guideFeedback } = ui;
  const buttons = [...ui.guideRules.children];
  let step, draw, marks, row, unbind;

  function paint(values, activeRow = -1) {
    draw({ marks: values, prefs: { symbols: true }, animal: getAnimal(), won: step === 4 });
    for (const [i, button] of [...practice.children].entries()) {
      const inRow = Math.floor(i / n) === activeRow;
      button.disabled = !inRow;
      button.classList.toggle('outside', activeRow >= 0 && !inRow && values[i] !== 2);
      if (step === 3) button.tabIndex = inRow ? 0 : -1;
    }
  }

  function showRule(rule) {
    buttons.forEach((button, i) => { button.ariaPressed = String(i === rule); });
    const demo = startingMarks();
    for (let i = 0; i < demo.length; i++) {
      const r = Math.floor(i / n), c = i % n;
      const excluded = [r === 0 || c === given, example[r][c] === 'A', r === 1 && Math.abs(c - given) === 1];
      if (i !== given && excluded[rule]) demo[i] = 1;
    }
    paint(demo);
    guideFeedback.textContent = rules[rule];
  }

  function practiceMarks() {
    const state = createState(example, marks);
    const update = () => {
      paint(state.marks, 1);
      const count = blocked.filter(i => state.marks[i] === 1).length;
      const done = count === blocked.length && !state.marks[7];
      guideNext.textContent = done ? 'Tiere setzen' : 'Zeig es mir';
      guideFeedback.textContent = state.marks[7] ? 'Ganz rechts kann ein Tier stehen. Tippe auf das Kreuz, um es zu löschen.'
        : done ? 'Genau! Die zweite Spalte ist belegt. Links und rechts daneben würden sich die Tiere über Eck berühren.'
        : count + ' von 3 Kreuzen. Schau auf die Spalte des Tiers und auf seine beiden Nachbarfelder über Eck.';
    };
    update();
    unbind = bindBoard(practice, {
      state, getTool: () => 'mark', getAuto: () => false, isLocked: () => !tutorial.open, onChange: update,
    });
  }

  function practiceAnimals() {
    row = 1;
    for (const i of blocked) marks[i] = 1;
    const state = createState(example, marks);
    guideFeedback.textContent = 'In Zeile 2 bleibt genau ein Platz. Tippe zweimal schnell darauf.';
    function canPlace(cell) {
      const reason = placementConflict(example, state.committed, cell);
      if (!reason) return true;
      guideFeedback.textContent = reasons[reason] + ' Versuche ein anderes Feld in Zeile ' + (row + 1) + '.';
      return false;
    }
    function update() {
      if (!state.committed.slice(row * n, (row + 1) * n).includes(2)) {
        paint(state.marks, row);
        return;
      }
      row++;
      const finished = row === n;
      paint(state.marks, finished ? -1 : row);
      guideFeedback.textContent = finished ? 'Geschafft! Alle vier Tiere haben einen Platz. Prüfe noch einmal jede Farbe.'
        : row === 2 ? 'Richtig! Wo ist in Zeile 3 noch Platz? Prüfe die belegten Spalten und Farbgebiete.'
        : 'Genau! Welche Spalte fehlt noch? Setze das letzte Tier in Zeile 4.';
      if (finished) guideNext.textContent = 'Weiter';
      (finished ? guideNext : practice.children[row * n]).focus({ preventScroll: true });
    }
    paint(marks, row);
    unbind = bindBoard(practice, {
      state, getTool: () => 'animal', getAuto: () => false, isLocked: () => !tutorial.open || row === n,
      canPlace, onChange: update,
    });
    paint(marks, row);
  }

  function detach() {
    unbind?.();
    unbind = null;
  }

  function show(next) {
    detach();
    step = next;
    marks = startingMarks();
    ui.guideStep.textContent = step + ' von 4';
    ui.guideRules.hidden = step !== 1;
    ui.guideTools.hidden = step !== 4;
    guideBack.hidden = step === 1;
    guideHeading.textContent = ['Die drei Regeln', 'Felder ausschließen', 'Tiere setzen', 'Bereit fürs Spiel'][step - 1];
    guideText.textContent = [
      'Finde Platz für vier Tiere. Tippe auf eine Regel und sieh, welche Felder ausscheiden.',
      'Welche drei Felder in Zeile 2 sind ausgeschlossen? Tippe sie an oder wische darüber. Starte zum Löschen auf einem Kreuz.',
      'Setze ein Tier in die hervorgehobene Zeile. Doppelklicke, tippe doppelt oder drücke zweimal Enter. Hier verlierst du keine Leben.',
      'Jede Zeile, jede Spalte und jedes Farbgebiet hat genau ein Tier. Keines berührt ein anderes.',
    ][step - 1];
    guideNext.textContent = ['Jetzt üben', 'Zeig es mir', 'Übung auflösen', 'Zum Spiel'][step - 1];
    guideFeedback.textContent = '';
    practice.classList.toggle('illustration', step === 1 || step === 4);
    for (const cell of practice.children) cell.tabIndex = -1;
    if (step === 1) showRule(0);
    if (step === 2) practiceMarks();
    if (step === 3) practiceAnimals();
    if (step === 4) {
      solve(example).solution.forEach((col, r) => { marks[r * n + col] = 2; });
      paint(marks);
    }
    tutorial.scrollTop = 0;
    if (tutorial.open) guideHeading.focus({ preventScroll: true });
  }

  buttons.forEach((button, i) => { button.onclick = () => showRule(i); });
  guideBack.onclick = () => show(step - 1);
  guideNext.onclick = () => step === 4 ? tutorial.close() : show(step + 1);
  ui.tutorialButton.onclick = () => {
    draw = mountBoard(practice, example, 'practice');
    show(1);
    open(tutorial);
    guideHeading.focus({ preventScroll: true });
  };
  tutorial.addEventListener('close', () => {
    if (tutorial.open) return;
    detach();
    practice.replaceChildren();
    ui.tutorialButton.focus({ preventScroll: true });
  });
}
