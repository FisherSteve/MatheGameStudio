import jeopardyHtml from 'virtual:jeopardy-html'
import '../../../src/ui/foundation.css'
import '../../../src/ui/appearance.js'
import '../../../src/ui/touch-input.js'
import '../../../src/ui/studio-home.js'
import '../../../src/ui/game-creator.css'
import { mountGameCreator } from '../../../src/ui/game-creator.js'
import { insertPreset, readPresetInput } from './preset.js'

mountGameCreator({
  readPreset: readPresetInput,
  makeHtml: data => insertPreset(jeopardyHtml, data),
  summarize(data) {
    const questionCount = data.categories.reduce((total, category) => total + category.questions.length, 0)
    return `${data.categories.length} Themen · ${questionCount} Fragen · ${data.teams.length} Teams zum Start.`
  },
})
