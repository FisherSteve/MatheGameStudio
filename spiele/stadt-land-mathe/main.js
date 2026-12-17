import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import { createCountdown } from "../../src/core/countdown.js";
import "../../src/ui/touch-input.js";
import { readStoredPreset } from "../../src/presets/storage.js";

import { KLP, LEVELS, MODES, MULTI_STEP_TOPICS, NATURAL_OPERATIONS, OPERATION_MODELS, PRESETS, ROUND_COUNTS, TASK_ROLLS, TASK_SETS, TITLE } from "./content.js";

import { baseTaskSet, createGame, createSettings, currentPreset, operationProfile, operationStatus, rollOperations, rollTaskSet as chooseTaskSet, validRoundTime } from "./game.js";

import { drawGraph } from "./graphs.js";
import { settingsFromPreset, stadtAdapter } from "./preset-adapter.js";

import { copyChoices, createScorecardPdf, scorecardCode, scorecardPreset, scorecardTitle } from "./scorecard.js";

import "../../src/ui/foundation.css";

import "./style.css";



let presetLoadError = "";
const settings = initialSettings();

const app = document.querySelector("#app");
const announcement = document.querySelector("#announcement");
const fullscreen = document.querySelector("#fullscreen");
let game = null;
let roundDeadline = 0;
let remainingSeconds = 0;
const pdfDownloads = new Map();
const countdown = createCountdown({
  onTick(remainingMs) {
    remainingSeconds = Math.ceil(remainingMs / 1000);
    renderClock();
  },
  onExpire: stopRound
});
let lastPrintedCode = "";

const escapeHtml = text => String(text).replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

function initialSettings() {
  const id = new URLSearchParams(location.search).get("vorlage");
  if (id) {
    try {
      const preset = stadtAdapter.getBuiltin(id) ?? readStoredPreset(stadtAdapter.gameId, id, stadtAdapter.validate);
      return settingsFromPreset(preset);
    } catch (error) {
      presetLoadError = `Vorlage konnte nicht geöffnet werden. ${error.message}`;
    }
  }
  return createSettings();
}

function mathHtml(text) {
  const fraction = /^(-?[0-9]+)\/([0-9]+)$/.exec(text);
  if (!fraction) return escapeHtml(text);
  return `<span class="fraction" role="math" aria-label="${fraction[1]} durch ${fraction[2]}"><span aria-hidden="true">${fraction[1]}</span><span aria-hidden="true">${fraction[2]}</span></span>`;
}

function options(values, selected) {
  return values.map(([value, label]) => `<option value="${escapeHtml(value)}"${value === selected ? " selected" : ""}>${escapeHtml(label)}</option>`).join("");
}

function topicOptions(topics, selected) {
  return Object.entries(LEVELS).map(([level, label]) => {
    const group = topics.filter(topic => topic.level === level).map(topic => [topic.id, topic.name]);
    return group.length ? `<optgroup label="${label}">${options(group, selected)}</optgroup>` : "";
  }).join("");
}

function labelHtml(column, showDetails = true) {
  return escapeHtml(column.title) + (showDetails && column.detail ? `<small>${escapeHtml(column.detail)}</small>` : "");
}

function heading(preset, showDetails = true) {
  return `<thead><tr><th scope="col" class="input-col">${escapeHtml(preset.inputLabel)}</th>
    ${preset.columns.map(column => `<th scope="col">${labelHtml(column, showDetails)}</th>`).join("")}</tr></thead>`;
}

function columnOverview(preset) {
  return preset.columns.map(column => column.title).join(" | ");
}

function renderOperationConfig(preset, status) {
  const config = settings.operations[preset.id];
  const { source, setId, limit, difficulty, custom } = config;
  const model = OPERATION_MODELS[preset.id];
  const operandAttributes = preset.id === "decimal-numbers"
    ? 'type="text" inputmode="decimal"'
    : `type="number" inputmode="numeric" min="1" max="${limit}" step="1"`;
  const operationOptions = Object.entries(NATURAL_OPERATIONS).map(([kind, operation]) =>
    [kind, `${operation.symbol} ${operation.label}`]);
  const customFields = custom.map(({ kind, operand }, index) => {
    const number = index + 1;
    return `<div class="field"><label for="operation-kind-${index}">Auftrag ${number}</label>
      <div class="operation-pair">
        <select id="operation-kind-${index}" data-operation-kind="${index}">${options(operationOptions, kind)}</select>
        <input ${operandAttributes} value="${escapeHtml(operand)}"
          data-operation-operand="${index}" aria-label="Zahl für Auftrag ${number}">
      </div>
    </div>`;
  }).join("");
  return `<details class="natural-config" id="round-config" data-preset-id="${preset.id}"${settings.expandedConfigs[preset.id] ? " open" : ""}>
    <summary>Rechenaufträge anpassen<span class="natural-overview" id="round-overview">${escapeHtml(columnOverview(preset))}</span></summary>
    <div class="natural-controls">
      <div class="fields">
        <div class="field"><label for="operation-source">Auswahl</label>
          <select id="operation-source">${options([["preset", "Voreinstellung"], ["custom", "Selbst wählen"], ["random", "Zufallsauswahl"]], source)}</select>
        </div>
        <div class="field"><label for="operation-limit">${model.limitLabel}</label>
          <select id="operation-limit">${options(model.limits.map(value => [value, `${model.minimum} bis ${value.toLocaleString("de-DE")}`]), limit)}</select>
        </div>
      </div>
      ${source === "preset" ? `<div class="field"><label for="operation-set">Rechensatz</label>
        <select id="operation-set">${options(model.sets.map(set => [set.id, set.name]), setId)}</select></div>` : ""}
      ${source === "custom" ? `<div class="fields operation-fields">${customFields}</div>` : ""}
      ${source === "random" ? `<div class="field"><label for="operation-difficulty">Schwierigkeit</label>
        <select id="operation-difficulty" aria-describedby="operation-difficulty-note">${options(Object.entries(LEVELS), difficulty)}</select>
        <p class="field-note" id="operation-difficulty-note">${escapeHtml(operationProfile(model, config).hint)}</p>
      </div>
      <div class="actions"><button type="button" class="button secondary" data-action="random-operations">Neu würfeln</button></div>` : ""}
    </div>
  </details>
  <p class="natural-status${status.valid ? "" : " invalid"}" id="operation-status" role="status">${escapeHtml(status.text)}</p>`;
}

function renderTaskSetConfig(preset) {
  const sets = TASK_SETS[preset.id] ?? [];
  if (!sets.length && !TASK_ROLLS[preset.id]?.[0]) return "";
  const index = settings.taskSetIndex[preset.id] ?? 0;
  const canRoll = Boolean(TASK_ROLLS[preset.id]?.[index]);
  const rolled = settings.rolledTaskSets[preset.id]?.[index];
  const baseLabel = settings.rolledTaskSets[preset.id]?.[0] ? "Grundform (gewürfelt)" : "Grundform";
  const choices = [[0, baseLabel], ...sets.map((set, index) => [index + 1, set.label])];
  return `<details class="natural-config" id="round-config" data-preset-id="${preset.id}"${settings.expandedConfigs[preset.id] ? " open" : ""}>
    <summary>Rechenaufträge anpassen<span class="natural-overview" id="round-overview">${escapeHtml(columnOverview(preset))}</span></summary>
    <div class="natural-controls">
      ${sets.length ? `<div class="field"><label for="task-set">Rechensatz</label>
        <select id="task-set">${options(choices, index)}</select>
      </div>` : ""}
      ${canRoll ? `<div class="actions">
        <button type="button" class="button secondary" data-action="random-task-set">Neu würfeln</button>
        ${rolled ? '<button type="button" class="screen-only" data-action="reset-task-set">Aufträge zurücksetzen</button>' : ""}
      </div>` : ""}
    </div>
  </details>`;
}

function updateOperationSummary() {
  const preset = currentPreset(settings);
  const status = operationStatus(preset, settings);
  const message = app.querySelector("#operation-status");
  app.querySelector("#round-overview").textContent = columnOverview(preset);
  message.textContent = status.text;
  message.classList.toggle("invalid", !status.valid);
  app.querySelector('[data-action="start"]').disabled = !status.valid || !validRoundTime(settings);
  app.querySelector('[data-action="pdf"]').disabled = !status.valid && settings.paperStyle === "printed";
  app.querySelector("#moderator-notes").innerHTML = moderatorNotes(preset);
  if (settings.paperStyle === "printed") app.querySelector(".preview").outerHTML = renderPreview(preset);
}

function moderatorTask(title) {
  const start = title.startsWith("Start zu ");
  const steps = (start ? title.slice("Start zu ".length) : title).split(", dann ");
  const directions = { "+": "Addiere", "−": "Subtrahiere", "·": "Multipliziere mit", ":": "Teile durch" };
  if (steps.every(step => /^[+−·:] .+/.test(step))) {
    const instructions = steps.map(step => `${directions[step[0]]} ${step.slice(2)}.`).join(" ");
    return start ? `Gesucht ist die Startzahl, mit der diese Rechenkette zum gegebenen Ergebnis führt. ${instructions}`
      : `Rechne mit der Vorgabe. ${instructions}`;
  }
  const price = /^Preis ([+−]) (\d+ %)\s*$/.exec(title);
  if (price) return `Berechne den neuen Preis mit ${price[2]} ${price[1] === "+" ? "Aufschlag" : "Rabatt"}.`;
  const power = /^Potenz \(Exp\. ([+−]) (\d+)\)$/.exec(title);
  if (power) return `Schreibe die neue Potenz auf. ${power[1] === "+" ? "Erhöhe" : "Verringere"} den Exponenten um ${power[2]}.`;
  const interval = /^(.+) < Bruch < (.+)\?$/.exec(title);
  if (interval) return `Liegt der vorgegebene Bruch zwischen ${interval[1]} und ${interval[2]}? Die Grenzen zählen nicht.`;
  const scaledMeasure = /^(Fläche|Umfang|Volumen|Grundfläche) bei (\d+) · ([abc])$/.exec(title);
  if (scaledMeasure) return `Multipliziere das Maß ${scaledMeasure[3]} mit ${scaledMeasure[2]}. Berechne dann ${scaledMeasure[1] === "Umfang" ? "den " : scaledMeasure[1] === "Volumen" ? "das " : "die "}${scaledMeasure[1]}.`;
  const fraction = /^(\d+)\/(\d+)$/.exec(title);
  if (fraction) return `Teile die ganze Größe durch ${fraction[2]}.${fraction[1] === "1" ? "" : ` Multipliziere das Ergebnis mit ${fraction[1]}.`} Gib die Einheit mit an.`;
  const named = {
    "H und E vertauschen": "Vertausche die Hunderter- und Einerziffer.",
    "(Fehlende Seite)²": "Berechne das Quadrat der fehlenden Seitenlänge.",
    "In cm und mm": "Gib die Länge in ganzen Zentimetern und restlichen Millimetern an.",
    "In m und cm": "Gib die Länge in ganzen Metern und restlichen Zentimetern an.",
    "Steigung m": "Bestimme die Steigung m der Geraden.",
    "y-Achsenabschnitt b": "Bestimme b, also den y-Wert des Schnittpunkts mit der y-Achse."
  };
  return named[title] ?? "";
}

function moderatorNotes(preset) {
  const text = preset.context || preset.description;
  const tasks = preset.columns.map(({ title, detail }) => {
    const instruction = moderatorTask(title);
    const explanation = [instruction, detail !== instruction ? detail : ""].filter(Boolean).join(" ");
    return `<dt>${escapeHtml(title)}</dt><dd>${escapeHtml(explanation || title)}</dd>`;
  }).join("");
  return `<p class="field-note">${escapeHtml(text)}</p><dl>${tasks}</dl>`;
}

function renderPreview(preset) {
  const paper = scorecardPreset(preset, settings.paperStyle);
  const topic = scorecardTitle(paper);
  const code = scorecardCode(paper, settings.rounds);
  const stale = Boolean(code && lastPrintedCode && lastPrintedCode !== code);
  const rows = Array.from({ length: settings.rounds }, () =>
    `<tr><td class="row-head"></td>${paper.columns.map(() => "<td></td>").join("")}</tr>`).join("");
  const score = `Punkte ______ / ${settings.rounds * paper.columns.length}`;
  const miniature = `<div class="mini-sheet">
    <div class="mini-title"><span>${TITLE}</span><span>${escapeHtml(topic)}</span>${code ? `<span>Bogen ${code}</span>` : ""}</div>
    <div class="mini-title mini-name"><span>Name ________________________</span><span>Korrigiert von ______________</span>${settings.copies === 3 ? `<span>${score}</span>` : ""}</div>
    <table class="mini-grid">${heading(paper)}<tbody>${rows}</tbody></table>
    ${settings.copies < 3 ? `<div class="mini-bottom">${score}</div>` : ""}
  </div>`;
  return `<aside class="panel preview" aria-label="Spielbogenvorschau">
    <div class="panel-title"><h2>Spielbogen</h2><span class="dim">DIN A4 · ${settings.copies} ${settings.copies === 1 ? "Bogen" : "Bögen"}${code ? ` · Bogen ${code}` : ""}</span></div>
    <div class="sheets" aria-hidden="true"><div class="pdf-page" data-copies="${settings.copies}">${miniature.repeat(settings.copies)}</div></div>
    ${stale ? `<p class="bottom-note field-error" role="status">Der zuletzt heruntergeladene vorgedruckte Bogen (${lastPrintedCode}) gehört zu einer anderen Einstellung. Lade Bogen ${code} für diese Partie herunter.</p>` : ""}
    <p class="bottom-note">${settings.paperStyle === "blank"
      ? "Die Auftragsfelder oben bleiben frei. Bei gleicher Rundenzahl passt dieser Bogen zu allen Themen dieser Vorlage."
      : "Die vier Aufträge stehen auf dem Bogen. Er passt zu weiteren Spielen mit denselben Aufträgen und derselben Rundenzahl."}</p>
  </aside>`;
}

function renderSetup() {
  const preset = currentPreset(settings);
  const status = OPERATION_MODELS[preset.id] ? operationStatus(preset, settings) : null;
  const valid = status?.valid !== false;
  const timeValid = validRoundTime(settings);
  const topics = PRESETS.filter(candidate => candidate.grade === settings.grade);
  const recommendedMode = preset.level === "challenge" || MULTI_STEP_TOPICS.includes(preset.id) ? "manual" : "timed";
  const modeChoices = Object.entries(MODES).map(([id, mode]) => [id, id === recommendedMode ? `${mode.label} (empfohlen)` : mode.label]);
  app.innerHTML = `
    <div class="intro"><h1 id="screen-title" tabindex="-1">Spiel vorbereiten</h1>
    <p>Wähle ein Thema und lade die Spielbögen herunter. Gespielt wird ohne Taschenrechner.</p></div>
    <div class="grid">
      <section class="panel" aria-labelledby="settings-heading">
        <h2 id="settings-heading">Einstellungen</h2>
        ${presetLoadError ? `<p class="field-note field-error" role="alert">${escapeHtml(presetLoadError)}</p>` : ""}
        <div class="field"><span class="field-title" id="grade-label">Klasse</span>
          <div class="grades" role="group" aria-labelledby="grade-label">
            ${[5, 6, 7, 8, 9, 10].map(grade => `<button type="button" data-action="grade" data-grade="${grade}" aria-label="Klasse ${grade}" aria-pressed="${grade === settings.grade}">${grade}</button>`).join("")}
          </div>
        </div>
        <div class="field"><label for="preset">Thema</label>
          <select id="preset" aria-describedby="topic-note">${topicOptions(topics, preset.id)}</select>
          <p class="field-note" id="topic-note">${escapeHtml(preset.description)}</p>
        </div>
        ${status ? renderOperationConfig(preset, status) : renderTaskSetConfig(preset)}
        <details class="natural-config moderator-guide" id="moderator-guide"${settings.guideOpen ? " open" : ""}>
          <summary>Erklärung für die Spielleitung</summary>
          <div class="natural-controls" id="moderator-notes">${moderatorNotes(preset)}</div>
        </details>
        <div class="fields">
          <div class="field"><label for="rounds">Runden</label>
            <select id="rounds">${options(ROUND_COUNTS.map(rounds => [rounds, `${rounds} Runden`]), settings.rounds)}</select></div>
          <div class="field"><label for="copies">Bögen pro DIN-A4-Seite</label>
            <select id="copies"${settings.rounds === 10 ? ' aria-describedby="copy-note"' : ""}>${options(copyChoices(settings.rounds).map(count => [count, count === 1 ? "1 Bogen" : `${count} Bögen`]), settings.copies)}</select>
            ${settings.rounds === 10 ? '<p class="field-note" id="copy-note">Bei 10 Runden bleiben maximal zwei gut beschreibbare Bögen pro Seite.</p>' : ""}</div>
          <div class="field"><label for="mode">Spielmodus</label>
            <select id="mode">${options(modeChoices, settings.mode)}</select></div>
          <div class="field"><label for="paperStyle">Auftragsfelder im PDF</label>
            <select id="paperStyle">${options([["blank", "Leer zum Eintragen"], ["printed", "Aufträge vorgedruckt"]], settings.paperStyle)}</select></div>
          ${settings.mode === "timed" ? `<div class="field"><label for="time">Sekunden pro Runde</label>
            <input id="time" class="time-input" type="number" inputmode="numeric" min="1" step="1" required
              value="${Number.isFinite(settings.time) ? settings.time : ""}" aria-invalid="${!timeValid}" aria-errormessage="time-error">
            <p class="field-note field-error" id="time-error"${timeValid ? " hidden" : ""}>Gib eine ganze Zahl ab 1 ein.</p></div>` : ""}
        </div>
        <p class="settings-note">${MODES[settings.mode].instruction}</p>
        <div class="actions">
          <button class="button secondary" type="button" id="spielbogen-pdf" data-action="pdf"${!valid && settings.paperStyle === "printed" ? " disabled" : ""}>Spielbogen als PDF</button>
          <button class="button primary" type="button" data-action="start"${valid && timeValid ? "" : " disabled"}>Spiel starten</button>
        </div>
        <p class="source">Themenvorschläge nach den Doppeljahrgängen im <a href="${KLP}" target="_blank" rel="noopener noreferrer">NRW-Kernlehrplan Mathematik</a>.</p>
      </section>
      ${renderPreview(preset)}
    </div>`;
}

function rollTaskSet() {
  const id = settings.presetId;
  const index = settings.taskSetIndex[id] ?? 0;
  const roll = TASK_ROLLS[id]?.[index];
  if (!roll) return;
  const base = baseTaskSet(PRESETS.find(preset => preset.id === id), index);
  const candidate = chooseTaskSet(base, currentPreset(settings), roll);
  if (!candidate) return;
  settings.rolledTaskSets[id] ??= [];
  settings.rolledTaskSets[id][index] = candidate;
  refreshTaskSetChoice();
}

function refreshTaskSetChoice() {
  settings.expandedConfigs[settings.presetId] = true;
  render();
  app.querySelector('[data-action="random-task-set"]').focus();
  announcement.textContent = columnOverview(currentPreset(settings));
}

function startGame(previous = null) {
  const next = createGame(settings, previous);
  if (!next) return;
  game = next;
  announcement.textContent = previous ? "Neue Partie mit denselben Aufträgen." : "";
  render();
  window.scrollTo(0, 0);
  app.querySelector("#screen-title").focus({ preventScroll: true });
}

function roundPrompt(item, isStopped) {
  const value = mathHtml(item.prompt);
  const size = item.prompt.length > 22 ? " expression long-expression"
    : item.prompt.length > 6 ? " expression" : "";
  return `<h2>${isStopped ? "Stopp!" : escapeHtml(game.preset.inputLabel)}</h2>
    <p class="value${size}">${value}</p>`;
}

function renderBoard(solution) {
  const { preset, rounds, index, phase } = game;
  const rows = rounds.map((item, row) => {
    const visible = solution || row < index || (row === index && (phase === "playing" || phase === "stopped"));
    const input = visible ? item.graph ? `Runde ${row + 1}` : mathHtml(item.prompt) : "";
    const cells = solution
      ? item.answers.map(answer => `<td>${mathHtml(answer)}</td>`).join("")
      : preset.columns.map(() => '<td class="placeholder"><span aria-hidden="true">·</span></td>').join("");
    const highlighted = !solution && phase !== "headers" && row === index ? ' class="current" aria-current="step"' : "";
    return `<tr${highlighted}><th scope="row" class="row-head">${input}</th>${cells}</tr>`;
  }).join("");
  const style = solution ? " review-board" : phase === "headers" ? " copy-board" : "";
  return `<table class="board${style}">${heading(preset)}<tbody>${rows}</tbody></table>`;
}

function clockText(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function graphPanel(index, concealed = false) {
  const graph = game.rounds[index].graph;
  const subject = game.preset.inputLabel;
  const label = graph.label ?? "Parabel im Koordinatensystem";
  const content = concealed ? `<span>${escapeHtml(subject)} verdeckt</span>`
    : `<canvas id="graph" width="1080" height="1020" role="img" aria-label="${escapeHtml(label)} · Runde ${index + 1}"></canvas>`;
  return `<div class="panel graph-paper"><div class="graph-surface${concealed ? " concealed" : ""}">${content}</div></div>`;
}

function roundFields(preset, answers) {
  return `<ul class="graph-fields">${preset.columns.map((column, index) => {
    const detail = column.detail ? `<small>${escapeHtml(column.detail)}</small>` : "";
    const answer = answers ? `<span class="graph-answer">${mathHtml(answers[index])}</span>` : "";
    return `<li><strong>${escapeHtml(column.title)}</strong>${detail}${answer}</li>`;
  }).join("")}</ul>`;
}

function renderGraphRound(button, progress, clock) {
  const { preset, rounds, index, phase, mode } = game;
  const copyHeaders = phase === "headers";
  const ready = phase === "ready" || copyHeaders;
  const stopped = phase === "stopped";
  const status = copyHeaders ? "Schreibt die vier fett gedruckten Aufträge in die freien Felder oben auf dem Bogen."
    : ready ? "Haltet den Spielbogen bereit."
    : stopped ? "Stopp! Legt die Stifte weg."
      : mode === "call" ? "Wer zuerst fertig ist, ruft „Stopp!“."
        : mode === "timed" ? "Schreibt, bis die Zeit abgelaufen ist."
          : "Schreibt, bis die Spielleitung die Runde beendet.";
  app.innerHTML = `
    <div class="intro graph-intro"><h1 id="screen-title" tabindex="-1">${escapeHtml(preset.name)}</h1>
      <p>Klasse ${preset.grade} · ${MODES[mode].label} · Ohne Taschenrechner</p>
    </div>
    <section class="graph-play" aria-label="Aktuelle Runde">
      <div class="graph-toolbar${mode === "timed" ? " timed" : ""}">
        <div><div class="stage-top"><span>${copyHeaders ? "Vor der ersten Runde" : `Runde ${index + 1} von ${rounds.length}`}</span>
          ${clock || (mode === "timed" ? '<span class="clock inactive" aria-hidden="true">0:00</span>' : "")}</div>
          <div class="progress" aria-hidden="true">${progress}</div>
        </div>
        <button type="button" class="button primary" data-action="${button[0]}">${button[1]}</button>
      </div>
      <div class="graph-grid">
        ${graphPanel(index, ready)}
        <section class="panel graph-tasks" aria-labelledby="graph-task-title">
          <h2 id="graph-task-title">${copyHeaders ? "Kopfzeile ausfüllen" : "Aufträge"}</h2>
          ${roundFields(preset)}
          <div class="graph-instructions">${copyHeaders ? "" : `<strong>Links auf dem Bogen genügt „Runde ${index + 1}“.</strong>`}<p>${status}</p></div>
        </section>
      </div>
    </section>
    <div class="play-footer"><button type="button" class="screen-only" data-action="setup">Zur Vorbereitung</button></div>`;
}

function renderRound() {
  const { index, phase, preset, rounds, mode, seconds } = game;
  const copyHeaders = phase === "headers";
  const ready = phase === "ready" || copyHeaders;
  const stopped = phase === "stopped";
  const last = index === rounds.length - 1;
  const button = ready ? ["reveal", `${preset.inputLabel.length > 16 ? "Vorgabe" : preset.inputLabel} aufdecken`]
    : stopped ? ["next", last ? "Zur Partnerkorrektur" : "Nächste Runde"]
      : ["stop", mode === "call" ? "Stopp!" : "Runde beenden"];
  const progress = rounds.map((_, row) => `<span${row < index || (row === index && !ready) ? ' class="filled"' : ""}></span>`).join("");
  const clock = mode === "timed" && !ready && !stopped
    ? `<span class="clock" id="clock" role="timer" aria-label="Verbleibende Zeit">${clockText(seconds)}</span>`
    : "";
  if (rounds[index].graph) {
    renderGraphRound(button, progress, clock);
    if (clock) renderClock();
    return;
  }
  const readyNote = `Tragt die Vorgabe links in Zeile ${index + 1} ein. Füllt die vier Felder in dieser Zeile aus.`;
  const note = copyHeaders ? "Deckt die erste Vorgabe auf, wenn alle fertig sind."
    : ready ? readyNote : stopped ? "Legt die Stifte weg."
    : MODES[mode].instruction;
  const context = preset.context ? `<p class="round-context">${escapeHtml(preset.context)}</p>` : "";
  app.innerHTML = `
    <div class="intro"><h1 id="screen-title" tabindex="-1">${escapeHtml(preset.name)}</h1>
    <p>Klasse ${preset.grade} · ${MODES[mode].label} · Ohne Taschenrechner</p></div>
    <div class="grid play-grid">
      <section class="panel stage" aria-label="Aktuelle Runde">
        <div class="stage-top"><span>${copyHeaders ? "Vor der ersten Runde" : `Runde ${index + 1} von ${rounds.length}`}</span>
          ${clock}</div>
        <div class="progress" aria-hidden="true">${progress}</div>
        <div class="prompt">${copyHeaders
          ? "<h2>Kopfzeile ausfüllen</h2><p>Schreibt die vier fett gedruckten Aufträge von links nach rechts in die freien Felder oben auf dem Bogen.</p>"
          : ready ? "<h2>Bereit für diese Runde?</h2>" : roundPrompt(rounds[index], stopped)}</div>
        <p class="round-note">${note}</p>
        <div class="actions"><button type="button" class="button primary" data-action="${button[0]}">${button[1]}</button></div>
      </section>
      <section class="panel play-table" aria-labelledby="board-title">
        <div class="panel-title"><h2 id="board-title">${copyHeaders ? "Aufträge zum Eintragen" : "Spielverlauf"}</h2><span class="dim">${rounds.length} Zeilen</span></div>
        ${context}
        <div class="play-history" tabindex="0">${renderBoard(false)}</div>
      </section>
      <section class="panel fullscreen-tasks" aria-labelledby="fullscreen-task-title">
        <div class="panel-title"><h2 id="fullscreen-task-title">${copyHeaders ? "Aufträge zum Eintragen" : "Aufträge"}</h2><span class="dim">Zeile ${index + 1}</span></div>
        ${context}
        ${roundFields(preset)}
      </section>
    </div>
    <div class="play-footer"><button type="button" class="screen-only" data-action="setup">Zur Vorbereitung</button></div>`;
  const history = app.querySelector(".play-history");
  const currentRow = history.querySelector("tr.current");
  if (currentRow && history.scrollHeight > history.clientHeight) {
    const clipped = currentRow.getBoundingClientRect().bottom - history.getBoundingClientRect().bottom;
    if (clipped > 0) history.scrollTop = Math.ceil(clipped);
  }
  if (clock) renderClock();
}

function renderExchange() {
  app.innerHTML = `<section class="panel exchange">
    <h1 id="screen-title" tabindex="-1">Bögen tauschen</h1>
    <p>Tauscht euren Spielbogen mit der Person neben euch.</p>
    <div class="actions"><button class="button primary" type="button" data-action="solutions">Lösungen aufdecken</button></div>
  </section>`;
}

function renderReview() {
  const hasGraphs = Boolean(game.rounds[0].graph);
  const points = game.rounds.length * game.preset.columns.length;
  const score = `<p class="score"><strong>1 Punkt je richtigem Feld.</strong> Zählt die Punkte und tragt sie auf dem Bogen ein. Möglich sind ${points} Punkte.</p>`;
  const solution = game.rounds[game.reviewIndex];
  const heading = `<h1 id="screen-title" tabindex="-1">Gemeinsam korrigieren</h1>
    <p>Markiert richtige Antworten. Gleichwertige Antworten zählen, wenn sie die geforderte Schreibweise erfüllen.</p>`;
  app.innerHTML = `<div class="review">
    <div class="intro${hasGraphs ? " graph-intro" : ""}">${heading}</div>
    ${hasGraphs ? `<div class="review-rounds" role="group" aria-label="Lösungsrunde auswählen">
      ${game.rounds.map((_, index) => `<button type="button" data-action="review-graph" data-index="${index}"
        aria-label="Runde ${index + 1}" aria-pressed="${index === game.reviewIndex}">${index + 1}</button>`).join("")}
    </div>
    <div class="graph-grid">
      ${graphPanel(game.reviewIndex)}
      <section class="panel graph-tasks">
        <h2>Lösungen für Runde ${game.reviewIndex + 1}</h2>
        ${roundFields(game.preset, solution.answers)}
      </section>
    </div>
    <section class="panel review-all" aria-labelledby="all-solutions">
      <h2 id="all-solutions">Alle Lösungen</h2>
      <div class="review-table-scroll" tabindex="0" role="region" aria-label="Lösungstabelle">${renderBoard(true)}</div>
      ${score}
    </section>` : `<div class="panel">${renderBoard(true)}${score}</div>`}
    <div class="actions">
      <button type="button" class="button primary" data-action="replay">Noch einmal mit diesen Aufträgen</button>
      <button type="button" class="button secondary" data-action="setup">Zur Vorbereitung</button>
    </div>
  </div>`;
}

// Ein Farbwechsel zeichnet ausschließlich das sichtbare Diagramm neu.
// Verdeckte Aufgaben, Fokus und laufende Countdown-Zeiten bleiben erhalten.
const screenMedia = matchMedia("screen");
function drawVisibleGraph() {
  const canvas = app.querySelector("#graph");
  if (!canvas) return;
  const solution = game.phase === "solutions";
  const round = game.rounds[solution ? game.reviewIndex : game.index];
  const dark = screenMedia.matches && document.documentElement.dataset.theme === "dark";
  drawGraph(canvas, round.graph, solution, dark);
}
new MutationObserver(drawVisibleGraph).observe(document.documentElement, { attributeFilter: ["data-theme"] });
screenMedia.addEventListener("change", drawVisibleGraph);

function render(focus = false) {
  const stage = !game ? "setup" : ["exchange", "solutions"].includes(game.phase) ? "review" : "game";
  document.documentElement.classList.toggle("live-view", stage !== "setup");
  for (const step of document.querySelectorAll("[data-stage]")) {
    if (step.dataset.stage === stage) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  }
  if (!game) renderSetup();
  else if (game.phase === "exchange") renderExchange();
  else if (game.phase === "solutions") renderReview();
  else renderRound();
  drawVisibleGraph();
  if (focus) document.querySelector("#screen-title").focus();
}

function stopRound() {
  if (game.phase !== "playing") return;
  countdown.reset();
  game.phase = "stopped";
  render();
  app.querySelector('[data-action="next"]').focus({ preventScroll: true });
  announcement.textContent = `Stopp. Runde ${game.index + 1} ist beendet.`;
}

function renderClock() {
  const clock = app.querySelector("#clock");
  if (clock) {
    clock.title = clock.textContent = clockText(remainingSeconds);
    clock.classList.toggle("urgent", remainingSeconds <= 5);
  }
}

function revealRound() {
  game.phase = "playing";
  if (game.mode === "timed") {
    const durationMs = game.seconds * 1000;
    roundDeadline = performance.now() + durationMs;
    countdown.start(durationMs);
  }
  render();
  if (game.phase !== "playing") return;
  app.querySelector('[data-action="stop"]').focus({ preventScroll: true });
  const round = game.rounds[game.index];
  announcement.textContent = `Runde ${game.index + 1}. ${round.graph ? `${game.preset.inputLabel} aufgedeckt.` : round.prompt}`;
}

function nextRound() {
  if (game.index + 1 === game.rounds.length) {
    game.phase = "exchange";
    render(true);
    return;
  }
  game.index++;
  game.phase = "ready";
  render();
  app.querySelector('[data-action="reveal"]').focus({ preventScroll: true });
}

document.querySelector('[data-studio-home]').addEventListener('click', event => {
  if (!game || game.phase === 'solutions' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  countdown.pause();
  const pausedAt = performance.now();
  if (!window.confirm('Laufendes Spiel beenden und zur Studio-Übersicht zurückkehren?')) {
    event.preventDefault();
    if (game.phase === 'playing' && game.mode === 'timed') {
      roundDeadline += performance.now() - pausedAt;
      countdown.resume();
    }
  }
});

function backToSetup() {
  if (game.phase !== "solutions" && !window.confirm("Laufendes Spiel beenden und zur Vorbereitung zurückkehren?")) return;
  countdown.reset();
  game = null;
  announcement.textContent = "";
  render(true);
}

function downloadScorecard() {
  const preset = currentPreset(settings);
  if (settings.paperStyle === "printed" && OPERATION_MODELS[preset.id] && !operationStatus(preset, settings).valid) return;
  const paper = scorecardPreset(preset, settings.paperStyle);
  const code = scorecardCode(paper, settings.rounds);
  const pdf = createScorecardPdf({
    title: TITLE, preset: paper, roundCount: settings.rounds, copies: settings.copies
  });
  const url = URL.createObjectURL(pdf);
  const link = document.createElement("a");
  link.href = url;
  const variant = !paper.grade ? "universell" : paper.name ? `Klasse-${paper.grade}-${preset.id}` : `Klasse-${paper.grade}`;
  link.download = `Stadt-Land-Mathe-${variant}-${settings.rounds}-Runden-${settings.copies}x${code ? `-${code}` : ""}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  if (code) {
    lastPrintedCode = code;
    app.querySelector(".preview").outerHTML = renderPreview(preset);
  }
  const release = setTimeout(() => {
    URL.revokeObjectURL(url);
    pdfDownloads.delete(url);
  }, 30000);
  pdfDownloads.set(url, release);
  announcement.textContent = "Der PDF-Download wurde gestartet.";
}

app.addEventListener("change", event => {
  const { id, value, dataset } = event.target;
  // Eine schnelle Auswahl kann noch vor dem verzögerten toggle-Ereignis eintreffen.
  const panel = event.target.closest("#round-config");
  if (panel) settings.expandedConfigs[panel.dataset.presetId] = panel.open;
  const operations = settings.operations[settings.presetId];
  const model = OPERATION_MODELS[settings.presetId];
  if (id === "preset") settings.presetId = value;
  else if (id === "mode") settings.mode = value;
  else if (id === "paperStyle") settings.paperStyle = value;
  else if (["rounds", "copies"].includes(id)) settings[id] = Number(value);
  else if (id === "operation-source") {
    operations.source = value;
    if (value === "random" && !operations.random) operations.random = rollOperations(model, operations);
  } else if (id === "operation-set") operations.setId = value;
  else if (id === "operation-limit") {
    operations.limit = Number(value);
    operations.random = operations.source === "random" ? rollOperations(model, operations) : null;
  } else if (id === "operation-difficulty") {
    operations.difficulty = value;
    operations.random = rollOperations(model, operations);
  } else if (id === "task-set") settings.taskSetIndex[settings.presetId] = Number(value);
  else if (dataset.operationKind !== undefined) {
    operations.custom[Number(dataset.operationKind)].kind = value;
    updateOperationSummary();
    return;
  } else return;
  if (!copyChoices(settings.rounds).includes(settings.copies)) settings.copies = 2;
  render();
  app.querySelector("#" + id).focus();
});

app.addEventListener("input", event => {
  const field = event.target;
  if (field.id === "time") {
    settings.time = field.valueAsNumber;
    const timeValid = validRoundTime(settings);
    field.setAttribute("aria-invalid", String(!timeValid));
    app.querySelector("#time-error").hidden = timeValid;
    const preset = currentPreset(settings);
    const presetValid = !OPERATION_MODELS[preset.id] || operationStatus(preset, settings).valid;
    app.querySelector('[data-action="start"]').disabled = !timeValid || !presetValid;
    return;
  }
  const { value, dataset } = field;
  if (dataset.operationOperand === undefined) return;
  settings.operations[settings.presetId].custom[Number(dataset.operationOperand)].operand = value;
  updateOperationSummary();
});

app.addEventListener("toggle", event => {
  if (event.target.id === "round-config") settings.expandedConfigs[event.target.dataset.presetId] = event.target.open;
  if (event.target.id === "moderator-guide") settings.guideOpen = event.target.open;
}, true);

app.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  switch (button.dataset.action) {
    case "grade": {
      const grade = Number(button.dataset.grade);
      if (grade === settings.grade) break;
      settings.grade = grade;
      settings.presetId = PRESETS.find(preset => preset.grade === grade).id;
      render();
      app.querySelector(`[data-grade="${grade}"]`).focus();
      break;
    }
    case "random-operations": {
      const operations = settings.operations[settings.presetId];
      operations.random = rollOperations(OPERATION_MODELS[settings.presetId], operations);
      updateOperationSummary();
      announcement.textContent = columnOverview(currentPreset(settings));
      break;
    }
    case "random-task-set":
      rollTaskSet();
      break;
    case "reset-task-set": {
      const id = settings.presetId;
      delete settings.rolledTaskSets[id][settings.taskSetIndex[id] ?? 0];
      refreshTaskSetChoice();
      break;
    }
    case "pdf": downloadScorecard(); break;
    case "start": startGame(); break;
    case "replay": startGame(game); break;
    case "reveal": revealRound(); break;
    case "stop": stopRound(); break;
    case "next": nextRound(); break;
    case "setup": backToSetup(); break;
    case "solutions":
      game.phase = "solutions";
      render(true);
      break;
    case "review-graph":
      game.reviewIndex = Number(button.dataset.index);
      render();
      app.querySelector(`[data-index="${game.reviewIndex}"]`).focus({ preventScroll: true });
      break;
  }
});

function syncPresentationButton() {
  const nativeActive = Boolean(document.fullscreenElement);
  const presentationActive = document.documentElement.classList.contains("presentation-view");
  document.documentElement.classList.toggle("fullscreen-layout", nativeActive || presentationActive);
  fullscreen.textContent = nativeActive ? "Vollbild beenden"
    : presentationActive ? "Großansicht beenden"
      : document.fullscreenEnabled ? "Vollbild" : "Großansicht";
}

fullscreen.addEventListener("click", async () => {
  const page = document.documentElement;
  if (page.classList.contains("presentation-view")) {
    page.classList.remove("presentation-view");
    syncPresentationButton();
    return;
  }
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await page.requestFullscreen();
    else page.classList.add("presentation-view");
  } catch {
    if (!document.fullscreenElement) {
      page.classList.add("presentation-view");
      announcement.textContent = "Großansicht aktiv.";
    }
  }
  syncPresentationButton();
});
document.addEventListener("fullscreenchange", syncPresentationButton);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && document.documentElement.classList.contains("presentation-view")) {
    document.documentElement.classList.remove("presentation-view");
    syncPresentationButton();
  }
});

window.addEventListener("pagehide", event => {
  if (event.persisted) countdown.reset();
  else countdown.dispose();
  for (const [url, release] of pdfDownloads) {
    clearTimeout(release);
    URL.revokeObjectURL(url);
  }
  pdfDownloads.clear();
});

window.addEventListener("pageshow", event => {
  if (!event.persisted) return;
  syncPresentationButton();
  if (game?.phase !== "playing" || game.mode !== "timed") return;
  const remainingMs = roundDeadline - performance.now();
  if (remainingMs > 0) countdown.start(remainingMs);
  else stopRound();
});

syncPresentationButton();
render();
