import './level-map.css';

// Die Lernziele gelten für den ganzen Bereich. Für die Auswahl brauchen wir keine Zielwinkel.
const themes = {
  schulgarten: ['Einstieg', 'Drehungen schätzen'],
  ecke: ['Mittel', 'Am Zwischenziel neu ansetzen'],
  bande: ['Mittel', 'Den Abprall einplanen'],
  doppelbande: ['Schwer', 'Vom Landepunkt neu zielen'],
  dreierbande: ['Sehr schwer', 'Mehrere Abpraller planen'],
  forschung: ['Vertiefung', 'Winkelpaare und Lot untersuchen'],
};

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// Kleine, frei gezeichnete Wegweiser. Kein Motiv stammt von einer konkreten Bahn.
function emblem(id) {
  const badge = node('span', 'map-emblem');
  badge.setAttribute('aria-hidden', 'true');
  const research = id === 'forschung';
  const paths = {
    schulgarten: 'M13 44 48 32',
    ecke: 'M13 44 27 20 48 32',
    bande: 'M13 44 27 15 48 32',
    doppelbande: 'M13 44 22 15 37 47 48 32',
    dreierbande: 'M13 44 19 15 30 47 41 15 48 32',
  };
  const bank = id.endsWith('bande');
  const motif = research ? `
    <path d="M37 33 53 49" stroke-width="12"/><path d="M37 33 53 49" stroke="#fead54" stroke-width="7"/>
    <circle cx="27" cy="24" r="20" fill="#c6a9ff"/><circle cx="27" cy="24" r="15" fill="#c9f5ff"/>
    <path d="M16 31 33 14M17 20l20 9" fill="none" stroke="#654694" stroke-width="3"/>
    <path d="M19 18q3-4 8-4" stroke="white" fill="none" stroke-width="3"/>` : `
    ${bank ? '<path d="M12 14H47" stroke-width="8"/><path d="M12 14H47" stroke="#ffd04d" stroke-width="4"/>' :
      '<path d="M8 32q-6-12 8-16 11 2 7 11Z" fill="#54cfce"/><path d="M11 24l5-3" stroke="#dafcf4"/>'}
    ${id === 'doppelbande' || id === 'dreierbande' ?
      '<path d="M22 49H47" stroke-width="8"/><path d="M22 49H47" stroke="#ffd04d" stroke-width="4"/>' : ''}
    <path d="${paths[id] ?? paths.schulgarten}" stroke-dasharray="3 5" stroke-width="3" fill="none"/>
    ${id === 'ecke' ? '<circle cx="27" cy="20" r="5" fill="#ffd04d"/>' : ''}
    <ellipse cx="48" cy="33" rx="7" ry="3" fill="#153f39"/>
    <path d="M48 33V4" stroke-width="3"/><path d="M48 4q8-1 14 6l-4 2 1 5-11-3Z" fill="#fd6857"/>
    <circle cx="13" cy="43" r="8" fill="#fff"/><path d="M9 46q4 4 8-1" fill="none" stroke="#9ab4c3"/>`;
  badge.innerHTML = `<svg viewBox="0 0 66 60" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="#174939" stroke-width="2.3">
      <path d="M5 36Q-1 10 28 12L49 16Q70 25 61 46Q55 60 22 56Q2 54 5 36" fill="#479457"/>
      <path d="M5 32Q0 8 28 9L49 13Q69 22 61 42Q55 55 22 51Q2 49 5 32" fill="#a5e173"/>
      <path d="m49 43 2-4 2 4 4-2" stroke="#45934c"/>
      ${motif}
    </g>
  </svg>`;
  return badge;
}

function stars(count, max) {
  const score = node('span', 'map-stars', `${count}/${max}`);
  score.append(node('span', 'ui-visually-hidden', ' Sterne'));
  return score;
}

function levelButton(hole, index, state, current, onPick) {
  const button = node('button', 'map-level');
  button.type = 'button';
  button.onclick = onPick;
  button.append(node('span', 'map-number', index + 1));
  const label = node('span', 'map-label', hole.name);
  const line = node('span', 'map-detail');
  if (current) {
    button.setAttribute('aria-current', 'step');
    line.append(node('strong', '', 'Aktuell'));
  }
  if (state.done || state.started) {
    line.append(node('span', '', state.done ? 'Fertig' : 'Begonnen'), stars(state.stars, state.maxStars));
    if (state.done) button.classList.add('map-done');
  }
  if (line.childElementCount) label.append(line);
  else label.append(node('span', 'ui-visually-hidden', ' Offen'));
  button.append(label);
  return button;
}

function heading(group, index, info, goal) {
  const block = node('div', 'map-heading');
  const title = node('h3', '', group.name);
  title.id = 'map-title-' + index;
  block.append(emblem(group.id), title, node('div', 'map-info', info), node('div', 'map-goal', goal));
  return block;
}

export function openLevelMap({ groups, currentId, status, select }) {
  const dialog = document.getElementById('choices');
  const map = document.getElementById('map');
  const bar = dialog.querySelector('.bar');
  const jumps = node('div', 'map-jumps');
  jumps.id = 'map-jumps';
  jumps.hidden = true;
  const toggle = node('button', 'map-toggle', 'Bereiche');
  toggle.type = 'button';
  toggle.setAttribute('aria-controls', jumps.id);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.onclick = () => {
    jumps.hidden = !jumps.hidden;
    toggle.setAttribute('aria-expanded', String(!jumps.hidden));
  };

  map.replaceChildren();
  let done = 0, total = 0, earned = 0, max = 0;
  groups.forEach((group, i) => {
    if (!group.holes.length) return;
    const [difficulty, goal] = themes[group.id] ?? [];
    const shots = group.holes[0].parts?.length;
    const count = shots ? (shots === 1 ? '1 Schlag' : shots + ' Schläge') : 'ohne Abschlag';
    const detail = group.holes[0].route ? 'jeweils über Bande' : count;
    const info = [difficulty, detail].filter(Boolean).join(' · ');
    const section = node('section');
    const levels = node('div', 'map-levels');
    section.setAttribute('aria-labelledby', 'map-title-' + i);
    section.append(heading(group, i, info, goal), levels);
    group.holes.forEach((hole, index) => {
      const state = status(hole);
      total++;
      if (state.done) done++;
      earned += state.stars;
      max += state.maxStars;
      levels.append(levelButton(hole, index, state, currentId === hole.id, () => {
        if (!dialog.open) return;
        dialog.close();
        select(group, hole);
      }));
    });
    const jump = node('button', '', group.name);
    jump.append(node('small', '', info));
    jump.type = 'button';
    jump.onclick = () => {
      toggle.click();
      levels.firstElementChild.focus({ preventScroll: true });
      map.scrollTop = section.offsetTop;
    };
    jumps.append(jump);
    map.append(section);
  });

  const summary = node('div', 'map-summary');
  summary.append(node('span', '', `${done} von ${total} fertig`), stars(earned, max));
  bar.querySelector('.map-summary')?.remove();
  bar.querySelector('.map-toggle')?.remove();
  dialog.querySelector('.map-jumps')?.remove();
  bar.append(summary, toggle);
  map.before(jumps);
  dialog.showModal();
  map.scrollTop = 0;
  const current = map.querySelector('[aria-current]');
  current?.closest('section').scrollIntoView({ block: 'nearest' });
  current?.scrollIntoView({ block: 'nearest' });
}
