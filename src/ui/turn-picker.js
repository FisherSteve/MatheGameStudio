import { classFolder } from '../core/studio-class.js';
import './turn-picker.css';
import styles from './turn-dialog.css?inline';
import { createTeamEditor } from './turn-teams.js';
import teamStyles from './turn-teams.css?inline';

export let drawNextTurn;
export const setTurnTeams = classFolder ? installPicker(classFolder) : undefined;

function installPicker(folder) {
  // Der Dialog liegt auch über einer laufenden Vollbildpräsentation. Die
  // Spielstile und Tastenkürzel dürfen seine Bedienung nicht beeinflussen.
  const host = document.createElement('div');
  host.setAttribute('data-turn-host', '');
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles + '\n' + teamStyles;
  root.innerHTML = `
    <dialog aria-labelledby="heading">
      <header>
        <h2 id="heading" tabindex="-1">Wer ist dran?</h2>
        <button id="close" aria-label="Schließen" title="Schließen" autofocus>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14m0-14L5 19" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>
        </button>
      </header>
      <p id="warning" role="alert"></p>
      <section id="main">
        <p id="team" hidden></p>
        <p id="meta"></p>
        <progress id="progress" aria-label="Bereits gezogen"></progress>
        <div id="card">
          <strong id="result" role="status"></strong>
          <p id="hint"></p>
          <button id="reveal">Kürzel zeigen</button>
        </div>
        <div class="actions">
          <button class="primary" id="draw">Zufällig ziehen</button>
          <button class="primary" id="play">Spielen</button>
          <button class="primary" id="skip" hidden>Ohne Ziehung spielen</button>
          <button id="pass">Weitergeben</button>
          <button class="primary" id="new">Neue Runde</button>
          <button id="roster">Anwesenheit prüfen</button>
        </div>
        <label id="code-setting">
          <input type="checkbox" id="show-code" checked autocomplete="off" aria-labelledby="code-title" aria-describedby="code-help">
          <span id="code-title">Kürzel anzeigen</span>
          <small id="code-help">Bei neuen Ziehungen</small>
        </label>
      </section>
      <section id="attendance" hidden>
        <p>Nur für die Lehrkraft. Blende vor dem Anzeigen der Kürzel die Projektion aus.</p>
        <div class="line"><strong id="count"></strong><button id="names">Kürzel anzeigen</button></div>
        <div id="list" role="group" aria-label="Anwesende"></div>
        <footer><button id="cancel">Abbrechen</button><button class="primary" id="apply">Übernehmen</button></footer>
      </section>
      <section id="team-editor" hidden></section>
    </dialog>`;
  root.prepend(style);
  document.body.append(host);
  const dialog = root.querySelector('dialog');
  const ui = Object.fromEntries([...root.querySelectorAll('[id]')].map(node => [node.id, node]));
  const setup = document.querySelector('[data-turn-teams]');
  const automatic = document.getElementById('turn-auto');
  // Dieselbe Wahl bleibt auch mitten in einer Aufgabe erreichbar.
  const setupCode = document.getElementById('turn-reveal');
  const showCode = ui['show-code'];
  showCode.addEventListener('change', () => {
    if (setupCode) {
      setupCode.checked = showCode.checked;
      if (turnKey) remember();
    }
    if (!showCode.checked) mask();
  });
  const editor = setup && createTeamEditor(ui['team-editor'], {
    onSave: groups => run('assign', { groups }),
    onCancel: cancelEdit,
    onNames: () => run('names'),
  });
  let team;
  let teamNames;
  let fromMenu = false;
  let state;
  let busy = false;
  let pendingRefresh = false;
  let revision = 0;
  let privacy = 0;
  let lastTap;
  let turnKey;
  let boardReady = false;
  let step;
  let prompted;
  let playedThrough = -1;
  let reviewTeams = false;

  // Im Tab nur die beiden Schalter und den Spielzug merken. Ein Neuladen
  // nach „Spielen“ darf für dieselbe Karte kein zweites Los verbrauchen.
  function remember() {
    try {
      sessionStorage.setItem(turnKey, JSON.stringify({
        auto: automatic.checked, reveal: setupCode.checked, prompted, playedThrough,
      }));
    } catch { /* Auch bei gesperrtem Speicher bis zum Seitenwechsel spielbar. */ }
  }
  function loadOptions(storageKey) {
    turnKey = storageKey + ':turn-options';
    try {
      const saved = JSON.parse(sessionStorage.getItem(turnKey));
      automatic.checked = saved?.auto === true;
      setupCode.checked = saved?.reveal !== false;
      if (Number.isInteger(saved?.prompted)) prompted = saved.prompted;
      if (Number.isInteger(saved?.playedThrough)) playedThrough = saved.playedThrough;
    } catch { /* Vorgaben aus dem Menü beibehalten. */ }
    automatic.addEventListener('change', remember);
    setupCode.addEventListener('change', remember);
  }
  function startTurn() {
    if (!boardReady || !automatic.checked || !state || document.hidden ||
        prompted === step || step <= playedThrough || busy || dialog.open) return;
    prompted = step;
    remember();
    openPicker(state.assigned && !reviewTeams ? 'auto' : 'roster');
    if (reviewTeams) ui.warning.textContent = 'Klasse oder Ziehung geändert. Prüfe die Einteilung vor dem nächsten Zug.';
  }
  function confirmTurn() {
    if (team) {
      playedThrough = Math.max(playedThrough, step);
      remember();
    }
    close();
  }

  function request(command, options) {
    return folder.turn(command, state?.token, { ...options, team });
  }
  function clearList() {
    editor?.clear();
    ui.list.replaceChildren();
    ui.attendance.hidden = true;
    ui.names.textContent = 'Kürzel anzeigen';
  }
  function mask() {
    privacy++;
    editor?.mask();
    if (state?.current) ui.result.textContent = 'Nr. ' + state.current;
    ui.reveal.textContent = 'Kürzel zeigen';
    ui.reveal.removeAttribute('aria-pressed');
    for (const span of ui.list.querySelectorAll('span')) span.textContent = 'Nr. ' + span.previousElementSibling.value;
    ui.names.textContent = 'Kürzel anzeigen';
    ui.names.removeAttribute('aria-pressed');
  }
  function render(focus = false) {
    clearList();
    ui.heading.textContent = 'Wer ist dran?';
    ui.main.hidden = !state;
    ui.result.textContent = '';
    if (!state) return;
    const { round, available, remaining, current, teamAvailable, teamRemaining } = state;
    const unassigned = team && !state.assigned;
    const noCandidate = team && automatic.checked && !unassigned && !current &&
      (!teamAvailable || (remaining && !teamRemaining));
    const finished = !unassigned && !current && remaining === 0 && !noCandidate;
    ui.team.hidden = !team;
    if (team) {
      const name = teamNames[team.index - 1];
      const prefix = teamNames.indexOf(name) === teamNames.lastIndexOf(name) ? '' : team.index + ' · ';
      ui.team.textContent = prefix + name + ' ist dran';
      ui.roster.textContent = 'Teams einteilen';
      ui.roster.classList.toggle('primary', unassigned);
    }
    ui.meta.textContent = 'Durchgang ' + round + (team ? ' · In der Klasse noch ' : ' · Noch ') + remaining + ' von ' + available + ' übrig';
    ui.progress.max = available;
    ui.progress.value = available - remaining;
    ui.draw.hidden = !!current || finished || !!unassigned || teamRemaining === 0;
    ui.play.hidden = ui.pass.hidden = ui.reveal.hidden = !current;
    ui.skip.hidden = !noCandidate;
    ui.roster.hidden = !!current;
    ui.new.hidden = !finished;
    mask();
    if (unassigned) {
      ui.result.textContent = 'Wer spielt in welchem Team?';
      ui.hint.textContent = 'Teile die Klasse zuerst in ' + team.count + ' Teams ein. Teamzahl und Namen änderst du im Jeopardy-Menü.';
    } else if (current) {
      ui.hint.textContent = 'Mit „Spielen“ geht es zur Aufgabe. Wer weitergibt, setzt für diesen Durchgang aus.';
    } else if (team && !finished) {
      ui.result.textContent = !teamAvailable ? 'Team ist leer' : !teamRemaining
        ? 'Alle im Team waren dran!' : teamRemaining + ' von ' + teamAvailable + ' übrig';
      ui.hint.textContent = !teamAvailable ? 'Teile dem Team jemanden zu oder spiele ohne Ziehung weiter.'
        : !teamRemaining ? 'Dieses Team spielt den Zug ohne Los. Die anderen Teams können wie gewohnt ziehen.'
        : 'Nur das aktive Team kommt ins Los. Jede Person ist pro Durchgang einmal dran.';
    } else {
      ui.result.textContent = finished ? 'Alle waren dran!' : available + (available === 1 ? ' Person' : ' Personen');
      ui.hint.textContent = finished
        ? 'Mit „Neue Runde“ kommen alle Anwesenden wieder ins Los.'
        : 'Alle kommen einmal dran. Der Durchgang läuft beim Spielwechsel weiter.';
    }
    // Ein zweites Enter darf weder ein Kürzel verraten noch direkt weiterziehen.
    if (focus) ui.heading.focus();
  }
  function count() {
    const n = ui.list.querySelectorAll('input:checked').length;
    ui.count.textContent = n + ' von ' + state.total + ' anwesend';
    ui.apply.disabled = !n;
    ui.warning.textContent = n ? '' : 'Wähle mindestens eine anwesende Person.';
  }
  function showRoster(attending) {
    ui.main.hidden = true;
    ui.heading.textContent = 'Anwesenheit';
    const present = new Set(attending);
    const rows = document.createDocumentFragment();
    for (let n = 1; n <= state.total; n++) {
      const row = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = present.has(n);
      box.value = n;
      const label = document.createElement('span');
      label.textContent = 'Nr. ' + n;
      row.append(box, label);
      rows.append(row);
    }
    ui.list.replaceChildren(rows);
    ui.attendance.hidden = false;
    ui.list.scrollTop = 0;
    count();
    ui.heading.focus();
  }
  function cancelEdit() {
    if (fromMenu || (automatic?.checked && (reviewTeams || !state.assigned))) return close();
    mask();
    render(true);
    ui.warning.textContent = '';
  }
  function close() {
    if (!dialog.open) return;
    revision++;
    lastTap = undefined;
    mask();
    clearList();
    ui.result.textContent = '';
    ui.warning.textContent = '';
    ui.main.hidden = true;
    dialog.close();
    document.dispatchEvent(new Event('studio-turn-close'));
  }
  function update(next) {
    state = next;
    document.documentElement.toggleAttribute('data-turn-ready', !!state);
    if (!state) close();
  }
  async function refresh() {
    if (setup && !team) return;
    if (busy) { pendingRefresh = true; return; }
    const check = ++revision;
    try {
      const next = await request('state');
      if (check !== revision) return;
      const changed = state?.token !== next?.token;
      // Auch bei einem Klassenwechsel während der Rückmeldung muss die
      // Lehrkraft die neue Einteilung prüfen, bevor ein Kürzel erscheint.
      if (state && changed && automatic?.checked) reviewTeams = true;
      update(next);
      if (!dialog.open) return startTurn();
      if (changed || (ui.main.hidden && ui.attendance.hidden && ui['team-editor'].hidden)) {
        if (fromMenu || !ui['team-editor'].hidden) {
          // Bei einem parallelen Zug nie einen Entwurf für den alten Stand
          // übernehmen. Die neu geladene Liste zeigt wieder nur Nummern.
          mask();
          clearList();
          if (changed) {
            await run('roster');
            if (!ui['team-editor'].hidden) {
              ui.warning.textContent = 'Klasse oder Ziehung geändert. Der Entwurf wurde verworfen. Prüfe die aktuelle Einteilung.';
            }
          }
          return;
        }
        render(true);
        ui.warning.textContent = changed ? 'Klasse oder Ziehung geändert. Prüfe den neuen Stand.' : '';
      }
    } catch (error) {
      if (check !== revision) return;
      if (dialog.open) {
        mask();
        clearList();
        ui.main.hidden = true;
        ui.warning.textContent = error.message;
      } else update(null);
    }
  }

  async function run(command, options) {
    if (busy || !dialog.open) return;
    busy = true;
    let drawn = false;
    if (command === 'assign') editor.setBusy(true);
    const check = ++revision;
    const visible = privacy;
    ui.warning.textContent = '';
    dialog.setAttribute('aria-busy', 'true');
    try {
      let reply = await request(command, options);
      if (check !== revision) { pendingRefresh = true; return; }
      if (!reply) return update(null);
      if (command === 'assign') reviewTeams = false;
      if (command === 'assign' && !fromMenu && automatic.checked && step > playedThrough) {
        update(reply);
        command = 'auto';
        reply = await request(command);
        if (check !== revision) { pendingRefresh = true; return; }
        if (!reply) return update(null);
      }
      const { name, names, attending: present, groups, ...next } = reply;
      update(next);
      if (command === 'play') return confirmTurn();
      if (command === 'assign' && fromMenu) {
        prompted = undefined;
        remember();
        return close();
      }
      if (command === 'roster' && team) {
        ui.main.hidden = true;
        ui.heading.textContent = 'Teams einteilen';
        editor.open(teamNames, groups);
        ui.heading.focus();
        return;
      }
      if (command === 'roster') return showRoster(present);
      if (command === 'names' || command === 'reveal') {
        if (visible !== privacy || document.hidden) return;
        if (name) {
          displayCode(name);
        } else if (team) {
          editor.setNames(names);
        } else {
          ui.list.querySelectorAll('span').forEach((span, i) => { span.textContent = (i + 1) + ' · ' + names[i]; });
          ui.names.textContent = 'Kürzel verbergen';
          ui.names.setAttribute('aria-pressed', 'true');
        }
        return;
      }
      // Die Vorgabe gilt nur für das aktuelle Einzellos. Eine Aktualisierung
      // nach Tabwechsel oder Schließen deckt nie selbst ein Kürzel auf.
      if (showCode.checked && next.current && ['auto', 'draw', 'pass'].includes(command) &&
          visible === privacy && !document.hidden) {
        drawn = true;
        const single = await request('reveal');
        if (check !== revision) { pendingRefresh = true; return; }
        if (!single) return update(null);
        const mayShow = showCode.checked && visible === privacy && !document.hidden;
        render(true);
        if (mayShow) displayCode(single.name);
      } else render(true);
    } catch (error) {
      if (check !== revision) return;
      // Das Los wurde schon gezogen. Scheitert nur das Aufdecken, müssen
      // Zähler, Nummer und „Spielen“ trotzdem den bestätigten Stand zeigen.
      if (drawn) render(true);
      else mask();
      ui.warning.textContent = error.message;
      pendingRefresh = true;
    } finally {
      busy = false;
      editor?.setBusy(false);
      dialog.removeAttribute('aria-busy');
      if (pendingRefresh) {
        pendingRefresh = false;
        refresh();
      }
    }
  }

  function displayCode(name) {
    ui.result.textContent = name;
    ui.reveal.textContent = 'Kürzel verbergen';
    ui.reveal.setAttribute('aria-pressed', 'true');
  }
  function openPicker(command, menu = false) {
    fromMenu = menu;
    if (setupCode) showCode.checked = setupCode.checked;
    document.dispatchEvent(new Event('studio-turn-open'));
    ui.heading.textContent = command === 'roster' ? 'Teams einteilen' : 'Wer ist dran?';
    ui.main.hidden = true;
    ui.warning.textContent = '';
    dialog.classList.toggle('dark', document.documentElement.matches('.dark, [data-theme="dark"]'));
    dialog.showModal();
    run(command);
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest?.('[data-turn-picker], [data-turn-teams]');
    if (!trigger || !state || busy || dialog.open) return;
    event.preventDefault();
    const menu = trigger === setup;
    openPicker(menu ? 'roster' : 'state', menu);
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (busy || (ui.attendance.hidden && ui['team-editor'].hidden)) close();
    else cancelEdit();
  });
  for (const type of ['keydown', 'keypress', 'keyup']) {
    dialog.addEventListener(type, event => {
      event.stopPropagation();
      if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
    });
  }
  ui.list.onchange = count;
  dialog.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.id || button.className;
    // Wenn auf dem Board am selben Ort eine andere Aktion nachrückt,
    // bleibt die zweite Berührung desselben Doppeltipps folgenlos.
    if (event.detail > 0) {
      if (lastTap && event.timeStamp - lastTap.timeStamp < 430 &&
          Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 24 &&
          (action !== lastTap.action || ['draw', 'pass', 'new', 'team-distribute'].includes(action))) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return;
      }
      lastTap = { action, timeStamp: event.timeStamp, x: event.clientX, y: event.clientY };
    }
  }, true);
  dialog.onclick = event => {
    event.stopPropagation();
    if (event.target.closest('#team-editor')) return;
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.id;
    if (action === 'close') return close();
    if (busy || button.hidden || button.disabled) return;
    if (action === 'skip') return confirmTurn();
    if (action === 'cancel') return cancelEdit();
    if (action === 'apply') {
      return run('attendance', { attending: Array.from(ui.list.querySelectorAll('input:checked'), box => Number(box.value)) });
    }
    if (action === 'reveal' || action === 'names') {
      return button.hasAttribute('aria-pressed') ? mask() : run(action);
    }
    run(action);
  };
  window.addEventListener('blur', mask);
  window.addEventListener('pagehide', close);
  document.addEventListener('visibilitychange', () => { if (document.hidden) mask(); });
  folder.subscribe(() => { mask(); refresh(); }, true);
  if (!setup) {
    // Eine laufende Ziehung wieder öffnen, am Rundenende die Lehrkraft entscheiden lassen.
    drawNextTurn = () => {
      if (!state || busy || dialog.open || document.hidden) return;
      openPicker(state.current || !state.remaining ? 'state' : 'draw');
    };
    refresh();
    return;
  }
  return (names, index, finished, { storageKey, number, ready, restart, undo }) => {
    if (!turnKey) loadOptions(storageKey);
    boardReady = ready && !finished;
    step = number;
    if (restart || undo || (team && names.length !== team.count)) {
      // Eine korrigierte Wertung kann in einen schon bestätigten Zug
      // zurückführen. Ein nur geöffnetes Los bleibt beim Studio abrufbar.
      playedThrough = undo ? Math.max(playedThrough, step) : -1;
      prompted = undefined;
      remember();
    }
    document.querySelector('[data-turn-picker]').hidden = finished;
    const changed = index !== team?.index || names.length !== team?.count;
    teamNames = names.slice();
    if (!changed) return startTurn();
    close();
    team = { count: names.length, index };
    refresh();
  };
}
