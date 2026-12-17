import { GAME_MODES } from './content.js';
import { canonicalParamsForMode, buildSmartQueue, createRng, uniqBy, estimateCombinations, formatFractionText } from './math.js';

function poolRepairHint(mode, params, available, cells) {
  if (mode !== 'linearEquations') return '';
  const minSolution = Math.min(params.eqMin, params.eqMax);
  const visibleMin = params.eqAllowNegative ? minSolution : Math.max(0, minSolution);
  const neededMax = visibleMin + cells - 1;
  const parts = [
    `Kartenfelder sind hier Lösungen, nicht einzelne Gleichungen.`,
    `Mit den aktuellen Einstellungen entstehen nur ${available} verschiedene Lösungsfelder.`
  ];
  if (!params.eqAllowNegative && minSolution < 0) parts.push('Negative Lösungen sind deaktiviert; dadurch zählen nur Lösungen ab 0.');
  parts.push(`Mögliche Reparatur: Lösung max. mindestens ${neededMax} setzen, negative Lösungen aktivieren oder ein kleineres Raster wählen.`);
  return ` ${parts.join(' ')}`;
}

export function validatePools(mode, params) {
  const modeDef = GAME_MODES[mode];
  if (mode === 'smartArithmetic' && params.grid > 5) throw new Error('Für Schlau rechnen bitte ein Raster von 2×2 bis 5×5 wählen. Der bisherige Satz bleibt erhalten.');
  const diagramCards = mode === 'geometry2d' && params.geometryTaskType === 'formulaToFigure' || mode === 'linearFunctions' && params.linearFunctionTaskType === 'formulaToGraph' || mode === 'vertexForm' && params.vertexTaskType === 'formulaToGraph';
  if (diagramCards && params.grid > 3) throw new Error('Für lesbare Graphen- und Figurenkarten bitte höchstens ein 3×3-Raster wählen. Der bisherige Satz bleibt erhalten.');
  if (mode === 'linearEquations' && params.eqType === 'negative' && !params.eqAllowNegativeNumbers && (!params.eqAllowNegative || Math.min(params.eqMin, params.eqMax) >= 0)) {
    throw new Error('Der Typ „negative Zahlen“ benötigt negative Ausgangswerte oder erlaubte negative Lösungen mit Lösung min. unter 0. Bitte die Vorzeichenoptionen oder den Lösungsbereich ändern.');
  }
  const rawTasks = modeDef.buildTaskPool(params);
  const tasks = uniqBy(rawTasks, t => t.id);
  const cardPool = uniqBy(modeDef.buildCardPool(params), e => e.targetKey);
  if (!tasks.length) throw new Error('Der Aufgabenpool ist leer. Bitte Einstellungen prüfen.');
  if (!cardPool.length) throw new Error('Der Kartenpool ist leer. Bitte Einstellungen prüfen.');
  const cells = params.grid * params.grid;
  if (cardPool.length < cells) {
    throw new Error(`Zu wenige verschiedene Kartenfelder für ein ${params.grid}×${params.grid}-Raster. Benötigt: ${cells}, verfügbar: ${cardPool.length}.${poolRepairHint(mode, params, cardPool.length, cells)}`);
  }
  return {
    tasks,
    cardPool,
    stats: {
      totalTasks: tasks.length,
      duplicateTasksRemoved: rawTasks.length - tasks.length,
      uniqueTargets: cardPool.length,
      approxCards: estimateCombinations(cardPool.length, cells)
    }
  };
}

export function generateCards({ mode, params, cardSeed }) {
  const stableParams = canonicalParamsForMode(mode, params);
  const { cardPool } = validatePools(mode, stableParams);
  const rng = createRng(`${mode}|cards|${cardSeed}|${JSON.stringify(stableParams)}`);
  const cells = stableParams.grid * stableParams.grid;
  const signatures = new Set();
  const cards = [];
  const maxAttempts = Math.max(8000, params.cards * 800);
  let attempts = 0;
  while (cards.length < params.cards && attempts < maxAttempts) {
    attempts++;
    const entries = rng.shuffle(cardPool).slice(0, cells);
    const signature = entries.map(e => e.targetKey).sort().join('|');
    if (!signatures.has(signature)) {
      signatures.add(signature);
      cards.push({ id: cards.length + 1, entries });
    }
  }
  if (cards.length < params.cards) throw new Error('Nicht genügend unterschiedliche Karten möglich. Bitte n, Raster oder Kartenanzahl anpassen.');
  return cards;
}

// G2: algebraic equality is admitted within the visibly requested term form.
// Fractions keep their requested representation; units remain distinct.
function semanticTermKey(targetKey) {
  const tokens = String(targetKey).split(':');
  let parts;
  if (tokens[0] === 'factor') {
    const [, a, inner, v, b] = tokens;
    parts = [[v, Number(a) * Number(inner)], ['', Number(a) * Number(b)]];
  } else if (tokens[0] === 'factorPower') {
    const [, a, v, b] = tokens;
    parts = [[`${v}^2`, Number(a)], [v, Number(a) * Number(b)]];
  } else if (tokens[0] === 'factorPoly') {
    const [, a, v, b] = tokens;
    parts = [[`${v}^2`, Number(a)], [v, Number(a)], ['', Number(a) * Number(b)]];
  } else {
    parts = String(targetKey) === '0' ? [] : String(targetKey).split('|').map(part => { const i = part.lastIndexOf(':'); return [part.slice(0, i), Number(part.slice(i + 1))]; });
  }
  const coefficients = new Map();
  for (const [term, coefficient] of parts) {
    const powers = new Map();
    for (const match of term.matchAll(/([a-z])(?:\^(\d+))?/g)) powers.set(match[1], (powers.get(match[1]) || 0) + Number(match[2] || 1));
    const monomial = [...powers].sort(([a], [b]) => a.localeCompare(b)).map(([v, power]) => `${v}^${power}`).join('*');
    coefficients.set(monomial, (coefficients.get(monomial) || 0) + coefficient);
  }
  return JSON.stringify([...coefficients].filter(([, c]) => c !== 0).sort(([a], [b]) => a.localeCompare(b)));
}

function answerIdentity(task, mode) {
  if (mode === 'simplifyTerms') return `${task.subtype === 'factor' ? 'factored' : 'expanded'}:${semanticTermKey(task.targetKey)}`;
  if (mode === 'geometry2d' && task.subtype === 'formulaToFigure') return `figure-for:${task.label}`;
  if (mode === 'geometry2d' || mode === 'geometry3d') return `text:${task.targetLabel}`;
  // Existing numeric/graph targets already encode exact form, variable and unit.
  return task.targetKey;
}

export function getDrawnKeys(history) {
  return new Set(history.flatMap(task => task.acceptedTargetKeys || [task.targetKey]));
}

export function buildDrawQueue({ mode, params, roundSeed }) {
  const modeDef = GAME_MODES[mode];
  const stableParams = canonicalParamsForMode(mode, params);
  const { tasks } = validatePools(mode, stableParams);
  if (mode === 'smartArithmetic') return buildSmartQueue(stableParams, roundSeed);
  const rng = createRng(`${mode}|round|${roundSeed}|${JSON.stringify(stableParams)}`);
  const byAnswer = new Map();
  tasks.forEach(task => {
    const identity = answerIdentity(task, mode);
    if (!byAnswer.has(identity)) byAnswer.set(identity, new Set());
    byAnswer.get(identity).add(task.targetKey);
  });
  const byTarget = new Map();
  tasks.forEach(task => {
    if (!byTarget.has(task.targetKey)) byTarget.set(task.targetKey, []);
    byTarget.get(task.targetKey).push(task);
  });
  const keys = rng.shuffle(Array.from(byTarget.keys()).sort());
  return keys.map(targetKey => {
    const base = rng.choice(byTarget.get(targetKey));
    const prepared = modeDef.prepareTask(base, stableParams, rng);
    return { ...prepared, targetKey, acceptedTargetKeys: [...byAnswer.get(answerIdentity(base, mode))], timestamp: null };
  });
}

export function getSolutionLabel(task, mode) {
  if (!task) return '';
  if (task.targetLabel) return task.targetLabel;
  if (mode === 'fractions' && task.targetKey?.includes('/')) {
    const [num, den] = task.targetKey.split('/').map(Number);
    return formatFractionText({ num, den });
  }
  if (mode === 'linearFunctions' && task.targetKey?.startsWith('y:')) return task.targetKey.slice(2);
  return String(task.targetKey || '');
}

export function getBingoPatterns(rules, size) {
  const patterns = [];
  if (rules.rows) for (let r = 0; r < size; r++) patterns.push({ name: `Zeile ${r + 1}`, indices: Array.from({ length: size }, (_, c) => r * size + c) });
  if (rules.cols) for (let c = 0; c < size; c++) patterns.push({ name: `Spalte ${c + 1}`, indices: Array.from({ length: size }, (_, r) => r * size + c) });
  if (rules.diags) {
    patterns.push({ name: 'Diagonale ↘', indices: Array.from({ length: size }, (_, i) => i * size + i) });
    patterns.push({ name: 'Diagonale ↙', indices: Array.from({ length: size }, (_, i) => i * size + size - 1 - i) });
  }
  if (rules.corners) patterns.push({ name: 'Vier Ecken', indices: [0, size - 1, size * (size - 1), size * size - 1] });
  if (rules.fullHouse) patterns.push({ name: 'Ganze Karte', indices: Array.from({ length: size * size }, (_, i) => i) });
  return patterns;
}

export function countBingoPatterns(card, drawnKeys, rules, size) {
  return getBingoPatterns(rules, size).filter(p => p.indices.every(i => drawnKeys.has(card.entries[i]?.targetKey))).length;
}

export function getRulesError(rules, size, threshold) {
  const max = getBingoPatterns(rules, size).length;
  if (!max) return 'Wähle mindestens eine Bingo-Regel.';
  if (!Number.isSafeInteger(Number(threshold)) || Number(threshold) < 1 || Number(threshold) > max) return `Für diese Regeln sind 1 bis ${max} Muster als Siegschwelle möglich.`;
  return '';
}

export function evaluateCard({ cardNumber, cards, activeCardIds, drawnKeys, rules, size, threshold }) {
  const raw = String(cardNumber ?? '').trim();
  const result = { valid: false, cardNo: null, card: null, marked: [], patterns: [], count: 0, canAward: false, status: 'invalid' };
  if (!raw) return { ...result, message: 'Bitte eine Kartennummer eingeben. Satzkennung mit der Papierkarte abgleichen.' };
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) < 1) return { ...result, message: 'Die Kartennummer muss eine sichere ganze Zahl ab 1 sein; keine Vorzeichen oder Dezimalzahlen.' };
  const cardNo = Number(raw);
  const card = cards.find(c => c.id === cardNo);
  if (!card) return { ...result, cardNo, message: `Karte #${cardNo} gehört nicht zum geladenen Satz (Nummern 1–${cards.length}). Bei fremden Karten bitte die Satzkennung prüfen.` };
  const marked = card.entries.map(e => drawnKeys.has(e.targetKey));
  const patterns = getBingoPatterns(rules, size).filter(p => p.indices.every(i => marked[i]));
  const count = patterns.length;
  const base = { ...result, valid: true, cardNo, card, marked, patterns, count };
  if (!activeCardIds.has(cardNo)) return { ...base, status: 'inactive', message: `Karte #${cardNo} ist nicht aktiv/ausgeteilt und kann nicht gewertet werden.` };
  const ruleError = getRulesError(rules, size, threshold);
  if (ruleError) return { ...base, status: 'rules', message: ruleError };
  if (!count) return { ...base, status: 'none', message: `Karte #${cardNo}: Noch kein Bingo (0/${threshold} Muster).` };
  if (count < Number(threshold)) return { ...base, status: 'bingo', message: `Karte #${cardNo}: Bingo, aber noch kein Sieg (${count}/${threshold} Muster).` };
  return { ...base, status: 'eligible', canAward: true, message: `Karte #${cardNo}: rechnerisch siegfähig (${count}/${threshold} Muster).` };
}

export function getBingoSortAge(card, history, rules, size, currentCount) {
  if (!currentCount) return Number.MAX_SAFE_INTEGER;
  for (let age = 1; age <= history.length; age++) {
    const olderKeys = getDrawnKeys(history.slice(age));
    if (countBingoPatterns(card, olderKeys, rules, size) < currentCount) return age;
  }
  return Number.MAX_SAFE_INTEGER;
}

export function sortBingoRows(rows) {
  return [...rows].sort((a, b) => a.sortAge - b.sortAge || b.count - a.count || b.cardId - a.cardId);
}

export function summarizeCards(cards, limit = 20) {
  if (!cards.length) return 'keine';
  const sorted = [...cards];
  const first = sorted.slice(0, limit).map(id => `#${id}`).join(', ');
  const rest = sorted.length - limit;
  return rest > 0 ? `${first} (+${rest} weitere)` : first;
}

export function summarizeBingoRows(rows, { showAdded = false, limit = 20 } = {}) {
  if (!rows.length) return 'keine';
  const sorted = sortBingoRows(rows);
  const first = sorted.slice(0, limit).map(row => {
    const added = showAdded && row.added ? `, +${row.added} neu` : '';
    return `#${row.cardId} (${row.count}${added})`;
  }).join(', ');
  const rest = sorted.length - limit;
  return rest > 0 ? `${first} (+${rest} weitere)` : first;
}

export function formatRuleList(rules) {
  const labels = [];
  if (rules.rows) labels.push('Zeilen');
  if (rules.cols) labels.push('Spalten');
  if (rules.diags) labels.push('Diagonalen');
  if (rules.corners) labels.push('vier Ecken');
  if (rules.fullHouse) labels.push('ganze Karte');
  return labels.length ? labels.join(', ') : 'keine Regeln aktiv';
}

export function physicalCardOrder(cards) {
  const ids = cards.map(card => card.id);
  return [...ids.filter(id => id % 2 === 1), ...ids.filter(id => id % 2 === 0)];
}

export function parseCardList(text, maxCard) {
  const ids = new Set();
  const parts = String(text || '').split(/[,\s;]+/).filter(Boolean);
  if (!Number.isSafeInteger(maxCard) || maxCard < 0 || maxCard > 300 || parts.length > 600) { ids.error = 'Zu viele Bereiche oder ungültige Kartenzahl.'; return ids; }
  for (const part of parts) {
    const match = part.match(/^(\d+)(?:-(\d+))?$/);
    const a = match ? Number(match[1]) : NaN;
    const b = match && match[2] ? Number(match[2]) : a;
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 1 || b < 1) { ids.clear(); ids.error = 'Nur ganze sichere Kartennummern ab 1 und Bereiche wie 5-11 eingeben.'; return ids; }
    // Bound BEFORE iteration, including descending ranges. At most 300 steps per part.
    const low = Math.max(1, Math.min(a, b));
    const high = Math.min(maxCard, Math.max(a, b));
    if (a <= b) { for (let id = low; id <= high; id++) ids.add(id); }
    else { for (let id = high; id >= low; id--) ids.add(id); }
  }
  if (parts.length && !ids.size) ids.error = `Keine Nummer gehört zum geladenen Satz (1–${maxCard}).`;
  return ids;
}
