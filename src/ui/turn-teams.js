import { shuffle } from '../core/choice-order.js';

export function createTeamEditor(container, { onSave, onCancel, onNames }) {
  container.innerHTML = `
    <p>Markiere Fehlende als „Abwesend“. Schalte die Projektion aus, bevor du Kürzel zeigst.</p>
    <div class="line">
      <button type="button" class="team-names">Kürzel anzeigen</button>
      <button type="button" class="team-distribute">Zufällig verteilen</button>
    </div>
    <div class="team-summary"></div>
    <div class="team-list" role="group" aria-label="Team je Person"></div>
    <p class="team-note" role="status"></p>
    <footer>
      <button type="button" class="team-cancel">Abbrechen</button>
      <button type="button" class="team-save primary">Einteilung übernehmen</button>
    </footer>`;
  const namesButton = container.querySelector('.team-names');
  const distribute = container.querySelector('.team-distribute');
  const summary = container.querySelector('.team-summary');
  const list = container.querySelector('.team-list');
  const note = container.querySelector('.team-note');
  const cancel = container.querySelector('.team-cancel');
  const save = container.querySelector('.team-save');
  let rows = [];
  let counters = [];
  let busy = false;

  function count() {
    const sizes = counters.map(() => 0);
    let open = 0;
    let present = 0;
    for (const { select } of rows) {
      if (select.value === '') open++;
      else if (select.value !== '0') {
        sizes[Number(select.value) - 1]++;
        present++;
      }
    }
    counters.forEach((counter, i) => { counter.textContent = sizes[i]; });
    distribute.disabled = busy || !(open + present);
    save.disabled = busy || !!open || !present;
    if (open) note.textContent = 'Noch ' + open + ' offen. Wähle ein Team oder „Abwesend“.';
    else if (!present) note.textContent = 'Ordne mindestens eine Person einem Team zu.';
    else if (sizes.includes(0)) note.textContent = 'In leeren Teams ist keine Ziehung möglich.';
    else note.textContent = present + ' zugeteilt · ' + (rows.length - present) + ' abwesend';
  }

  function setBusy(value) {
    busy = value;
    namesButton.disabled = cancel.disabled = busy;
    for (const { select } of rows) select.disabled = busy;
    if (!container.hidden) count();
  }

  function mask() {
    rows.forEach(({ label }, i) => { label.textContent = 'Nr. ' + (i + 1); });
    namesButton.textContent = 'Kürzel anzeigen';
    namesButton.removeAttribute('aria-pressed');
  }

  function setNames(names) {
    if (container.hidden || names.length !== rows.length) return;
    rows.forEach(({ label }, i) => { label.textContent = (i + 1) + ' · ' + names[i]; });
    namesButton.textContent = 'Kürzel verbergen';
    namesButton.setAttribute('aria-pressed', 'true');
  }

  function clear() {
    container.hidden = true;
    mask();
    list.replaceChildren();
    summary.replaceChildren();
    note.textContent = '';
    rows = [];
    counters = [];
  }

  function open(teamNames, groups) {
    clear();
    const template = document.createElement('select');
    template.append(new Option('Team wählen', ''), new Option('Abwesend', '0'));
    counters = teamNames.map((name, i) => {
      // Die Position unterscheidet auch gleich benannte Teams.
      const title = (i + 1) + ' · ' + name;
      template.append(new Option(title, String(i + 1)));
      const chip = document.createElement('div');
      const text = document.createElement('span');
      text.textContent = title;
      const counter = document.createElement('strong');
      chip.append(text, counter);
      summary.append(chip);
      return counter;
    });
    rows = groups.map(group => {
      const row = document.createElement('label');
      const label = document.createElement('span');
      const select = template.cloneNode(true);
      select.value = group ?? '';
      row.append(label, select);
      list.append(row);
      return { label, select };
    });
    mask();
    container.hidden = false;
    list.scrollTop = 0;
    setBusy(busy);
  }

  list.onchange = count;
  namesButton.onclick = () => namesButton.hasAttribute('aria-pressed') ? mask() : onNames();
  distribute.onclick = () => {
    // Zufällige Teamreihenfolge, damit auch die zusätzlichen Plätze fair verteilt sind.
    const teams = shuffle(counters.map((_, i) => i + 1));
    const present = shuffle(rows.filter(({ select }) => select.value !== '0'));
    present.forEach(({ select }, i) => { select.value = teams[i % teams.length]; });
    count();
  };
  cancel.onclick = () => onCancel();
  save.onclick = () => onSave(rows.map(({ select }) => Number(select.value)));

  return { open, setNames, mask, clear, setBusy };
}
