import './number-pad.css';

// Das normale Textfeld bleibt die einzige Quelle für Wert, Auswahl und Prüfung.
export function createNumberPad(field, { decimal = false, allowNegative = false, selectInitial = false } = {}) {
  const pad = document.createElement('div');
  pad.className = 'studio-pad';
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'Ziffernblock');
  if (selectInitial) field.select();

  function edit(key) {
    let start = field.selectionStart;
    let end = field.selectionEnd;
    let insert = key;
    if (key === 'clear') {
      start = 0;
      end = field.value.length;
      insert = '';
    } else if (key === 'back') {
      if (start === end) start = Math.max(0, start - 1);
      insert = '';
    } else if (key === 'sign') {
      start = 0;
      end = Number(field.value.startsWith('-'));
      insert = end ? '' : '-';
    } else if (key === ',') {
      const rest = field.value.slice(0, start) + field.value.slice(end);
      if (/[.,]/.test(rest)) return;
      if (start === 0 || field.value.slice(0, start) === '-') insert = '0,';
    }
    if (field.maxLength >= 0 && field.value.length - (end - start) + insert.length > field.maxLength) return;
    field.setRangeText(insert, start, end, 'end');
    if (key === 'sign') field.setSelectionRange(field.value.length, field.value.length);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function add(text, key = text, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    if (label) {
      button.setAttribute('aria-label', label);
      button.title = label;
    }
    if (/^\d$/.test(key)) button.dataset.digit = key;
    button.addEventListener('click', event => {
      edit(key);
      if (event.detail) field.focus({ preventScroll: true });
    });
    pad.append(button);
  }
  for (const digit of '123456789') add(digit);
  add('C', 'clear', 'Eingabe leeren');
  add('0');
  add('⌫', 'back', 'Letzte Ziffer löschen');
  if (allowNegative) add('±', 'sign', 'Vorzeichen wechseln');
  if (decimal) add(',', ',', 'Komma');
  return pad;
}
