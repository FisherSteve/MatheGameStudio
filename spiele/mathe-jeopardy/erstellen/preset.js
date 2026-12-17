import { validateGame } from '../engine.js'
import { insertGamePreset, readPresetText } from '../../../src/ui/game-creator.js'

export { MAX_INPUT_SIZE } from '../../../src/ui/game-creator.js'

export function readPresetInput(text) {
  return validateGame(readPresetText(text))
}

export function insertPreset(template, data) {
  return insertGamePreset(template, '<!--__JEOPARDY_CUSTOM_DATA__-->', data)
}
