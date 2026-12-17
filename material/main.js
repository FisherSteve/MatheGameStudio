import { withAppearance } from '../src/ui/appearance.js';
import '../src/ui/studio-home.js';
import '../src/ui/foundation.css';
import '../src/ui/touch-input.js';
import './style.css';
import './bingo.css';
import './memory.css';
import { mountBingoMaterial } from './bingo.js';
import { mountMemoryMaterial } from './memory.js';
import { readPrintOptions, setPrintFormat } from './print.js';

const byId = id => document.getElementById(id);
const scorecard = document.querySelector('.material-scorecard-link');
scorecard.href = withAppearance(scorecard.href);
const type = byId('material-type');
const form = byId('material-form');
const settings = byId('material-options');
const error = byId('material-error');
const status = byId('material-status');
const preview = byId('material-preview');
const views = byId('material-views');
const students = byId('material-students');
const solutions = byId('material-solutions');
const actions = byId('material-actions');
const printStudents = byId('material-print');
const printSolutions = byId('material-print-solutions');
const extras = byId('material-extra');
const printStyle = document.createElement('style');
document.head.append(printStyle);

let adapter;
let adapterRevision = 0;
let documentSet;
let documentOptions;
const materials = { bingo: mountBingoMaterial, memory: mountMemoryMaterial };

function showError(message = '') {
  error.textContent = message;
  error.hidden = !message;
}

function invalidate() {
  showError();
  if (!documentSet) return;
  documentSet = null;
  preview.replaceChildren();
  preview.hidden = true;
  extras.replaceChildren();
  views.hidden = true;
  actions.hidden = true;
  extras.hidden = true;
  status.textContent = 'Erstelle eine neue Vorschau für die geänderten Einstellungen.';
}

function mountSelected() {
  invalidate();
  settings.replaceChildren();
  const revision = ++adapterRevision;
  adapter = materials[type.value](settings, () => {
    if (revision === adapterRevision) invalidate();
  });
}

function render(view) {
  const solution = view === 'solutions';
  const source = solution ? documentSet.solutions : documentSet.pages;
  const copies = solution ? 1 : documentOptions.copies;
  const pages = document.createDocumentFragment();
  for (let copy = 0; copy < copies; copy++) {
    for (const page of source) pages.append(page.cloneNode(true));
  }
  document.body.dataset.printView = view;
  students.setAttribute('aria-pressed', String(!solution));
  solutions.setAttribute('aria-pressed', String(solution));
  preview.replaceChildren(pages);
  preview.hidden = false;
  preview.scrollTop = 0;
  preview.scrollLeft = 0;
  const count = source.length * copies;
  const pageCount = count === 1 ? '1 Seite' : `${count} Seiten`;
  status.textContent = solution ? `${pageCount} für die Lehrkraft` : `${pageCount} · ${copies} ${copies === 1 ? 'Satz' : 'Sätze'}`;
}

function renderExtraActions(extraActions = []) {
  const buttons = [];
  for (const { label, run } of extraActions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ui-button ui-button--secondary';
    button.textContent = label;
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await run();
      } catch (problem) {
        if (button.isConnected) showError(problem.message);
      } finally {
        button.disabled = false;
      }
    });
    buttons.push(button);
  }
  extras.replaceChildren(...buttons);
  extras.hidden = buttons.length === 0;
}

function print(view) {
  if (!documentSet) return;
  render(view);
  window.print();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  try {
    const options = readPrintOptions({
      orientation: byId('print-orientation').value,
      copies: byId('print-copies').valueAsNumber,
      title: byId('print-title').value,
      nameLine: byId('print-name').checked,
    });
    const result = adapter.create(options);
    if (!result.pages.length) throw new Error('Für diese Einstellungen wurden keine Materialseiten erzeugt.');
    documentSet = result;
    documentOptions = options;
    setPrintFormat(printStyle, options.orientation);
    const hasSolutions = Boolean(result.solutions?.length);
    views.hidden = !hasSolutions;
    printSolutions.hidden = !hasSolutions;
    actions.hidden = false;
    render('students');
    renderExtraActions(result.actions);
    showError();
  } catch (problem) {
    invalidate();
    showError(problem.message);
  }
});

type.addEventListener('change', mountSelected);
for (const id of ['print-orientation', 'print-copies', 'print-title', 'print-name']) {
  byId(id).addEventListener('input', invalidate);
}
students.addEventListener('click', () => documentSet && render('students'));
solutions.addEventListener('click', () => documentSet?.solutions?.length && render('solutions'));
printStudents.addEventListener('click', () => print('students'));
printSolutions.addEventListener('click', () => print('solutions'));
mountSelected();
