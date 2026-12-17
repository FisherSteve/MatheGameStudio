import { drawNextTurn } from '../../src/ui/turn-picker.js';

// Gleich große Intervalle pro Los, auch wenn die Anzahl kein Teiler von 2^32 ist.
function sample(size) {
  const cutoff = 2 ** 32 - (2 ** 32 % size);
  const x = new Uint32Array(1);
  do crypto.getRandomValues(x); while (x[0] >= cutoff);
  return x[0] % size;
}

export function setupTurns(ui) {
  const active = () => document.documentElement.hasAttribute('data-turn-ready');
  const dialog = ui.numbers;
  const used = new Set();
  const absent = new Set();
  let selected = null;
  let editing = true;
  let lastTap;
  let round = 1;
  let configured = false;
  const seats = () => Array.from({ length: Number(ui.seats.value) }, (_, i) => i + 1);
  const pool = () => seats().filter(n => !absent.has(n) && !used.has(n));
  const present = () => seats().filter(n => !absent.has(n));
  for (let n = 1; n <= 60; n++) ui.seats.add(new Option(String(n), String(n)));
  ui.seats.value = '24';

  function roster() {
    ui.roster.replaceChildren(...seats().map(n => {
      const button = document.createElement('button');
      button.textContent = n;
      button.ariaLabel = 'Nr. ' + n + ' anwesend';
      button.ariaPressed = String(!absent.has(n));
      button.onclick = () => {
        if (absent.has(n)) absent.delete(n);
        else absent.add(n);
        button.ariaPressed = String(!absent.has(n));
        render();
      };
      return button;
    }));
    render();
  }

  function render() {
    const left = pool().length;
    const total = present().length;
    ui.setup.hidden = !editing;
    ui.remaining.textContent = !total ? 'Wähle mindestens eine anwesende Person.'
      : 'Durchgang ' + round + ' · Noch ' + left + ' von ' + total + ' übrig';
    ui.drawn.textContent = selected ? 'Nr. ' + selected : !left && total ? 'Alle waren dran!' : '';
    ui.adjust.hidden = editing || !!selected;
    ui.play.hidden = ui.pass.hidden = !selected;
    ui.draw.hidden = !!selected;
    ui.draw.disabled = !total;
    ui.draw.textContent = !left && total ? 'Neue Runde starten' : 'Zufällig ziehen';
  }

  function draw(pass) {
    if (!present().length) return;
    if (!pool().length && !pass) {
      used.clear();
      round++;
    }
    const numbers = pool();
    selected = numbers.length ? numbers[sample(numbers.length)] : null;
    if (selected) used.add(selected);
    editing = false;
    configured = true;
    render();
    ui.drawTitle.focus();
  }

  function open(automatic) {
    if (active()) {
      if (automatic) drawNextTurn?.();
      return;
    }
    if (dialog.open) return;
    lastTap = null;
    editing = !configured || (!selected && !present().length);
    roster();
    dialog.showModal();
    if (automatic && !editing && !selected && pool().length) draw(false);
  }

  ui.numberPicker.onclick = () => open(false);
  ui.seats.onchange = roster;
  ui.adjust.onclick = () => { editing = true; roster(); ui.seats.focus(); };
  ui.drawTitle.tabIndex = -1;
  ui.draw.onclick = () => draw(false);
  ui.pass.onclick = () => draw(true);
  ui.play.onclick = () => { selected = null; dialog.close(); };
  dialog.addEventListener('click', event => {
    if (!event.detail || !event.target.closest('button')) return;
    if (lastTap && event.timeStamp - lastTap.timeStamp < 430 &&
        Math.hypot(event.clientX - lastTap.clientX, event.clientY - lastTap.clientY) < 24) {
      event.preventDefault();
      event.stopImmediatePropagation();
    } else lastTap = event;
  }, true);
  // Bei Aktivierung einer Studio-Klasse kein offenes Nummernlos darüberlegen.
  new MutationObserver(() => {
    if (active()) {
      dialog.close();
      selected = null;
      used.clear();
      absent.clear();
      configured = false;
      round = 1;
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-turn-ready'] });
  return () => open(true);
}
