/** @jsxRuntime classic */
import React from './vendor/react.js'
import { createCountdown } from '../../src/core/countdown.js'
import { readStoredPreset } from '../../src/presets/storage.js'
import { setupStudioHome } from '../../src/ui/studio-home.js'
import { GAME_MODES, EZ_PRESETS, visibleModeEntries, visiblePresets } from './content.js'
import {
  GEOMETRY_ALL_SHAPES_MASK, GEOMETRY_ALL_SOLIDS_MASK, GEOMETRY_SHAPES, GEOMETRY_SOLIDS,
  SMART_LAW_FAMILIES, clampNumber, formatApproxCardCombinations, makeCardSeed, makeSeed, normalizeParams,
} from './math.js'
import { createCardSet, findMatchingPreset, paperStartCode, paramsEqual, parseGameCode, parseSetFile, serializeSetFile } from './codes.js'
import { PaperLoader } from './paper-loader.jsx'
import {
  buildDrawQueue, countBingoPatterns, evaluateCard, formatRuleList, getBingoSortAge, getDrawnKeys,
  getRulesError, getSolutionLabel, parseCardList, physicalCardOrder, sortBingoRows, summarizeBingoRows,
  summarizeCards, validatePools,
} from './game.js'
import { readStoredScoreboard, writeStoredScoreboard } from './storage.js'
import { describeBingoSettings, exportBingoPdf } from './pdf.js'
import { boardNumber, buildSelfFillRound, rerollSelfFillNumber } from './self-fill.js'
import { SelfFillBoard, SelfFillLineCheck, SelfFillSetup } from './self-fill-view.jsx'
import { BingoExample, BingoMark, Countdown, Icon, TimeControls, intervalMs, validInterval } from './controls.jsx'
import { ScoreboardTransfer } from './scoreboard-transfer.jsx'
import { BingoCard, BoardTask, figureInstruction, renderCardEntry, renderTask } from './rendering.jsx'
import { bingoAdapter, loadBingoPreset } from './preset-adapter.js'

const { useEffect, useMemo, useState } = React;

function NumberInput({ label, value, setValue, min = 1, max = 999 }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-600">{label}</span>
      <input type="number" value={value} min={min} max={max} onChange={e => setValue(e.target.value)}
        className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
    </label>
  );
}

function App() {
  const [view, setView] = useState('home');
  const headingRef = React.useRef(null);
  const initialView = React.useRef(true);
  const presentationRef = React.useRef(null);
  const fullButtonRef = React.useRef(null);
  const returnToPlay = React.useRef(false);
  const stageRef = React.useRef(null);
  const rulesRef = React.useRef(null);
  const checkDetailsRef = React.useRef(null);
  const [gameMode, setGameMode] = useState('multiplication');
  const [sidesInput, setSidesInput] = useState('6');
  const [gridSizeInput, setGridSizeInput] = useState('4');
  const [cardCountInput, setCardCountInput] = useState('4');
  const [cardSeed, setCardSeed] = useState(makeCardSeed);
  const [roundSeedInput, setRoundSeedInput] = useState('');
  const [activeRoundSeed, setActiveRoundSeed] = useState('');
  const [gameCodeInput, setGameCodeInput] = useState('');
  const [loadMethod, setLoadMethod] = useState('code');
  const loadedSetRef = React.useRef(null);
  const [codeError, setCodeError] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [cards, setCards] = useState([]);
  const [activeCardSet, setActiveCardSet] = useState(null);
  const [fillDraft, setFillDraft] = useState({ grid: 3, count: '30', presetId: 'mul-02' });
  const [selfFill, setSelfFill] = useState(null);
  const [fillCheck, setFillCheck] = useState(null);
  const lastManualDraw = React.useRef(-Infinity);
  const [loadNotice, setLoadNotice] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [drawQueue, setDrawQueue] = useState([]);
  const [history, setHistory] = useState([]);
  const [roundStarted, setRoundStarted] = useState(false);
  const [roundId, setRoundId] = useState('');
  const [error, setError] = useState('');
  const [rollKey, setRollKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [timerValue, setTimerValue] = useState(5);
  const [timerUnit, setTimerUnit] = useState('s');
  const [timerCountdown, setTimerCountdown] = useState(null);
  const [showLastSolution, setShowLastSolution] = useState(false);
  const countdownRef = React.useRef(null);
  const rollDiceRef = React.useRef(null);
  const cardCheckRef = React.useRef(null);
  const copyRequestRef = React.useRef(0);
  const fileRequestRef = React.useRef(0);
  const downloadUrls = React.useRef(new Map());
  const [pendingSetFile, setPendingSetFile] = useState(null);
  const [fileMessage, setFileMessage] = useState('');

  const [scaleMode, setScaleMode] = useState('k1only');
  const [scaleK1Input, setScaleK1Input] = useState('2');
  const [scaleK2Input, setScaleK2Input] = useState('3');
  const [scaleK3Input, setScaleK3Input] = useState('5');
  const [fractionTaskType, setFractionTaskType] = useState('reduce');
  const [fractionShape, setFractionShape] = useState('any');
  const [fractionMixedNumbers, setFractionMixedNumbers] = useState(false);
  const [termTopic, setTermTopic] = useState('mixed');
  const [termDifficulty, setTermDifficulty] = useState(2);
  const [termVariables, setTermVariables] = useState('x');
  const [termCoeffMax, setTermCoeffMax] = useState(5);
  const [termNegatives, setTermNegatives] = useState(true);
  const [termConstants, setTermConstants] = useState(true);
  const [termPowers, setTermPowers] = useState(false);
  const [eqType, setEqType] = useState('mixed');
  const [eqDifficulty, setEqDifficulty] = useState(2);
  const [eqMin, setEqMin] = useState(-10);
  const [eqMax, setEqMax] = useState(10);
  const [eqAllowNegative, setEqAllowNegative] = useState(true);
  const [eqAllowNegativeNumbers, setEqAllowNegativeNumbers] = useState(false);
  const [eqCoeffMax, setEqCoeffMax] = useState(7);
  const [eqConstantMax, setEqConstantMax] = useState(15);
  const [eqBrackets, setEqBrackets] = useState(true);
  const [eqVariable, setEqVariable] = useState('x');
  const [vertexRange, setVertexRange] = useState(6);
  const [vertexCoeffMax, setVertexCoeffMax] = useState(3);
  const [vertexAllowNegativeA, setVertexAllowNegativeA] = useState(true);
  const [vertexTaskType, setVertexTaskType] = useState('vertex');
  const [powerRootMaxBase, setPowerRootMaxBase] = useState(20);
  const [powerRootType, setPowerRootType] = useState('mixed');
  const [percentMaxBase, setPercentMaxBase] = useState(200);
  const [percentMaxRate, setPercentMaxRate] = useState(90);
  const [percentType, setPercentType] = useState('mixed');
  const [linearFunctionSlopeMax, setLinearFunctionSlopeMax] = useState(5);
  const [linearFunctionXMin, setLinearFunctionXMin] = useState(-5);
  const [linearFunctionXMax, setLinearFunctionXMax] = useState(10);
  const [linearFunctionBMax, setLinearFunctionBMax] = useState(10);
  const [linearFunctionNegativeSlopes, setLinearFunctionNegativeSlopes] = useState(true);
  const [linearFunctionNegativeIntercepts, setLinearFunctionNegativeIntercepts] = useState(true);
  const [linearFunctionTaskType, setLinearFunctionTaskType] = useState('yValue');
  const [geometryTaskType, setGeometryTaskType] = useState('mixed');
  const [geometryLabelMode, setGeometryLabelMode] = useState('mixed');
  const [geometryAnswerMode, setGeometryAnswerMode] = useState('equationResult');
  const [geometryShapeMask, setGeometryShapeMask] = useState(GEOMETRY_ALL_SHAPES_MASK);
  const [geometrySolidTaskType, setGeometrySolidTaskType] = useState('mixed');
  const [geometrySolidLabelMode, setGeometrySolidLabelMode] = useState('mixed');
  const [geometrySolidAnswerMode, setGeometrySolidAnswerMode] = useState('equationResult');
  const [geometrySolidMask, setGeometrySolidMask] = useState(GEOMETRY_ALL_SOLIDS_MASK);
  const [pythagorasMaxSide, setPythagorasMaxSide] = useState(20);
  const [pythagorasTaskType, setPythagorasTaskType] = useState('mixed');
  const [pythagorasLabels, setPythagorasLabels] = useState('abc');
  const [smartLevel, setSmartLevel] = useState('easy');
  const [smartFamily, setSmartFamily] = useState('mixed');
  const [activeCardMode, setActiveCardMode] = useState('all');
  const [activeCardCount, setActiveCardCount] = useState(30);
  const [activeCardOffset, setActiveCardOffset] = useState(0);
  const [activeCardManualInput, setActiveCardManualInput] = useState('');

  const [bingoRules, setBingoRules] = useState({ rows: true, cols: true, diags: true, corners: false, fullHouse: false });
  const [bingosToWin, setBingosToWin] = useState(3);
  const [winnerName, setWinnerName] = useState('');
  const [winnerCard, setWinnerCard] = useState('');
  const [candidateFilter, setCandidateFilter] = useState('');
  const [showAllCandidates, setShowAllCandidates] = useState(false);
  const [initialPoints] = useState(() => readStoredScoreboard());
  const [scoreboard, setScoreboard] = useState(() => initialPoints.entries);
  const [storageNotice, setStorageNotice] = useState(() => initialPoints.notice);
  const previousPointsRef = React.useRef(scoreboard);

  const params = useMemo(() => normalizeParams({
    n: sidesInput, grid: gridSizeInput, cards: cardCountInput,
    k1: scaleK1Input, k2: scaleK2Input, k3: scaleK3Input, scaleMode, fractionTaskType, fractionShape, fractionMixedNumbers,
    termTopic, termDifficulty, termVariables, termCoeffMax, termNegatives, termConstants, termPowers,
    eqType, eqDifficulty, eqMin, eqMax, eqAllowNegative, eqAllowNegativeNumbers, eqCoeffMax, eqConstantMax, eqBrackets, eqVariable,
    vertexRange, vertexCoeffMax, vertexAllowNegativeA, vertexTaskType,
    powerRootMaxBase, powerRootType,
    percentMaxBase, percentMaxRate, percentType,
    linearFunctionSlopeMax, linearFunctionXMin, linearFunctionXMax, linearFunctionBMax, linearFunctionNegativeSlopes, linearFunctionNegativeIntercepts, linearFunctionTaskType,
    geometryTaskType, geometryLabelMode, geometryAnswerMode, geometryShapeMask,
    geometrySolidTaskType, geometrySolidLabelMode, geometrySolidAnswerMode, geometrySolidMask,
    pythagorasMaxSide, pythagorasTaskType, pythagorasLabels, smartLevel, smartFamily
  }), [sidesInput, gridSizeInput, cardCountInput, scaleK1Input, scaleK2Input, scaleK3Input, scaleMode, fractionTaskType, fractionShape, fractionMixedNumbers, termTopic, termDifficulty, termVariables, termCoeffMax, termNegatives, termConstants, termPowers, eqType, eqDifficulty, eqMin, eqMax, eqAllowNegative, eqAllowNegativeNumbers, eqCoeffMax, eqConstantMax, eqBrackets, eqVariable, vertexRange, vertexCoeffMax, vertexAllowNegativeA, vertexTaskType, powerRootMaxBase, powerRootType, percentMaxBase, percentMaxRate, percentType, linearFunctionSlopeMax, linearFunctionXMin, linearFunctionXMax, linearFunctionBMax, linearFunctionNegativeSlopes, linearFunctionNegativeIntercepts, linearFunctionTaskType, geometryTaskType, geometryLabelMode, geometryAnswerMode, geometryShapeMask, geometrySolidTaskType, geometrySolidLabelMode, geometrySolidAnswerMode, geometrySolidMask, pythagorasMaxSide, pythagorasTaskType, pythagorasLabels, smartLevel, smartFamily]);

  const longGameCode = activeCardSet?.longCode || '';
  const draftChanged = activeCardSet && (activeCardSet.mode !== gameMode || activeCardSet.cardSeed !== cardSeed.trim() || !paramsEqual(activeCardSet.params, params, gameMode));
  const draftPreset = EZ_PRESETS.find(preset => preset.id === selectedPresetId);
  const matchesDraftPreset = draftPreset && draftPreset.mode === gameMode && draftPreset.cardSeed === cardSeed.trim() && paramsEqual(normalizeParams(draftPreset.params), params, gameMode);
  const modeDef = GAME_MODES[gameMode];
  const modeUsesN = ['multiplication', 'fractions', 'primes'].includes(gameMode);
  const activeGame = selfFill || activeCardSet;
  const activeMode = activeGame?.mode || gameMode;
  const activeParams = activeGame?.params || params;
  const activeModeDef = GAME_MODES[activeMode];
  const activePreset = activeCardSet && findMatchingPreset(activeCardSet.mode, activeCardSet.params, activeCardSet.cardSeed);
  const activeSetLabel = selfFill ? `${activeModeDef.label} · ${activeParams.grid}×${activeParams.grid} selbst eintragen`
    : activeCardSet?.studioPresetTitle || activePreset?.label || `${activeModeDef.label} · ${cards.length} Karten · ${activeParams.grid}×${activeParams.grid}`;
  const poolInfo = useMemo(() => {
    try { return validatePools(gameMode, params).stats; }
    catch (err) { return { totalTasks: 0, uniqueTargets: 0, approxCards: 0, duplicateTasksRemoved: 0, error: err.message }; }
  }, [gameMode, params]);
  const currentDraw = history[0] || null;
  const roundPoolInfo = useMemo(() => {
    if (!activeCardSet) return poolInfo;
    return validatePools(activeCardSet.mode, activeCardSet.params).stats;
  }, [activeCardSet, poolInfo]);
  const previousDraw = history[1] || null;
  const previousSolution = previousDraw ? getSolutionLabel(previousDraw, activeMode) : '';
  const activeCardNumbers = useMemo(() => {
    if (!cards.length || activeCardMode === 'all') return cards.map(card => card.id);
    if (activeCardMode === 'manual') return Array.from(parseCardList(activeCardManualInput, cards.length)).sort((a, b) => a - b);
    const order = physicalCardOrder(cards);
    const count = clampNumber(activeCardCount, 1, Math.max(1, cards.length), Math.min(30, cards.length));
    const offset = clampNumber(activeCardOffset, 0, Math.max(0, cards.length), 0);
    return order.slice(offset, Math.min(order.length, offset + count));
  }, [cards, activeCardMode, activeCardManualInput, activeCardCount, activeCardOffset]);
  const activeCardIds = useMemo(() => new Set(activeCardNumbers), [activeCardNumbers]);
  const activeCards = useMemo(() => cards.filter(card => activeCardIds.has(card.id)), [cards, activeCardIds]);
  const drawnKeys = useMemo(() => getDrawnKeys(history), [history]);
  const previousDrawnKeys = useMemo(() => getDrawnKeys(history.slice(1)), [history]);
  const bingoState = useMemo(() => {
    const rows = activeCards.map(card => {
      const count = evaluateCard({ cardNumber: card.id, cards: [card], activeCardIds, drawnKeys, rules: bingoRules, size: activeParams.grid, threshold: bingosToWin }).count;
      const previousCount = countBingoPatterns(card, previousDrawnKeys, bingoRules, activeParams.grid);
      return { cardId: card.id, count, previousCount, added: Math.max(0, count - previousCount), sortAge: getBingoSortAge(card, history, bingoRules, activeParams.grid, count) };
    });
    const bingoRows = sortBingoRows(rows.filter(r => r.count > 0));
    const winRows = sortBingoRows(rows.filter(r => !getRulesError(bingoRules, activeParams.grid, bingosToWin) && r.count >= bingosToWin));
    const newBingoRows = sortBingoRows(rows.filter(r => r.added > 0));
    const newWinRows = sortBingoRows(rows.filter(r => !getRulesError(bingoRules, activeParams.grid, bingosToWin) && r.count >= bingosToWin && r.previousCount < bingosToWin));
    return {
      rows,
      bingoRows,
      winRows,
      bingoCards: bingoRows.map(r => r.cardId),
      winCards: winRows.map(r => r.cardId),
      newBingoRows,
      newWinCards: newWinRows.map(r => r.cardId)
    };
  }, [activeCards, history, drawnKeys, previousDrawnKeys, bingoRules, activeParams.grid, bingosToWin]);
  const bingoHintLimit = 20;
  const bingoText = bingoState.bingoRows.length
    ? `Bingo möglich (${bingoState.bingoRows.length}): ${summarizeBingoRows(bingoState.bingoRows, { limit: bingoHintLimit })}`
    : 'Noch kein rechnerisches Bingo.';
  const bingoNewText = bingoState.newBingoRows.length
    ? `Gerade neu (${bingoState.newBingoRows.length}): ${summarizeBingoRows(bingoState.newBingoRows, { showAdded: true, limit: bingoHintLimit })}`
    : '';
  const winText = bingoState.winRows.length
    ? `Sieg möglich (${bingoState.winRows.length}): ${summarizeCards(bingoState.winCards, bingoHintLimit)}`
    : '';
  const winNewText = bingoState.newWinCards.length
    ? `Neuer Sieg (${bingoState.newWinCards.length}): ${summarizeCards(bingoState.newWinCards, bingoHintLimit)}`
    : '';
  const winnerCheck = useMemo(() => evaluateCard({ cardNumber: winnerCard, cards, activeCardIds, drawnKeys, rules: bingoRules, size: activeParams.grid, threshold: bingosToWin }), [winnerCard, cards, activeCardIds, drawnKeys, bingoRules, activeParams.grid, bingosToWin]);
  const alreadyAwarded = scoreboard.some(row => row.wins.some(win => win.roundId === roundId && win.card === winnerCheck.cardNo));
  const rulesError = getRulesError(bingoRules, activeParams.grid, bingosToWin);
  const manualSelection = useMemo(() => parseCardList(activeCardManualInput, cards.length), [activeCardManualInput, cards.length]);
  const selectionError = activeCardMode === 'manual' && manualSelection.error ? manualSelection.error : cards.length && !activeCards.length ? 'Wähle mindestens eine aktive Karte.' : '';
  const rulesText = formatRuleList(bingoRules);
  const canDraw = roundStarted && drawQueue.length > 0;
  const canStartRound = !!selfFill || (cards.length > 0 && !rulesError && !selectionError);
  const timerMs = intervalMs(timerValue, timerUnit);
  const autoRunning = timerEnabled && canDraw && validInterval(timerMs);
  const playing = view === 'play' && !!activeGame;
  const showingNumbers = selfFill && (!roundStarted || fillCheck);

  useEffect(() => {
    // Beim Start bleiben auch unlesbare Altwerte für eine Wiederherstellung erhalten.
    if (previousPointsRef.current === scoreboard) return;
    previousPointsRef.current = scoreboard;
    if (!initialPoints.canWrite) return;
    const saved = writeStoredScoreboard(scoreboard);
    setStorageNotice(saved ? '' : 'Punkte konnten nicht dauerhaft gespeichert werden. Sie bleiben in diesem geöffneten Fenster erhalten und gehen beim Neuladen verloren.');
  }, [scoreboard]);

  useEffect(() => {
    if (!validInterval(timerMs) || (roundStarted && !canDraw)) {
      setTimerEnabled(false);
    }
    if (!autoRunning) {
      setTimerCountdown(null);
      return;
    }
    const ms = timerMs;
    const countdown = createCountdown({
      intervalMs: 100,
      onTick: remaining => setTimerCountdown(Math.ceil(remaining)),
      onExpire: () => rollDiceRef.current(),
      // Die Anzeige aktualisiert sich alle 100 ms. Die Ziehung hält auch andere Intervalle exakt ein.
      setInterval: (tick, period) => ({
        display: window.setInterval(tick, period),
        deadline: window.setTimeout(tick, Math.ceil(ms)),
      }),
      clearInterval: ({ display, deadline }) => {
        window.clearInterval(display);
        window.clearTimeout(deadline);
      },
    });
    countdownRef.current = countdown;
    countdown.start(ms);

    const suspend = () => countdown.reset();
    const restore = event => {
      if (event.persisted && countdownRef.current === countdown) countdown.start(ms);
    };
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', restore);
    return () => {
      countdown.dispose();
      countdownRef.current = null;
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('pageshow', restore);
    };
  }, [autoRunning, timerMs, drawQueue, roundStarted, canDraw]);

  useEffect(() => {
    const urls = downloadUrls.current;
    function releaseDownloads() {
      for (const [url, handle] of urls) {
        clearTimeout(handle);
        URL.revokeObjectURL(url);
      }
      urls.clear();
    }
    window.addEventListener('pagehide', releaseDownloads);
    return () => {
      window.removeEventListener('pagehide', releaseDownloads);
      releaseDownloads();
    };
  }, []);

  function applyParsedGame(parsed) {
    setSelectedPresetId('');
    setGameMode(parsed.mode);
    setSidesInput(String(parsed.params.n));
    setGridSizeInput(String(parsed.params.grid));
    setCardCountInput(String(parsed.params.cards));
    setCardSeed(parsed.cardSeed);
    setScaleMode(parsed.params.scaleMode);
    setScaleK1Input(String(parsed.params.k1));
    setScaleK2Input(String(parsed.params.k2));
    setScaleK3Input(String(parsed.params.k3));
    setFractionTaskType(parsed.params.fractionTaskType);
    setFractionShape(parsed.params.fractionShape);
    setFractionMixedNumbers(parsed.params.fractionMixedNumbers);
    setTermTopic(parsed.params.termTopic);
    setTermDifficulty(parsed.params.termDifficulty);
    setTermVariables(parsed.params.termVariables);
    setTermCoeffMax(parsed.params.termCoeffMax);
    setTermNegatives(parsed.params.termNegatives);
    setTermConstants(parsed.params.termConstants);
    setTermPowers(parsed.params.termPowers);
    setEqType(parsed.params.eqType);
    setEqDifficulty(parsed.params.eqDifficulty);
    setEqMin(parsed.params.eqMin);
    setEqMax(parsed.params.eqMax);
    setEqAllowNegative(parsed.params.eqAllowNegative);
    setEqAllowNegativeNumbers(parsed.params.eqAllowNegativeNumbers);
    setEqCoeffMax(parsed.params.eqCoeffMax);
    setEqConstantMax(parsed.params.eqConstantMax);
    setEqBrackets(parsed.params.eqBrackets);
    setEqVariable(parsed.params.eqVariable);
    setVertexRange(parsed.params.vertexRange);
    setVertexCoeffMax(parsed.params.vertexCoeffMax);
    setVertexAllowNegativeA(parsed.params.vertexAllowNegativeA);
    setVertexTaskType(parsed.params.vertexTaskType);
    setPowerRootMaxBase(parsed.params.powerRootMaxBase);
    setPowerRootType(parsed.params.powerRootType);
    setPercentMaxBase(parsed.params.percentMaxBase);
    setPercentMaxRate(parsed.params.percentMaxRate);
    setPercentType(parsed.params.percentType);
    setLinearFunctionSlopeMax(parsed.params.linearFunctionSlopeMax);
    setLinearFunctionXMin(parsed.params.linearFunctionXMin);
    setLinearFunctionXMax(parsed.params.linearFunctionXMax);
    setLinearFunctionBMax(parsed.params.linearFunctionBMax);
    setLinearFunctionNegativeSlopes(parsed.params.linearFunctionNegativeSlopes);
    setLinearFunctionNegativeIntercepts(parsed.params.linearFunctionNegativeIntercepts);
    setLinearFunctionTaskType(parsed.params.linearFunctionTaskType);
    setGeometryTaskType(parsed.params.geometryTaskType);
    setGeometryLabelMode(parsed.params.geometryLabelMode);
    setGeometryAnswerMode(parsed.params.geometryAnswerMode);
    setGeometryShapeMask(parsed.params.geometryShapeMask);
    setGeometrySolidTaskType(parsed.params.geometrySolidTaskType);
    setGeometrySolidLabelMode(parsed.params.geometrySolidLabelMode);
    setGeometrySolidAnswerMode(parsed.params.geometrySolidAnswerMode);
    setGeometrySolidMask(parsed.params.geometrySolidMask);
    setPythagorasMaxSide(parsed.params.pythagorasMaxSide);
    setPythagorasTaskType(parsed.params.pythagorasTaskType);
    setPythagorasLabels(parsed.params.pythagorasLabels);
    setSmartLevel(parsed.params.smartLevel || 'easy');
    setSmartFamily(parsed.params.smartFamily || 'mixed');
  }

  function applyPresetSettings(preset) {
    const presetParams = normalizeParams(preset.params);
    setSelectedPresetId(preset.id);
    setGameMode(preset.mode);
    setSidesInput(String(presetParams.n));
    setGridSizeInput(String(presetParams.grid));
    setCardCountInput(String(presetParams.cards));
    setCardSeed(preset.cardSeed);
    setScaleMode(presetParams.scaleMode);
    setScaleK1Input(String(presetParams.k1));
    setScaleK2Input(String(presetParams.k2));
    setScaleK3Input(String(presetParams.k3));
    setFractionTaskType(presetParams.fractionTaskType);
    setFractionShape(presetParams.fractionShape);
    setFractionMixedNumbers(presetParams.fractionMixedNumbers);
    setTermTopic(presetParams.termTopic);
    setTermDifficulty(presetParams.termDifficulty);
    setTermVariables(presetParams.termVariables);
    setTermCoeffMax(presetParams.termCoeffMax);
    setTermNegatives(presetParams.termNegatives);
    setTermConstants(presetParams.termConstants);
    setTermPowers(presetParams.termPowers);
    setEqType(presetParams.eqType);
    setEqDifficulty(presetParams.eqDifficulty);
    setEqMin(presetParams.eqMin);
    setEqMax(presetParams.eqMax);
    setEqAllowNegative(presetParams.eqAllowNegative);
    setEqAllowNegativeNumbers(presetParams.eqAllowNegativeNumbers);
    setEqCoeffMax(presetParams.eqCoeffMax);
    setEqConstantMax(presetParams.eqConstantMax);
    setEqBrackets(presetParams.eqBrackets);
    setEqVariable(presetParams.eqVariable);
    setVertexRange(presetParams.vertexRange);
    setVertexCoeffMax(presetParams.vertexCoeffMax);
    setVertexAllowNegativeA(presetParams.vertexAllowNegativeA);
    setVertexTaskType(presetParams.vertexTaskType);
    setPowerRootMaxBase(presetParams.powerRootMaxBase);
    setPowerRootType(presetParams.powerRootType);
    setPercentMaxBase(presetParams.percentMaxBase);
    setPercentMaxRate(presetParams.percentMaxRate);
    setPercentType(presetParams.percentType);
    setLinearFunctionSlopeMax(presetParams.linearFunctionSlopeMax);
    setLinearFunctionXMin(presetParams.linearFunctionXMin);
    setLinearFunctionXMax(presetParams.linearFunctionXMax);
    setLinearFunctionBMax(presetParams.linearFunctionBMax);
    setLinearFunctionNegativeSlopes(presetParams.linearFunctionNegativeSlopes);
    setLinearFunctionNegativeIntercepts(presetParams.linearFunctionNegativeIntercepts);
    setLinearFunctionTaskType(presetParams.linearFunctionTaskType);
    setGeometryTaskType(presetParams.geometryTaskType);
    setGeometryLabelMode(presetParams.geometryLabelMode);
    setGeometryAnswerMode(presetParams.geometryAnswerMode);
    setGeometryShapeMask(presetParams.geometryShapeMask);
    setGeometrySolidTaskType(presetParams.geometrySolidTaskType);
    setGeometrySolidLabelMode(presetParams.geometrySolidLabelMode);
    setGeometrySolidAnswerMode(presetParams.geometrySolidAnswerMode);
    setGeometrySolidMask(presetParams.geometrySolidMask);
    setPythagorasMaxSide(presetParams.pythagorasMaxSide);
    setPythagorasTaskType(presetParams.pythagorasTaskType);
    setPythagorasLabels(presetParams.pythagorasLabels);
    setSmartLevel(presetParams.smartLevel);
    setSmartFamily(presetParams.smartFamily);
    return presetParams;
  }

  function chooseMode(mode) {
    setGameMode(mode);
    setSelectedPresetId('');
  }

  useEffect(() => {
    setFillCheck(null);
    if (view !== 'load') setLoadMethod('code');
    if (initialView.current) {
      initialView.current = false;
      return;
    }
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [view]);

  function openPresentation() {
    setFillCheck(null);
    setView('play');
    setFullscreen(true);
    returnToPlay.current = true;
    // Der Dialog bleibt auch auf Geräten ohne Browser-Vollbild verfügbar.
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }

  function closePresentation() {
    setFullscreen(false);
    if (document.fullscreenElement === document.documentElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  useEffect(() => {
    setFillCheck(null);
    if (!fullscreen) {
      if (returnToPlay.current) fullButtonRef.current?.focus();
      returnToPlay.current = false;
      return;
    }
    presentationRef.current?.querySelector('[data-presentation-close]')?.focus();
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [fullscreen]);

  // Nach Start, Stopp oder dem letzten Zug kann die gerade betätigte Taste wegfallen.
  useEffect(() => {
    if ((roundStarted || selfFill) && document.activeElement === document.body) {
      stageRef.current?.querySelector('button')?.focus({ preventScroll: true });
    }
  }, [roundStarted, autoRunning, canDraw, !!currentDraw, fillCheck, selfFill]);

  function handlePresentationKeys(event) {
    if (event.key === 'Escape') { event.preventDefault(); closePresentation(); return; }
    if (event.key !== 'Tab') return;
    const items = [...presentationRef.current.querySelectorAll('a[href],button,input,select,[tabindex="0"]')].filter(e => !e.disabled && e.getClientRects().length);
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }

  function leaveBingo(event) {
    if (!roundStarted || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const countdown = countdownRef.current;
    countdown?.pause();
    if (!window.confirm('Zur Studio-Übersicht wechseln? Dabei geht die laufende Bingo-Runde mit ihren Ziehungen verloren.')) {
      event.preventDefault();
      countdown?.resume();
    }
  }

  function backToGame() {
    checkDetailsRef.current.open = false;
    window.scrollTo(0, 0);
    fullButtonRef.current?.focus({ preventScroll: true });
  }

  function openCardCheck() {
    if (fullscreen) {
      returnToPlay.current = false;
      closePresentation();
    }
    if (checkDetailsRef.current) checkDetailsRef.current.open = true;
    requestAnimationFrame(() => {
      cardCheckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      cardCheckRef.current?.querySelector('input')?.focus({ preventScroll: true });
    });
  }

  function confirmSetReplacement(nextSet) {
    if (selfFill) return window.confirm('Die Tafelzahlen und bisherigen Ziehungen durch diesen Kartensatz ersetzen?');
    if (!activeCardSet) return true;
    const changes = activeCardSet.fingerprint !== nextSet.fingerprint || roundStarted || history.length ||
      JSON.stringify(bingoRules) !== JSON.stringify(nextSet.recommendedRules.rules) ||
      Number(bingosToWin) !== nextSet.recommendedRules.threshold || activeCards.length !== cards.length;
    return !changes || window.confirm('Diesen Satz übernehmen? Der bisherige Satz und seine Runde mit Ziehungen werden ersetzt. Punkte bleiben erhalten.');
  }

  function clearCards() {
    if (!activeCardSet || !window.confirm('Geladenen Satz und seine Runde mit Ziehungen löschen? Punkte bleiben erhalten.')) return;
    copyRequestRef.current += 1; fileRequestRef.current += 1;
    setPendingSetFile(null); setFileMessage(''); resetRoundState();
    setCards([]); setActiveCardSet(null);
    setLoadMethod('code');
    setGameCodeInput(''); setCodeError(''); setLoadNotice(''); setCopyMessage(''); setError('');
  }

  function resetRoundState() {
    setFillCheck(null);
    lastManualDraw.current = -Infinity;
    setShowLastSolution(false);
    stopTimer();
    setTimerEnabled(false);
    setDrawQueue([]);
    setHistory([]);
    setActiveRoundSeed('');
    setRoundStarted(false);
    setRoundId('');
    setWinnerCard('');
    setWinnerName('');
    setRollKey(0);
    setCandidateFilter('');
    setShowAllCandidates(false);
  }

  function commitCardSet(nextSet, generated = nextSet.cards) {
    setLoadMethod('code');
    setSelfFill(null);
    copyRequestRef.current += 1;
    fileRequestRef.current += 1;
    setPendingSetFile(null);
    setFileMessage('');
    resetRoundState();
    setRoundSeedInput('');
    setCards(generated);
    setActiveCardSet(nextSet);
    setGameCodeInput(nextSet.paperCode || nextSet.code);
    setCodeError('');
    setActiveCardMode('all');
    setActiveCardOffset(0);
    setActiveCardManualInput('');
    setBingoRules({ ...nextSet.recommendedRules.rules });
    setBingosToWin(nextSet.recommendedRules.threshold);
    if (nextSet.importedActiveCardIds) {
      setActiveCardMode('manual');
      setActiveCardManualInput(nextSet.importedActiveCardIds.join(', '));
    }
    setLoadNotice(nextSet.importedActiveCardIds ? 'Satzdatei übernommen. Regeln und aktive Karten gelten wie in der Vorschau.' : 'Karten geladen. Vergleiche den Kartenabgleich mit dem Aufdruck auf den Papierkarten.');
    setCopyMessage('');
    setError('');
  }

  // Ein Link aus der Studio-Vorlagenverwaltung öffnet den gewählten Satz zur Vorschau.
  useEffect(() => {
    if (location.protocol === 'file:') return;
    const id = new URLSearchParams(location.search).get('vorlage');
    if (!id) return;
    try {
      const standard = bingoAdapter.getBuiltin(id);
      const preset = standard ?? readStoredPreset(bingoAdapter.gameId, id, bingoAdapter.validate);
      const prepared = loadBingoPreset(preset);
      const allCardsActive = prepared.importedActiveCardIds.length === prepared.cards.length;
      applyParsedGame(prepared);
      setSelectedPresetId(standard?.id ?? '');
      commitCardSet({
        ...prepared,
        studioPresetTitle: preset.title,
        importedActiveCardIds: allCardsActive ? undefined : prepared.importedActiveCardIds,
      });
      setLoadNotice(`Vorlage „${preset.title}“ geladen. Kartensatz und Regeln stehen vor Spielbeginn zur Prüfung bereit.`);
      setView('prepare');
    } catch (error) {
      setError(error.message || 'Die Studio-Vorlage konnte nicht geladen werden.');
    }
  }, []);

  function showNumbers(settings, reroll = false) {
    if (reroll && (!selfFill || roundStarted || fillCheck)) return;
    try {
      const { queue, ...board } = buildSelfFillRound(settings, makeSeed('R'), selfFill?.numbers);
      if (!reroll && activeGame && !window.confirm(selfFill
        ? 'Neue Tafelzahlen zeigen? Die bisherige Auswahl und alle Ziehungen werden ersetzt.'
        : 'Den geladenen Kartensatz und seine Ziehungen durch eine Runde zum Selbsteintragen ersetzen? Punkte bleiben erhalten.')) return;
      copyRequestRef.current += 1;
      fileRequestRef.current += 1;
      setPendingSetFile(null);
      setFileMessage('');
      setLoadNotice('');
      setError('');
      setActiveCardSet(null);
      setCards([]);
      resetRoundState();
      // Nur die Tafelgröße im unveränderten Entwurf nachführen. Vorschläge bleiben automatisch.
      if (reroll && settings.offer !== selfFill.settings.offer && fillDraft === settings.sourceDraft) {
        setFillDraft({ ...fillDraft, offer: settings.offer });
      }
      // Auch bei längeren Ersatzwerten bleiben Schriftgröße und Positionen stabil.
      const digits = Math.max(3, ...[...queue, ...board.reserve].map(task => boardNumber(task, board.mode).length));
      setSelfFill({ ...board, settings, digits });
      setDrawQueue(queue);
      setView('play');
    } catch (err) { setError(err.message); }
  }

  function rerollNumber(index) {
    if (!playing || !selfFill || roundStarted || fillCheck || history.length) return;
    try {
      const { queue, ...board } = rerollSelfFillNumber({ ...selfFill, queue: drawQueue }, index, makeSeed('E'));
      setSelfFill({ ...board, changedIndex: index });
      setDrawQueue(queue);
      setError('');
    } catch (err) { setError(err.message); }
  }

  function endRound() {
    if (roundStarted && !window.confirm('Runde beenden und Ziehungen verwerfen? Danach können Regeln und aktive Karten geändert werden. Punkte bleiben erhalten.')) return;
    resetRoundState();
    setError('Runde beendet. Regeln und aktive Karten können jetzt für eine neue Runde geändert werden.');
  }



  function startNewRound({ replay = false } = {}) {
    if (selfFill) {
      if (roundStarted) showNumbers(selfFill.settings);
      else setRoundStarted(true);
      return;
    }
    try {
      if (!cards.length || !activeCardSet) throw new Error('Erzeuge oder lade zuerst ein Kartenset.');
      if (rulesError || selectionError) throw new Error(rulesError || selectionError);
      if (roundStarted && !window.confirm(replay ? 'Dieselbe Runde von vorn ziehen? Bisherige Ziehungen werden verworfen; bereits gewertete Karten bleiben gesperrt.' : 'Neue Runde beginnen? Ziehungen werden verworfen und alle Karten können erneut gewertet werden. Bisherige Punkte bleiben erhalten.')) return;
      const seed = replay ? activeRoundSeed : (roundSeedInput || '').trim() || makeSeed('R');
      const queue = buildDrawQueue({ mode: activeCardSet.mode, params: activeCardSet.params, roundSeed: seed });
      stopTimer();
      if (roundStarted) {
        setTimerEnabled(false);
        setShowLastSolution(false);
      }
      setActiveRoundSeed(seed);
      setRoundId(replay ? roundId : makeSeed('W'));
      setDrawQueue(queue);
      setHistory([]);
      setWinnerCard('');
      setWinnerName('');
      setRollKey(0);
      setRoundStarted(true);
      setLoadNotice('');
      setError('');
    } catch (err) { setError(err.message || 'Runde konnte nicht gestartet werden.'); }
  }

  function handleGenerateCards() {
    try {
      const nextSeed = (cardSeed || '').trim() || makeCardSeed();
      const prepared = createCardSet({ mode: gameMode, params, cardSeed: nextSeed });
      if (!confirmSetReplacement(prepared)) return;
      setCardSeed(nextSeed);
      commitCardSet(prepared);
    } catch (err) { setError(err.message || 'Fehler beim Erstellen der Bingo-Karten.'); }
  }

  function acceptPaperSet(prepared) {
    if (!confirmSetReplacement(prepared)) return;
    applyParsedGame(prepared);
    commitCardSet(prepared);
    if (loadMethod === 'settings') {
      setLoadMethod('accepted');
      setLoadNotice('');
      requestAnimationFrame(() => loadedSetRef.current?.focus());
    }
  }

  function handleLoadGameCode() {
    setError('');
    setLoadNotice('');
    try {
      acceptPaperSet(parseGameCode(gameCodeInput));
    } catch (err) { setCodeError(err.message || 'Spielcode konnte nicht geladen werden.'); }
  }

  function downloadJson(text, filename) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
    const link = document.createElement('a');
    try {
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
    } finally {
      link.remove();
      const handle = setTimeout(() => {
        URL.revokeObjectURL(url);
        downloadUrls.current.delete(url);
      }, 30000);
      downloadUrls.current.set(url, handle);
    }
  }

  function saveSetFile() {
    try {
      const text = serializeSetFile({ cardSet: activeCardSet, rules: bingoRules, threshold: Number(bingosToWin), activeCardIds });
      downloadJson(text, `mathe-bingo_${activeCardSet.comparisonCode}.bingo.json`);
      setFileMessage('Satzdatei gespeichert. Zusammen mit den Karten digital weitergeben. Sie enthält die aktuell gewählten Regeln und aktiven Karten, keine Ziehungen oder Punkte.');
      setError('');
    } catch (err) { setError(err.message || 'Die Satzdatei konnte nicht gespeichert werden.'); }
  }

  async function readSetFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const request = ++fileRequestRef.current;
    setCodeError('');
    setPendingSetFile(null);
    try {
      if (file.size > 32768) throw new Error('Die Satzdatei ist zu groß. Bitte die von dieser App gespeicherte .bingo.json-Datei wählen.');
      const prepared = parseSetFile(await file.text());
      if (request !== fileRequestRef.current) return;
      setPendingSetFile({ ...prepared, filename: file.name });
      setFileMessage('Datei geprüft. Angaben unten kontrollieren und dann übernehmen. Der bisherige Satz bleibt bis dahin geladen.');
      setError('');
    } catch (err) {
      if (request === fileRequestRef.current) setError(err.message || 'Die Satzdatei konnte nicht gelesen werden.');
    }
  }

  function acceptSetFile() {
    if (!pendingSetFile) return;
    if (selfFill && !confirmSetReplacement(pendingSetFile)) return;
    applyParsedGame(pendingSetFile);
    commitCardSet(pendingSetFile);
  }

  async function copySetCode() {
    if (!activeCardSet) return;
    const request = ++copyRequestRef.current;
    try {
      await navigator.clipboard.writeText(activeCardSet.paperCode || activeCardSet.code);
      if (request === copyRequestRef.current) setCopyMessage(`Spielcode ${activeCardSet.paperCode || activeCardSet.code} kopiert.`);
    } catch {
      if (request === copyRequestRef.current) setCopyMessage('Kopieren nicht möglich. Den Code im Feld markieren und mit Strg+C kopieren. Der Satz bleibt geladen.');
    }
  }

  function playWithCurrentSet() {
    setView('play');
  }

  function drawManually() {
    if (selfFill) {
      const now = performance.now();
      if (now - lastManualDraw.current < 350) return;
      lastManualDraw.current = now;
    }
    rollDice();
  }

  function rollDice() {
    if (!roundStarted) {
      setError('Starte zuerst die Runde.');
      return;
    }
    if (!drawQueue.length) {
      setError('Alle möglichen Zielwerte dieser Runde wurden bereits gezogen. Setze die Runde zurück, um erneut zu starten.');
      setTimerEnabled(false);
      return;
    }
    const [next, ...rest] = drawQueue;
    if (!rest.length) setTimerEnabled(false);
    const stamped = { ...next, timestamp: new Date().toLocaleTimeString('de-DE') };
    setDrawQueue(rest);
    setHistory(prev => [stamped, ...prev]);
    setRollKey(k => k + 1);
    setError('');
  }
  rollDiceRef.current = rollDice;

  function stopTimer() {
    countdownRef.current?.reset();
    setTimerCountdown(null);
  }

  function addWinner() {
    if (!roundStarted || !winnerCheck.canAward) { setError(winnerCheck.message); return; }
    if (alreadyAwarded) { setError(`Karte #${winnerCheck.cardNo} wurde in dieser Runde bereits gewertet. Für eine Korrektur zuerst die Wertung zurücknehmen.`); return; }
    const name = winnerName.trim();
    if (!name) { setError('Nach der Papierkontrolle ein neutrales Gruppenkürzel für die Punkte eingeben.'); return; }
    const cardNo = winnerCheck.cardNo;
    const win = { card: cardNo, seed: activeRoundSeed, roundId, setCode: activeCardSet.setId, time: new Date().toLocaleTimeString('de-DE') };
    setScoreboard(prev => {
      if (prev.some(row => row.wins.some(w => w.roundId === roundId && w.card === cardNo))) return prev;
      const copy = [...prev];
      const idx = copy.findIndex(row => row.name.toLowerCase() === name.toLowerCase());
      if (idx >= 0) copy[idx] = { ...copy[idx], points: copy[idx].points + 1, wins: [...copy[idx].wins, win] };
      else copy.push({ name, points: 1, wins: [win] });
      return copy.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
    });
    setWinnerName('');
    setError('');
  }

  function retractWinner(name, index) {
    setScoreboard(prev => prev.map(row => {
      if (row.name !== name) return row;
      const wins = row.wins.filter((_, i) => i !== index);
      return { ...row, wins, points: wins.length };
    }).filter(row => row.points > 0).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)));
    setError('Wertung zurückgenommen. Nach erneuter Papierkontrolle kann sie korrigiert vergeben werden.');
  }

  function selectCandidate(cardNo) {
    setWinnerCard(String(cardNo));
    openCardCheck();
  }

  function exportPdf() {
    try {
      if (!cards.length || !activeCardSet) {
        setError('Erstelle zuerst Bingo-Karten, bevor du das PDF exportierst.');
        return;
      }
      exportBingoPdf({ activeCardSet, cards, activeSetLabel });
      setError('');
    } catch (err) {
      setError(err.message || 'PDF konnte nicht erstellt werden.');
    }
  }

  const SmartSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-teal-50 p-4 border border-teal-100">
      <div className="grid gap-4 md:grid-cols-2">
        <label><span className="mb-2 block text-sm font-semibold text-slate-600">Zahlenraum</span><select value={smartLevel} onChange={e => setSmartLevel(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"><option value="easy">Zahlenraum bis 100</option><option value="standard">Zahlenraum bis 1000</option></select></label>
        <label><span className="mb-2 block text-sm font-semibold text-slate-600">Strategiefamilie</span><select value={smartFamily} onChange={e => setSmartFamily(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"><option value="mixed">Strategien gemischt</option><option value="combine">Nur Addition: günstig vertauschen und zusammenfassen</option><option value="addNear">Hilfsaufgabe Addition</option><option value="subtractNear">Hilfsaufgabe Subtraktion</option><option value="bundle">Subtraktionsschritte bündeln</option><option value="commute">Kommutativgesetz · geschickt addieren</option><option value="associate">Assoziativgesetz · Additionen mit Klammern</option><option value="brackets">Klammern zuerst · Subtraktion</option><option value="lawsMixed">Rechengesetze und Klammern gemischt</option></select></label>
      </div>
      {smartFamily === 'combine' && <p className="mt-3 text-sm font-semibold text-teal-900">Nur Addition mit {smartLevel === 'standard' ? 'drei oder vier' : 'drei'} Summanden. Schwerpunkt: Summanden geschickt vertauschen (Kommutativgesetz) und zusammenfassen.</p>}
      <p className="mt-3 text-sm text-slate-600">Rechne geschickt im Kopf. Ohne Taschenrechner. Günstige Zahlbeziehungen suchen und in der Besprechung erklären; andere richtige Wege sind möglich. Der gewählte Pool enthält {smartLevel === 'standard' && ![...SMART_LAW_FAMILIES, 'lawsMixed'].includes(smartFamily) ? 48 : 36} Ergebniswerte. Raster 2×2 bis 5×5. Richtiges Markieren allein zeigt noch keine begründete Strategiewahl.</p>
    </div>
  );

  const FractionSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-indigo-50/50 p-4 border border-indigo-100">
      <div className="grid gap-4 md:grid-cols-4">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Aufgabentyp</span>
          <select value={fractionTaskType} onChange={e => setFractionTaskType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500">
            <option value="reduce">Kürzen</option>
            <option value="expand">Erweitern</option>
            <option value="mixed">Kürzen und erweitern</option>
          </select>
        </label>
        <NumberInput label="k1" value={scaleK1Input} setValue={setScaleK1Input} min={2} max={50} />
        <NumberInput label="k2" value={scaleK2Input} setValue={setScaleK2Input} min={2} max={50} />
        <NumberInput label="k3" value={scaleK3Input} setValue={setScaleK3Input} min={2} max={50} />
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Erweiterung</span>
          <select value={scaleMode} onChange={e => setScaleMode(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500">
            <option value="k1only">nur k1</option>
            <option value="random">zufällig k1/k2/k3</option>
            <option value="product">Produkt k1·k2·k3</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Bruchform</span>
          <select value={fractionShape} onChange={e => setFractionShape(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500">
            <option value="any">beliebig</option>
            <option value="proper">Zähler &lt; Nenner</option>
            <option value="improper">Zähler &gt; Nenner</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600 md:pt-8"><input type="checkbox" checked={fractionMixedNumbers} onChange={e => setFractionMixedNumbers(e.target.checked)} className="h-5 w-5 accent-indigo-600" /> gemischte Zahlen</label>
      </div>
    </div>
  );

  const TermSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-teal-50/60 p-4 border border-teal-100">
      <div className="grid gap-4 md:grid-cols-4">
        <label><span className="mb-2 block text-sm font-semibold text-slate-600">Thema</span><select value={termTopic} onChange={e => setTermTopic(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"><option value="mixed">gemischt</option><option value="collect">gleichartige Terme</option><option value="mix">Zahlen und Variablen</option><option value="powers">Potenzen</option><option value="distribute">Ausmultiplizieren</option><option value="factor">Ausklammern</option><option value="products">Klammerprodukte</option><option value="binomial">binomische Formeln</option></select></label>
        <label><span className="mb-2 block text-sm font-semibold text-slate-600">Variablen</span><select value={termVariables} onChange={e => setTermVariables(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"><option value="x">nur x</option><option value="ab">a,b</option><option value="xy">x,y</option><option value="random">zufällige Buchstaben</option></select></label>
        <NumberInput label="Ausgangskoeffizienten bis" value={termCoeffMax} setValue={setTermCoeffMax} min={2} max={12} />
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={termNegatives} onChange={e => setTermNegatives(e.target.checked)} className="h-5 w-5 accent-teal-600" /> negative Koeffizienten</label>
        {['collect', 'mix', 'powers', 'mixed'].includes(termTopic) && <label className="flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={termConstants} onChange={e => setTermConstants(e.target.checked)} className="h-5 w-5 accent-teal-600" /> Zahlterme/Konstanten einbauen</label>}
        {['mixed', 'distribute', 'factor'].includes(termTopic) && <label className="flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={termPowers} onChange={e => setTermPowers(e.target.checked)} className="h-5 w-5 accent-teal-600" /> Potenzen einbauen</label>}
      </div>
    </div>
  );

  const EquationSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-amber-50/70 p-4 border border-amber-100">
      <div className="grid gap-4 md:grid-cols-4">
        <label><span className="mb-2 block text-sm font-semibold text-slate-600">Typ</span><select value={eqType} onChange={e => setEqType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"><option value="mixed">gemischt</option><option value="add">x + a = b</option><option value="multiply">ax = b</option><option value="linear">ax + b = c</option><option value="bothSides">ax + b = cx + d</option><option value="brackets">Klammern</option><option value="negative">negative Zahlen</option></select></label>
        <NumberInput label="Lösung min." value={eqMin} setValue={setEqMin} min={-30} max={30} />
        <NumberInput label="Lösung max." value={eqMax} setValue={setEqMax} min={-30} max={30} />
        <NumberInput label="Koeffizient bis" value={eqCoeffMax} setValue={setEqCoeffMax} min={2} max={12} />
        <NumberInput label="Additive Ausgangszahlen bis" value={eqConstantMax} setValue={setEqConstantMax} min={2} max={30} />
        <label><span className="mb-2 block text-sm font-semibold text-slate-600">Variable</span><select value={eqVariable} onChange={e => setEqVariable(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"><option>x</option><option>a</option><option>t</option></select></label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={eqAllowNegative} onChange={e => setEqAllowNegative(e.target.checked)} className="h-5 w-5 accent-amber-600" /> negative Lösungen</label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={eqAllowNegativeNumbers} onChange={e => setEqAllowNegativeNumbers(e.target.checked)} className="h-5 w-5 accent-amber-600" /> negative Ausgangskoeffizienten / Summanden</label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={eqBrackets} onChange={e => setEqBrackets(e.target.checked)} className="h-5 w-5 accent-amber-600" /> Klammern im gemischten Typ</label>
        <p className="md:col-span-full text-sm text-slate-600">Die Grenzen gelten für Ausgangswerte. Berechnete Gegenseiten können größer oder negativ sein, auch bei ausgeschalteten negativen Ausgangswerten. Der Typ „negative Zahlen“ verwendet Additionsgleichungen mit negativem Summanden, negativer Gegenseite oder negativer Lösung. Dafür negative Ausgangswerte oder Lösungen erlauben.</p>
      </div>
    </div>
  );

  const VertexSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-cyan-50/70 p-4 border border-cyan-100">
      <div className="grid gap-4 md:grid-cols-4">
        <NumberInput label="Bereich b/c/x" value={vertexRange} setValue={setVertexRange} min={2} max={20} />
        <NumberInput label="a bis" value={vertexCoeffMax} setValue={setVertexCoeffMax} min={1} max={8} />
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Aufgabentyp</span>
          <select value={vertexTaskType} onChange={e => setVertexTaskType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
            <option value="vertex">Scheitelpunkt</option>
            <option value="graphToFormula">Graph → Scheitelpunktsform</option>
            <option value="formulaToGraph">Scheitelpunktsform → Graph</option>
            <option value="zeros">Graph → Nullstellen</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600"><input type="checkbox" checked={vertexAllowNegativeA} onChange={e => setVertexAllowNegativeA(e.target.checked)} className="h-5 w-5 accent-cyan-600" /> negative a-Werte</label>
      </div>
    </div>
  );

  const PowerRootSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-fuchsia-50/70 p-4 border border-fuchsia-100">
      <div className="grid gap-4 md:grid-cols-4">
        <NumberInput label="Basis bis" value={powerRootMaxBase} setValue={setPowerRootMaxBase} min={2} max={30} />
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Aufgabentyp</span>
          <select value={powerRootType} onChange={e => setPowerRootType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
            <option value="mixed">Quadrate und Wurzeln</option>
            <option value="squares">nur Quadrate</option>
            <option value="roots">nur Wurzeln</option>
          </select>
        </label>
      </div>
    </div>
  );

  const PercentSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-lime-50/70 p-4 border border-lime-100">
      <div className="grid gap-4 md:grid-cols-4">
        <NumberInput label="Grundwerte / Startpreise bis" value={percentMaxBase} setValue={setPercentMaxBase} min={20} max={1000} />
        <NumberInput label="Prozent bis" value={percentMaxRate} setValue={setPercentMaxRate} min={5} max={100} />
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Aufgabentyp</span>
          <select value={percentType} onChange={e => setPercentType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
            <option value="mixed">gemischt</option>
            <option value="percentValue">Prozentwert</option>
            <option value="baseValue">Grundwert</option>
            <option value="rate">Prozentsatz</option>
            <option value="discount">Rabatt</option>
            <option value="increase">Erhöhung</option>
          </select>
        </label>
      </div>
    </div>
  );

  const LinearFunctionSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-cyan-50/70 p-4 border border-cyan-100">
      <div className="grid gap-4 md:grid-cols-5">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Aufgabentyp</span>
          <select value={linearFunctionTaskType} onChange={e => setLinearFunctionTaskType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
            <option value="yValue">y gesucht</option>
            <option value="xValue">x gesucht</option>
            <option value="zero">Nullstelle</option>
            <option value="graphToFormula">Graph → Formel</option>
            <option value="formulaToGraph">Formel → Graph</option>
          </select>
        </label>
        <NumberInput label="Steigung bis" value={linearFunctionSlopeMax} setValue={setLinearFunctionSlopeMax} min={1} max={12} />
        {['yValue', 'xValue', 'zero'].includes(linearFunctionTaskType) && <NumberInput label="x min" value={linearFunctionXMin} setValue={setLinearFunctionXMin} min={-20} max={20} />}
        {['yValue', 'xValue', 'zero'].includes(linearFunctionTaskType) && <NumberInput label="x max" value={linearFunctionXMax} setValue={setLinearFunctionXMax} min={-20} max={20} />}
        <NumberInput label="b bis" value={linearFunctionBMax} setValue={setLinearFunctionBMax} min={0} max={30} />
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600 md:pt-8">
          <input type="checkbox" checked={linearFunctionNegativeSlopes} onChange={e => setLinearFunctionNegativeSlopes(e.target.checked)} className="h-5 w-5 accent-cyan-600" />
          negative Steigungen
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-600 md:pt-8">
          <input type="checkbox" checked={linearFunctionNegativeIntercepts} onChange={e => setLinearFunctionNegativeIntercepts(e.target.checked)} className="h-5 w-5 accent-cyan-600" />
          b negativ
        </label>
      </div>
      {['graphToFormula', 'formulaToGraph'].includes(linearFunctionTaskType) && (
        <p className="mt-4 text-sm text-slate-600">Auf beiden Achsen entspricht jeder Gitterschritt 1 und ist gleich lang: Die Kästchen sind quadratisch. Alle Graphen eines Satzes verwenden denselben Maßstab und Achsenbereich. Bei großen Wertebereichen werden für bessere Lesbarkeit weniger Zahlen beschriftet; das Gitter bleibt in 1er-Schritten.</p>
      )}
      {linearFunctionTaskType === 'formulaToGraph' && Number(gridSizeInput) > 2 && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          Formel → Graph ist ab 3×3 auf Papier schwer lesbar. Für Klassenzimmer und Vollbild ist 2×2 empfohlen.
        </div>
      )}
    </div>
  );

  const GeometrySettings = () => {
    const toggleShape = index => {
      const bit = 1 << index;
      const next = geometryShapeMask & bit ? geometryShapeMask & ~bit : geometryShapeMask | bit;
      setGeometryShapeMask(next || bit);
    };
    return (
      <div className="md:col-span-full rounded-2xl bg-sky-50/70 p-4 border border-sky-100">
        <div className="grid gap-4 md:grid-cols-4">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-600">Aufgabentyp</span>
            <select value={geometryTaskType} onChange={e => setGeometryTaskType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
              <option value="mixed">Fläche und Umfang</option>
              <option value="area">nur Fläche</option>
              <option value="perimeter">nur Umfang</option>
              <option value="formulaToFigure">Formel → Figur</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-600">Labels</span>
            <select value={geometryLabelMode} onChange={e => setGeometryLabelMode(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
              <option value="mixed">Buchstaben und Zahlen</option>
              <option value="letters">nur Buchstaben</option>
              <option value="numbers">nur Zahlen</option>
            </select>
          </label>
          {geometryTaskType !== 'formulaToFigure' && geometryLabelMode !== 'letters' && (
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-600">Kartenantwort</span>
              <select value={geometryAnswerMode} onChange={e => setGeometryAnswerMode(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
                <option value="equationResult">leicht: Rechnung + Ergebnis</option>
                <option value="resultOnly">schwer: nur Ergebnis</option>
              </select>
            </label>
          )}
          <button type="button" onClick={() => setGeometryShapeMask(GEOMETRY_ALL_SHAPES_MASK)} className="self-end rounded-2xl bg-sky-600 px-4 py-3 text-sm font-black text-white">alle Figuren</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {GEOMETRY_SHAPES.map((shape, index) => (
            <label key={shape.key} className="flex items-center gap-2 rounded-2xl border border-sky-100 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={Boolean(geometryShapeMask & (1 << index))} onChange={() => toggleShape(index)} className="h-5 w-5 accent-sky-600" />
              {shape.label}
            </label>
          ))}
        </div>
      </div>
    );
  };

  const GeometrySolidSettings = () => {
    const toggleSolid = index => {
      const bit = 1 << index;
      const next = geometrySolidMask & bit ? geometrySolidMask & ~bit : geometrySolidMask | bit;
      setGeometrySolidMask(next || bit);
    };
    return (
      <div className="md:col-span-full rounded-2xl bg-violet-50/70 p-4 border border-violet-100">
        <div className="grid gap-4 md:grid-cols-4">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-600">Aufgabentyp</span>
            <select value={geometrySolidTaskType} onChange={e => setGeometrySolidTaskType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
              <option value="mixed">gemischt</option>
              <option value="volume">Volumen</option>
              <option value="surface">Oberfläche</option>
              <option value="lateral">Mantelfläche</option>
              <option value="base">Grundfläche</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-600">Labels</span>
            <select value={geometrySolidLabelMode} onChange={e => setGeometrySolidLabelMode(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
              <option value="mixed">Buchstaben und Zahlen</option>
              <option value="letters">nur Buchstaben</option>
              <option value="numbers">nur Zahlen</option>
            </select>
          </label>
          {geometrySolidLabelMode !== 'letters' && (
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-600">Kartenantwort</span>
              <select value={geometrySolidAnswerMode} onChange={e => setGeometrySolidAnswerMode(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
                <option value="equationResult">leicht: Rechnung + Ergebnis</option>
                <option value="resultOnly">schwer: nur Ergebnis</option>
              </select>
            </label>
          )}
          <button type="button" onClick={() => setGeometrySolidMask(GEOMETRY_ALL_SOLIDS_MASK)} className="self-end rounded-2xl bg-violet-600 px-4 py-3 text-sm font-black text-white">alle Körper</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {GEOMETRY_SOLIDS.map((solid, index) => (
            <label key={solid.key} className="flex items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={Boolean(geometrySolidMask & (1 << index))} onChange={() => toggleSolid(index)} className="h-5 w-5 accent-violet-600" />
              {solid.label}
            </label>
          ))}
        </div>
      </div>
    );
  };

  const PythagorasSettings = () => (
    <div className="md:col-span-full rounded-2xl bg-rose-50/70 p-4 border border-rose-100">
      <div className="grid gap-4 md:grid-cols-4">
        <NumberInput label="Seite bis" value={pythagorasMaxSide} setValue={setPythagorasMaxSide} min={5} max={40} />
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Aufgabentyp</span>
          <select value={pythagorasTaskType} onChange={e => setPythagorasTaskType(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
            <option value="mixed">Hypotenuse und Kathete</option>
            <option value="hypotenuse">nur Hypotenuse</option>
            <option value="leg">nur Kathete</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-600">Buchstaben</span>
          <select value={pythagorasLabels} onChange={e => setPythagorasLabels(e.target.value)} className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3">
            <option value="abc">a, b, c</option>
            <option value="xyz">x, y, z</option>
            <option value="mixed">gemischt</option>
          </select>
        </label>
      </div>
    </div>
  );

  const ModeSettings = () => {
    if (gameMode === 'fractions') return FractionSettings();
    if (gameMode === 'simplifyTerms') return TermSettings();
    if (gameMode === 'linearEquations') return EquationSettings();
    if (gameMode === 'vertexForm') return VertexSettings();
    if (gameMode === 'powerRoots') return PowerRootSettings();
    if (gameMode === 'percentages') return PercentSettings();
    if (gameMode === 'linearFunctions') return LinearFunctionSettings();
    if (gameMode === 'geometry2d') return GeometrySettings();
    if (gameMode === 'geometry3d') return GeometrySolidSettings();
    if (gameMode === 'pythagoras') return PythagorasSettings();
    if (gameMode === 'smartArithmetic') return SmartSettings();
    return null;
  };

  function renderSetCodePanel() {
    if (!activeCardSet) return null;
    return <details className="s6-disclosure mt-4"><summary>Satzdatei, Spielcode und technische Daten</summary><div className="p-4 text-sm space-y-3">
      {activeCardSet.paperCode && <><label className="block font-bold">Spielcode zum Kopieren<input readOnly value={activeCardSet.paperCode} onFocus={e => e.target.select()} className="s6-input mt-2 font-mono" /></label><button onClick={copySetCode} className="s6-secondary">Spielcode kopieren</button></>}
      <button onClick={saveSetFile} className="s6-secondary">Satzdatei speichern</button>
      <p>Die Satzdatei speichert zusätzlich die Gewinnregeln und die Auswahl der aktiven Karten.</p>
      {copyMessage && <p role="status">{copyMessage}</p>}
      <details><summary className="cursor-pointer font-bold">Erweiterte Satzinformationen</summary><p className="mt-2 break-all">Technische Satzkennung {activeCardSet.setId} · Generator {activeCardSet.generatorVersion} · Fingerabdruck {activeCardSet.fingerprint} · Kartenseed {activeCardSet.cardSeed}</p><label className="mt-2 block">Vollständiger Code (digitaler Reserveweg)<textarea readOnly value={longGameCode} onFocus={e => e.target.select()} rows={4} className="s6-input mt-2 font-mono text-xs" /></label><p className="mt-2">Dieser Code enthält die Kartenkonfiguration. Regeln und aktive Karten werden nur in der Satzdatei mitgespeichert.</p><p>Geladener Pool: {roundPoolInfo.totalTasks} Aufgaben · {roundPoolInfo.uniqueTargets} Zielwerte.</p></details>
      <button onClick={clearCards} className="s6-secondary">Karten löschen</button>
    </div></details>;
  }

  function renderPoints() {
    return (
      <details className="s6-disclosure">
        <summary>Punkte und Wertungen korrigieren</summary>
        <div className="p-4">
          <button onClick={() => {
            if (scoreboard.length && window.confirm('Alle Punkte und Wertungssperren löschen? Diese Gesamtwertung kann nicht wiederhergestellt werden.')) setScoreboard([]);
          }} className="mt-3 rounded-2xl bg-slate-100 px-5 py-3 font-bold text-slate-700">
            Alle Punkte und Wertungssperren zurücksetzen
          </button>
          <ScoreboardTransfer entries={scoreboard} onImport={setScoreboard} onDownload={downloadJson} />
          <div className="mt-4 space-y-2" data-testid="scoreboard">
            {scoreboard.length === 0 ? <div className="rounded-2xl bg-slate-50 p-4 text-slate-500">Noch keine Punkte.</div> : scoreboard.map(row => (
              <div key={row.name} className="rounded-2xl bg-slate-50 px-4 py-3">
                <div className="flex justify-between gap-3"><b>{row.name}</b><b>{row.points}</b></div>
                {row.wins.map((win, index) => (
                  <div key={index} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>Karte #{win.card} · {win.seed} · Satz {win.setCode || 'frühere Alpha-Wertung'} · {win.time}</span>
                    <button onClick={() => retractWinner(row.name, index)} className="rounded-lg border border-slate-300 bg-white p-2 font-bold">
                      Wertung zurücknehmen: {row.name} #{win.card}
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </details>
    );
  }

  const BingoHintBox = ({ fullscreenMode = false }) => (
    <div className={fullscreenMode ? 'fs-bingo-hint fs-pill rounded-2xl px-4 py-3 text-left text-sm' : 'rounded-3xl border border-emerald-100 bg-emerald-50 p-5 text-sm text-emerald-900'}>
      <div className={fullscreenMode ? 'font-black text-emerald-100' : 'font-black text-emerald-950'}>Bingo-Hinweis</div>
      <div className={fullscreenMode ? 'mt-2 space-y-1 text-emerald-50' : 'mt-3 max-h-80 space-y-2 overflow-auto pr-1'}>
        <div className={fullscreenMode ? 'font-semibold' : 'font-semibold'}>{bingoText}</div>
        {bingoNewText && <div className={fullscreenMode ? 'font-bold text-white' : 'rounded-xl bg-white/70 px-3 py-2 font-bold text-emerald-950'}>{bingoNewText}</div>}
        {winText && <div className={fullscreenMode ? 'font-black text-white' : 'font-black'}>{winText}</div>}
        {winNewText && <div className={fullscreenMode ? 'font-black text-amber-100' : 'rounded-xl bg-amber-100 px-3 py-2 font-black text-amber-900'}>{winNewText}</div>}
        {!fullscreenMode && <>
          <p>Rechnerische Kandidaten sind keine bestätigten Papiersiege. Karte anklicken zum Prüfen.</p>
          <label className="block font-bold">Kandidaten nach Kartennummer suchen<input value={candidateFilter} onChange={e => setCandidateFilter(e.target.value)} inputMode="numeric" placeholder="Nummer suchen" className="mt-2 w-full rounded-xl border border-emerald-200 bg-white p-2 text-slate-800" /></label>
          <div className="flex flex-wrap gap-2" data-testid="candidate-list">
            {bingoState.bingoRows.filter(row => !candidateFilter || String(row.cardId).includes(candidateFilter.trim())).slice(0, showAllCandidates || candidateFilter ? undefined : 30).map(row => <button key={row.cardId} onClick={() => selectCandidate(row.cardId)} className={`rounded-xl border px-3 py-2 font-bold ${row.count >= Number(bingosToWin) ? 'border-emerald-500 bg-white' : 'border-amber-400 bg-amber-50'}`}>Karte #{row.cardId} · {row.count}/{bingosToWin}{bingoState.newWinCards.includes(row.cardId) ? ' · neu siegfähig' : ''}</button>)}
          </div>
          {bingoState.bingoRows.length > 30 && !candidateFilter && <button onClick={() => setShowAllCandidates(value => !value)} className="rounded-xl border border-emerald-500 bg-white p-2 font-bold">{showAllCandidates ? 'Liste einklappen' : `Alle ${bingoState.bingoRows.length} Kandidaten anzeigen`}</button>}
        </>}
      </div>
    </div>
  );

  const status = <p data-testid="round-status" className="round-status">
    {roundStarted
      ? `${drawQueue.length ? 'Runde läuft' : 'Alle Zielwerte gezogen'} · ${history.length} gezogen · ${drawQueue.length} übrig${autoRunning ? ' · Auto-Ziehen aktiv' : ''}`
      : selfFill ? 'Starte erst, wenn alle Karten ausgefüllt sind.' : canStartRound ? 'Die Karten sind bereit.' : 'Bitte prüfe die Rundeneinstellungen.'}
  </p>;
  const identity = activeCardSet && <p data-testid="set-identity" className="set-identity">
    {activeCardSet.paperCode ? <>Spielcode: <strong className="bingo-code">{activeCardSet.paperCode}</strong> · </> : 'Freier Satz · '}
    Kartenabgleich (kein Ladecode): {activeCardSet.comparisonCode}
  </p>;
  const fullButton = <button ref={fullButtonRef} onClick={openPresentation} className="s6-primary full-button">
    <Icon name="full" />Vollbild
  </button>;
  function openFillCheck(kind) {
    stopTimer();
    setTimerEnabled(false);
    setFillCheck(kind);
  }
  const checkButton = selfFill ? currentDraw && !fillCheck && <>
    <button className="s6-secondary fill-line-button" onClick={() => openFillCheck('line')}>
      <Icon name="trophy" />Bingo prüfen
    </button>
    <button className="s6-secondary check-button" onClick={() => openFillCheck('results')}>
      <Icon name="check" />Ergebnisse prüfen
    </button>
  </> : <button onClick={openCardCheck} className="s6-secondary check-button">
    <Icon name="check" />Karte prüfen
  </button>;
  const controls = playing && !showingNumbers && <TimeControls
    value={timerValue} setValue={setTimerValue} unit={timerUnit} setUnit={setTimerUnit}
    auto={timerEnabled} setAuto={setTimerEnabled} solutions={showLastSolution} setSolutions={setShowLastSolution}
    started={roundStarted} finished={roundStarted && !canDraw} strategy={activeMode === 'smartArithmetic'}
  />;
  const startLabel = roundStarted ? 'Erste Aufgabe ziehen' : 'Runde starten';
  const showDice = fullscreen && activeModeDef.usesDice && currentDraw;
  const instruction = currentDraw && figureInstruction(currentDraw);
  const stage = showingNumbers ? <div ref={stageRef} className="play-stage">
    {fillCheck === 'line'
      ? <SelfFillLineCheck round={selfFill} history={history} onBack={() => setFillCheck(null)} />
      : <SelfFillBoard round={selfFill} history={history} onStart={() => startNewRound()}
          onReroll={settings => showNumbers(settings, true)} onRerollNumber={rerollNumber} onBack={() => setFillCheck(null)} />}
  </div> : playing && <div ref={stageRef} className={`play-stage ${instruction ? 'figure-stage' : ''}`}>
    {!currentDraw && !autoRunning && (
      !canStartRound ? <div className="start-error">
        <p role="alert">{rulesError || selectionError}</p>
        <button className="s6-secondary" onClick={() => {
          if (fullscreen) {
            returnToPlay.current = false;
            closePresentation();
          }
          requestAnimationFrame(() => {
            rulesRef.current.open = true;
            rulesRef.current.querySelector('summary').focus();
          });
        }}>Regeln und aktive Karten prüfen</button>
      </div> :
      <button className="start-area" aria-label={startLabel} aria-describedby="start-info"
        onClick={() => roundStarted ? drawManually() : startNewRound()}>
        <span aria-hidden="true" className="math-signs"><span>+</span><span>÷</span><span>×</span><span>=</span></span>
        <span className="start-action"><Icon name={roundStarted ? 'next' : 'play'} />{startLabel}</span>
        <span id="start-info">
          {roundStarted ? 'Die Runde läuft. Jetzt die erste Aufgabe zeigen.' :
            timerEnabled ? 'Nach dem Start zählt die Zeit bis zur ersten Aufgabe.' : 'Du entscheidest, wann die erste Aufgabe erscheint.'}
        </span>
      </button>
    )}
    {!currentDraw && autoRunning && <p className="first-countdown">Gleich kommt die erste Aufgabe</p>}
    {instruction && <div className="task-figure fs-task-text">
      {renderTask(activeMode, currentDraw, activeParams, { separateInstruction: true })}
    </div>}
    {currentDraw && <div className={`task-layout ${showDice ? 'with-dice' : ''}`}>
      {showDice && <div className="dice-grid" aria-hidden="true" key={rollKey}>
        <div className="dice-face animate-dice-pop">{currentDraw.subtype === 'expand' ? currentDraw.num : currentDraw.displayNum ?? currentDraw.a ?? currentDraw.num}</div>
        <span>{activeMode === 'fractions' ? '/' : '·'}</span>
        <div className="dice-face animate-dice-pop">{currentDraw.subtype === 'expand' ? currentDraw.den : currentDraw.displayDen ?? currentDraw.b ?? currentDraw.den}</div>
      </div>}
      <div className="task-card">
        {instruction ? <p className="figure-instruction">{instruction}</p> : <>
          <p className="task-name">{activeModeDef.taskName}</p>
          <BoardTask key={rollKey} mode={activeMode} task={currentDraw} params={activeParams}
            showLastSolution={showLastSolution} autoRunning={autoRunning} />
        </>}
        {showLastSolution && previousDraw && <div className="last-solution">
          <p>Lösung vorherige Aufgabe: {previousSolution}</p>
          {activeMode === 'smartArithmetic' && <p data-testid="previous-strategy" data-task-id={previousDraw.id}>Ein möglicher Rechenweg: {previousDraw.strategy}</p>}
        </div>}
      </div>
    </div>}
    {(currentDraw || autoRunning) && <div className="draw-actions">
      {autoRunning && <Countdown remaining={timerCountdown} duration={timerMs} unit={timerUnit} onStop={() => setTimerEnabled(false)} />}
      {currentDraw && canDraw && !autoRunning && <button className="next-action" onClick={drawManually}>
        Nächste Aufgabe<Icon name="next" />
      </button>}
      {roundStarted && !canDraw && <button className="next-action" onClick={() => startNewRound()}>Neue Runde</button>}
    </div>}
  </div>;

  const studioLink = <a data-studio-home="" hidden ref={setupStudioHome} onClick={leaveBingo} />;
  return (
    <>
      <div inert={fullscreen ? '' : undefined} className="s6-shell min-h-screen text-slate-800">
        <header className="s6-header">
          {!fullscreen && studioLink}
          <button onClick={() => setView('home')} className="bingo-brand" aria-label="Mathe-Bingo – Startseite"><BingoMark />Mathe-Bingo</button>
          {!fullscreen && <studio-clock />}
          <nav aria-label="Arbeitsbereiche">
            {[
              ['prepare', 'Karten vorbereiten', 'cards'],
              ['fill', 'Selbst eintragen', 'pencil'],
              ['load', 'Vorhandenen Satz laden', 'folder'],
              ['play', 'Runde spielen', 'play'],
            ].map(([key, label, icon]) => <button key={key} aria-current={view === key ? 'page' : undefined}
              onClick={() => setView(key)} className="s6-nav"><Icon name={icon} />{label}</button>)}
          </nav>
        </header>
        <main className="bingo-main">
          {activeGame && !playing && <div className="s6-setbar" data-testid="loaded-set">
            <div className="min-w-0">
              <p className="font-bold break-words">{activeSetLabel}</p>{identity}
              {roundStarted && status}
            </div>
            <div className="play-tools">
              <button onClick={playWithCurrentSet} className="s6-secondary">{roundStarted ? 'Runde fortsetzen' : 'Zum Spiel'}</button>
              {fullButton}
            </div>
          </div>}
          {view === 'home' ? <div className="bingo-intro">
            <div>
              <h1 ref={headingRef} tabIndex={-1} className="s6-title">Bingo mit Papierkarten</h1>
              <p>Zeige eine Aufgabe am Smartboard. Die Klasse rechnet und markiert das passende Ergebnis auf der eigenen Karte.</p>
            </div>
            <BingoExample />
          </div> : <div className="bingo-heading">
            <div className="min-w-0">
              <h1 ref={headingRef} tabIndex={-1} className="s6-title">{view === 'prepare' ? 'Karten vorbereiten' : view === 'fill' ? 'Selbst eintragen' : view === 'load' ? 'Vorhandenen Satz laden' : playing ? activeSetLabel : 'Runde spielen'}</h1>
              {playing && status}
            </div>
            {playing && <div className="play-tools">{checkButton}{fullButton}</div>}
          </div>}
          {view === 'home' && <div className="entry-grid">
              <button onClick={() => setView('prepare')} className="s6-entry">
                <Icon name="cards" /><b>Neue Karten vorbereiten</b>
                <span>Thema wählen, Bingo-Karten erstellen und als PDF ausdrucken.</span>
                <span className="entry-action">Karten erstellen<Icon name="next" /></span>
              </button>
              <button onClick={() => setView('load')} className="s6-entry">
                <Icon name="folder" /><b>Ich habe schon Karten</b>
                <span>Spielcode, Einstellungen mit Startcode oder Satzdatei verwenden.</span>
                <span className="entry-action">Karten laden<Icon name="next" /></span>
              </button>
              <button onClick={() => setView('fill')} className="s6-entry">
                <Icon name="pencil" /><b>Selbst eintragen</b>
                <span>Leere Karten drucken. Die Klasse wählt Zahlen von der Tafel und verteilt sie selbst.</span>
                <span className="entry-action">Leerkarten vorbereiten<Icon name="next" /></span>
              </button>
          </div>}
          {view === 'home' && !activeGame && <button className="home-play s6-secondary" onClick={playWithCurrentSet}>
            <Icon name="play" />Zum Spielbereich und Punktestand
          </button>}
          {view === 'home' && <details className="s6-disclosure mb-4"><summary>So funktioniert Mathe-Bingo</summary><div className="p-4 space-y-3 text-sm">
            <p><b>Neue Karten:</b> Thema und Vorlage wählen, Karten erzeugen, Vorschau prüfen und PDF mit Deckblatt speichern. „Mit diesem Satz spielen“ verwendet genau diese Karten.</p>
            <p><b>Selbst eintragen.</b> Drucke Leerkarten oder lass die Klasse ein Raster zeichnen. Zeige die Zahlen und vereinbart ein Gewinnmuster. Jede Zahl darf nur einmal auf die Karte. Auch Aufgaben ohne Treffer werden gerechnet. „Ergebnisse prüfen“ stoppt die Uhr und zeigt die bisherigen Ergebnisse zum Abgleich auf Papier.</p>
            <p><b>Vorhandene Karten</b> lädst du mit dem Spielcode vom Deckblatt. Steht dort ein Startcode, kannst du auch die Einstellungen und diesen kürzeren Code eingeben. Vergleiche den Kartenabgleich mit einer ausgeteilten Karte. Mit der Satzdatei (.bingo.json) lädst du zusätzlich eigene Regeln und die Auswahl der aktiven Karten.</p>
            <p><b>Spielen:</b> Lege die Regeln und die ausgeteilten Karten fest. „Vollbild“ zeigt die Spielansicht für die Klasse. Tippe auf „Runde starten“ und dann auf „Erste Aufgabe ziehen“. Mit „Auto-Ziehen“ zählt die Uhr vor jeder Aufgabe herunter. „Stopp“ schaltet zurück zum Ziehen von Hand. „Vollbild verlassen“ oder Esc führt zurück. Nur die vorherige Lösung lässt sich einblenden.</p>
            <p><b>Bingo melden:</b> Kartennummer prüfen, Papiermarkierungen und Muster kontrollieren, dann mit einem neutralen Gruppenkürzel einen Punkt vergeben. Falsche Wertungen unter „Punkte und Wertungen korrigieren“ zurücknehmen. „Neustart (gleiche Runde)“ behält Wertungssperren; „Neue Runde (neue Wertung)“ erlaubt neue Punkte.</p>
            <p><b>Aufbewahren.</b> Sichere das Deckblatt zum Wiederladen. Die HTML-Datei funktioniert einschließlich PDF-Export ohne Internet. Bei einer Speichermeldung bleiben neue Punkte nur im geöffneten Fenster. Satzdateien sichern keine Punkte.</p>
            <p><b>Version 1.4</b> verwendet G4/P4 mit Papierbündel 5 für Vorlagen und eigenen Spielcodes für freie Sätze.</p>
          </div></details>}
          {storageNotice && <p role="status" data-testid="storage-notice" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{storageNotice}</p>}
          {error && <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">{error}</p>}
          {!error && loadNotice && (view === 'load' || (view === 'prepare' && activeCardSet?.studioPresetTitle)) && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-950">{loadNotice}</p>}
          {fileMessage && <p role="status" className="mb-4 rounded-xl bg-indigo-50 p-3 text-sm">{fileMessage}</p>}

          {view === 'fill' && <SelfFillSetup draft={fillDraft} setDraft={setFillDraft} onShow={showNumbers} />}
          {view === 'prepare' && <>
            <div className="s6-panel">
              <h2 className="text-lg font-bold">1. Thema und Vorlage wählen</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="font-bold text-sm">Thema<select aria-label="Thema" value={gameMode} onChange={e => chooseMode(e.target.value)} className="s6-input mt-2">{visibleModeEntries().map(([key,def]) => <option key={key} value={key}>{def.label}</option>)}</select></label>
                <label className="font-bold text-sm">
                  Vorlage
                  <select aria-label="Vorlage" value={selectedPresetId} onChange={e => {
                    const preset = EZ_PRESETS.find(p => p.id === e.target.value);
                    if (preset) applyPresetSettings(preset);
                    else setSelectedPresetId('');
                  }} className="s6-input mt-2">
                    <option value="">Vorlage wählen …</option>
                    {visiblePresets().filter(p => p.mode === gameMode).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                  {draftPreset && <span className="bingo-option-label" aria-hidden="true">{draftPreset.label}</span>}
                </label>
              </div>
              <p className="mt-3 text-sm font-semibold" data-testid="draft-status">{matchesDraftPreset ? 'Vorlage' : 'Freie Einstellungen'} · {params.cards} Karten · {params.grid}×{params.grid} Felder. {activeCardSet && !draftChanged && 'Entspricht dem geladenen Satz.'}</p>
              <details className="s6-disclosure mt-4">
                <summary>Freie Einstellungen</summary>
                <div className="grid gap-4 p-4 md:grid-cols-3">
                  {modeUsesN && <NumberInput label="Seitenzahl n" value={sidesInput} setValue={setSidesInput} min={2} max={80} />}
                  <NumberInput label="Bingo-Raster" value={gridSizeInput} setValue={setGridSizeInput} min={2} max={gameMode === 'smartArithmetic' ? 5 : 8} />
                  <NumberInput label="Anzahl Karten" value={cardCountInput} setValue={setCardCountInput} min={1} max={300} />
                  {ModeSettings()}
                  <details className="md:col-span-full rounded-xl bg-slate-50 p-3">
                    <summary className="cursor-pointer text-sm font-bold">Erweiterte Kartenoptionen</summary>
                    <label className="mt-3 block">
                      <span className="mb-2 block text-sm font-semibold text-slate-600">Kartenset-Seed</span>
                      <input value={cardSeed} onChange={e => setCardSeed(e.target.value)} spellCheck={false}
                        autoComplete="off" aria-describedby="bingo-card-seed-help" className="s6-input font-mono" />
                    </label>
                    <p id="bingo-card-seed-help" className="mt-2 text-sm text-slate-600">Dieser Startwert legt die Karten zusammen mit den Einstellungen fest. Er steckt im Spielcode auf dem Deckblatt. Lass ihn für einen kurzen Code unverändert oder erzeuge einen neuen. Eigener Text kann den Code verlängern.</p>
                    <button onClick={() => setCardSeed(makeCardSeed())} className="s6-secondary mt-3">Neuen Kartenseed erzeugen</button>
                  </details>
                </div>
              </details>
              {draftChanged && <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Entwurf geändert. Vorschau, PDF und Spiel gehören weiter zum geladenen Satz. Erst „Bingo-Karten erzeugen“ ersetzt ihn.</p>}
              <div className="mt-4 flex flex-wrap gap-3"><button onClick={handleGenerateCards} className="s6-primary">Bingo-Karten erzeugen</button>{draftChanged && <button onClick={() => { applyParsedGame(activeCardSet); setSelectedPresetId(''); }} className="s6-secondary">Entwurf verwerfen</button>}</div>
            </div>
            {activeCardSet && <section className="s6-panel mt-5" aria-label="Gespeicherte Kartenvorschau">
              <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-lg font-bold">2. Vorschau prüfen und PDF speichern</h2><p className="mt-1 text-sm">Kartenabgleich {activeCardSet.comparisonCode} · PDF mit Deckblatt</p></div><div className="flex flex-wrap gap-2"><button onClick={exportPdf} className="s6-primary">PDF exportieren</button><button onClick={playWithCurrentSet} className="s6-secondary">Mit diesem Satz spielen</button></div></div>
              {(!activePreset || !activeCardSet.paperCode) && <div className="bingo-paper">
                {activeCardSet.paperCode && <>
                  <p>Spielcode vom Deckblatt <strong className="bingo-code">{activeCardSet.paperCode}</strong></p>
                  <p>{describeBingoSettings(activeCardSet)}</p>
                  {paperStartCode(activeCardSet) && <p>Alternativ mit diesen Einstellungen laden · Startcode <strong className="bingo-code">{paperStartCode(activeCardSet)}</strong></p>}
                </>}
                <div><p>{activeCardSet.paperCode ? 'Der Spielcode lädt alle Karten. Die Satzdatei übernimmt auch eigene Regeln und die Kartenauswahl.' : 'Bewahre die Satzdatei zum Wiederladen auf.'}</p>
                  <button onClick={saveSetFile} className="s6-secondary">Satzdatei speichern</button></div>
              </div>}
              <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{cards.map(card => <BingoCard key={card.id} card={card} size={activeParams.grid} mode={activeMode} params={activeParams} />)}</div>
            </section>}
            {renderSetCodePanel()}
            <details className="s6-disclosure mt-4"><summary>Pool-Info und Druckhinweise</summary><div className="grid gap-4 p-4 md:grid-cols-2">                      <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                    <h2 className="text-xl font-bold text-slate-900">Pool-Info</h2>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="text-slate-500">Aufgaben</div><b>{poolInfo.totalTasks}</b></div>
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="text-slate-500">eindeutige Zielwerte</div><b>{poolInfo.uniqueTargets}</b></div>
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="text-slate-500">Feldkombinationen grob</div><b>{formatApproxCardCombinations(poolInfo.approxCards)}</b></div>
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="text-slate-500">Duplikate entfernt</div><b>{poolInfo.duplicateTasksRemoved}</b></div>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-500">Die Feldkombinationen sind eine grobe Obergrenze aus Zielwerten und Rastergröße. Sie sagen nur, ob genug unterschiedliche Karten möglich sind, nicht wie viele Karten sinnvoll gedruckt werden sollten.</p>
                    {poolInfo.error && <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{poolInfo.error}</div>}
                  </div>
                  <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                    <h2 className="text-xl font-bold text-slate-900">Druckhinweise</h2>
                    <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600"><p>Bewahre das Deckblatt mit der Anleitung zum Laden auf. Auf den Spielkarten stehen nur Nummer und Kartenabgleich. Pro Seite passen ein Funktionsgraphen-Raster, vier kleine Raster ohne Graphen oder zwei sonstige Karten.</p></div>
                  </div>
</div></details>
          </>}

          {view === 'load' && <div className="s6-panel max-w-3xl">
            {loadMethod !== 'accepted' && <div className="paper-methods" role="group" aria-label="Vom Deckblatt laden">
              {[['code', 'Nur Spielcode'], ['settings', 'Einstellungen und Startcode']].map(([key, name]) =>
                <button key={key} aria-pressed={loadMethod === key}
                  className={loadMethod === key ? 's6-primary' : 's6-secondary'}
                  onClick={() => { setLoadMethod(key); setCodeError(''); setLoadNotice(''); }}>{name}</button>)}
            </div>}
            {loadMethod === 'settings' && <PaperLoader onAccept={acceptPaperSet} />}
            {loadMethod === 'code' && <>
            <h2 className="text-lg font-bold">Spielcode vom Deckblatt</h2>
            <p className="mt-2 text-sm">Der Code lädt auch bei freien Einstellungen alle Karten mit den Standardregeln. Der achtstellige Kartenabgleich dient nur zum Vergleichen.</p>
            <form onSubmit={event => { event.preventDefault(); handleLoadGameCode(); }} className="bingo-load">
              <label>
                <span className="mb-2 block text-sm font-bold text-indigo-900">Diesen Spielcode eingeben</span>
                <input value={gameCodeInput} onChange={e => { setGameCodeInput(e.target.value); setCodeError(''); setLoadNotice(''); }}
                  placeholder="Spielcode vom Deckblatt" aria-invalid={Boolean(codeError)}
                  aria-describedby={codeError ? 'paper-code-error paper-code-help' : 'paper-code-help'}
                  autoComplete="off" autoCapitalize="characters" spellCheck={false} className="s6-input bingo-code" />
              </label>
              <button type="submit" className="s6-primary">Spielcode laden</button>
            </form>
            {codeError && <p id="paper-code-error" role="alert" className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">{codeError}</p>}
            <p id="paper-code-help" className="mt-2 text-sm text-slate-600">Du kannst die Bindestriche weglassen und Kleinbuchstaben verwenden.</p>
            <details className="s6-disclosure mt-4">
              <summary>Älteres Deckblatt mit MB3-Code</summary>
              <p className="p-4 text-sm">Kopiere den vollständigen MB3-Code aus dem PDF ins Feld oben oder öffne die Satzdatei. Unter „Karten vorbereiten“ kannst du danach ein neues PDF mit Spielcode speichern. Die vorhandenen Karten bleiben gültig.</p>
            </details>
            </>}
            {loadMethod !== 'accepted' && <details className="s6-disclosure mt-4">
              <summary>Freien Satz aus Satzdatei laden</summary>
              <div className="p-4 text-sm">
                <p>Mit der .bingo.json-Datei übernimmst du auch eigene Regeln und die Auswahl der aktiven Karten. Prüfe die Vorschau, bevor du den Satz übernimmst.</p>
                <label className="mt-3 block text-sm font-bold">Satzdatei auswählen<input type="file" accept=".json,application/json" onChange={readSetFile} className="mt-2 block w-full text-sm" /></label>
                {pendingSetFile && <div className="mt-3 rounded-xl bg-indigo-50 p-3 text-sm" role="region" aria-label="Satzdatei vor Übernahme prüfen">
                  <b className="break-all">{pendingSetFile.filename}</b>
                  <p className="mt-2">{describeBingoSettings(pendingSetFile)}</p>
                  {pendingSetFile.paperCode && <p className="bingo-code">Spielcode {pendingSetFile.paperCode}</p>}
                  <p>Kartenabgleich {pendingSetFile.comparisonCode}</p>
                  <p className="mt-2">Regeln · {formatRuleList(pendingSetFile.recommendedRules.rules)} · {pendingSetFile.recommendedRules.threshold} Muster zum Sieg.</p>
                  <p>Aktive Karten: {pendingSetFile.importedActiveCardIds.join(', ')}</p>
                  <p className="mt-2">Beim Übernehmen werden der geladene Satz und die laufende Runde ersetzt. Punkte bleiben erhalten.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={acceptSetFile} className="s6-primary">Diesen Satz übernehmen</button>
                    <button onClick={() => { fileRequestRef.current += 1; setPendingSetFile(null); setFileMessage('Dateiübernahme abgebrochen.'); }} className="s6-secondary">Abbrechen</button>
                  </div>
                </div>}
              </div>
            </details>}
            {activeCardSet && loadMethod !== 'settings' && <div ref={loadedSetRef} tabIndex={-1}
              className={loadMethod === 'accepted' ? 'bingo-paper' : 'mt-5 border-t border-slate-200 pt-4'}>
              {loadMethod === 'accepted' && <h2 className="text-lg font-bold">Karten übernommen</h2>}
              <p className="text-sm font-semibold">{codeError ? 'Bisheriger Satz' : 'Geladener Satz'} · {describeBingoSettings(activeCardSet)}</p>
              <p className="mt-2 text-sm">Kartenabgleich · <strong className="bingo-code">{activeCardSet.comparisonCode}</strong></p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button onClick={playWithCurrentSet} className="s6-primary">Mit diesem Satz spielen</button>
                {loadMethod === 'accepted' && <button className="s6-secondary" onClick={() => setLoadMethod('code')}>Anderen Satz laden</button>}
              </div>
            </div>}
            {renderSetCodePanel()}
          </div>}

          {view === 'play' && !activeGame && <div className="s6-panel"><h2 className="text-lg font-bold">Zuerst einen Kartensatz bereitstellen</h2><p className="mt-2 text-sm">Lade vorhandene Karten vom Deckblatt oder bereite neue Karten vor.</p><div className="mt-4 flex flex-wrap gap-3"><button onClick={() => setView('load')} className="s6-primary">Vorhandene Karten laden</button><button onClick={() => setView('prepare')} className="s6-secondary">Neue Karten erstellen</button><button onClick={() => setView('fill')} className="s6-secondary">Mit Leerkarten spielen</button></div></div>}
          {playing && !fullscreen && <div className={showingNumbers ? '' : 'round-grid'}>{stage}{controls}</div>}
          {playing && selfFill && <div className="round-info">
            <p>{roundStarted
              ? 'Lasst euch die Zahlen vorlesen und prüft die Anordnung auf der Karte.'
              : 'Vereinbart ein Gewinnmuster, etwa eine Zeile, Spalte oder Diagonale.'}</p>
            <div className="play-tools">
              <button className="s6-secondary" onClick={() => setView('fill')}>Einstellungen ändern</button>
              {roundStarted && canDraw && <button className="s6-secondary" onClick={() => startNewRound()}>Neue Runde</button>}
            </div>
          </div>}
          {playing && activeCardSet && <>
            <div className="round-info" data-testid="loaded-set">
              <p><b>{activeCards.length} aktive Karten · {bingosToWin} Muster zum Sieg</b> · {rulesText}</p>
              {identity}
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <details ref={checkDetailsRef} className="s6-disclosure"><summary>Karte prüfen und Sieg bestätigen</summary>                      <div ref={cardCheckRef} className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                    <div className="check-header">
                      <h2 className="text-xl font-bold text-slate-900">Karte prüfen und Sieg bestätigen</h2>
                      <div className="play-tools">
                        {autoRunning && <button className="s6-secondary" onClick={() => setTimerEnabled(false)}>Auto-Ziehen stoppen</button>}
                        <button className="s6-secondary" onClick={backToGame}>Zurück zum Spiel</button>
                        <button className="s6-primary" onClick={openPresentation}><Icon name="full" />Zurück ins Vollbild</button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">Die App berechnet mögliche Treffer aus den Ziehungen. Papiermarkierungen und Lösungen kontrolliert die Lehrkraft vor der Wertung.</p>
                    <p className="mt-3 break-all text-sm"><b>{activeCardSet ? `Kartenabgleich (kein Ladecode): ${activeCardSet.comparisonCode}` : 'Noch kein Satz geladen'}</b> · mit der Papierkarte abgleichen. Eine Nummer allein erkennt keinen fremden Satz.</p>
                    <label className="mt-4 block font-bold">Kartennummer
                      <input value={winnerCard} onChange={e => setWinnerCard(e.target.value)} placeholder="Karte #" inputMode="numeric" className="mt-2 w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500" />
                    </label>
                    <div role="status" data-testid="card-check-status" className={`mt-3 rounded-2xl px-4 py-3 text-sm font-semibold ${winnerCheck.canAward ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{winnerCheck.message}</div>
                    {winnerCheck.card && <div className="mt-4" data-testid="checked-card">
                      <div className="mb-2 font-bold">Karte #{winnerCheck.cardNo} · {winnerCheck.count}/{bingosToWin} erfüllte Muster</div>
                      <div className="overflow-x-auto"><div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${activeParams.grid}, minmax(0, 1fr))`, maxWidth: winnerCheck.card?.entries.some(entry => ['graph','geometryFigure'].includes(entry.kind)) || activeParams.grid > 4 ? 'none' : activeParams.grid === 2 ? '20rem' : '28rem', minWidth: winnerCheck.card?.entries.some(entry => ['graph','geometryFigure'].includes(entry.kind)) ? `${activeParams.grid * 18}rem` : activeParams.grid > 4 ? `${activeParams.grid * 6}rem` : undefined }}>
                        {winnerCheck.card.entries.map((entry, index) => {
                          const inPattern = winnerCheck.patterns.some(pattern => pattern.indices.includes(index));
                          return <div key={index} data-marked={winnerCheck.marked[index]} data-pattern={inPattern} className={`bingo-cell rounded-xl border-2 p-2 text-center ${inPattern ? 'border-emerald-600 bg-emerald-100' : winnerCheck.marked[index] ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 bg-white'}`}>
                            {renderCardEntry(entry, activeMode, 'font-semibold break-words', activeParams)}
                            <span className="block text-xs font-bold">{inPattern ? '✓ Muster' : winnerCheck.marked[index] ? '✓ gezogen' : 'offen'}</span>
                          </div>;
                        })}
                      </div></div>
                      <p className="mt-2 text-sm">Erfüllte Muster: {winnerCheck.patterns.map(pattern => pattern.name).join(', ') || 'keine'}</p>
                    </div>}
                    <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                      <p className="text-sm font-bold">Nach der Papierkontrolle</p>
                      {alreadyAwarded && <p className="mt-2 text-amber-800">Diese Karte wurde in dieser Runde bereits gewertet. Bei einem Fehler unter „Punkte und Wertungen korrigieren“ zurücknehmen.</p>}
                      <label className="mt-2 block text-sm">Gruppenkürzel für den Punktestand<input value={winnerName} onChange={e => setWinnerName(e.target.value)} placeholder="z. B. Gruppe A" className="mt-2 w-full rounded-2xl border border-slate-300 px-4 py-3" /></label>
                      <button onClick={addWinner} disabled={!roundStarted || !winnerCheck.canAward || alreadyAwarded || !winnerName.trim()} className="mt-3 rounded-2xl bg-emerald-600 px-5 py-3 font-bold text-white disabled:opacity-40">Papier geprüft – Punkt vergeben</button>
                    </div>
                  </div>
</details>
              <details ref={rulesRef} className="s6-disclosure"><summary>Regeln und aktive Karten</summary><div className="p-2"><p className="p-3 text-sm">{roundStarted ? 'Für diese Runde fest gebunden. Zum Ändern unter Rundenaktionen die Runde beenden.' : 'Vor dem Start bei Bedarf an die ausgegebenen Karten anpassen.'}</p>                      <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                    <h2 className="text-xl font-bold text-slate-900">Bingo-Regeln</h2>
                    <p className="mt-2 text-sm text-slate-600">Während der Runde bleiben Regeln und aktive Karten fest. Zum Ändern die Runde beenden. Bei 2×2 zählen vier Ecken und ganze Karte als zwei benannte Muster.</p>
                    {rulesError && <p role="alert" className="mt-2 text-rose-700">{rulesError}</p>}
                    <fieldset disabled={roundStarted} className="disabled:opacity-60">
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm font-semibold text-slate-600">
                      {[['rows','Zeilen'],['cols','Spalten'],['diags','Diagonalen'],['corners','vier Ecken'],['fullHouse','ganze Karte']].map(([key, label]) => <label key={key} className="flex items-center gap-2"><input type="checkbox" checked={bingoRules[key]} onChange={e => setBingoRules(r => ({ ...r, [key]: e.target.checked }))} className="h-5 w-5 accent-indigo-600" />{label}</label>)}
                    </div>
                    <label className="mt-4 block"><span className="mb-2 block text-sm font-semibold text-slate-600">Bingos für Sieg</span><input type="number" min="1" max="20" value={bingosToWin} onChange={e => setBingosToWin(e.target.value)} className="w-28 rounded-2xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500" /></label>
                    </fieldset>
                  </div>

                  <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                    <h2 className="text-xl font-bold text-slate-900">Aktive Karten</h2>
                    {selectionError && <p role="alert" className="mt-2 text-rose-700">{selectionError}</p>}
                    <fieldset disabled={roundStarted} className="disabled:opacity-60">
                    <div className="mt-4 grid gap-3">
                      <select aria-label="Aktive Karten auswählen" value={activeCardMode} onChange={e => setActiveCardMode(e.target.value)} className="rounded-2xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500">
                        <option value="all">alle gedruckten Karten</option>
                        <option value="physical">erst ungerade, dann gerade</option>
                        <option value="manual">manuelle Kartenauswahl</option>
                      </select>
                      {activeCardMode === 'physical' && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label><span className="mb-2 block text-sm font-semibold text-slate-600">Ausgeteilt</span><input type="number" min="1" max={cards.length || activeParams.cards} value={activeCardCount} onChange={e => setActiveCardCount(e.target.value)} className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500" /></label>
                          <label><span className="mb-2 block text-sm font-semibold text-slate-600">Vorherige überspringen</span><input type="number" min="0" max={Math.max(0, cards.length || activeParams.cards)} value={activeCardOffset} onChange={e => setActiveCardOffset(e.target.value)} className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500" /></label>
                          <button onClick={() => setActiveCardOffset(prev => clampNumber(Number(prev) - clampNumber(activeCardCount, 1, Math.max(1, cards.length), 10), 0, Math.max(0, cards.length), 0))} className="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-700">vorige Gruppe</button>
                          <button onClick={() => setActiveCardOffset(prev => clampNumber(Number(prev) + clampNumber(activeCardCount, 1, Math.max(1, cards.length), 10), 0, Math.max(0, cards.length), 0))} className="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-700">nächste Gruppe</button>
                        </div>
                      )}
                      {activeCardMode === 'manual' && <label><span className="mb-2 block text-sm font-semibold text-slate-600">Kartennummern</span><input value={activeCardManualInput} onChange={e => setActiveCardManualInput(e.target.value)} placeholder="1, 3, 5-11" className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500" /></label>}
                      <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600"><b>{activeCards.length}</b> aktiv: {summarizeCards(activeCardNumbers, Math.max(30, activeCardNumbers.length))}</div>
                    </div>
                    </fieldset>
                  </div>

</div></details>
              <details className="s6-disclosure"><summary>Rechnerische Bingo-Kandidaten ({bingoState.bingoRows.length})</summary><div className="p-2">{BingoHintBox({})}</div></details>
              {renderPoints()}
              <details className="s6-disclosure"><summary>Letzte Ziehungen</summary>                      <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200">
                    <h2 className="text-xl font-bold text-slate-900">Letzte Ziehungen</h2>
                    <div className="mt-4 space-y-2 max-h-[18rem] overflow-auto pr-1">
                      {history.length === 0 ? <div className="rounded-2xl bg-slate-50 p-4 text-slate-500">Noch keine Ziehungen.</div> : history.map((entry, idx) => (
                        <div key={`${entry.id}-${idx}`} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 gap-3">
                          <div className="font-semibold text-slate-700 break-words">{renderTask(activeMode, entry, activeParams)} {showLastSolution && idx > 0 && <span className="ml-2 text-xs font-black text-emerald-700">→ {getSolutionLabel(entry, activeMode)}</span>}</div>
                          <div className="text-xs text-slate-400 whitespace-nowrap">{entry.timestamp}</div>
                        </div>
                      ))}
                    </div>
                  </div>
</details>
              <details className="s6-disclosure"><summary>Rundenaktionen</summary><div className="p-4 space-y-3 text-sm">
                {roundStarted && <><p>Neustart behält Wertungssperren. Eine neue Runde erlaubt eine neue Wertung.</p><div className="flex flex-wrap gap-2"><button onClick={() => startNewRound({ replay: true })} className="s6-secondary">Neustart (gleiche Runde)</button><button onClick={() => startNewRound()} disabled={!canStartRound} className="s6-secondary">Neue Runde (neue Wertung)</button><button onClick={endRound} className="s6-secondary">Runde beenden / Regeln ändern</button></div></>}
                <details><summary className="font-bold cursor-pointer">Erweiterte Rundenoptionen</summary><label className="block mt-3">Runden-Seed optional<input value={roundSeedInput} onChange={e => setRoundSeedInput(e.target.value)} placeholder="automatisch" className="s6-input mt-2" /></label><p className="mt-2">Bestimmt nur die Ziehungsreihenfolge der nächsten Runde. Aktiver Rundenseed: {activeRoundSeed || 'noch keiner'}. Satzcodes enthalten keine Ziehungen oder Punkte.</p></details>
              </div></details>
            </div>
            {renderSetCodePanel()}
          </>}
          {view === 'play' && !activeGame && <div className="mt-4">{renderPoints()}</div>}
        </main>
      </div>
      {fullscreen && (
        <div ref={presentationRef} role="dialog" aria-modal="true" aria-label="Präsentation"
          className="fs-overlay no-print" onKeyDown={handlePresentationKeys}>
          <div className="fs-topbar">
            {studioLink}
            <div>
              <b>{activeModeDef.label}</b>
              <studio-clock />
              <p>{selfFill ? roundStarted
                ? `${history.length} gezogen · ${drawQueue.length} übrig`
                : `${activeParams.grid}×${activeParams.grid} · Selbst eintragen`
                : roundStarted
                ? `${history.length} gezogen · ${drawQueue.length} übrig · ${bingoState.winRows.length} Karten mit möglichem Sieg`
                : `${activeCards.length} aktive Karten · ${bingosToWin} Muster zum Sieg · ${rulesText}`}</p>
              {error && <p role="alert">{error}</p>}
            </div>
            <div className="play-tools">{checkButton}
              <button data-presentation-close onClick={closePresentation} className="s6-secondary">
                <Icon name="exit" />Vollbild verlassen
              </button>
            </div>
          </div>
          {stage}
          {controls}
        </div>
      )}
    </>
  );
}

export { App };
