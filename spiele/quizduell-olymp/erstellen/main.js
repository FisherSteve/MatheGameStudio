import quizduellHtml from 'virtual:quizduell-html'
import '../../../src/ui/foundation.css'
import '../../../src/ui/appearance.js'
import '../../../src/ui/touch-input.js'
import '../../../src/ui/game-creator.css'
import '../../../src/ui/studio-home.js'
import { insertGamePreset, mountGameCreator, readPresetText } from '../../../src/ui/game-creator.js'
import { validateGame } from '../engine.js'

mountGameCreator({
  readPreset: text => validateGame(readPresetText(text)),
  makeHtml: data => insertGamePreset(quizduellHtml, '<!--__QUIZDUELL_CUSTOM_DATA__-->', data),
  summarize(data) {
    return `Quizduell Olymp · 6 Runden mit je 3 Fragen · ${data.finalQuestions.length} Finalfragen im Vorrat.`
  },
})
