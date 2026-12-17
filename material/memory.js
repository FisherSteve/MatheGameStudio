import { createMemorySet, MEMORY_MAX_PAIRS, MEMORY_MAX_SEED, paginateMemory } from './memory-content.js';
import { createPage } from './print.js';

function renderCard(card) {
  const item = document.createElement('li');
  item.className = 'memory-card';
  const label = document.createElement('small');
  label.className = 'memory-card-id';
  label.textContent = card.id;
  const number = document.createElement('span');
  number.className = 'memory-card-number';
  if (card.kind === 'fraction') {
    number.classList.add('memory-fraction');
    number.setAttribute('role', 'math');
    number.setAttribute('aria-label', card.text);
    const numerator = document.createElement('span');
    numerator.textContent = card.numerator;
    const denominator = document.createElement('span');
    denominator.textContent = card.denominator;
    number.append(numerator, denominator);
  } else {
    number.textContent = card.text;
  }
  item.append(label, number);
  return item;
}

function renderCardPage(cards, options, otherLabel) {
  const body = document.createElement('div');
  const instruction = document.createElement('p');
  instruction.className = 'memory-instruction';
  instruction.textContent = `Schneide die Karten entlang der Linien aus. Finde zu jedem Bruch die gleichwertige ${otherLabel}.`;
  const grid = document.createElement('ul');
  grid.className = `memory-cards memory-cards--${options.orientation}`;
  grid.append(...cards.map(renderCard));
  body.append(instruction, grid);
  return createPage(options, 'Bruch-Memory', body);
}

function renderSolutionPage(pairs, options, otherLabel) {
  const table = document.createElement('table');
  table.className = 'memory-solution';
  const labels = [['Karte', 'Bruch'], ['Karte', otherLabel]];
  const heading = table.createTHead().insertRow();
  for (const label of labels.flat()) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    heading.append(cell);
  }
  const values = table.createTBody();
  for (const { fraction, other } of pairs) {
    const row = values.insertRow();
    for (const text of [fraction.id, fraction.text, other.id, other.text]) {
      row.insertCell().textContent = text;
    }
  }
  return createPage(options, 'Bruch-Memory · Lösungen', table, { solution: true });
}

export function mountMemoryMaterial(root, invalidate) {
  const fieldset = document.createElement('fieldset');
  fieldset.innerHTML = `
    <legend>Bruch-Memory</legend>
    <p>Zu jedem Bruch gehört genau eine Dezimal- oder Prozentkarte.</p>
    <div class="material-fields">
      <label for="memory-representation">Darstellung
        <select class="ui-field" id="memory-representation">
          <option value="decimal">Bruch und Dezimalzahl</option>
          <option value="percent">Bruch und Prozentzahl</option>
        </select>
      </label>
      <label for="memory-pairs">Paare
        <input class="ui-field" id="memory-pairs" type="number" min="2" max="${MEMORY_MAX_PAIRS}" value="10" required>
      </label>
      <label for="memory-seed">Mischschlüssel
        <input class="ui-field" id="memory-seed" type="number" min="1" max="${MEMORY_MAX_SEED}" value="1" required
          aria-describedby="memory-seed-help">
      </label>
    </div>
    <p id="memory-seed-help">Gleiche Einstellungen und derselbe Mischschlüssel ergeben dieselben Karten.</p>`;
  const representation = fieldset.querySelector('#memory-representation');
  const pairs = fieldset.querySelector('#memory-pairs');
  const seed = fieldset.querySelector('#memory-seed');
  fieldset.addEventListener('input', invalidate);
  fieldset.addEventListener('change', invalidate);
  root.append(fieldset);

  return {
    create(options) {
      const { cards, pairs: matching, otherLabel } = createMemorySet({
        representation: representation.value,
        count: pairs.valueAsNumber,
        seed: seed.valueAsNumber,
      });
      const { cardPages, solutionPages } = paginateMemory({ cards, pairs: matching });
      return {
        pages: cardPages.map(page => renderCardPage(page, options, otherLabel)),
        solutions: solutionPages.map(page => renderSolutionPage(page, options, otherLabel)),
      };
    },
  };
}
