import { createPreset, hasFields, isRecord, validateEnvelope } from '../../src/presets/schema.js'
import { createCardSet, findMatchingPreset, parseGameCode, parseSetFile, projectParams, serializeSetFile } from './codes.js'
import { EZ_PRESETS, GAME_MODES, visiblePresets } from './content.js'

const gameId = 'mathematik-bingo'
const generatorId = 'bingo-g4'
const builtinById = new Map(EZ_PRESETS.map(preset => [preset.id, preset]))

function presetFromSet(cardSet, id, title) {
  const { grid, cards, ...settings } = projectParams(cardSet.mode, cardSet.params)
  return createPreset({
    gameId,
    id,
    title,
    content: { mode: cardSet.mode, code: cardSet.code },
    generator: { id: generatorId, parameters: { cardSeed: cardSet.cardSeed, settings } },
    configuration: {
      grid,
      cards,
      rules: cardSet.recommendedRules.rules,
      threshold: cardSet.recommendedRules.threshold,
      activeCardIds: cardSet.importedActiveCardIds ?? cardSet.cards.map(card => card.id),
    },
  })
}

export function loadBingoPreset(value) {
  const { gameId: selectedGame, content, generator, configuration } = validateEnvelope(value)
  if (selectedGame !== gameId) throw new Error('Die Vorlage gehört zu einem anderen Spiel.')
  if (!hasFields(content, ['mode'], ['code']) || typeof content.mode !== 'string' || !Object.hasOwn(GAME_MODES, content.mode)) {
    throw new Error('Die Bingo-Vorlage benötigt einen bekannten Themenmodus.')
  }
  if (generator?.id !== generatorId || !hasFields(generator.parameters, ['cardSeed', 'settings']) ||
      typeof generator.parameters.cardSeed !== 'string' || !isRecord(generator.parameters.settings)) {
    throw new Error('Die Bingo-Vorlage benötigt den Generator bingo-g4 mit Kartenseed und Themenparametern.')
  }
  if (!hasFields(configuration, ['grid', 'cards', 'rules', 'threshold', 'activeCardIds']) ||
      !Array.isArray(configuration.activeCardIds)) {
    throw new Error('Die Bingo-Vorlage benötigt Raster, Kartenanzahl, Regeln, Siegschwelle und aktive Karten.')
  }

  const { mode, code } = content
  const { cardSeed, settings } = generator.parameters
  const { grid, cards, rules, threshold, activeCardIds } = configuration
  const params = { ...settings, grid, cards }
  const { grid: projectedGrid, cards: projectedCards, ...projectedSettings } = projectParams(mode, params)
  if (grid !== projectedGrid || cards !== projectedCards ||
      !hasFields(settings, Object.keys(projectedSettings)) ||
      Object.keys(projectedSettings).some(key => settings[key] !== projectedSettings[key])) {
    throw new Error('Ungültige oder unbekannte Themenparameter, Rastergröße oder Kartenanzahl.')
  }

  const cardSet = Object.hasOwn(content, 'code') ? parseGameCode(code) : createCardSet({ mode, cardSeed, params })
  const codedParams = projectParams(cardSet.mode, cardSet.params)
  if (cardSet.mode !== mode || cardSet.cardSeed !== cardSeed ||
      Object.keys(codedParams).some(key => params[key] !== codedParams[key])) {
    throw new Error('Spielcode und Generatoreinstellungen beschreiben verschiedene Kartensätze.')
  }
  // Share the native check for rule keys, threshold and active card IDs with .bingo.json.
  serializeSetFile({ cardSet, rules, threshold, activeCardIds })
  return {
    ...cardSet,
    recommendedRules: { rules: { ...rules }, threshold },
    importedActiveCardIds: [...activeCardIds],
  }
}

function importSet(cardSet) {
  const match = findMatchingPreset(cardSet.mode, cardSet.params, cardSet.cardSeed)
  const { grid, cards } = cardSet.params
  const title = match?.label ?? `${GAME_MODES[cardSet.mode].label} · ${grid}×${grid} · ${cards} Karten`
  return presetFromSet(cardSet, `satz-${cardSet.fingerprint}`, title)
}

export function isBingoGameCode(value) {
  return typeof value === 'string' && /^(B4|MB3)/i.test(value.replace(/[\s-]/g, ''))
}

function importLegacy(value) {
  if (typeof value === 'string') {
    if (isBingoGameCode(value)) return importSet(parseGameCode(value))
    return null
  }
  if (!isRecord(value)) return null
  if (value.format === 'MATHE-BINGO-SATZ') return importSet(parseSetFile(JSON.stringify(value)))
  if (!hasFields(value, ['id', 'label', 'mode', 'cardSeed', 'params'])) return null
  if (typeof value.mode !== 'string' || !Object.hasOwn(GAME_MODES, value.mode) || !isRecord(value.params)) {
    throw new Error('Die alte Bingo-Vorlage enthält ungültige Themenparameter.')
  }
  const projected = projectParams(value.mode, value.params)
  const incompatible = Object.entries(value.params).some(([key, parameter]) => {
    // Older catalog entries keep a generic n even when G4 uses a mode-specific field.
    if (key === 'n' && !Object.hasOwn(projected, key)) {
      return !Number.isSafeInteger(parameter) || parameter < 2 || parameter > 1000
    }
    return !Object.hasOwn(projected, key) || parameter !== projected[key]
  })
  if (incompatible) {
    throw new Error('Die alte Bingo-Vorlage enthält unbekannte oder nicht darstellbare Themenparameter.')
  }
  return presetFromSet(createCardSet(value), value.id, value.label)
}

export const bingoAdapter = {
  gameId,
  listBuiltins() {
    return visiblePresets().map(({ id, label }) => ({ id, title: label }))
  },
  builtinIds() {
    return [...builtinById.keys()]
  },
  getBuiltin(id) {
    const builtin = builtinById.get(id)
    return builtin ? presetFromSet(createCardSet(builtin), builtin.id, builtin.label) : null
  },
  validate(value) {
    loadBingoPreset(value)
    return value
  },
  importLegacy,
}
