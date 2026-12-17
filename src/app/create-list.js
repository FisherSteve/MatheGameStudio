import '../ui/touch-input.js';
import { createClass } from '../core/class-file.js';
import { downloadClass } from '../ui/class-download.js';
import { classFolder } from '../core/studio-class.js';

export function setupListCreator(onChange) {
  const ui = Object.fromEntries([...document.querySelectorAll('[id^="list-"]')].map(node => [node.id.slice(5), node]));
  let context;
  let folderPath = '';
  let busy = false;
  let dirty = false;
  let covered;
  let returnToClasses = false;

  function note(node, text = '') {
    node.textContent = text;
    node.hidden = !text;
  }
  function message(text) {
    note(ui.alert, text);
    if (text && !covered) ui.alert.focus();
  }
  function count() {
    const n = ui.names.value.split('\n').filter(line => line.trim()).length;
    ui.count.textContent = n + (n === 1 ? ' Eintrag' : ' Einträge');
  }
  function change() {
    dirty = !!(ui.title.value || ui.names.value);
    ui.cancel.textContent = 'Abbrechen';
    message('');
    note(ui.status);
    count();
  }
  function showDestination(info) {
    context = info?.connected ? info.context : null;
    ui.connect.hidden = !classFolder || !!context;
    ui.save.hidden = !context;
    ui.preference.hidden = !context || !info.isDefault;
    ui.download.classList.toggle('ui-button--secondary', !!classFolder);
    ui.remember.checked = !ui.preference.hidden && info.remember;
    folderPath = context ? info.folderPath : '';
    ui.path.textContent = ui.panel.open && !ui.body.hidden ? folderPath : '';
    if (context) {
      ui.hint.textContent = info.isDefault ? 'Speicherort der neuen Klasse'
        : 'Speicherort der neuen Klasse. Beim nächsten Start verwendet das Studio wieder den Standardordner „Klassen“.';
    } else {
      ui.hint.textContent = classFolder ? 'Verbinde einen Klassenordner oder lade die Liste als Datei herunter.'
        : 'Du kannst die JSON-Datei in den Spielen und Werkzeugen mit Klassenlisten öffnen.';
    }
    if (info?.problem) message(info.problem);
  }

  function close(saved = false) {
    const reopen = !saved && returnToClasses && !document.hidden;
    returnToClasses = false;
    covered = context = null;
    ui.title.value = ui.names.value = '';
    ui.hint.textContent = ui.path.textContent = folderPath = '';
    change();
    ui.panel.close();
    if (reopen) document.getElementById('class-open').click();
  }
  function cancel() {
    if (busy) return;
    if (!dirty) return close();
    ui.path.textContent = '';
    ui.body.hidden = true;
    ui.confirm.hidden = false;
    ui.resume.hidden = true;
    ui.edit.focus();
  }
  function resume(focus = true) {
    if (covered) {
      ui.title.value = covered.title;
      ui.names.value = covered.names;
      covered = null;
    }
    ui.body.hidden = false;
    ui.path.textContent = folderPath;
    ui.confirm.hidden = ui.resume.hidden = true;
    if (focus) ui.heading.focus();
  }
  function lock(value) {
    busy = value;
    ui.panel.setAttribute('aria-busy', String(value));
    for (const button of ui.body.querySelectorAll('button')) button.disabled = value;
    ui.title.readOnly = ui.names.readOnly = ui.remember.disabled = value;
  }
  async function connect(operation, preference) {
    if (busy) return;
    lock(true);
    message('');
    try {
      const info = await operation();
      if (!ui.panel.open || info.cancelled) return;
      showDestination(info);
      if (info.isDefault && preference !== undefined) ui.remember.checked = preference;
      onChange?.(info);
    } catch (error) {
      showDestination(null);
      message(error.message);
    } finally { lock(false); }
  }
  function open(preference) {
    if (busy || ui.panel.open) return;
    note(ui.feedback);
    resume(false);
    showDestination(null);
    ui.panel.showModal();
    ui.panel.scrollTop = 0;
    if (classFolder) connect(classFolder.list, preference);
  }
  ui.open.onclick = () => open();
  document.getElementById('class-new').onclick = () => {
    const preference = document.getElementById('class-remember').checked;
    document.getElementById('class-panel').close();
    returnToClasses = true;
    open(preference);
  };
  ui.default.onclick = () => connect(classFolder.useDefault);
  ui.choose.onclick = () => connect(classFolder.choose);
  ui.names.oninput = ui.title.oninput = change;
  ui.title.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      ui.names.focus();
    }
  };
  ui.download.onclick = () => {
    try {
      downloadClass(createClass(ui.title.value, ui.names.value));
      dirty = false;
      message('');
      note(ui.status, 'Download gestartet. Prüfe, ob die Datei gespeichert wurde.');
      ui.cancel.textContent = 'Schließen';
    } catch (error) { message(error.message); }
  };
  ui.save.onclick = async () => {
    if (busy || !context || covered) return;
    let data;
    try { data = createClass(ui.title.value, ui.names.value); }
    catch (error) { return message(error.message); }
    lock(true);
    message('');
    try {
      const info = await classFolder.createList(data, ui.remember.checked, context);
      close(true);
      onChange(info);
      note(ui.feedback, 'Liste gespeichert. Die neue Klasse ist aktiv.');
    } catch (error) {
      // Bei einem Wechsel in einem anderen Tab nie ungefragt in den neuen
      // Ordner schreiben. Die Eingaben bleiben bis zur Bestätigung erhalten.
      try {
        const info = await classFolder.list();
        if (ui.panel.open && context !== info.context) showDestination(info);
      } catch { /* Den ursprünglichen Speicherfehler anzeigen. */ }
      message(error.message);
    } finally { lock(false); }
  };
  ui.cancel.onclick = cancel;
  ui.edit.onclick = ui.resume.onclick = () => resume();
  ui.discard.onclick = () => close();
  ui.panel.oncancel = event => {
    event.preventDefault();
    if (!ui.confirm.hidden) resume();
    else cancel();
  };

  document.addEventListener('visibilitychange', () => {
    if (!ui.panel.open || !document.hidden || covered) return;
    covered = { title: ui.title.value, names: ui.names.value };
    ui.title.value = ui.names.value = ui.path.textContent = '';
    ui.body.hidden = ui.confirm.hidden = true;
    ui.resume.hidden = false;
    ui.resume.focus();
  });
  // Die Bildschirmtastatur hat einen eigenen Sichtschutz. Beim bewussten
  // Fortsetzen muss das ursprüngliche Feld vor dem Übernehmen wieder bereit sein.
  document.addEventListener('focusin', event => {
    if (covered && !document.hidden && event.target.matches('.studio-editor__value')) {
      resume(false);
    }
  });
  window.addEventListener('beforeunload', event => {
    if (dirty || (ui.panel.open && document.querySelector('.studio-editor[open]'))) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  window.addEventListener('pagehide', () => {
    returnToClasses = false;
    if (ui.panel.open) close();
    note(ui.feedback);
  });
}
