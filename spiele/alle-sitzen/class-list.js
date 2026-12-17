import { CLASS_FILE_LIMIT, createClass, readClassFile, serializeClass } from '../../src/core/class-file.js';
import { classFolder } from '../../src/core/studio-class.js';
import { openTouchEditor } from '../../src/ui/touch-editor.js';

// Nur die anwesenden Indizes gehen an das Spiel. Die Klassendatei selbst bleibt
// vollständig, auch wenn heute jemand fehlt.
export function setupClassList(ui, report, cancelRound) {
  let data = null;
  let attending = [];
  let dirty = false;
  let revision = 0;
  let manualDialog;
  let shared = null;
  let followStudio = !!classFolder;
  let pending = null;
  const discardText = ui['discard-message'].textContent;

  function update() {
    ui.numbered.hidden = !!data;
    ui.loaded.hidden = !data;
    const source = shared ? 'Studio-Klasse · ' : '';
    ui.active.textContent = data ? source + attending.length + ' von ' + data.names.length + ' spielen mit' : '';
    ui['star-info'].textContent = shared ? 'Bei Erfolg automatisch für Secret Student speichern.'
      : data ? 'Bei Erfolg für Secret Student speichern.' : 'Ohne Liste nur in dieser Runde sichtbar.';
    ui['use-class'].hidden = !classFolder || followStudio || !!data;
    ui.save.hidden = !dirty || !ui.play.hidden;
    ui['save-note'].textContent = dirty ? 'Sichere die neuen Klassensterne vor dem Schließen.' : '';
    ui.saved.hidden = true;
  }

  function replace(next, record = null) {
    revision++;
    shared = record;
    followStudio = !!record;
    data = next;
    dirty = false;
    attending = data ? data.names.map((_, i) => i) : [];
    ui.file.value = '';
    ui.start.disabled = false;
    report('');
    update();
  }

  // Eine andere Klasse darf weder eine Ziehung noch das Ergebnis ihrer
  // Vorgängerin übernehmen. Reine Sternänderungen erhalten die Anwesenheit.
  function sameList(current) {
    return shared && current?.id === shared.id && current.data.names.length === data.names.length &&
      data.names.every((name, i) => name === current.data.names[i]);
  }

  async function refreshFolder(explicit = false) {
    if (!classFolder || !followStudio || (!shared && ui.setup.hidden)) return;
    if (pending) {
      pending.refresh = true;
      return;
    }
    const token = ++revision;
    ui.start.disabled = true;
    try {
      const current = await classFolder.active();
      if (token !== revision || pending) return;
      if (!current && !shared) {
        if (explicit) {
          followStudio = false;
          update();
          report('Wähle zuerst eine Klasse auf der Studio-Startseite.');
        }
        return;
      }
      if (sameList(current)) {
        shared = current;
        return;
      }
      const changed = !!shared;
      if (changed) {
        closeRoster();
        if (ui.setup.hidden) cancelRound();
        ui.star.checked = false;
      }
      replace(current?.data ?? null, current);
      followStudio = true;
      update();
      if (changed) report(current ? 'Die Studio-Klasse wurde gewechselt. Prüfe die Anwesenheit.'
        : 'Keine Studio-Klasse mehr ausgewählt. Du kannst mit Nummern spielen.');
    } catch (error) {
      if (token !== revision || pending) return;
      if (shared) {
        closeRoster();
        if (ui.setup.hidden) cancelRound();
      }
      replace(null);
      report('Studio-Klasse nicht verfügbar. ' + error.message);
    } finally {
      if (token === revision) ui.start.disabled = false;
    }
  }
  ui['use-class'].onclick = () => {
    followStudio = true;
    refreshFolder(true);
  };
  ui.load.onclick = () => ui.file.click();
  ui.file.onchange = async () => {
    const file = ui.file.files[0];
    ui.file.value = '';
    if (!file || data || ui.setup.hidden) return;
    followStudio = false;
    update();
    const token = ++revision;
    ui.start.disabled = true;
    try {
      if (file.size > CLASS_FILE_LIMIT) throw new Error('Die Liste darf höchstens 1 MiB groß sein.');
      const text = await file.text();
      if (revision === token && !ui.setup.hidden) replace(readClassFile(text, file.name));
    } catch (error) {
      if (revision === token) report(error.message);
    } finally {
      if (revision === token) ui.start.disabled = false;
    }
  };

  function editNames(value = '') {
    followStudio = false;
    update();
    revision++;
    ui.start.disabled = false;
    manualDialog = openTouchEditor({
      label: 'Ein Kürzel pro Zeile', value, mode: 'multiline',
      onApply(text) {
        try {
          replace(createClass('Meine Klasse', text));
        } catch (error) {
          editNames(text);
          manualDialog.querySelector('[role="alert"]').textContent = error.message;
        }
      },
    });
  }
  ui.manual.onclick = () => editNames();
  ui.remove.onclick = () => {
    ui['discard-message'].textContent = discardText;
    if (dirty) ui.discard.showModal();
    else replace(null);
  };
  ui.keep.onclick = () => ui.discard.close();
  ui.drop.onclick = () => {
    ui.discard.close();
    if (pending) {
      pending = null;
      folderStatus('');
      cancelRound();
      refreshFolder();
      return;
    }
    replace(null);
  };

  function clearMembers() {
    ui.members.replaceChildren();
    ui['class-title'].textContent = '';
  }
  function closeRoster() {
    if (ui.roster.open) ui.roster.close();
    clearMembers();
  }
  ui.attendance.onclick = () => {
    const selected = new Set(attending);
    ui['class-title'].textContent = shared ? 'Studio-Klasse' : data.title;
    const rows = document.createDocumentFragment();
    data.names.forEach((name, i) => {
      const row = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = selected.has(i);
      row.append(box, (i + 1) + ' · ' + name);
      rows.append(row);
    });
    ui.members.replaceChildren(rows);
    ui.roster.showModal();
    ui.members.scrollTop = 0;
  };
  ui['close-roster'].onclick = () => ui.roster.close();
  ui.roster.onclose = () => { if (!ui.roster.open) clearMembers(); };
  ui['apply-roster'].onclick = () => {
    attending = Array.from(ui.members.querySelectorAll('input'), (box, id) => box.checked ? id : -1)
      .filter(id => id >= 0);
    closeRoster();
    update();
    report(attending.length ? '' : 'Wähle mindestens eine anwesende Person.');
  };

  ui.download.onclick = () => {
    if (!dirty) return;
    const url = URL.createObjectURL(new Blob([serializeClass(data)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = data.title.replace(/[^\p{L}\p{N} _-]/gu, '_') + '.secret-student.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    ui.saved.hidden = false;
    ui['save-note'].textContent = 'Prüfe den Download. Öffne beim nächsten Mal diese neue Datei.';
  };
  ui.saved.onclick = () => {
    dirty = false;
    update();
  };
  window.addEventListener('beforeunload', event => {
    if (!dirty && !pending) return;
    event.preventDefault();
    event.returnValue = '';
  });

  // Bereits vor dem Start prüfen, ob der nächste Stern ins Dateiformat passt.
  function checkAward() {
    if (data && !shared) serializeClass({ ...data, classStars: data.classStars + 1 });
  }

  function folderStatus(message, state = '') {
    ui['folder-status'].textContent = message;
    ui['folder-status'].hidden = !message;
    ui['folder-status'].dataset.state = state;
    ui['folder-recovery'].hidden = state !== 'error';
    ui.back.inert = !!pending;
    ui.again.disabled = ui.change.disabled = !!pending;
  }

  async function saveStar() {
    const job = pending;
    if (!job || job.saving) return;
    job.saving = true;
    folderStatus('Klassenstern wird gespeichert …');
    try {
      // Secret Student kann in der Zwischenzeit selbst gespeichert haben.
      // Nur bei unveränderter Liste darf der neue Stand verwendet werden.
      const record = job.retry ? await classFolder.active() : shared;
      if (pending !== job) return;
      if (!sameList(record)) throw new Error('Die Klasse oder Liste hat sich geändert. Prüfe die Auswahl im Studio.');
      const current = await classFolder.award(record, job.roundId);
      if (pending !== job) return;
      shared = current;
      pending = null;
      folderStatus('Klassenstern gespeichert. Secret Student übernimmt den neuen Stand.', 'saved');
      if (job.refresh || !sameList(current)) refreshFolder();
    } catch (error) {
      if (pending !== job) return;
      job.saving = false;
      job.retry = true;
      folderStatus('Speichern nicht bestätigt. ' + error.message, 'error');
    }
  }
  ui['retry-star'].onclick = saveStar;
  ui['abandon-star'].onclick = () => {
    ui['discard-message'].textContent = 'Prüfe den Sternestand in Secret Student. Ohne Bestätigung könnte der Stern fehlen.';
    ui.discard.showModal();
  };
  function award() {
    if (!data) return;
    if (shared) {
      // Bei einem verlorenen Antwortpaket dieselbe Kennung wiederverwenden.
      revision++;
      pending = { roundId: crypto.randomUUID(), refresh: ui.start.disabled };
      ui.start.disabled = false;
      saveStar();
      return;
    }
    data.classStars++;
    dirty = true;
    update();
  }
  function clear() {
    pending = null;
    folderStatus('');
    closeRoster();
    if (ui.discard.open) ui.discard.close();
    manualDialog?.close();
    manualDialog?.remove();
    manualDialog = null;
    replace(null);
  }
  window.addEventListener('blur', closeRoster);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ui.roster.open) closeRoster();
  });
  if (classFolder) {
    classFolder.subscribe(() => refreshFolder());
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        followStudio = true;
        refreshFolder();
      }
    });
    refreshFolder();
  }
  update();
  return {
    get loaded() { return !!data; },
    get ids() { return [...attending]; },
    name: id => data.names[id],
    begin() {
      folderStatus('');
      if (!shared) followStudio = false;
    },
    checkAward, award, clear, update,
  };
}
