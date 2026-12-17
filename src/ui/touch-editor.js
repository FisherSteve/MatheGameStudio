import { createNumberPad } from './number-pad.js';
import './touch-editor.css';

const letters = ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnmß,.-'];
const symbols = ['1234567890=', '[]{}():;",&', '+-*/\\_@#.!?'];
const moreSymbols = ['¹²³⁴⁵⁶⁷⁸⁹⁰°', '<>|^~`\'%€$§', '×÷−±√π≈≠≤≥∞'];

function button(text, activate) {
  const key = document.createElement('button');
  key.type = 'button';
  key.textContent = text;
  key.addEventListener('click', activate);
  return key;
}

function textPad(field, multiline) {
  const pad = document.createElement('div');
  pad.className = 'studio-editor__letters';
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Bildschirmtastatur');
  let signs = false;
  let shift = false;

  function key(text, action, label, activate) {
    const control = button(text, () => {
      activate();
      // Nach dem Einfügen die neue Cursorposition auch bei langen Listen zeigen.
      field.focus();
    });
    // Physische Tastatur direkt im Feld, Tab führt ohne Umweg zu den Aktionen.
    control.tabIndex = -1;
    control.dataset.key = action;
    if (label) control.setAttribute('aria-label', label);
    return control;
  }

  function insert(text, start = field.selectionStart, end = field.selectionEnd) {
    if (field.maxLength >= 0 && field.value.length - (end - start) + text.length > field.maxLength) return;
    field.setRangeText(text, start, end, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Ein Zeichen außerhalb der BMP belegt zwei UTF-16-Positionen.
  function previous() {
    const i = field.selectionStart;
    return Math.max(0, i - (field.value.codePointAt(i - 2) > 0xffff ? 2 : 1));
  }

  function move(right) {
    const { selectionStart: start, selectionEnd: end } = field;
    const next = end + (field.value.codePointAt(end) > 0xffff ? 2 : 1);
    const pos = start !== end ? (right ? end : start) : (right ? next : previous());
    field.setSelectionRange(pos, pos);
  }

  const rows = letters.map(line => {
    const row = document.createElement('div');
    pad.append(row);
    return [...line].map(char => {
      const control = key(char, char, '', () => {
        insert(control.textContent);
        if (shift && !signs) {
          shift = false;
          update();
        }
      });
      row.append(control);
      return control;
    });
  });
  const layers = key('123', 'layer', '', () => {
    signs = !signs;
    shift = false;
    update();
  });
  const upper = key('⇧', 'shift', '', () => {
    shift = !shift;
    update();
  });
  function update() {
    const layout = signs ? (shift ? moreSymbols : symbols) : letters;
    rows.forEach((row, i) => row.forEach((control, j) => {
      const char = layout[i][j];
      control.textContent = !signs && shift ? (char === 'ß' ? 'ẞ' : char.toUpperCase()) : char;
      control.dataset.key = control.textContent;
    }));
    layers.textContent = signs ? 'ABC' : '123';
    upper.textContent = signs ? (shift ? '123' : '≤π') : '⇧';
    upper.setAttribute('aria-label', signs ? 'Weitere Zeichen' : 'Großschreibung');
    upper.setAttribute('aria-pressed', String(shift));
  }

  const tools = document.createElement('div');
  tools.className = 'studio-editor__tools';
  tools.append(
    layers, upper,
    key('←', 'left', 'Cursor nach links', () => move(false)),
    key('→', 'right', 'Cursor nach rechts', () => move(true)),
    key('⌫', 'delete', 'Zeichen löschen', () => {
      const { selectionStart: start, selectionEnd: end } = field;
      insert('', start === end ? previous() : start, end);
    }),
    key('Leerzeichen', 'space', '', () => insert(' ')),
  );
  if (multiline) tools.append(key('↵', 'newline', 'Neue Zeile', () => insert('\n')));
  tools.append(key('Leeren', 'clear', '', () => insert('', 0, field.value.length)));
  pad.append(tools);
  update();
  return pad;
}

export function openTouchEditor({ label, value, mode, maxLength, allowNegative, onApply }) {
  const existing = document.querySelector('dialog.studio-editor[open]');
  if (existing) return existing;
  const numeric = mode === 'integer' || mode === 'decimal';
  const multiline = mode === 'multiline';
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-editor';
  dialog.dataset.mode = mode;
  const title = document.createElement('h2');
  title.id = 'studio-editor-title';
  title.textContent = label || (numeric ? 'Zahl eingeben' : 'Text eingeben');
  dialog.setAttribute('aria-labelledby', title.id);
  const field = document.createElement(multiline ? 'textarea' : 'input');
  field.className = 'studio-editor__value';
  field.setAttribute('aria-labelledby', title.id);
  field.autocomplete = 'off';
  field.spellcheck = false;
  field.inputMode = 'none';
  field.autofocus = true;
  if (maxLength > 0) field.maxLength = maxLength;
  field.value = value;
  const warning = document.createElement('div');
  warning.className = 'studio-editor__warning';
  warning.setAttribute('role', 'alert');
  field.addEventListener('input', () => { warning.textContent = ''; });
  const pad = numeric
    ? createNumberPad(field, { decimal: mode === 'decimal', allowNegative, selectInitial: true })
    : textPad(field, multiline);

  function finish(apply) {
    if (!dialog.open) return;
    const text = numeric ? field.value.trim() : field.value;
    if (apply && numeric && text) {
      const digits = allowNegative && text.startsWith('-') ? text.slice(1) : text;
      const pattern = mode === 'integer' ? /^\d+$/ : /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
      if (!pattern.test(digits)) {
        warning.textContent = mode === 'integer' ? 'Gib eine ganze Zahl ein.' : 'Prüfe die Dezimalzahl.';
        field.focus();
        return;
      }
    }
    dialog.close();
    dialog.remove();
    field.value = '';
    if (apply) onApply(text);
  }

  const actions = document.createElement('div');
  actions.className = 'studio-editor__actions';
  actions.append(button('Abbrechen', () => finish(false)), button('Übernehmen', () => finish(true)));
  dialog.append(title, field, warning, pad, actions);

  // Ein Entwurf (z. B. eine Klassenliste) soll nach dem Tabwechsel nicht auf
  // dem Beamer erscheinen. Die Eingabe bleibt außerhalb des Dokuments erhalten.
  function coverDraft() {
    if (!document.hidden || !dialog.open || !field.isConnected) return;
    const resume = button('Weiter bearbeiten', () => {
      dialog.classList.remove('studio-editor--covered');
      dialog.append(title, field, warning, pad, actions);
      resume.remove();
      dialog.setAttribute('aria-labelledby', title.id);
      field.focus();
    });
    dialog.classList.add('studio-editor--covered');
    dialog.removeAttribute('aria-labelledby');
    dialog.replaceChildren(resume);
    resume.focus();
  }
  document.addEventListener('visibilitychange', coverDraft);
  dialog.addEventListener('close', () => document.removeEventListener('visibilitychange', coverDraft), { once: true });
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Enter' && event.target === field && !event.isComposing &&
        (!multiline || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      finish(true);
    }
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    finish(false);
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  field.select();
  return dialog;
}
