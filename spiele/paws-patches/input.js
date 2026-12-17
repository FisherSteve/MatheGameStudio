import { autoMarks, isFixed } from './state.js';

const doubleTapMs = 300;

// Zwischen zwei gemeldeten Positionen kann die Linie sehr kurz durch
// ein Feld laufen. Alle Gitterlinien schneiden den Weg in Teilstrecken.
// Jede Strecke gehört mit ihrem Mittelpunkt eindeutig zu einem Feld.
function trace(n, from, to, visit) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const cuts = [0, 1];
  for (let i = 0; i <= n; i++) {
    const tx = (i - from.x) / dx, ty = (i - from.y) / dy;
    if (tx > 0 && tx < 1) cuts.push(tx);
    if (ty > 0 && ty < 1) cuts.push(ty);
  }
  cuts.sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    if (cuts[i] - cuts[i - 1] < 1e-10) continue; // Ecke ohne Durchgang
    const t = (cuts[i] + cuts[i - 1]) / 2;
    const c = Math.floor(from.x + t * dx), r = Math.floor(from.y + t * dy);
    if (r >= 0 && r < n && c >= 0 && c < n) visit(r * n + c);
  }
}

export function bindBoard(element, { state, getTool, getAuto, canPlace, onChange, isLocked }) {
  const n = state.board.length;
  const buttons = [...element.children];
  const view = element.ownerDocument.defaultView;
  const controller = new AbortController();
  const on = (type, handler, target = element) => {
    target.addEventListener(type, handler, { signal: controller.signal });
  };
  const index = event => buttons.indexOf(event.target.closest('button:enabled'));
  const visible = (marks = state.committed) => getAuto() ? autoMarks(state.board, marks) : marks;
  // Ein automatisches Kreuz ist nur in der Anzeige vorhanden. Es darf
  // weder eine Geste beginnen noch als eigene Notiz gespeichert werden.
  const protectedCell = (i, shown) => isFixed(shown[i]) || shown[i] !== state.committed[i];
  let stroke = null;
  let pending = null;
  let current = buttons.findIndex(button => !button.disabled);
  buttons.forEach((button, i) => { button.tabIndex = i === current ? 0 : -1; });

  function focus(i, preventScroll = false) {
    if (!buttons[i] || buttons[i].disabled) return;
    buttons[current].tabIndex = -1;
    current = i;
    buttons[i].tabIndex = 0;
    buttons[i].focus({ preventScroll });
  }

  // Ein sichtbares schwarzes Kreuz ist immer eine fertige Notiz. Ein neuer
  // Einzeltipp darf erst nach Ablauf der Doppeltippfrist ein Kreuz eintragen.
  function finishSingle(commit = true) {
    if (!pending) return;
    const { cell, initial, value, timer } = pending;
    pending = null;
    clearTimeout(timer);
    const preview = state.discardPreview();
    if (commit && !isLocked() && initial === state.committed && value != null && state.apply([cell], value)) {
      onChange(false);
    } else if (preview) onChange(true);
  }

  function secondTap(i, tool, event) {
    if (!pending) return false;
    // Beim Löschen kann bereits in der Vorschau ein automatisches Kreuz
    // erscheinen. Dann die Notiz entfernen und den zweiten Tipp ignorieren.
    const nowAutomatic = pending.value === 0 && visible(state.marks)[pending.cell] === 1;
    const same = !nowAutomatic && pending.cell === i && pending.initial === state.committed && pending.tool === tool &&
      pending.source === (event.pointerType || 'keyboard') && event.timeStamp - pending.time <= doubleTapMs &&
      (!event.pointerType ||
        Math.hypot(event.clientX - pending.x, event.clientY - pending.y) <= (event.pointerType === 'touch' ? 24 : 10));
    finishSingle(!same);
    return same;
  }

  function tap(i, tool, event, double, shown = visible()) {
    if (protectedCell(i, shown)) return;
    const mark = state.committed[i];
    if (tool === 'mark') {
      if (state.apply([i], mark === 1 ? 0 : 1)) onChange(false);
    } else if (double) {
      if (canPlace(i) && state.apply([i], 2)) onChange(false);
    } else {
      const value = mark === 1 ? 0 : tool === 'cycle' ? 1 : null;
      pending = {
        cell: i, initial: state.committed, value, tool, time: event.timeStamp,
        source: event.pointerType || 'keyboard', x: event.clientX, y: event.clientY,
        timer: setTimeout(finishSingle, doubleTapMs),
      };
      // Das Löschen sofort zeigen. Bei einem echten Doppeltipp bleibt die
      // ursprüngliche Notiz bis zur Prüfung erhalten, ohne Extra-Zug im Verlauf.
      if (value === 0 && state.apply([i], 0, true)) onChange(true);
    }
  }

  function stop() {
    if (!stroke) return;
    const { id, dragging } = stroke;
    stroke = null;
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    if (dragging && state.discardPreview()) onChange(true);
  }

  on('pointerdown', event => {
    const i = index(event);
    if (stroke || !buttons[i] || event.button !== 0 || !event.isPrimary || isLocked()) return;
    event.preventDefault();
    const tool = getTool();
    const double = secondTap(i, tool, event);
    focus(i, true);
    element.setPointerCapture(event.pointerId);
    const shown = visible();
    const rect = element.getBoundingClientRect();
    const point = e => ({
      x: (e.clientX - rect.left) * n / rect.width,
      y: (e.clientY - rect.top) * n / rect.height,
    });
    stroke = {
      id: event.pointerId, start: i, tool, double, initial: state.committed, shown,
      x: event.clientX, y: event.clientY, threshold: event.pointerType === 'touch' ? 8 : 5,
      point, previous: point(event), dragging: false, cells: new Set(),
      value: shown[i] === 0 ? 1 : 0,
    };
  });

  function move(event) {
    const s = stroke;
    if (!s || event.pointerId !== s.id) return;
    if (isLocked() || s.initial !== state.committed) return stop();
    const before = s.cells.size;
    function visit(i) {
      if (buttons[i].disabled) return;
      // Nur freie Felder und eigene schwarze Kreuze in den Strich übernehmen.
      if (s.initial[i] === s.shown[i] && s.initial[i] === 1 - s.value) s.cells.add(i);
    }
    for (const sample of [...(event.getCoalescedEvents?.() ?? []), event]) {
      if (!s.dragging && Math.hypot(sample.clientX - s.x, sample.clientY - s.y) < s.threshold) continue;
      s.dragging = true;
      if (protectedCell(s.start, s.shown)) continue;
      visit(s.start);
      const current = s.point(sample);
      trace(n, s.previous, current, visit);
      s.previous = current;
    }
    if (s.cells.size !== before && event.type === 'pointermove') {
      state.apply(s.cells, s.value, true);
      onChange(true);
    }
  }

  on('pointermove', move);
  on('pointerup', event => {
    move(event);
    if (event.pointerId !== stroke?.id) return;
    const s = stroke;
    if (!s.dragging) tap(s.start, s.tool, event, s.double, s.shown);
    else if (s.cells.size && state.apply(s.cells, s.value)) onChange(false, true);
    stop();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    on(type, event => { if (event.pointerId === stroke?.id) stop(); });
  }
  // Beim Werkzeugwechsel, einem Dialog oder Verlassen des Bretts darf
  // kein halber Doppeltipp bis zur nächsten Eingabe bestehen bleiben.
  for (const type of ['pagehide', 'blur', 'resize']) on(type, () => { finishSingle(); stop(); }, view);
  on('pointerdown', event => { if (!element.contains(event.target)) finishSingle(); }, view);
  on('focusout', () => finishSingle());
  for (const type of ['dragstart', 'contextmenu']) on(type, event => event.preventDefault());

  // Enter, Leertaste und Hilfstechniken lösen einen Klick ohne Zeiger aus.
  // Den weiteren Klick nach pointerup nicht ein zweites Mal auswerten.
  on('click', event => {
    const i = index(event);
    if (event.detail === 0 && buttons[i] && !stroke && !isLocked()) {
      const tool = getTool();
      const double = secondTap(i, tool, event);
      focus(i);
      tap(i, tool, event, double);
    }
  });
  on('keydown', event => {
    const i = index(event);
    if (!buttons[i] || event.altKey || event.metaKey || isLocked()) return;
    if (event.key !== 'Enter' && event.key !== ' ') finishSingle();
    stop();
    const col = i % n;
    const next = {
      ArrowLeft: col ? i - 1 : i,
      ArrowRight: col < n - 1 ? i + 1 : i,
      ArrowUp: i - n, ArrowDown: i + n,
      Home: event.ctrlKey ? 0 : i - col,
      End: event.ctrlKey ? n * n - 1 : i - col + n - 1,
    };
    if (Object.hasOwn(next, event.key)) {
      event.preventDefault();
      focus(next[event.key]);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      if (state.apply([i], 0)) onChange(false);
    } else if (event.key === 'Enter' && event.repeat) event.preventDefault();
  });
  return () => {
    finishSingle(false);
    stop();
    controller.abort();
  };
}
