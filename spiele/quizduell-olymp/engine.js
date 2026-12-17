import { validate as validateMath } from './math.js';

const gameKeys = ['schemaVersion', 'gameType', 'id', 'title', 'teams', 'categories', 'finalQuestions'];
const questionKeys = ['id', 'question', 'answer', 'explanation', 'level', 'questionMath', 'answerMath'];

export function validate(data) {
  if (!data || typeof data !== 'object') throw new Error('Spieldaten fehlen.');
  const errors = [];
  const ids = new Set();

  function checkText(value, path, max) {
    if (typeof value !== 'string' || !value.trim() || value.length > max) {
      errors.push(`${path}: Text erforderlich (max. ${max} Zeichen).`);
    }
  }

  function checkChoice(question, path) {
    const response = question.response;
    const options = response?.options;
    const correct = response?.correct;
    if (response?.type !== 'choice' || !Array.isArray(options) || options.length !== 4 ||
        !options.every(option => typeof option === 'string' && option.trim() && option.length <= 300) ||
        new Set(options.map(option => option.trim())).size !== 4) {
      errors.push(`${path}: Vier unterschiedliche Textoptionen erforderlich.`);
    }
    if (!Array.isArray(correct) || correct.length !== 1 || !Number.isInteger(correct[0]) || correct[0] < 0 || correct[0] > 3) {
      errors.push(`${path}: correct enthält genau einen Index von 0 bis 3.`);
    }
    if (Array.isArray(options) && Array.isArray(correct) && question.answer !== options[correct[0]]) {
      errors.push(`${path}: answer muss exakt der richtigen Option entsprechen.`);
    }
  }

  function checkQuestion(question, path, choice) {
    if (!question || typeof question !== 'object') {
      errors.push(`${path}: Aufgabe fehlt.`);
      return;
    }
    checkText(question.id, `${path}.id`, 80);
    if (typeof question.id !== 'string' || !/^[a-z0-9-]+$/.test(question.id) ||
        Object.hasOwn(Object.prototype, question.id) || ids.has(question.id)) {
      errors.push(`${path}: ID ungültig oder doppelt.`);
    }
    ids.add(question.id);
    checkText(question.question, `${path}.question`, 1600);
    checkText(question.answer, `${path}.answer`, 1000);
    checkText(question.explanation, `${path}.explanation`, 2000);
    if (question.level !== undefined) checkText(question.level, `${path}.level`, 80);
    if (choice) checkChoice(question, path);
    for (const key of ['questionMath', 'answerMath']) {
      if (question[key] === undefined) continue;
      try { validateMath(question[key]); }
      catch (error) { errors.push(`${path}.${key}: ${error.message}`); }
    }
    const allowed = choice ? [...questionKeys, 'response'] : questionKeys;
    if (Object.keys(question).some(key => !allowed.includes(key))) {
      errors.push(`${path}: Nicht unterstütztes Aufgabenfeld. Erlaubt: ${allowed.join(', ')}`);
    }
  }

  if (data.schemaVersion !== 1 || data.gameType !== 'quizduell') {
    errors.push('schemaVersion: 1 und gameType: "quizduell" erforderlich.');
  }
  checkText(data.id, 'id', 80);
  checkText(data.title, 'title', 100);
  if (typeof data.id !== 'string' || !/^[a-z0-9-]+$/.test(data.id)) errors.push('id: nur a–z, 0–9 und Bindestriche.');
  if (!Array.isArray(data.teams) || data.teams.length !== 2) errors.push('Genau zwei Namen: Herausforderer und Olymp.');
  else data.teams.forEach((name, index) => checkText(name, `teams[${index}]`, 40));

  // Acht Kategorien lassen auch für die sechste Runde drei freie Angebote übrig.
  const categories = Array.isArray(data.categories) ? data.categories : [];
  if (categories.length < 8 || categories.length > 20) errors.push('Quizduell braucht 8 bis 20 Kategorien mit je 3 Fragen.');
  categories.forEach((category, index) => {
    if (!category || typeof category !== 'object') {
      errors.push('Kategorie fehlt.');
      return;
    }
    checkText(category.title, `Kategorie ${index}`, 90);
    if (Object.keys(category).some(key => key !== 'title' && key !== 'questions')) {
      errors.push(`Kategorie ${index}: Nur title und questions unterstützt.`);
    }
    const questions = Array.isArray(category.questions) ? category.questions : [];
    if (questions.length !== 3) errors.push(`Kategorie ${index}: genau 3 Fragen erforderlich.`);
    questions.forEach((question, number) => checkQuestion(question, `${index}/${number}`, true));
  });

  const final = Array.isArray(data.finalQuestions) ? data.finalQuestions : [];
  if (final.length < 37 || final.length > 200) {
    errors.push('37 bis 200 Finalfragen erforderlich (bis zu 36 gespielte Fragen plus Stichfrage).');
  }
  final.forEach((question, index) => checkQuestion(question, `Finale ${index}`, false));
  if (Object.keys(data).some(key => !gameKeys.includes(key))) {
    errors.push('Nicht unterstütztes Quizduell-Feld. Keine Jeopardy-Punkte-/Timerregeln verwenden.');
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return data;
}

export function score(correct, answer) {
  return Number(Number.isInteger(answer) && answer === correct);
}

export function finalOutcome(firstScore, secondScore, remaining) {
  if (secondScore > firstScore) return 'second';
  if (secondScore + remaining < firstScore) return 'first';
  if (remaining === 0) return firstScore === secondScore ? 'tie' : 'first';
  return null;
}

export { validate as validateGame };
