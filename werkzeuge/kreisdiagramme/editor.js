import { calculate, maxRows } from './model.js';
import { colors } from './chart.js';

export function bindEditor(getData, hasCustom, apply) {
  const editor = document.getElementById('editor');
  const title = document.getElementById('title');
  const entries = document.getElementById('entries');
  const add = document.getElementById('add');
  const warning = document.getElementById('edit-error');

  function update() {
    warning.textContent = '';
    add.disabled = entries.childElementCount >= maxRows;
    [...entries.children].forEach((line, i) => {
      line.style.setProperty('--color', colors[i]);
      const [name, count] = line.querySelectorAll('input');
      name.setAttribute('aria-label', 'Kategorie ' + (i + 1));
      count.setAttribute('aria-label', 'Anzahl ' + (i + 1));
      const remove = line.querySelector('button');
      remove.setAttribute('aria-label', 'Kategorie ' + (i + 1) + ' entfernen');
      remove.disabled = entries.childElementCount === 1;
    });
  }

  function append(name, count) {
    const line = document.createElement('div');
    line.className = 'columns';
    const category = document.createElement('input');
    category.value = name;
    category.maxLength = 32;
    const field = document.createElement('input');
    field.inputMode = 'numeric';
    field.value = count;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      const neighbor = line.nextElementSibling || line.previousElementSibling;
      line.remove();
      update();
      neighbor.querySelector('input').focus();
    });
    line.append(category, field, remove);
    entries.append(line);
    return category;
  }

  document.getElementById('edit').addEventListener('click', () => {
    const data = getData();
    document.getElementById('replace').hidden = !hasCustom();
    title.value = data.title;
    entries.replaceChildren();
    for (const row of data.rows) append(row.name, row.count);
    update();
    editor.showModal();
    editor.scrollTop = 0;
  });
  document.getElementById('cancel').addEventListener('click', () => editor.close());
  add.addEventListener('click', () => {
    const field = append('', 0);
    update();
    field.focus();
  });
  editor.addEventListener('input', () => { warning.textContent = ''; });
  editor.addEventListener('submit', event => {
    event.preventDefault();
    const rows = [...entries.children].map(line => [...line.querySelectorAll('input')].map(field => field.value));
    let custom;
    try {
      custom = calculate({ title: title.value, rows });
    } catch (problem) {
      warning.textContent = problem.message;
      warning.scrollIntoView({ block: 'nearest' });
      return;
    }
    editor.close();
    apply(custom);
  });
}
