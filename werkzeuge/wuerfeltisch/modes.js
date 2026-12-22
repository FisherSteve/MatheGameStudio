import '../../src/ui/turn-picker.js';
import { mount as rechnen } from './rechnen.js';
import { mount as verlauf } from './verlauf.js';
import { mount as muenze } from './muenze.js';
import { mount as automat } from './automat.js';

const activities = { rechnen, verlauf, muenze, automat };

function turnButton() {
  const button = document.createElement('button');
  button.dataset.turnPicker = '';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-label', 'Wer ist dran?');
  button.title = 'Wer ist dran?';
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="9" cy="7" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0M16 7a3 3 0 1 1 5 2c-2 2-2 1-2 4m0 4h.1"/>
  </svg><span>Wer ist dran?</span>`;
  return button;
}

// Der freie Tisch bleibt montiert. Der Versuch hat eine eigene Zählung und
// übernimmt nur auf Wunsch eine Kopie der Würfel, niemals das Wurfprotokoll.
export function setupModes({ getOptions, pause, draw, confirmAction }) {
  const table = document.querySelector('#freeTable');
  const title = document.querySelector('#modeTitle');
  const trigger = document.querySelector('#chooseMode');
  const menu = document.querySelector('#modes');
  const first = menu.querySelector('[data-mode="frei"]');
  let selected = first, activity, root, picker;

  function destroy() {
    activity?.destroy();
    activity = null;
    root?.remove();
    picker?.remove();
    root = picker = null;
  }

  function show(button) {
    destroy();
    selected.removeAttribute('aria-current');
    selected = button;
    selected.setAttribute('aria-current', 'true');
    const name = button.dataset.mode;
    const label = button === first ? 'Würfeltisch' : button.getAttribute('aria-label');
    title.textContent = trigger.querySelector('strong').textContent = label;
    table.hidden = button !== first;
    document.body.classList.toggle('has-activity', table.hidden);
    document.querySelector('#status').textContent = '';
    if (table.hidden) {
      root = document.createElement('section');
      root.className = 'activity';
      root.setAttribute('role', 'main');
      root.setAttribute('aria-labelledby', title.id);
      root.tabIndex = -1;
      table.after(root);
      if (name === 'rechnen') {
        picker = turnButton();
        trigger.after(picker);
      }
      activity = activities[name](root, { ...getOptions(), home: () => change(first) });
      if (!root.contains(document.activeElement)) root.focus({ preventScroll: true });
    } else {
      draw();
      document.querySelector('#roll').focus({ preventScroll: true });
    }
  }

  function change(button) {
    if (button === selected) return;
    if (!activity?.hasProgress()) return show(button);
    confirmAction('Modus wechseln?', 'Der aktuelle Stand in „' + title.textContent +
      '“ geht verloren. Die Würfe am freien Tisch bleiben erhalten.', 'Wechseln', () => show(button));
  }

  trigger.addEventListener('click', () => {
    pause();
    activity?.suspend?.();
    menu.showModal();
    selected.focus();
  });
  menu.addEventListener('click', event => {
    const button = event.target.closest('[data-mode]');
    if (!button) return;
    menu.close();
    change(button);
  });
  document.addEventListener('studio-turn-open', () => activity?.suspend?.());
  return {
    destroy,
    suspend: () => activity?.suspend?.(),
    hasProgress: () => Boolean(activity?.hasProgress()),
  };
}
