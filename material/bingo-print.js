import { geometryFigureModel, graphAxisModel, graphInstruction, graphLayout } from '../spiele/mathematik-bingo/figures.js';
import { paperStartCode } from '../spiele/mathematik-bingo/codes.js';
import { describeBingoSettings } from '../spiele/mathematik-bingo/paper-settings.js';
import { buildDrawQueue, getSolutionLabel } from '../spiele/mathematik-bingo/game.js';
import { splitMixedFraction } from '../spiele/mathematik-bingo/math.js';
import { createPage } from './print.js';

const svgNamespace = 'http://www.w3.org/2000/svg';

export function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function svgElement(tag, attributes = {}, text = '') {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.textContent = text;
  return node;
}

function svgText(x, y, value, size, anchor = 'middle') {
  return svgElement('text', { x, y, 'font-size': size, 'text-anchor': anchor }, value);
}

function pathPoints(points) {
  return points.map(([x, y]) => `${Number(x.toFixed(2))},${Number(y.toFixed(2))}`).join(' ');
}

function graphDrawing(entry, params) {
  const grid = graphLayout(entry, 520, 520, params);
  const axes = graphAxisModel(entry, grid);
  const { sx, sy, left, right, top, bottom } = grid;
  const x = sx(0), y = sy(0);
  const svg = svgElement('svg', { viewBox: '0 12 520 500', role: 'img', 'aria-label': 'Graph mit beschriftetem Koordinatensystem', class: 'material-bingo-graph' });
  const xTicks = grid.xTicks.map(value => `M${sx(value)} ${top}V${bottom}`);
  const yTicks = grid.yTicks.map(value => `M${left} ${sy(value)}H${right}`);
  svg.append(svgElement('path', { d: [...xTicks, ...yTicks].join(''), stroke: '#aaa', fill: 'none' }));
  svg.append(svgElement('path', { d: `M${left} ${y}H${right}M${x} ${top}V${bottom}`, stroke: '#222', 'stroke-width': 2, fill: 'none' }));
  for (const points of axes.arrows) svg.append(svgElement('polygon', { points: pathPoints(points), fill: '#222' }));
  for (const [value, xLabel, yLabel] of axes.xLabels) svg.append(svgText(xLabel, yLabel, value, 18));
  for (const [value, xLabel, yLabel] of axes.yLabels) svg.append(svgText(xLabel, yLabel, value, 18, 'end'));
  svg.append(svgText(...axes.xName, 'x', 21), svgText(...axes.yName, 'y', 21));
  svg.append(svgText(260, 57, `Punkte: ${grid.points.map(([a, b]) => `(${a}|${b})`).join('; ')}`, 27));
  for (const segment of grid.segments) {
    const points = entry.graphType === 'linear' ? [segment[0], segment.at(-1)]
      : segment.filter((_, index) => index % 4 === 0 || index === segment.length - 1);
    svg.append(svgElement('polyline', { points: pathPoints(points), fill: 'none', stroke: '#000', 'stroke-width': 4, 'stroke-linecap': 'round' }));
  }
  for (const [a, b] of grid.points) {
    const px = sx(a), py = sy(b);
    svg.append(svgElement('path', { d: `M${px - 5} ${py - 5}l10 10M${px - 5} ${py + 5}l10 -10`, stroke: '#000', 'stroke-width': 3 }));
  }
  return svg;
}

function figureDrawing(entry) {
  const model = geometryFigureModel(entry);
  const svg = svgElement('svg', { viewBox: '0 0 520 360', role: 'img', 'aria-label': `${entry.shapeLabel}, schematische Zeichnung`, class: 'material-bingo-figure' });
  for (const points of model.polygons) svg.append(svgElement('polygon', { points: pathPoints(points), fill: 'none', stroke: '#222', 'stroke-width': 4 }));
  for (const [cx, cy, r] of model.circles) svg.append(svgElement('circle', { cx, cy, r, fill: 'none', stroke: '#222', 'stroke-width': 4 }));
  for (const [[x1, y1], [x2, y2]] of model.lines) svg.append(svgElement('line', { x1, y1, x2, y2, stroke: '#444', 'stroke-width': 3 }));
  for (const [x, y, value] of model.texts) svg.append(svgText(x, y, value, 24));
  return svg;
}

function fractionEntry(entry) {
  const parts = entry.mixed ? splitMixedFraction(entry.num, entry.den) : { whole: 0, num: entry.num, den: entry.den };
  if (parts.den === 1) return element('span', String(parts.num));
  const wrapper = element('span', '', 'material-bingo-mixed');
  if (parts.whole) wrapper.append(element('span', String(parts.whole)));
  if (parts.num) {
    const fraction = element('span', '', 'material-bingo-fraction');
    fraction.append(element('span', String(parts.num)), element('span', String(parts.den)));
    wrapper.append(fraction);
  }
  return wrapper;
}

function cardDrawing(card, set) {
  const wrapper = element('section', '', 'material-bingo-card');
  wrapper.dataset.cardId = String(card.id);
  const grid = element('div', '', 'material-bingo-grid');
  grid.style.setProperty('--material-bingo-size', set.params.grid);
  for (const entry of card.entries) {
    const cell = element('div', '', 'material-bingo-cell');
    cell.dataset.targetKey = entry.targetKey;
    if (entry.kind === 'graph') cell.append(graphDrawing(entry, set.params));
    else if (entry.kind === 'geometryFigure') cell.append(figureDrawing(entry));
    else if (entry.kind === 'fraction') cell.append(fractionEntry(entry));
    else {
      if (entry.label.length > 23) cell.classList.add('material-bingo-long-cell');
      cell.append(element('span', entry.label));
    }
    grid.append(cell);
  }
  wrapper.append(element('p', `Karte ${card.id} · Abgleich ${set.comparisonCode}`), grid);
  return wrapper;
}

const ruleLabels = { rows: 'Zeilen', cols: 'Spalten', diags: 'Diagonalen', corners: 'vier Ecken', fullHouse: 'ganze Karte' };

function cover(set, cards, label, options) {
  const body = element('div', '', 'material-bingo-cover');
  const { rules, threshold } = set.recommendedRules;
  const patterns = Object.entries(ruleLabels).filter(([key]) => rules[key]).map(([, title]) => title);
  const subset = cards.length !== set.cards.length;
  const count = set.cards.length === 1 ? 'eine Karte' : `alle ${set.cards.length} Karten`;
  body.append(
    element('h3', label || 'Freie Einstellungen'),
    element('p', describeBingoSettings(set)),
    element('p', `Markiert die Ergebnisse auf eurer Karte. Ruft „Bingo“, sobald ihr ${threshold === 1 ? 'ein Muster' : threshold + ' Muster'} habt.`),
    element('p', `Gewinnmuster · ${patterns.join(' · ')}`),
    element('h3', 'Diesen Satz im Spiel öffnen')
  );
  if (set.paperCode) {
    const start = paperStartCode(set);
    body.append(
      element('p', 'Wähle „Vorhandenen Satz laden“ und gib unter „Nur Spielcode“ diesen Code ein.'),
      element('p', set.paperCode, 'material-bingo-paper-code' + (set.paperCode.length > 40 ? ' is-long' : ''))
    );
    if (start) {
      const alternative = element('p', 'Oder wähle „Einstellungen und Startcode“. Übertrage die Angaben von oben und ergänze den Startcode.');
      alternative.append(element('strong', start, 'material-bingo-start-code'));
      body.append(alternative, element('p', 'Tippe auf „Karten prüfen“. Übernimm den Satz erst, wenn der Kartenabgleich stimmt.'));
    }
    body.append(element('p', `Kartenabgleich ${set.comparisonCode} · Das Spiel lädt ${count} mit den Standardregeln.`));
  }
  if (subset) {
    const numbers = cards.length <= 20 ? ` (Nr. ${cards.map(card => card.id).join(', ')})` : '';
    body.append(element('p', `Dieser Ausdruck enthält ${cards.length} von ${set.cards.length} Karten${numbers}. Aktiviere nur die ausgeteilten Karten.`));
  }
  body.append(element('p', set.paperCode
    ? 'Die Satzdatei (.bingo.json) übernimmt auch eigene Regeln und die Auswahl der aktiven Karten.'
    : `Öffne unter „Vorhandenen Satz laden“ die mitgegebene Satzdatei (.bingo.json). Prüfe den Kartenabgleich ${set.comparisonCode}.`));
  return createPage(options, 'Mathematik-Bingo · Deckblatt', body);
}

export function selectBingoDraws(set, cards) {
  const missing = new Set(cards.flatMap(card => card.entries.map(entry => entry.targetKey)));
  const queue = buildDrawQueue({ mode: set.mode, params: set.params, roundSeed: `MATERIAL-${set.comparisonCode}` });
  const selected = queue.filter(task => {
    const targets = task.acceptedTargetKeys ?? [task.targetKey];
    if (!targets.some(target => missing.has(target))) return false;
    for (const target of targets) missing.delete(target);
    return true;
  });
  if (missing.size) throw new Error('Für einige Kartenfelder fehlt ein passender Rechenauftrag.');
  return selected;
}

function taskPrompt(task, set) {
  const row = element('div', '', 'material-bingo-prompt');
  if (task.kind === 'graph') row.append(element('p', graphInstruction(task)), graphDrawing(task, set.params));
  else if (task.kind === 'geometryFigure') {
    const instruction = task.labelMode === 'letters' ? 'Gib die passende Formel an.'
      : task.answerMode === 'resultOnly' ? 'Berechne das Ergebnis mit Einheit.'
        : 'Gib die passende Zahlenrechnung und das Ergebnis mit Einheit an.';
    row.append(element('p', instruction), figureDrawing(task));
  } else {
    let instruction = '';
    if (set.mode === 'fractions' && task.subtype === 'reduce') instruction = 'Vollständig kürzen';
    if (set.mode === 'simplifyTerms') instruction = task.subtype === 'factor' ? 'Ausklammern · Produkt mit Klammer' : 'Zusammenfassen / ausmultiplizieren · ohne Klammer';
    if (task.subtype === 'formulaToGraph') instruction = 'Ordne den passenden Graphen zu.';
    if (task.kind === 'pythagorasFigure') instruction = 'Rechtwinkliges Dreieck · Längen in cm';
    if (instruction) row.append(element('p', instruction, 'material-bingo-instruction'));
    row.append(element('p', task.label));
  }
  return row;
}

function callSheets(set, cards, options) {
  const queue = selectBingoDraws(set, cards);
  const cardEntries = new Map(cards.flatMap(card => card.entries.map(entry => [entry.targetKey, entry])));
  const pages = [];
  const budget = options.orientation === 'landscape' ? 138 : 218;
  let list = element('ol', '', 'material-bingo-call-sheet');
  let used = 0;
  function addPage() {
    pages.push(createPage({ ...options, nameLine: false }, `Bingo · Aufrufliste und Lösungen · Abgleich ${set.comparisonCode}`, list, { solution: true }));
  }
  for (const [index, task] of queue.entries()) {
    const matching = (task.acceptedTargetKeys ?? [task.targetKey]).map(key => cardEntries.get(key)).filter(Boolean);
    const referenceGraph = matching.find(entry => entry.kind === 'graph');
    const graphical = task.kind === 'graph' || task.kind === 'geometryFigure' || referenceGraph;
    const size = graphical ? 49 : 15;
    if (used + size > budget) {
      addPage();
      list = element('ol', '', 'material-bingo-call-sheet');
      list.start = index + 1;
      used = 0;
    }
    const item = element('li');
    const solutions = matching.map(entry => entry.label);
    const answer = [...new Set([getSolutionLabel(task, set.mode), ...solutions])].filter(Boolean).join(' · ');
    item.style.minBlockSize = `${size}mm`;
    const answerColumn = element('div', '', 'material-bingo-answer');
    if (referenceGraph) answerColumn.append(graphDrawing(referenceGraph, set.params));
    else answerColumn.append(element('p', answer));
    item.append(taskPrompt(task, set), answerColumn);
    list.append(item);
    used += size;
  }
  if (list.childElementCount) addPage();
  return pages;
}

export function createBingoPages(set, cards, label, options) {
  const pages = [cover(set, cards, label, options)];
  const entries = cards[0].entries;
  const graph = entries.some(entry => entry.kind === 'graph');
  const figure = entries.some(entry => entry.kind === 'geometryFigure');
  const group = graph ? 'graph' : figure || set.params.grid > 3 ? 'large' : 'small';
  const size = group === 'graph' ? 1 : group === 'large' ? 2 : options.orientation === 'landscape' ? 3 : 4;
  for (let first = 0; first < cards.length; first += size) {
    const body = element('div', '', `material-bingo-cards material-bingo-layout-${options.orientation} material-bingo-${group}`);
    body.append(...cards.slice(first, first + size).map(card => cardDrawing(card, set)));
    pages.push(createPage(options, 'Mathematik-Bingo · Karten', body));
  }
  return { pages, solutions: callSheets(set, cards, options) };
}
