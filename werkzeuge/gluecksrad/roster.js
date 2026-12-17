const byId = id => document.getElementById(id);
const pageSize = 30;

export function createRoster(refresh) {
  const dialog = byId('roster');
  const rows = byId('rows');
  let round;
  let privateList;
  let showNames;
  let history;
  let offset;

  function status() {
    byId('roster-info').textContent = history
      ? `${round.history.length} Ziehungen · neueste zuerst`
      : `${round.activeCount} von ${round.tickets.length} aktiv · ${round.pool.length} im Rad`;
  }

  function render() {
    rows.replaceChildren();
    byId('private-note').hidden = !privateList || showNames;
    byId('show-names').hidden = !privateList;
    byId('show-names').textContent = showNames ? 'Kürzel verbergen' : 'Kürzel anzeigen';
    byId('history').textContent = history ? 'Alle Lose' : 'Gezogene Lose';
    byId('history').disabled = !round.history.length;
    byId('restore').hidden = !round.history.length;
    status();
    const list = history ? round.history : round.tickets;
    const end = Math.min(offset + pageSize, list.length);
    byId('pagination').hidden = list.length <= pageSize;
    byId('previous').disabled = !offset;
    byId('forward').disabled = end === list.length;
    byId('range').textContent = `${offset + 1}–${end} / ${list.length}`;
    const seen = new Set(history && offset ? list.slice(list.length - offset) : []);
    for (let index = offset; index < end; index++) {
      const ticket = list[history ? list.length - 1 - index : index];
      const { id, label } = ticket;
      const row = document.createElement('div');
      const name = document.createElement(history ? 'span' : 'label');
      const text = privateList && !showNames ? `Los ${id}` : `${id} · ${label}`;
      if (!history) {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = round.isActive(id);
        input.addEventListener('change', () => {
          round.setActive(id, input.checked);
          status();
        });
        name.append(input);
      }
      name.append(text);
      row.append(name);
      if (round.isTaken(id) && !seen.has(ticket)) {
        const putBack = document.createElement('button');
        putBack.className = 'quiet';
        putBack.textContent = 'Zurücklegen';
        putBack.setAttribute('aria-label', `Los ${id} zurücklegen`);
        putBack.onclick = () => {
          if (round.returnOne(id)) {
            putBack.replaceWith(round.isActive(id) ? 'Im Rad' : 'Abgewählt');
            status();
            byId('done').focus({ preventScroll: true });
          }
        };
        row.append(putBack);
      }
      seen.add(ticket);
      rows.append(row);
    }
    rows.scrollTop = 0;
  }

  byId('show-names').onclick = () => {
    showNames = !showNames;
    render();
  };
  byId('history').onclick = () => {
    offset = 0;
    history = !history;
    render();
  };
  byId('restore').onclick = () => {
    round.reset();
    offset = 0;
    history = false;
    render();
    byId('done').focus();
  };
  byId('previous').onclick = () => { offset -= pageSize; render(); };
  byId('forward').onclick = () => { offset += pageSize; render(); };
  byId('done').onclick = () => dialog.close();

  function clear() {
    rows.replaceChildren();
    byId('roster-info').textContent = '';
    byId('range').textContent = '';
    round = null;
    showNames = false;
    history = false;
    offset = 0;
  }

  dialog.onclose = () => {
    if (dialog.open) return;
    clear();
    refresh();
  };

  return {
    open(current, confidential) {
      clear();
      round = current;
      privateList = confidential;
      render();
      dialog.showModal();
    },
    hide() {
      clear();
      if (dialog.open) dialog.close();
    },
  };
}
