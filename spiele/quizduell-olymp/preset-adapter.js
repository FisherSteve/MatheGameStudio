import { createQuestionAdapter } from '../../src/presets/question-presets.js';
import { validate } from './engine.js';
import { quizduellPresets } from './presets.js';

export const quizduellAdapter = createQuestionAdapter({
  gameId: 'quizduell-olymp', nativeType: 'quizduell', presets: quizduellPresets, validateGame: validate,
});
