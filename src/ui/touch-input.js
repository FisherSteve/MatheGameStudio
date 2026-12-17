import { openTouchEditor } from './touch-editor.js';

// Delegation erreicht auch neu erzeugte Formulare. Eigene Tastenfelder (z. B.
// Winkelantworten und Jeopardy) sowie reine Ausgabefelder bleiben unberührt.
function editable(target) {
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return false;
  return ['number', 'text', 'search', 'textarea'].includes(target.type) &&
    target.inputMode !== 'none' && !target.readOnly && !target.matches(':disabled') &&
    !target.closest('.studio-editor');
}

function edit(field) {
  const numeric = field.type === 'number';
  const decimal = field.inputMode === 'decimal' || (numeric && (field.step === 'any' || Number(field.step) % 1 > 0));
  const mode = decimal ? 'decimal' : numeric || field.inputMode === 'numeric' ? 'integer'
    : field.type === 'textarea' ? 'multiline' : 'text';
  const label = field.getAttribute('aria-label') || field.labels?.[0]?.innerText.trim() ||
    field.placeholder || 'Eingabe';
  // Das native Dialogfenster gibt den Fokus an das zuvor aktive Element zurück.
  // Auch beim Tippen soll das das bearbeitete Feld sein, ohne Systemtastatur.
  const previous = field.getAttribute('inputmode');
  const restore = () => {
    if (previous === null) field.removeAttribute('inputmode');
    else field.setAttribute('inputmode', previous);
  };
  field.inputMode = 'none';
  field.focus({ preventScroll: true });
  const editor = openTouchEditor({
    label, mode, value: field.value, maxLength: field.maxLength,
    allowNegative: numeric ? !field.min || Number(field.min) < 0 : decimal,
    onApply(value) {
      restore();
      if (!field.isConnected || !editable(field)) return;
      const text = numeric ? value.replace(',', '.') : value;
      if (field.value === text && !field.validity.badInput) return;
      // Auch kontrollierte Felder in Bingo sollen dieselbe Eingabekette wie
      // bei einem Tastendruck durchlaufen. Erst die fertige Eingabe übertragen.
      const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(field, text);
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    },
  });
  // Ein offener Entwurf darf nach einem Seitenwechsel nicht im Cache bleiben.
  const dismiss = () => {
    editor.close();
    editor.remove();
  };
  window.addEventListener('pagehide', dismiss, { once: true });
  editor.addEventListener('close', () => {
    restore();
    window.removeEventListener('pagehide', dismiss);
  }, { once: true });
}

const direct = event => event.pointerType === 'touch' || event.pointerType === 'pen' ||
  event.sourceCapabilities?.firesTouchEvents;

document.addEventListener('pointerdown', event => {
  // Kein automatisches Öffnen der Systemtastatur. Erst ein vollständiger
  // Tipp öffnet den Dialog, eine Scrollgeste kann am Feld beginnen.
  if (direct(event) && editable(event.target)) event.preventDefault();
}, true);

document.addEventListener('click', event => {
  if (!direct(event) || !editable(event.target)) return;
  event.preventDefault();
  edit(event.target);
}, true);

document.addEventListener('keydown', event => {
  if (event.key !== 'F2' || event.repeat || !editable(event.target)) return;
  event.preventDefault();
  edit(event.target);
});
