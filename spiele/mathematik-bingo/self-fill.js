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

export function selfFillOptions(grid, available, requested) {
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
  return { offer, maxOffer, extra: Math.min(maxExtra, Math.round(offer / 4)), maxExtra }
}

export function buildSelfFillRound({ presetId, grid, offer, extra }, roundSeed) {
  const preset = selfFillPresets.find(item => item.id === presetId)
  if (!preset) throw new Error('Wähle eine Vorlage mit Zahlenergebnissen.')
  const pool = numberPool(preset, roundSeed)
  const options = selfFillOptions(grid, pool.length, offer)
  if (options.error) throw new Error(options.error)
  if (offer !== options.offer || !Number.isInteger(extra) || extra < 0 || extra > options.maxExtra) {
    throw new Error('Prüfe die Anzahl der Tafelzahlen und Zusatzaufgaben.')
  }
  const { mode } = preset
  const queue = pool.slice(0, offer + extra)
  // Lose die Tafelzahlen unabhängig von der Ziehungsfolge aus. Die letzte Aufgabe bleibt ein möglicher Treffer.
  const rng = createRng('Tafel|' + roundSeed)
  const selected = rng.shuffle(queue.slice(0, -1)).slice(0, offer - 1).concat(queue.at(-1))
  const numbers = mode === 'fractions'
    ? selected.sort((a, b) => a.num * b.den - b.num * a.den).map(task => boardNumber(task, mode))
    : selected.map(task => boardNumber(task, mode)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b, 'de'))
  return { mode, params: canonicalParamsForMode(mode, { ...preset.params, grid }), numbers, queue }
}
