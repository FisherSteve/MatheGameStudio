import '../ui/wall-clock.js';
import { classFolder } from '../core/studio-class.js';
import { setupListCreator } from './create-list.js';

if (classFolder) {
  const ui = Object.fromEntries([...document.querySelectorAll('[id^="class-"]')].map(node => [node.id.slice(6), node]));
  let busy = false;
  let generation = 0;
  let last;

  function label(info) {
    document.getElementById('list-feedback').hidden = true;
    ui.label.textContent = info.problem ? 'Klassenordner prüfen' : info.selected ? 'Klasse aktiv · Wechseln'
      : info.connected ? 'Klasse wählen' : 'Klassenordner verbinden';
    ui.open.classList.toggle('has-class', !!info.selected);
  }

  function alertUser(text) {
    ui.alert.hidden = !text;
    ui.alert.textContent = text;
  }

  function render(info, refreshOnly) {
    const previousPick = ui.pick.value;
    const keepDraft = refreshOnly && last?.connected && info.connected && last.context === info.context;
    const hasDraft = keepDraft && previousPick !== (last.activeId ?? '') &&
      info.classes.some(item => item.id === previousPick);
    const keepRemember = keepDraft && last.remember !== ui.remember.checked;
    last = info;
    label(info);
    alertUser([info.problem, ...info.warnings].filter(Boolean).join(' '));
    ui.intro.hidden = info.connected;
    ui.connected.hidden = !info.connected;
    ui.default.hidden = info.connected && info.isDefault;
    ui.default.textContent = info.connected ? 'Zurück zum Standardordner' : 'Ordner „Klassen“ verwenden';
    ui.forget.hidden = !info.configured;
    ui.choose.textContent = info.configured ? 'Ordner wechseln' : 'Ordner auswählen';
    ui.path.textContent = info.folderPath;
    ui.location.textContent = !info.folderPath ? '' : info.isDefault ? 'Standardordner' : 'Ordner für diese Sitzung';
    const guidance = [];
    if (info.connected && !info.isDefault) guidance.push('Beim nächsten Start verwendet das Studio wieder „Klassen“ neben „Programm“.');
    if (info.connected && !info.classes.length) guidance.push('Noch keine verwendbare Klasse gefunden.');
    ui.summary.textContent = guidance.join(' ');
    ui.end.hidden = !info.selected;
    ui.preference.hidden = !info.isDefault;
    if (!keepRemember) ui.remember.checked = info.isDefault && info.remember;
    ui.pick.replaceChildren(new Option('Klasse auswählen …', ''));
    for (const { id, title } of info.classes) ui.pick.add(new Option(title, id));
    ui.pick.value = hasDraft ? previousPick : info.activeId ?? '';
    ui.pick.disabled = !info.classes.length;
    ui.use.disabled = !ui.pick.value;
  }

  function confirmation(show) {
    ui.confirm.hidden = !show;
    ui.controls.hidden = show;
    ui.connected.hidden = show || !last?.connected;
    ui.intro.hidden = show || !!last?.connected;
  }

  function clearPrivate() {
    generation++;
    ui.pick.replaceChildren();
    ui.location.textContent = ui.path.textContent = ui.summary.textContent = '';
    alertUser('');
    last = null;
    confirmation(false);
    ui.intro.hidden = true;
    ui.controls.hidden = true;
  }

  async function run(operation, close = false) {
    if (busy) return;
    busy = true;
    const token = ++generation;
    ui.panel.setAttribute('aria-busy', 'true');
    const lock = [...ui.panel.querySelectorAll('button[type="button"]')];
    for (const button of lock) button.disabled = true;
    try {
      const info = await operation();
      if (info.cancelled) return;
      if (close && ui.panel.open) ui.panel.close();
      if (token === generation && ui.panel.open) {
        render(info, operation === classFolder.list);
        confirmation(false);
      } else label(info);
    } catch (error) {
      if (token === generation && ui.panel.open) {
        alertUser(error.message);
        ui.controls.hidden = false;
      }
    } finally {
      busy = false;
      ui.panel.removeAttribute('aria-busy');
      for (const button of lock) button.disabled = false;
      ui.use.disabled = !ui.pick.value;
    }
  }

  async function refresh() {
    if (busy) return;
    if (ui.panel.open) return run(classFolder.list);
    const token = generation;
    try {
      const info = await classFolder.status();
      if (token === generation) label(info);
    } catch { ui.label.textContent = 'Windows-Studio prüfen'; }
  }
  ui.open.hidden = false;
  ui.open.onclick = () => {
    if (busy) return;
    clearPrivate();
    ui.panel.showModal();
    ui.summary.textContent = 'Klassen werden geprüft …';
    run(classFolder.list);
  };
  // Das close-Ereignis kann erst nach dem Öffnen von „Liste erstellen“ eintreffen.
  ui.panel.addEventListener('beforetoggle', event => {
    if (event.newState === 'closed') clearPrivate();
  });
  ui.panel.onclose = () => { if (!ui.panel.open) clearPrivate(); };
  ui.pick.onchange = () => { ui.use.disabled = busy || !ui.pick.value; };
  // Bei einem leeren Ordner gibt es noch keine Klasse zum Bestätigen.
  // Die Wahl gilt auch für die erste in Secret Student erstellte Klasse.
  ui.remember.onchange = () => {
    if (busy || !last?.connected || !last.isDefault || last.selected || ui.pick.value) return;
    const keep = ui.remember.checked;
    run(async () => {
      try { return await classFolder.remember(keep); }
      catch (error) {
        if (last) ui.remember.checked = last.remember;
        throw error;
      }
    });
  };
  ui.create.querySelector('a').onclick = event => { if (busy) event.preventDefault(); };
  ui.choose.onclick = () => run(classFolder.choose);
  ui.default.onclick = () => run(classFolder.useDefault);
  ui.refresh.onclick = () => run(classFolder.list);
  ui.use.onclick = () => run(() => classFolder.select(ui.pick.value, ui.remember.checked), true);
  ui.end.onclick = () => run(() => classFolder.select(null, ui.remember.checked), true);
  ui.forget.onclick = () => { confirmation(true); ui.cancel.focus(); };
  ui.cancel.onclick = () => { confirmation(false); ui.forget.focus(); };
  ui['confirm-forget'].onclick = () => run(classFolder.forget);
  function hide() {
    if (ui.panel.open) ui.panel.close();
    clearPrivate();
  }
  window.addEventListener('pagehide', hide);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
  classFolder.subscribe(refresh);
  setupListCreator(label);
  refresh();
} else setupListCreator();
