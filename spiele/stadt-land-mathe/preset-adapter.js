import { createPreset, hasFields, isRecord, validateEnvelope } from '../../src/presets/schema.js';
import { LEVELS, MODES, NATURAL_OPERATIONS, OPERATION_MODELS, PRESETS, ROUND_COUNTS, TASK_ROLLS, TASK_SETS } from './content.js';
import { baseTaskSet, createSettings, currentPreset, operationProfile, operationStatus } from './game.js';
import { copyChoices } from './scorecard.js';

const gameId = 'stadt-land-mathe';
const topics = new Map(PRESETS.map(topic => [topic.id, topic]));
const builtinConfiguration = { rounds: 5, mode: 'call', time: 45, copies: 3, paperStyle: 'blank' };
const operationGenerator = 'stadt-operations';
const variantGenerator = 'stadt-task-variant';
const builtin = new Map();

for (const topic of PRESETS) {
  const title = `Klasse ${topic.grade} · ${topic.name}`;
  const model = OPERATION_MODELS[topic.id];
  if (model) {
    model.sets.forEach((set, index) => {
      builtin.set(index === 0 ? topic.id : `${topic.id}-${set.id}`, {
        title: index === 0 ? title : `${title} · ${set.name}`,
        content: { topicId: topic.id },
        generator: { id: operationGenerator, parameters: { source: 'preset', setId: set.id, limit: model.initialLimit } },
      });
    });
  } else {
    builtin.set(topic.id, { title, content: { topicId: topic.id, taskSetIndex: 0 }, generator: null });
    (TASK_SETS[topic.id] ?? []).forEach((set, index) => {
      const taskSetIndex = index + 1;
      builtin.set(`${topic.id}-satz-${taskSetIndex}`, {
        title: `${title} · ${set.label}`,
        content: { topicId: topic.id, taskSetIndex }, generator: null,
      });
    });
  }
}

function exactFields(value, fields, label) {
  if (!hasFields(value, fields)) throw new Error(`${label} enthält fehlende oder unbekannte Felder.`);
}

function applyConfiguration(settings, configuration) {
  exactFields(configuration, Object.keys(builtinConfiguration), 'Die Spielkonfiguration');
  const { rounds, mode, time, copies, paperStyle } = configuration;
  if (!ROUND_COUNTS.includes(rounds)) throw new Error('Zulässig sind 5, 8 oder 10 Runden.');
  if (typeof mode !== 'string' || !Object.hasOwn(MODES, mode)) throw new Error('Der Spielmodus ist unbekannt.');
  if (!Number.isSafeInteger(time) || time < 1) throw new Error('Die Rundenzeit muss eine positive ganze Sekundenzahl sein.');
  if (!copyChoices(rounds).includes(copies)) throw new Error('Die Bogenzahl passt nicht zur Rundenzahl.');
  if (paperStyle !== 'blank' && paperStyle !== 'printed') throw new Error('Die Bogenart ist unbekannt.');
  Object.assign(settings, configuration);
}

function validateOperations(model, limit, operations) {
  if (!Array.isArray(operations) || operations.length !== 4) throw new Error('Vier Rechenaufträge sind erforderlich.');
  for (const operation of operations) {
    exactFields(operation, ['kind', 'operand'], 'Der Rechenauftrag');
    if (typeof operation.kind !== 'string' || !Object.hasOwn(NATURAL_OPERATIONS, operation.kind)) {
      throw new Error('Die Rechenart ist unbekannt.');
    }
    if (!['number', 'string'].includes(typeof operation.operand) || !model.valid(model.parse(operation.operand), limit)) {
      throw new Error(model.invalidMessage(limit));
    }
  }
}

function validateRandomOperations(model, config) {
  const operations = config.random;
  if (!Object.keys(NATURAL_OPERATIONS).every((kind, index) => operations[index].kind === kind)) {
    throw new Error('Gewürfelte Aufgaben brauchen Plus, Minus, Mal und Geteilt in dieser Reihenfolge.');
  }
  const [add, subtract, factor, divisor] = operations.map(operation => model.parse(operation.operand));
  const { addends, subtrahends, factorPairs } = operationProfile(model, config);
  if (!addends.some(value => model.parse(value) === add) || !subtrahends.some(value => model.parse(value) === subtract)
      || !factorPairs.some(([left, right]) => model.parse(left) === factor && model.parse(right) === divisor)) {
    throw new Error('Die Operanden passen nicht zur gewählten Zufallsstufe.');
  }
}

function applyOperationGenerator(settings, model, generator) {
  if (generator?.id !== operationGenerator) throw new Error('Für dieses Thema ist der Generator stadt-operations erforderlich.');
  const parameters = generator.parameters;
  const { source, limit } = parameters;
  if (!model.limits.includes(limit)) throw new Error('Der Zahlenraum passt nicht zum gewählten Thema.');
  const config = settings.operations[settings.presetId];
  config.source = source;
  config.limit = limit;
  if (source === 'preset') {
    exactFields(parameters, ['source', 'limit', 'setId'], 'Der Generator');
    if (!model.sets.some(set => set.id === parameters.setId)) throw new Error('Der Rechensatz ist unbekannt.');
    config.setId = parameters.setId;
  } else if (source === 'custom') {
    exactFields(parameters, ['source', 'limit', 'operations'], 'Der Generator');
    validateOperations(model, limit, parameters.operations);
    config.custom = parameters.operations.map(operation => ({ ...operation }));
  } else if (source === 'random') {
    exactFields(parameters, ['source', 'limit', 'difficulty', 'operations'], 'Der Generator');
    if (typeof parameters.difficulty !== 'string' || !Object.hasOwn(LEVELS, parameters.difficulty)) throw new Error('Die Zufallsstufe ist unbekannt.');
    validateOperations(model, limit, parameters.operations);
    config.difficulty = parameters.difficulty;
    config.random = parameters.operations.map(operation => ({ ...operation }));
    validateRandomOperations(model, config);
  } else {
    throw new Error('Die Quelle der Rechenaufträge ist unbekannt.');
  }

  // Das Würfeln des Spiels berücksichtigt auch die größte wählbare Rundenzahl.
  const check = source === 'random' ? { ...settings, rounds: ROUND_COUNTS.at(-1) } : settings;
  const status = operationStatus(currentPreset(settings), check);
  if (!status.valid) throw new Error(status.text);
}

function applyTaskSet(settings, topic, content, generator) {
  exactFields(content, ['topicId', 'taskSetIndex'], 'Das Thema');
  const { taskSetIndex } = content;
  if (!Number.isInteger(taskSetIndex) || taskSetIndex < 0 || taskSetIndex > (TASK_SETS[topic.id]?.length ?? 0)) {
    throw new Error('Der Rechensatz passt nicht zum gewählten Thema.');
  }
  settings.taskSetIndex[topic.id] = taskSetIndex;
  if (generator !== null) {
    if (generator.id !== variantGenerator) throw new Error('Der Generator für diese Aufgabenvariante ist unbekannt.');
    exactFields(generator.parameters, ['variant'], 'Der Generator');
    const roll = TASK_ROLLS[topic.id]?.[taskSetIndex];
    const { variant } = generator.parameters;
    if (!roll || !Number.isInteger(variant) || variant < 0 || variant >= roll.count) {
      throw new Error('Die Aufgabenvariante ist für diesen Rechensatz ungültig.');
    }
    const base = baseTaskSet(topic, taskSetIndex);
    const candidate = { ...base, ...roll.build(variant, base) };
    settings.rolledTaskSets[topic.id] = [];
    settings.rolledTaskSets[topic.id][taskSetIndex] = candidate;
  }
  if (currentPreset(settings).items().length < settings.rounds) throw new Error('Der Rechensatz liefert zu wenige Aufgaben.');
}

function makeSettings(preset) {
  if (preset.gameId !== gameId) throw new Error('Die Vorlage gehört zu einem anderen Spiel.');
  const topic = topics.get(preset.content.topicId);
  if (!topic) throw new Error('Das Thema ist für Stadt-Land-Mathe unbekannt.');
  const settings = createSettings();
  settings.presetId = topic.id;
  settings.grade = topic.grade;
  applyConfiguration(settings, preset.configuration);
  const model = OPERATION_MODELS[topic.id];
  if (model) {
    exactFields(preset.content, ['topicId'], 'Das Thema');
    applyOperationGenerator(settings, model, preset.generator);
  } else {
    applyTaskSet(settings, topic, preset.content, preset.generator);
  }
  settings.expandedConfigs[topic.id] = true;
  return settings;
}

export function settingsFromPreset(value) {
  return makeSettings(validateEnvelope(value));
}

function validate(value) {
  const preset = validateEnvelope(value);
  makeSettings(preset);
  return preset;
}

function importLegacy(value) {
  if (!isRecord(value) || !Object.hasOwn(value, 'operations') || !Object.hasOwn(value, 'topic')) return null;
  exactFields(value, ['schemaVersion', 'id', 'topic', 'name', 'grade', 'limit', 'operations'], 'Die Pilotvorlage');
  if (value.schemaVersion !== 1) throw new Error('Diese Version der Stadt-Land-Mathe-Pilotvorlage wird nicht unterstützt.');
  if (value.grade !== 5 || value.topic !== topics.get('natural').name) throw new Error('Die Pilotvorlage braucht das Grundrechenthema für Klasse 5.');
  return validate(createPreset({
    id: value.id, gameId, title: value.name,
    content: { topicId: 'natural' },
    generator: { id: operationGenerator, parameters: { source: 'custom', limit: value.limit, operations: value.operations } },
    configuration: { ...builtinConfiguration, mode: 'timed' },
  }));
}

export const stadtAdapter = {
  gameId,
  listBuiltins: () => Array.from(builtin, ([id, { title }]) => ({ id, title })),
  builtinIds: () => Array.from(builtin.keys()),
  getBuiltin(id) {
    const fields = builtin.get(id);
    return fields ? createPreset({ gameId, id, ...structuredClone(fields), configuration: { ...builtinConfiguration } }) : null;
  },
  validate,
  importLegacy,
};
