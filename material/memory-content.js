import { PRESETS } from '../spiele/stadt-land-mathe/content.js';
import { shuffle } from '../src/core/choice-order.js';
import { reduceFraction } from '../src/math/rational.js';

const source = PRESETS.find(({ id }) => id === 'fraction-decimal-percent');
const rows = source.items();
export const MEMORY_MAX_PAIRS = rows.length;
export const MEMORY_MAX_SEED = 4_294_967_295;

const representations = {
  decimal: { index: 1, label: 'Dezimalzahl', pattern: /^(-?)(\d+)(?:,(\d{1,2}))?$/ },
  percent: { index: 2, label: 'Prozentzahl', pattern: /^(-?)(\d+)(?:,(\d{1,2}))? %$/ },
};

function fractionKey(numerator, denominator) {
  const reduced = reduceFraction(numerator, denominator);
  return `${reduced.numerator}/${reduced.denominator}`;
}

function equivalentKey(text, representation) {
  const match = representations[representation].pattern.exec(text);
  if (!match) throw new Error('Die Inhaltsbibliothek enthält eine ungültige Darstellung.');
  const [, sign, integer, decimal = ''] = match;
  const factor = 10 ** decimal.length;
  const numerator = Number(integer) * factor + Number(decimal);
  return fractionKey(sign ? -numerator : numerator, factor * (representation === 'percent' ? 100 : 1));
}

function availablePairs(representation) {
  const seen = new Set();
  return rows.map(({ prompt, answers }) => {
    const match = /^(-?\d+)\/(\d+)$/.exec(prompt);
    if (!match) throw new Error('Die Inhaltsbibliothek enthält einen ungültigen Bruch.');
    const [, numerator, denominator] = match;
    const value = fractionKey(Number(numerator), Number(denominator));
    const text = answers[representations[representation].index];
    if (equivalentKey(text, representation) !== value || seen.has(value)) {
      throw new Error('Die Inhaltsbibliothek muss für jeden Wert genau ein passendes Paar liefern.');
    }
    seen.add(value);
    return {
      value,
      fraction: { kind: 'fraction', text: prompt, numerator, denominator },
      other: { kind: representation, text },
    };
  });
}

export function createMemorySet({ count, representation, seed }) {
  if (!Object.hasOwn(representations, representation)) {
    throw new Error('Wähle Dezimalzahlen oder Prozentzahlen aus.');
  }
  if (!Number.isInteger(count) || count < 2 || count > MEMORY_MAX_PAIRS) {
    throw new Error(`Wähle eine ganze Paarzahl von 2 bis ${MEMORY_MAX_PAIRS}.`);
  }
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > MEMORY_MAX_SEED) {
    throw new Error('Der Mischschlüssel muss eine ganze Zahl von 1 bis 4.294.967.295 sein.');
  }

  let state = seed;
  const random = () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
  const selected = shuffle(availablePairs(representation), random).slice(0, count);
  const cards = shuffle(selected.flatMap(({ fraction, other }) => [fraction, other]), random);

  // The card labels follow the final shuffled order. They do not encode the matching partner.
  cards.forEach((card, index) => {
    card.id = `K${String(index + 1).padStart(2, '0')}`;
  });
  const order = new Map(cards.map((card, index) => [card.id, index]));
  const pairs = selected.sort((left, right) => order.get(left.fraction.id) - order.get(right.fraction.id));
  return { cards, pairs, otherLabel: representations[representation].label };
}

export function paginateMemory({ cards, pairs }) {
  const cardPages = [];
  const solutionPages = [];
  for (let index = 0; index < cards.length; index += 12) cardPages.push(cards.slice(index, index + 12));
  for (let index = 0; index < pairs.length; index += 10) solutionPages.push(pairs.slice(index, index + 10));
  return { cardPages, solutionPages };
}
