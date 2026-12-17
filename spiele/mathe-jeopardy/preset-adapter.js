import { createQuestionAdapter } from '../../src/presets/question-presets.js';
import { validate } from './engine.js';
import { jeopardyPresets } from './presets.js';

export const jeopardyAdapter = createQuestionAdapter({
  gameId: 'mathe-jeopardy', nativeType: 'jeopardy', presets: jeopardyPresets, validateGame: validate,
});
