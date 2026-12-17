import { NATURAL_OPERATIONS, OPERATION_MODELS, PRESETS, ROUND_COUNTS, TASK_SETS } from "./content.js";

export function createSettings() {
  return {
    grade: 5,
    presetId: PRESETS[0].id,
    rounds: 5,
    mode: "call",
    time: 45,
    copies: 3,
    paperStyle: "blank",
    operations: Object.fromEntries(Object.entries(OPERATION_MODELS).map(([id, model]) => [id, {
      source: "preset",
      setId: model.sets[0].id,
      limit: model.initialLimit,
      difficulty: "basic",
      random: null,
      custom: model.sets[0].operations.map(operation => ({ ...operation }))
    }])),
    taskSetIndex: {},
    rolledTaskSets: {},
    expandedConfigs: {},
    guideOpen: false
  };
}

export function baseTaskSet(preset, index) {
  const set = TASK_SETS[preset.id]?.[index - 1];
  return set ? { ...preset, ...set } : preset;
}

export function operationProfile(model, { difficulty, limit }) {
  const profile = model.randomLevels[difficulty];
  return limit === model.limits.at(-1) ? profile.widerRange ?? profile : profile;
}

function parseOperations(model, operations) {
  return operations.map(({ kind, operand }) => ({ kind, operand: model.parse(operand) }));
}

export function currentPreset(settings) {
  const preset = PRESETS.find(candidate => candidate.id === settings.presetId);
  const model = OPERATION_MODELS[preset.id];
  if (!model) {
    const index = settings.taskSetIndex[preset.id] ?? 0;
    return settings.rolledTaskSets[preset.id]?.[index] ?? baseTaskSet(preset, index);
  }

  const config = settings.operations[preset.id];
  const { source, setId, limit, custom, random } = config;
  const selected = source === "custom" ? custom : source === "random" ? random
    : model.sets.find(set => set.id === setId).operations;
  const operations = parseOperations(model, selected);
  const tenthsOnly = source === "random" && operationProfile(model, config).tenthsOnly;
  const columns = operations.map(({ kind, operand }) => ({
    title: `${NATURAL_OPERATIONS[kind].symbol} ${model.valid(operand, limit) ? model.format(operand) : "…"}`
  }));
  const invalidOperand = operations.some(({ operand }) => !model.valid(operand, limit));
  return { ...preset, columns, invalidOperand, items: () => model.candidates(operations, limit, tenthsOnly) };
}

export function operationStatus(preset, settings) {
  if (preset.invalidOperand) {
    const { limit } = settings.operations[preset.id];
    return { valid: false, text: OPERATION_MODELS[preset.id].invalidMessage(limit) };
  }
  const count = preset.items().length;
  if (count < settings.rounds) {
    const available = count === 0 ? "Keine passende Startzahl." : count === 1 ? "Nur eine passende Startzahl." : `Nur ${count} passende Startzahlen.`;
    return { valid: false, text: `${available} Ändere einen Auftrag oder wähle einen größeren Zahlenraum.` };
  }
  return { valid: true, text: `${count.toLocaleString("de-DE")} passende Startzahlen für ${settings.rounds} Runden.` };
}

export function validRoundTime(settings) {
  return settings.mode !== "timed" || (Number.isSafeInteger(settings.time) && settings.time >= 1);
}

function shuffle(items, random) {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function rollOperations(model, config, random = Math.random) {
  const { addends, subtrahends, factorPairs, tenthsOnly } = operationProfile(model, config);
  const kinds = Object.keys(NATURAL_OPERATIONS);
  const combinations = addends.flatMap(addend => subtrahends.flatMap(subtrahend =>
    factorPairs.map(([factor, divisor]) => [addend, subtrahend, factor, divisor])));
  for (const operands of shuffle(combinations, random)) {
    if (config.random?.every(({ operand }, index) => operand === operands[index])) continue;
    const operations = operands.map((operand, index) => ({ kind: kinds[index], operand }));
    if (model.candidates(parseOperations(model, operations), config.limit, tenthsOnly).length >= ROUND_COUNTS.at(-1)) {
      return operations;
    }
  }
  throw new Error("Keine passende Zufallskombination für diesen Zahlenraum.");
}

function taskColumnSignature(preset) {
  return JSON.stringify(preset.columns.map(({ title, detail = "" }) => JSON.stringify([title, detail])).sort());
}

function roundKey({ prompt, graph, answers }) {
  return JSON.stringify([prompt, graph, answers]);
}

export function rollTaskSet(base, current, roll, random = Math.random) {
  const currentSignature = taskColumnSignature(current);
  const currentRows = new Set(current.items().map(roundKey));
  const choices = shuffle(Array.from({ length: roll.count }, (_, choice) => choice), random);
  for (const choice of choices) {
    const candidate = { ...base, ...roll.build(choice, base) };
    if (taskColumnSignature(candidate) === currentSignature) continue;
    const rounds = candidate.items();
    if (rounds.length < ROUND_COUNTS.at(-1)) continue;
    if (rounds.length === currentRows.size && rounds.every(round => currentRows.has(roundKey(round)))) continue;
    return { ...candidate, items: () => rounds };
  }
  return null;
}

export function createGame(settings, previous = null, random = Math.random) {
  if (!previous && !validRoundTime(settings)) return null;
  const preset = previous?.preset ?? currentPreset(settings);
  const count = previous?.rounds.length ?? settings.rounds;
  const items = shuffle(preset.items(), random);
  if (items.length < count) return null;
  if (previous) {
    const played = previous.rounds.map(roundKey);
    const playedSet = new Set(played);
    const firstNew = items.findIndex(item => !playedSet.has(roundKey(item)));
    if (firstNew >= count) [items[0], items[firstNew]] = [items[firstNew], items[0]];
    if (firstNew < 0 && items.slice(0, count).every((item, index) => roundKey(item) === played[index])) {
      [items[0], items[1]] = [items[1], items[0]];
    }
  }
  return {
    preset, rounds: items.slice(0, count),
    index: 0, phase: settings.paperStyle === "blank" ? "headers" : "ready",
    mode: previous?.mode ?? settings.mode, seconds: previous?.seconds ?? settings.time, reviewIndex: 0
  };
}
