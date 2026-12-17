import { assertPresetSize, MAX_PRESET_BYTES, PRESET_FORMAT } from '../src/presets/schema.js';
import { listStoredPresets, readStoredPreset } from '../src/presets/storage.js';
import { cardParameterFields, createCardSet, serializeSetFile } from '../spiele/mathematik-bingo/codes.js';
import { EZ_PRESETS, GAME_MODES, visibleModeEntries, visiblePresets } from '../spiele/mathematik-bingo/content.js';
import { GEOMETRY_SHAPES, GEOMETRY_SOLIDS, makeCardSeed, normalizeParams } from '../spiele/mathematik-bingo/math.js';
import { exportBingoPdf } from '../spiele/mathematik-bingo/pdf.js';
import { bingoAdapter, loadBingoPreset } from '../spiele/mathematik-bingo/preset-adapter.js';
import { createBingoPages, element } from './bingo-print.js';

const fieldLabels = {
  n: 'Seitenzahl n', grid: 'Bingo-Raster', cards: 'Anzahl Karten', smartLevel: 'Zahlenraum', smartFamily: 'Strategiefamilie',
  scaleMode: 'Erweiterung', k1: 'Faktor k1', k2: 'Faktor k2', k3: 'Faktor k3', fractionTaskType: 'Aufgabentyp',
  fractionShape: 'Bruchform', fractionMixedNumbers: 'Gemischte Zahlen',
  termTopic: 'Termaufgaben', termDifficulty: 'Schwierigkeit', termVariables: 'Variablen', termCoeffMax: 'Ausgangskoeffizienten bis',
  termNegatives: 'Negative Koeffizienten', termConstants: 'Zahlterme / Konstanten', termPowers: 'Potenzen einbauen',
  eqType: 'Gleichungstyp', eqDifficulty: 'Schwierigkeit', eqMin: 'Lösung min.', eqMax: 'Lösung max.', eqAllowNegative: 'Negative Lösungen',
  eqAllowNegativeNumbers: 'Negative Ausgangskoeffizienten und Summanden', eqCoeffMax: 'Koeffizient bis',
  eqConstantMax: 'Additive Ausgangszahlen bis', eqBrackets: 'Klammern im gemischten Typ', eqVariable: 'Variable',
  vertexRange: 'Bereich b/c/x', vertexCoeffMax: 'a bis', vertexAllowNegativeA: 'Negative a-Werte', vertexTaskType: 'Aufgabentyp',
  powerRootMaxBase: 'Basis bis', powerRootType: 'Aufgabentyp', percentMaxBase: 'Grundwerte / Startpreise bis', percentMaxRate: 'Prozent bis',
  percentType: 'Aufgabentyp', linearFunctionSlopeMax: 'Steigung bis', linearFunctionXMin: 'x min.', linearFunctionXMax: 'x max.',
  linearFunctionBMax: 'b bis', linearFunctionNegativeSlopes: 'Negative Steigungen', linearFunctionNegativeIntercepts: 'Negative b-Werte',
  linearFunctionTaskType: 'Aufgabentyp', geometryTaskType: 'Aufgabentyp', geometryLabelMode: 'Figurenbeschriftung',
  geometryAnswerMode: 'Kartenantwort', geometryShapeMask: 'Figuren', geometrySolidTaskType: 'Aufgabentyp',
  geometrySolidLabelMode: 'Körperbeschriftung', geometrySolidAnswerMode: 'Kartenantwort', geometrySolidMask: 'Körper',
  pythagorasMaxSide: 'Seite bis', pythagorasTaskType: 'Aufgabentyp', pythagorasLabels: 'Buchstaben',
};

const optionLabels = {
  smartLevel: ['Bis 100', 'Bis 1000'],
  smartFamily: ['Strategien gemischt', 'Summanden geschickt zusammenfassen', 'Hilfsaufgabe Addition', 'Hilfsaufgabe Subtraktion',
    'Subtraktionsschritte bündeln', 'Kommutativgesetz', 'Assoziativgesetz', 'Klammern zuerst', 'Rechengesetze und Klammern gemischt'],
  scaleMode: ['Nur k1', 'Zufällig k1/k2/k3', 'Produkt k1·k2·k3'],
  fractionTaskType: ['Kürzen', 'Erweitern', 'Kürzen und erweitern'],
  fractionShape: ['Beliebig', 'Zähler < Nenner', 'Zähler > Nenner'],
  termTopic: ['Gemischt', 'Gleichartige Terme', 'Zahlen und Variablen', 'Potenzen', 'Ausmultiplizieren', 'Ausklammern', 'Klammerprodukte', 'Binomische Formeln'],
  termVariables: ['Nur x', 'a, b', 'x, y', 'Zufällige Buchstaben'],
  eqType: ['Gemischt', 'x + a = b', 'ax = b', 'ax + b = c', 'ax + b = cx + d', 'Klammern', 'Negative Zahlen'],
  vertexTaskType: ['Scheitelpunkt', 'Graph → Scheitelpunktform', 'Scheitelpunktform → Graph', 'Graph → Nullstellen'],
  powerRootType: ['Quadrate und Wurzeln', 'Nur Quadrate', 'Nur Wurzeln'],
  percentType: ['Gemischt', 'Prozentwert', 'Grundwert', 'Prozentsatz', 'Rabatt', 'Erhöhung'],
  linearFunctionTaskType: ['y gesucht', 'x gesucht', 'Nullstelle', 'Graph → Formel', 'Formel → Graph'],
  geometryTaskType: ['Fläche und Umfang', 'Nur Fläche', 'Nur Umfang', 'Formel → Figur'],
  geometrySolidTaskType: ['Gemischt', 'Volumen', 'Oberfläche', 'Mantelfläche', 'Grundfläche'],
  geometryLabelMode: ['Buchstaben und Zahlen', 'Nur Buchstaben', 'Nur Zahlen'],
  geometrySolidLabelMode: ['Buchstaben und Zahlen', 'Nur Buchstaben', 'Nur Zahlen'],
  geometryAnswerMode: ['Rechnung und Ergebnis', 'Nur Ergebnis'],
  geometrySolidAnswerMode: ['Rechnung und Ergebnis', 'Nur Ergebnis'],
  pythagorasTaskType: ['Hypotenuse und Kathete', 'Nur Hypotenuse', 'Nur Kathete'],
  pythagorasLabels: ['a, b, c', 'x, y, z', 'Gemischt'],
};

function labeled(control, label) {
  const wrapper = element('label');
  wrapper.htmlFor = control.id;
  const text = element('span', label);
  if (control.type === 'checkbox') {
    wrapper.className = 'material-check';
    wrapper.append(control, text);
  } else wrapper.append(text, control);
  return wrapper;
}

function inputField(id, type, value) {
  const input = element('input');
  input.id = `material-bingo-${id}`;
  input.type = type;
  input.value = value;
  if (type !== 'checkbox') input.className = 'ui-field';
  return input;
}

function selector(id, items) {
  const select = element('select', '', 'ui-field');
  select.id = `material-bingo-${id}`;
  select.replaceChildren(...items.map(([value, name]) => new Option(name, value)));
  return select;
}

function wrappedChoice(select, label) {
  const wrapper = element('div', '', 'material-bingo-selection');
  const fieldLabel = element('label', label);
  fieldLabel.htmlFor = select.id;
  const choice = element('span', '', 'material-bingo-choice');
  const value = element('span', '', 'ui-field material-bingo-choice-value');
  value.setAttribute('aria-hidden', 'true');
  choice.append(value, select);
  wrapper.append(fieldLabel, choice);
  return {
    wrapper,
    update() { value.textContent = select.selectedOptions[0]?.label ?? ''; },
  };
}

function button(id, name) {
  const node = element('button', name, 'ui-button ui-button--secondary');
  node.id = `material-bingo-${id}`;
  node.type = 'button';
  return node;
}

function maskField(key, value) {
  const available = key === 'geometryShapeMask' ? GEOMETRY_SHAPES : GEOMETRY_SOLIDS;
  const fieldset = element('fieldset', '', 'material-bingo-mask');
  fieldset.append(element('legend', fieldLabels[key]));
  const choices = available.map(({ label }, index) => {
    const input = inputField(`${key}-${index}`, 'checkbox', '');
    input.checked = Boolean(value & (1 << index));
    fieldset.append(labeled(input, label));
    return input;
  });
  return { view: fieldset, read: () => {
    const mask = choices.reduce((result, choice, index) => choice.checked ? result | (1 << index) : result, 0);
    if (!mask) throw new Error(`Wähle mindestens ${key === 'geometryShapeMask' ? 'eine Figur' : 'einen Körper'} aus.`);
    return mask;
  } };
}

function parameterField(field, value) {
  const { key } = field;
  if (key === 'geometryShapeMask' || key === 'geometrySolidMask') return maskField(key, value);
  if (field.options) {
    const select = selector(key, field.options.map((option, index) => [option, optionLabels[key]?.[index] ?? option]));
    select.value = value;
    return { view: labeled(select, fieldLabels[key]), read: () => select.value };
  }
  if (field.bool) {
    const check = inputField(key, 'checkbox', '');
    check.checked = value;
    return { view: labeled(check, fieldLabels[key]), read: () => check.checked };
  }
  const input = inputField(key, 'number', value);
  input.min = field.min;
  input.max = field.max;
  input.step = 1;
  return { view: labeled(input, fieldLabels[key]), read: () => {
    const number = input.valueAsNumber;
    if (!Number.isSafeInteger(number) || number < field.min || number > field.max) {
      throw new Error(`${fieldLabels[key]}: Gib eine ganze Zahl von ${field.min} bis ${field.max} ein.`);
    }
    return number;
  } };
}

function materialInput(text) {
  assertPresetSize(text);
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Füge einen Bingo-Spielcode ein oder wähle eine Bingo-Satzdatei.');
  const value = /^[{["]/.test(trimmed) ? JSON.parse(trimmed) : trimmed;
  const preset = value?.format === PRESET_FORMAT ? bingoAdapter.validate(value) : bingoAdapter.importLegacy(value);
  if (!preset) throw new Error('Diese Eingabe enthält keinen unterstützten Bingo-Spielcode und keine Bingo-Satzdatei.');
  return { set: loadBingoPreset(preset), label: preset.title };
}

function saveSet(set) {
  const { rules, threshold } = set.recommendedRules;
  const text = serializeSetFile({
    cardSet: set, rules, threshold, activeCardIds: set.importedActiveCardIds ?? set.cards.map(card => card.id),
  });
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
  const link = element('a');
  link.href = url;
  link.download = `mathe-bingo_${set.comparisonCode}.bingo.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function mountBingoMaterial(root, invalidate) {
  const standard = visiblePresets();
  let local = [];
  try { local = listStoredPresets().items.filter(item => item.gameId === bingoAdapter.gameId); }
  catch { /* Standardvorlagen sind auch ohne Browser-Speicher verfügbar. */ }

  const base = element('div', '', 'material-bingo-selects');
  const mode = selector('mode', visibleModeEntries().map(([key, config]) => [key, config.label]));
  const preset = selector('preset', []);
  const modeChoice = wrappedChoice(mode, 'Bingo-Thema');
  const presetChoice = wrappedChoice(preset, 'Bingo-Vorlage');
  base.append(modeChoice.wrapper, presetChoice.wrapper);

  const details = element('details', '', 'material-bingo-settings');
  const fields = element('div', '', 'material-bingo-fields');
  const seed = inputField('seed', 'text', '');
  seed.maxLength = 128;
  seed.spellcheck = false;
  const seedHelp = element('p', 'Der Spielcode auf dem Deckblatt enthält den Kartenseed und die Einstellungen. Mit der Satzdatei kannst du zusätzlich Regeln und aktive Karten weitergeben.', 'material-bingo-seed-help');
  seedHelp.id = 'material-bingo-seed-help';
  seed.setAttribute('aria-describedby', seedHelp.id);
  const seedButton = button('random-seed', 'Neuen Kartenseed erzeugen');
  const seedGroup = element('div', '', 'material-bingo-seed');
  seedGroup.append(labeled(seed, 'Kartenseed'), seedButton, seedHelp);
  details.append(element('summary', 'Freie Einstellungen'), seedGroup, fields);

  const importBox = element('details', '', 'material-bingo-settings');
  const code = element('textarea', '', 'ui-field');
  code.id = 'material-bingo-code';
  code.rows = 3;
  code.spellcheck = false;
  const file = inputField('file', 'file', '');
  file.accept = '.json,application/json';
  const load = button('load', 'Bingo-Satz übernehmen');
  const importError = element('p', '', 'material-bingo-error');
  importError.setAttribute('role', 'alert');
  importBox.append(element('summary', 'Spielcode oder Satzdatei laden'), labeled(code, 'Spielcode oder Bingo-JSON'), load,
    labeled(file, 'Bingo-Satzdatei auswählen'), importError);

  const active = inputField('active', 'checkbox', '');
  const activeLabel = labeled(active, 'Nur aktive Karten im Browser drucken');
  activeLabel.hidden = true;
  const status = element('p', '', 'material-bingo-status');
  status.setAttribute('role', 'status');
  root.append(base, status, details, importBox, activeLabel);

  let readers = [];
  let loaded = null;
  let revision = 0;

  function showFields(parameters, cardSeed) {
    const defaults = normalizeParams(parameters ?? {});
    readers = cardParameterFields(mode.value).map(field => ({ key: field.key, ...parameterField(field, defaults[field.key]) }));
    fields.replaceChildren(...readers.map(reader => reader.view));
    seed.value = cardSeed;
  }

  function fillPresets(chosen = '') {
    const common = standard.filter(item => item.mode === mode.value).map(({ id, label }) => new Option(label, id));
    const own = local.filter(item => item.content.mode === mode.value)
      .map(({ id, title }) => new Option(`${title} · lokal`, `local:${id}`));
    preset.replaceChildren(new Option('Freie Einstellungen', ''), ...common, ...own);
    preset.value = chosen;
    presetChoice.update();
  }

  function revise() {
    revision++;
    loaded = null;
    preset.value = '';
    presetChoice.update();
    activeLabel.hidden = true;
    status.textContent = '';
    invalidate();
  }

  function showSet(set, label, chosen = '') {
    const shape = `${set.params.grid}×${set.params.grid} · ${set.cards.length} Karten`;
    const defaultTitle = `${GAME_MODES[set.mode].label} · ${shape}`;
    const title = label && label !== defaultTitle ? label : '';
    loaded = { set, title, label: title || defaultTitle };
    if (![...mode.options].some(option => option.value === set.mode)) mode.add(new Option(GAME_MODES[set.mode].label, set.mode));
    mode.value = set.mode;
    modeChoice.update();
    fillPresets(chosen);
    showFields(set.params, set.cardSeed);
    const available = set.importedActiveCardIds?.length ?? set.cards.length;
    activeLabel.hidden = available === set.cards.length;
    active.checked = !activeLabel.hidden;
    const codeText = set.paperCode ? `Spielcode ${set.paperCode}` : 'Freier Satz';
    const summary = title && chosen.startsWith('local:') ? `${title} · ${shape}` : loaded.label;
    status.textContent = `${summary} · ${codeText} · Abgleich ${set.comparisonCode}${active.checked ? ` · ${available} aktive Karten` : ''}`;
    if (!chosen) status.append(element('strong', `Kartenseed ${set.cardSeed}`, 'material-bingo-used-seed'));
  }

  function chooseStandard(id) {
    const config = EZ_PRESETS.find(item => item.id === id);
    showSet(createCardSet(config), config.label, id);
  }

  function clearDraft() {
    revise();
    showFields({}, makeCardSeed());
    details.open = true;
  }

  mode.addEventListener('change', () => {
    revision++;
    modeChoice.update();
    fillPresets();
    const choice = standard.find(item => item.mode === mode.value);
    if (choice) chooseStandard(choice.id);
    else clearDraft();
    invalidate();
  });
  preset.addEventListener('change', () => {
    revision++;
    try {
      if (!preset.value) clearDraft();
      else if (preset.value.startsWith('local:')) {
        const selected = preset.value;
        const localPreset = readStoredPreset(bingoAdapter.gameId, selected.slice('local:'.length), bingoAdapter.validate);
        showSet(loadBingoPreset(localPreset), localPreset.title, selected);
      } else chooseStandard(preset.value);
      importError.textContent = '';
    } catch (problem) {
      revise();
      status.textContent = problem.message;
    }
    invalidate();
  });
  fields.addEventListener('input', revise);
  seed.addEventListener('input', revise);
  seedButton.addEventListener('click', () => { seed.value = makeCardSeed(); revise(); });
  active.addEventListener('change', () => { revision++; invalidate(); });
  function importText(text) {
    try {
      const { set, label } = materialInput(text);
      showSet(set, label);
      importError.textContent = '';
      invalidate();
    } catch (problem) {
      importError.textContent = problem instanceof SyntaxError ? 'Die Satzdatei enthält ungültiges JSON.' : problem.message;
    }
  }
  code.addEventListener('input', () => { revision++; importError.textContent = ''; });
  load.addEventListener('click', () => { revision++; importText(code.value); });
  file.addEventListener('change', async () => {
    const [picked] = file.files;
    if (!picked) return;
    const pending = ++revision;
    file.value = '';
    try {
      if (picked.size > MAX_PRESET_BYTES) throw new Error('Die Satzdatei ist zu groß. Höchstens 1 MiB JSON kann übernommen werden.');
      const text = await picked.text();
      if (file.isConnected && pending === revision) importText(text);
    } catch (problem) {
      if (file.isConnected && pending === revision) importError.textContent = problem.message;
    }
  });

  chooseStandard('mul-07');
  return {
    create(options) {
      revision++;
      if (!loaded) {
        const params = Object.fromEntries(readers.map(({ key, read }) => [key, read()]));
        seed.value = seed.value.trim() || makeCardSeed();
        const set = createCardSet({ mode: mode.value, params, cardSeed: seed.value });
        showSet(set);
      }
      const { set, title, label } = loaded;
      const activeIds = active.checked ? new Set(set.importedActiveCardIds) : null;
      const cards = activeIds ? set.cards.filter(card => activeIds.has(card.id)) : set.cards;
      if (!cards.length) throw new Error('Für den Druck ist mindestens eine aktive Karte nötig.');
      return {
        ...createBingoPages(set, cards, title, options),
        actions: [
          { label: 'Bingo-PDF mit Original-Layout', run: () => exportBingoPdf({ activeCardSet: set, cards: set.cards, activeSetLabel: label }) },
          { label: 'Satzdatei speichern', run: () => saveSet(set) },
        ],
      };
    },
  };
}
