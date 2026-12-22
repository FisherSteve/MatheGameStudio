import { visiblePresets } from './content.js'
import { buildDrawQueue, getSolutionLabel } from './game.js'
import { canonicalParamsForMode, createRng, uniqBy } from './math.js'

// Nur Vorlagen mit einer Zahl als Antwort. Einheiten und geforderte Bruchformen bleiben sichtbar.
export const selfFillPresets = visiblePresets().filter(({ mode, params }) =>
  ['multiplication', 'smartArithmetic', 'fractions', 'linearEquations', 'powerRoots', 'percentages'].includes(mode) ||
  (mode === 'linearFunctions' && ['yValue', 'xValue', 'zero'].includes(params.linearFunctionTaskType ?? 'yValue'))
)

export function boardNumber(task, mode) {
  const label = getSolutionLabel(task, mode)
  return mode === 'linearEquations' || mode === 'linearFunctions' ? label.replace(/^[a-z] = /, '') : label
}

// Die Anordnung auf der Papierkarte bleibt bei der Klasse. Zusatzaufgaben zählen nie zur Reihe.
export function checkSelfFillLine(round, history, selection) {
  const { grid } = round.params
  if (selection.length !== grid || new Set(selection).size !== grid) return false
  const drawn = new Set(history.map(task => boardNumber(task, round.mode)))
  return selection.every(number => round.numbers.includes(number) && drawn.has(number))
}

function numberPool(preset, roundSeed) {
  const { mode, params } = preset
  const queue = buildDrawQueue({ mode, params, roundSeed })
  // Auch bei Erweiterungsaufträgen enthalten num und den den vollständig gekürzten Ausgangsbruch.
  return mode === 'fractions' ? uniqBy(queue, task => task.num + '/' + task.den) : queue
}

export function availableNumbers(preset) {
  return numberPool(preset, 'Vorschau').length
}

export function isTwentyPowers(preset) {
  return preset?.mode === 'powerRoots' && preset.params.powerRootMaxBase === 20 &&
    ['squares', 'roots'].includes(preset.params.powerRootType)
}

export function selfFillOptions(grid, available, requested, preset, requestedExtra) {
  if (![3, 4, 5].includes(grid)) throw new Error('Wähle ein Raster von 3×3 bis 5×5.')
  const cells = grid * grid
  if (available < cells) {
    return { error: 'Diese Vorlage bietet nur ' + available + ' verschiedene Ergebnisse. Für ' + grid + '×' + grid +
      ' brauchst du mindestens ' + cells + '. Wähle eine andere Vorlage oder ein kleineres Raster.' }
  }
  // Maximal sechs Reihen à sechs Zahlen auf der Tafel. Bei kleinen Vorräten den Spielraum aufteilen.
  const maxOffer = Math.min(available, 36)
  const offer = requested ?? cells + Math.min(grid, Math.ceil((available - cells) / 2))
  if (!Number.isInteger(offer) || offer < cells || offer > maxOffer) {
    return { error: 'Wähle zwischen ' + cells + ' und ' + maxOffer + ' Zahlen.' }
  }
  const maxExtra = Math.min(available - offer, offer)
  const suggestedExtra = isTwentyPowers(preset) ? maxExtra : Math.round(offer / 4)
  const extra = Math.min(requestedExtra ?? suggestedExtra, maxExtra)
  return { offer, maxOffer, extra, maxExtra }
}

// Die Aufgaben sind bereits gemischt. Bei der 12er-Tafel kommen sechs Ergebnisse
// aus jeder Hälfte. Beide Gruppen haben auch auf dem letzten Platz dieselbe Chance.
function mixHalves(pool, slots, rng) {
  const low = pool.filter(task => task.base <= 10)
  const high = pool.filter(task => task.base > 10)
  const chosen = rng.shuffle([...low.slice(0, 6), ...high.slice(0, 6)])
  const rest = rng.shuffle([...low.slice(6), ...high.slice(6)])
  for (let i = 0; i < pool.length; i++) pool[i] = (slots.includes(i) ? chosen : rest).pop()
}

export function buildSelfFillRound({ presetId, grid, offer, extra }, roundSeed, previous = []) {
  const preset = selfFillPresets.find(item => item.id === presetId)
  if (!preset) throw new Error('Wähle eine Vorlage mit Zahlenergebnissen.')
  const pool = numberPool(preset, roundSeed)
  const options = selfFillOptions(grid, pool.length, offer)
  if (options.error) throw new Error(options.error)
  if (offer !== options.offer || !Number.isInteger(extra) || extra < 0 || extra > options.maxExtra) {
    throw new Error('Prüfe die Anzahl der Tafelzahlen und Zusatzaufgaben.')
  }
  const { mode } = preset
  // Lose die Tafelzahlen unabhängig von der Ziehungsfolge aus. Die letzte Aufgabe bleibt ein möglicher Treffer.
  const rng = createRng('Tafel|' + roundSeed)
  const last = offer + extra - 1
  const slots = rng.shuffle(Array.from({ length: last }, (_, i) => i)).slice(0, offer - 1).concat(last)
  const mixed = isTwentyPowers(preset) && offer === 12
  if (mixed) mixHalves(pool, slots, rng)
  // Auch bei fast vollem Vorrat muss ein erneuter Wurf die sichtbare Auswahl ändern.
  if (pool.length > offer && previous.length === offer && slots.every(i => previous.includes(boardNumber(pool[i], mode)))) {
    const from = rng.choice(slots)
    const to = pool.findIndex((task, i) => !slots.includes(i) && (!mixed || (task.base <= 10) === (pool[from].base <= 10)))
    ;[pool[from], pool[to]] = [pool[to], pool[from]]
  }
  const queue = pool.slice(0, offer + extra)
  const selected = slots.map(i => pool[i])
  const numbers = mode === 'fractions'
    ? selected.sort((a, b) => a.num * b.den - b.num * a.den).map(task => boardNumber(task, mode))
    : selected.map(task => boardNumber(task, mode)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b, 'de'))
  return {
    mode, params: canonicalParamsForMode(mode, { ...preset.params, grid }), numbers, queue,
    available: pool.length, reserve: pool.slice(queue.length),
  }
}

// Ganze Aufgaben tauschen, damit Bruchform, Einheiten und der letzte Treffer erhalten bleiben.
export function rerollSelfFillNumber(round, index, seed) {
  const { mode, numbers, queue, reserve } = round
  const from = queue.findIndex(task => boardNumber(task, mode) === numbers[index])
  if (!Number.isInteger(index) || from < 0 || queue.length + reserve.length !== round.available) {
    throw new Error('Wähle vor dem Start eine Tafelzahl.')
  }
  const pool = [...queue, ...reserve]
  const mixed = isTwentyPowers(round) && numbers.length === 12
  const choices = pool.filter(task => !numbers.includes(boardNumber(task, mode)) &&
    (!mixed || (task.base <= 10) === (pool[from].base <= 10)))
  if (!choices.length) throw new Error('Der gesamte Vorrat steht bereits an der Tafel.')

  const replacement = createRng('Einzel|' + seed).choice(choices)
  pool[pool.indexOf(replacement)] = pool[from]
  pool[from] = replacement
  const next = [...numbers]
  next[index] = boardNumber(replacement, mode)
  return { ...round, numbers: next, queue: pool.slice(0, queue.length), reserve: pool.slice(queue.length) }
}
