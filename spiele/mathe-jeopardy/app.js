import { createCountdown } from '../../src/core/countdown.js';
import * as E from './engine.js';
import { prepare } from '../../src/core/choice-order.js';
import { loadGameState, saveGameState, timerDefaults } from './storage.js';
import { createMusicPicker } from './offline-music.js';
import intro from './studio-musik.mp3?url';
import plucked from './studio-musik-2.mp3?url';
import harp from './studio-musik-3.mp3?url';
import bass from './studio-musik-4.mp3?url';
import pulse from './studio-musik-5.mp3?url';
import finale from './studio-musik-6.mp3?url';

export function mountJeopardy(sourceData, { presetId, onTurn } = {}) {
  const $ = id => document.getElementById(id);
  const listeners = new AbortController();
  const on = (target, type, callback) => target.addEventListener(type, callback, { signal: listeners.signal });
  let data;
  try {
    data = E.validate(sourceData);
  } catch (error) {
    $('fatal').hidden = false;
    $('fatal').textContent = 'Die Spieldaten sind ungültig. ' + error.message;
    return null;
  }
  $('fatal').hidden = true;
  document.title = data.title; $('title').textContent = data.title;
  const music = $('music'), musicToggle = $('music-enabled');
  const musicFile = $('music-file');
  const musicRetry = $('music-retry');
  const musicReady = 'Musik startet mit der Frage und endet beim Aufdecken, Abgeben oder Zeitablauf.';
  // Vite liefert im Studio lokale URLs und beim HTML-Export eingebettete MP3s.
  const nextMusic = createMusicPicker([intro, plucked, harp, bass, pulse, finale]);
  let musicUrl = '';
  let customMusic = '';
  let musicAttempt = 0, musicTimer, playingRequested = false;
  function stopMusic(message, rewind = true) {
    musicAttempt++;
    playingRequested = false;
    musicRetry.hidden = true;
    clearTimeout(musicTimer);
    music.pause();
    try { if (rewind) music.currentTime = 0; } catch (_) { /* Media may not be loaded yet. */ }
    if (message || musicToggle.checked) $('music-status').textContent = message || 'Musik bereit für die nächste Frage.';
  }
  function musicUnavailable(attempt) {
    // Ein abgebrochener Start darf weder die Einstellung noch die nächste Frage ändern.
    if (attempt !== musicAttempt || !playingRequested) return;
    stopMusic('Musik konnte nicht starten. Bei der nächsten Frage versucht es das Spiel erneut.');
    releaseMedia();
    musicRetry.hidden = false;
  }
  function releaseMedia() {
    if (music.hasAttribute('src')) {
      music.removeAttribute('src');
      music.load();
    }
  }
  function replaceMusic(url = '') {
    stopMusic();
    releaseMedia();
    if (customMusic) URL.revokeObjectURL(customMusic);
    customMusic = url;
    $('music-default').hidden = !customMusic;
    $('music-status').textContent = musicReady;
  }
  on(music, 'error', () => {
    if (music.error) musicUnavailable(musicAttempt);
  });
  on(musicRetry, 'click', () => {
    $('dialog').focus({ preventScroll: true });
    startQuestionMusic();
  });
  musicToggle.checked = false;
  $('music-default').textContent = 'Standardmusik verwenden';
  on(musicFile, 'change', () => {
    const file = musicFile.files[0];
    musicFile.value = '';
    if (!file) return;
    replaceMusic(URL.createObjectURL(file));
    $('music-source').textContent = 'Gewählte Datei: ' + file.name;
  });
  on($('music-default'), 'click', () => {
    replaceMusic();
    $('music-source').textContent = '';
  });
  on(musicToggle, 'change', () => {
    stopMusic(musicToggle.checked ? musicReady : 'Musik ausgeschaltet.');
  });
  async function startQuestionMusic() {
    const source = customMusic || musicUrl;
    if (playingRequested || !source || !musicToggle.checked || document.hidden || view !== 'question' || questionResolved || revealed || !$('notes').hidden || countdown.expired) return;
    const attempt = ++musicAttempt;
    playingRequested = true;
    musicRetry.hidden = true;
    clearTimeout(musicTimer);
    musicTimer = setTimeout(() => musicUnavailable(attempt), 12000);
    $('music-status').textContent = 'Musik wird geladen …';
    if (music.getAttribute('src') !== source) music.src = source;
    try {
      await music.play();
      if (attempt === musicAttempt) {
        clearTimeout(musicTimer);
        $('music-status').textContent = 'Musik läuft während der Frage.';
      }
    } catch {
      musicUnavailable(attempt);
    }
  }
  const all = E.questions(data);
  const curriculum = data.id === 'kernlehrplan-mathematik-rs-nrw' &&
    all.every(q => q.response?.type === 'choice' && q.response.correct.length === 1);
  const holiday = ['ferienmodus-klasse-9', 'ferienmodus-klasse-9-v2'].includes(data.id) && all.every(q =>
    q.response?.type === 'choice' && q.response.options.length === 4 && q.response.correct.length === 1);
  const autoQuiz = curriculum || holiday;
  document.documentElement.classList.toggle('klp', curriculum);
  document.documentElement.classList.toggle('ferien', holiday);
  $('moderation').hidden = autoQuiz;
  $('quiz-help').hidden = !curriculum;
  $('ferien-help').hidden = !holiday;
  if (holiday) {
    document.querySelector('header .eyebrow').textContent = 'Jeopardy · Letzte Stunde';
  }
  if (curriculum) {
    document.querySelector('header .eyebrow').textContent = 'Jeopardy · Realschule NRW · Sekundarstufe I';
  }
  let choiceOrders = prepare(all);
  const saved = loadGameState(data, undefined, presetId);
  const { storageKey, signature, timerSettings, notice } = saved;
  let { state, pendingFeedback } = saved;
  let countdown = { remaining: 0, deadline: 0, running: false, expired: false, stopped: true };
  let questionResolved = false, savedOK = true, feedbackTimer;
  let view = null, current = null, revealed = false, selected = 0, returnFocus = null, lastTurn = '', inputValue='', choices=[], inputLocked=false, teacherTools=false;
  function say(text, result) { $('status').textContent = text; if(result)$('status').dataset.result=result;else delete $('status').dataset.result; }
  let unsavedChanges = false;
  function save({ initial = false } = {}) {
    savedOK = saveGameState(storageKey, { signature, state, feedbackId: pendingFeedback, timer: timerSettings });
    unsavedChanges = !initial && !savedOK;
    if (!savedOK) say('Speichern nicht verfügbar. Dieses Spiel läuft bis zum Schließen weiter.');
  }
  on($('studio-home'), 'click', event => {
    if (view) {
      event.preventDefault();
      return;
    }
    if (unsavedChanges && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
        !window.confirm('Dieser Browser konnte den Spielstand nicht speichern. Beim Wechsel zum Studio gehen die Änderungen verloren. Trotzdem zum Studio?')) {
      event.preventDefault();
    }
  });
  function renderTimer() {
    $('question-timer').hidden = !timerSettings.enabled;
    const seconds = Math.ceil(countdown.remaining / 1000);
    const suffix = countdown.stopped ? ' · gestoppt' : countdown.running ? '' : ' · pausiert';
    $('timer-value').textContent = countdown.expired ? 'Zeit abgelaufen' : seconds + ' s' + suffix;
    $('question-timer').classList.toggle('expired', countdown.expired);
  }
  const clock = createCountdown({
    intervalMs: 100,
    onTick: remaining => { countdown.remaining = remaining; renderTimer(); },
    onExpire: () => {
      countdown.running = false;
      countdown.expired = true;
      stopMusic();
      if (timerSettings.autoWrong && view === 'question' && !questionResolved) { finish(false); return; }
      $('timer-announcement').textContent = 'Zeit abgelaufen. Die Antwort kann weiterhin abgegeben oder bewertet werden.';
      renderTimer();
    },
  });
  function stopTimer() {
    if (countdown.running) countdown.remaining = Math.max(0, countdown.deadline - performance.now());
    clock.reset();
    countdown.running = false;
    countdown.stopped = true;
    renderTimer();
  }
  function pauseTimer() {
    if (!countdown.running) return;
    countdown.running = false;
    clock.pause();
  }
  function resumeTimer() {
    if (!timerSettings.enabled || countdown.stopped || countdown.expired || countdown.running || document.hidden || revealed || !$('notes').hidden || view !== 'question') return;
    countdown.deadline = performance.now() + countdown.remaining;
    countdown.running = true;
    clock.start(countdown.remaining);
  }
  function beginTimer(points) {
    clock.reset();
    countdown = { remaining: timerSettings.seconds[points] * 1000, deadline: 0, running: false, expired: false, stopped: false };
    $('timer-announcement').textContent = ''; resumeTimer(); renderTimer();
  }
  on(document, 'visibilitychange', () => {
    if (document.hidden) { stopMusic(undefined, false); pauseTimer(); }
    else { resumeTimer(); startQuestionMusic(); }
  });
  on(window, 'pagehide', event => {
    if (!event.persisted) { destroy(); return; }
    stopMusic(undefined, false);
    pauseTimer();
    clearTimeout(feedbackTimer);
  });
  on(window, 'pageshow', event => {
    if (!event.persisted) return;
    if (inputLocked) unlockFeedback();
    resumeTimer();
    startQuestionMusic();
  });
  $('timer-auto-wrong').checked = timerSettings.autoWrong;
  on($('timer-auto-wrong'), 'change', () => { timerSettings.autoWrong = $('timer-auto-wrong').checked; save(); });
  $('timer-enabled').checked = timerSettings.enabled;
  on($('timer-enabled'), 'change', () => { timerSettings.enabled = $('timer-enabled').checked; renderTimerSettings(); save(); });
  function renderTimerSettings() {
    $('timer-auto-wrong').disabled = !timerSettings.enabled;
    Object.keys(timerDefaults).forEach(p => { $('timer-'+p).disabled = !timerSettings.enabled; });
  }
  Object.keys(timerDefaults).forEach(p => {
    const input = $('timer-'+p); input.value = timerSettings.seconds[p];
    on(input, 'change', () => {
      const value = Number(input.value);
      if (input.value.trim() && Number.isInteger(value) && value >= 5 && value <= 600) {
        timerSettings.seconds[p] = value; $('timer-settings-status').textContent = ''; save();
      } else $('timer-settings-status').textContent = 'Bitte ganze Sekunden von 5 bis 600 eingeben. Der bisherige Wert bleibt erhalten.';
      input.value = timerSettings.seconds[p];
    });
  });
  renderTimerSettings();
  function node(tag, text, cls) { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; }
  function button(text, action, cls) { const b = node('button', text, cls); b.type = 'button'; b.addEventListener('click', action); return b; }
  // Nur die Darstellung ändern. Eingabe, Antwortreihenfolge und laufende Uhr bleiben unberührt.
  let textSize = 100;
  const sizeControls = Array.from(document.querySelectorAll('.text-size'), group => {
    function control(label, action, title) {
      const b = node('button', label);
      b.type = 'button';
      b.title = title;
      b.setAttribute('aria-label', title);
      on(b, 'click', action);
      return b;
    }
    const smaller = control('A−', () => setTextSize(textSize - 10), 'Schrift verkleinern');
    const reset = control('', () => setTextSize(100), 'Schriftgröße zurücksetzen');
    const larger = control('A+', () => setTextSize(textSize + 10), 'Schrift vergrößern');
    group.replaceChildren(smaller, reset, larger);
    return { smaller, reset, larger };
  });
  function setTextSize(percent) {
    textSize = Math.max(80, Math.min(150, percent));
    document.documentElement.style.setProperty('--game-scale', textSize / 100);
    for (const { smaller, reset, larger } of sizeControls) {
      smaller.setAttribute('aria-disabled', String(textSize === 80));
      larger.setAttribute('aria-disabled', String(textSize === 150));
      reset.textContent = textSize + ' %';
      reset.setAttribute('aria-label', reset.title + ', aktuell ' + reset.textContent);
    }
  }
  setTextSize(100);
  const colors = holiday ? ['#6be4d3', '#ff9e92', '#c4afff', '#89ceff', '#ffd371']
    : ['#2ec4b6', '#ff9b78', '#bda0ee', '#7ae582', '#ffd166'];
  $('board').style.setProperty('--category-count', data.categories.length);
  const tiles = {};
  data.categories.forEach((c, i) => {
    const h = node('div', c.title, 'category');
    h.style.setProperty('--category', colors[i]);
    h.style.setProperty('--column', i + 1);
    $('board').appendChild(h);
  });
  for (let row = 0; row < 5; row++) data.categories.forEach((c, ci) => {
    const q = c.questions[row];
    const b = button(String(q.points), () => openQuestion(q), 'tile');
    b.style.setProperty('--category', colors[ci]); b.dataset.question = q.id;
    b.style.setProperty('--column', ci + 1);
    b.style.setProperty('--row', row + 1);
    b.setAttribute('aria-label', c.title + ', ' + q.points + ' Punkte');
    $('board').appendChild(b); tiles[q.id] = b;
  });
  function reportTurn({ restart = false, undo = false } = {}) {
    onTurn?.(state.names, E.turn(state) + 1, state.history.length === all.length, {
      storageKey,
      number: state.history.length,
      ready: !view && !pendingFeedback && !inputLocked,
      restart,
      undo,
    });
  }
  function render(change) {
    const totals = E.scores(data, state);
    $('teams').textContent = ''; $('teams').style.setProperty('--team-count', state.names.length);
    state.names.forEach((name, i) => { const t = node('div', undefined, 'team'); t.appendChild(node('span', name, 'team-name')); t.appendChild(node('span', totals[i] + ' P', 'score')); $('teams').appendChild(t); });
    all.forEach(q => {
      const used = state.history.some(e => e.id === q.id);
      const b = tiles[q.id]; b.disabled = used || inputLocked; b.classList.toggle('used', used); b.textContent = used ? '✓' : String(q.points);
      if (used) b.appendChild(node('small', 'Gespielt'));
    });
    $('progress').textContent = state.history.length + ' / ' + all.length + ' gespielt' + (state.history.length < all.length && !autoQuiz ? ' · Am Zug: ' + state.names[E.turn(state)] : '');
    if (autoQuiz) $('progress').style.setProperty('--played', (100 * state.history.length / all.length) + '%');
    $('undo').disabled = !state.history.length;
    Array.from($('teams').children).forEach((t, i) => { t.classList.toggle('active', state.history.length < all.length && i === E.turn(state)); });
    const turnText = state.history.length === all.length ? 'Alle Karten gespielt!' : state.names[E.turn(state)] + ' ist dran';
    $('turn-banner').textContent = turnText;
    if (lastTurn !== turnText) {
      $('turn-banner').classList.remove('turn-change');
      void $('turn-banner').offsetWidth;
      $('turn-banner').classList.add('turn-change'); lastTurn = turnText;
    }
    $('winner').hidden = state.history.length !== all.length;
    if (!$('winner').hidden) {
      const best = Math.max.apply(null, totals), winners = state.names.filter((_, i) => totals[i] === best);
      $('winner').textContent = (winners.length > 1 ? 'Unentschieden: ' + winners.join(' & ') : winners[0] + ' gewinnt!') + ' · ' + state.names.map((n, i) => n + ': ' + totals[i] + ' Punkte').join(' · ');
    }
    reportTurn(change);
  }
  function lockBackground(locked) {
    for (const area of [$('app'), $('preset-picker')]) {
      if (!area) continue;
      if (locked) area.setAttribute('aria-hidden', 'true');
      else area.removeAttribute('aria-hidden');
      if ('inert' in area) area.inert = locked;
    }
    document.body.classList.toggle('modal-open', locked);
  }
  function show(kind, title, focusId) {
    if (kind !== 'question') { stopMusic(); stopTimer(); }
    if (!view) returnFocus = document.activeElement;
    view = kind;
    reportTurn();
    ['question', 'menu', 'reset', 'feedback'].forEach(v => $(v + '-view').hidden = v !== kind);
    $('dialog').dataset.view = kind;
    $('close').hidden = kind === 'question' || kind === 'feedback';
    if (kind === 'feedback') $('dialog').setAttribute('aria-describedby', $('feedback-review').hidden
      ? 'feedback-score feedback-next-team' : 'feedback-score feedback-review feedback-next-team');
    else $('dialog').removeAttribute('aria-describedby');
    $('dialog-title').textContent = title;
    $('dialog-title').classList.toggle('long', kind === 'question' && (title.length > 90 || title.includes('\n')));
    $('overlay').hidden = false;
    lockBackground(true);
    (focusId ? $(focusId) : $('dialog')).focus();
    $('dialog').scrollTop = 0;
  }
  function close(change) {
    // Auch nach dem Aufdecken ist die Karte erst mit der Wertung abgeschlossen.
    if (view === 'question') return;
    const wasFeedback = view === 'feedback';
    if (wasFeedback) {
      if (inputLocked) return;
      pendingFeedback = null; save();
      $('feedback-table').replaceChildren();
      $('feedback-table').hidden = true;
    }
    stopMusic();
    stopTimer();
    view = null; current = null; revealed = false;
    $('overlay').hidden = true;
    lockBackground(false);
    const canReturn = returnFocus?.isConnected && returnFocus !== document.body && !returnFocus.disabled;
    const focus = canReturn ? returnFocus : Object.values(tiles).find(b => !b.disabled) || $('settings');
    if (wasFeedback && state.history.length === all.length) { $('winner').tabIndex=-1; $('winner').focus(); }
    else focus.focus();
    reportTurn(change);
  }
  function makeTable({ headers, rows, caption }, solution = false) {
    const table = node('table'), head = table.createTHead().insertRow(), body = table.createTBody();
    table.createCaption().textContent = solution ? caption || 'Zur Lösung' : 'Angaben zur Aufgabe';
    for (const title of headers) {
      const th = node('th', title);
      th.scope = 'col';
      head.append(th);
    }
    for (const values of rows) {
      const tr = body.insertRow();
      values.forEach((value, i) => {
        const rowHeader = solution && i === 0;
        const cell = node(rowHeader ? 'th' : 'td', value);
        if (rowHeader) cell.scope = 'row';
        if (solution && (value === '✅' || value === '❌')) {
          const icon = node('span', value);
          icon.setAttribute('role', 'img');
          icon.setAttribute('aria-label', value === '✅' ? 'Wahr' : 'Falsch');
          cell.replaceChildren(icon);
          if (value === '✅') tr.classList.add('statement-true');
        }
        tr.append(cell);
      });
    }
    return table;
  }
  function openQuestion(q) {
    if (view || inputLocked || state.history.some(e => e.id === q.id)) return;
    current = q; revealed = false; questionResolved = false; inputValue=''; choices=[];
    selected = E.turn(state);
    $('meta').textContent = state.names[selected]+' ist dran · '+data.categories.find(c => c.questions.includes(q)).title + ' · ' + q.points + ' Punkte';
    $('answer').textContent = q.answer; $('explanation').textContent = q.explanation; $('teacher-note').textContent = q.teacherNote || '';
    $('notes').hidden = true; $('notes-toggle').setAttribute('aria-expanded', 'false');
    $('question-table').replaceChildren();
    if (q.table) $('question-table').append(makeTable(q.table));
    renderQuestion(); show('question', q.question, q.response&&q.response.type==='number'?'number-input':undefined);
    beginTimer(q.points);
    // Bei einer Pause (z. B. Lehrkräftehinweise) dieselbe Position fortsetzen.
    if (musicToggle.checked && !customMusic) musicUrl = nextMusic();
    startQuestionMusic();
  }
  function renderQuestion() {
    $('answer').hidden = !revealed; $('reveal').textContent = revealed ? 'Antwort ausblenden' : 'Antwort anzeigen';
    $('correct').disabled = $('wrong').disabled = !revealed;
    const type=current.response?current.response.type:'manual';
    $('notes-toggle').hidden=!teacherTools;
    $('reveal').hidden=type!=='manual'&&!teacherTools;
    $('teacher-tools').hidden=type!=='manual'&&!teacherTools;
    $('player-response').hidden=type==='manual'||revealed;
    $('number-response').hidden=type!=='number'; $('choice-response').hidden=type!=='choice';
    $('grading').hidden=type!=='manual'&&!revealed;
    if(type==='number') { $('number-input').value=inputValue; $('number-unit').textContent=current.response.unit?'('+current.response.unit+')':''; }
    if(type==='choice') {
      $('choice-help').textContent = holiday ? 'Zeigt auf drei euren Tipp mit 1–4 Fingern. Das Team am Zug gibt eine Antwort ab.'
        : current.response.correct.length === 1 ? 'Wählt eine Antwort.' : 'Wählt alle passenden Antworten.';
      $('choices').textContent='';
      choiceOrders.get(current.id).forEach((i, position) => {
        const label = current.response.options[i];
        const b = button(label, () => {
          choices = current.response.correct.length === 1 ? [i]
            : choices.includes(i) ? choices.filter(x => x !== i) : choices.concat(i);
          renderQuestion();
          $('choices').children[position].focus();
        });
        if (holiday) {
          b.dataset.vote = position + 1;
          b.setAttribute('aria-label', (position + 1) + ' · ' + label);
        }
        b.dataset.optionIndex = i;
        b.setAttribute('aria-pressed', String(choices.includes(i)));
        $('choices').appendChild(b);
      });
    }
    $('submit-response').disabled=type==='number'?E.canonicalNumber(inputValue)===null:!choices.length;
    $('correct').textContent = state.names[selected] + ' · Richtig';
    $('wrong').textContent = state.names[selected] + ' · Falsch';
    $('grade-label').textContent = type!=='manual'&&!revealed?state.names[selected]+' · Eure Antwort wird beim Abgeben automatisch gewertet.':'Bewertung für ' + state.names[selected] + (revealed ? '' : ' · Zuerst Antwort anzeigen');
    $('pick-team').textContent = '';
    state.names.forEach((name, i) => {
      const b = node('span', name + (i === selected ? ' · am Zug' : ''), 'team-indicator');
      b.classList.toggle('active', i === selected); $('pick-team').appendChild(b);
    });
  }
  function reveal() { if (view !== 'question'||(current.response&&current.response.type!=='manual'&&!teacherTools)) return; stopMusic(); stopTimer(); questionResolved = true; revealed = !revealed; renderQuestion(); }
  function notes() {
    if (view !== 'question'||!teacherTools) return;
    $('notes').hidden = !$('notes').hidden; $('notes-toggle').setAttribute('aria-expanded', String(!$('notes').hidden));
    if (!$('notes').hidden) { stopMusic(undefined, false); pauseTimer(); }
    else { resumeTimer(); startQuestionMusic(); }
  }
  function grade(correct) {
    if (view !== 'question' || !revealed || !current) return;
    finish(correct);
  }
  function finish(correct, choiceNote) {
    if(view!=='question'||!current) return;
    if (timerSettings.enabled && timerSettings.autoWrong && countdown.running && performance.now() >= countdown.deadline) correct = false;
    const id = current.id;
    if (!E.rate(data, state, id, selected, correct)) return;
    stopMusic();
    pendingFeedback=id; inputLocked=true; save(); render();
    showFeedback(choiceNote);
    if (savedOK) say(correct ? 'Richtig! Punkte gutgeschrieben.' : 'Nicht richtig.',correct?'correct':'wrong');
    // Ein Doppeltipp soll die Rückmeldung nicht überspringen oder eine neue Karte öffnen.
    feedbackTimer = setTimeout(unlockFeedback, 450);
  }
  function unlockFeedback() {
    inputLocked = false;
    $('feedback-continue').disabled = false;
    render();
  }
  function showFeedback(choiceNote = '') {
    const result = state.history[state.history.length - 1];
    const q = all.find(item => item.id === result.id);
    const finished = state.history.length === all.length;
    const team = state.names[result.team];
    current = null; revealed = false;
    $('meta').textContent = 'Antwort von ' + team;
    $('dialog').dataset.outcome = result.correct ? 'correct' : 'wrong';
    $('feedback-symbol').textContent = result.correct ? '✓' : '×';
    const before = E.scores(data, Object.assign({}, state, {history:state.history.slice(0,-1)}))[result.team];
    const delta = E.scores(data,state)[result.team] - before;
    $('feedback-score').textContent = (delta > 0 ? '+' : delta < 0 ? '−' : '') + Math.abs(delta) + ' Punkte für ' + team;
    const review = autoQuiz || !result.correct;
    $('feedback-review').hidden = !review;
    $('feedback-answer').textContent = review ? q.answer : '';
    $('feedback-choice').hidden = !choiceNote;
    $('feedback-choice-note').textContent = choiceNote;
    $('feedback-explanation').textContent = review ? q.explanation : '';
    const detail = $('feedback-table');
    detail.replaceChildren();
    detail.hidden = !review || !q.solutionTable;
    if (!detail.hidden) detail.append(makeTable(q.solutionTable, true));
    if (curriculum && q.explanation.includes('\nKLP · ')) {
      const start = q.explanation.indexOf('\nKLP · ');
      $('feedback-explanation').replaceChildren(q.explanation.slice(0, start),
        node('span', q.explanation.slice(start), 'reference'));
    }
    $('feedback-next-label').textContent = finished ? 'Spiel abgeschlossen' : 'Teamwechsel';
    $('feedback-next-team').textContent = finished ? 'Alle Karten sind gespielt!' : state.names[E.turn(state)] + ' ist jetzt dran';
    $('feedback-continue').textContent = finished ? 'Ergebnis ansehen' : 'Weiter mit ' + state.names[E.turn(state)];
    $('feedback-continue').disabled = inputLocked;
    show('feedback', result.correct ? 'Richtig!' : 'Nicht richtig');
  }
  on($('feedback-continue'), 'click', () => { if (view === 'feedback') close(); });
  function numberKey(key) {
    if(view!=='question'||revealed||!current.response||current.response.type!=='number')return;
    const limit = 40;
    if (key === '⌫') inputValue = inputValue.slice(0, -1);
    else if (key === 'Löschen') inputValue = '';
    else if (key === '±') {
      if (inputValue.startsWith('-')) inputValue = inputValue.slice(1);
      else if (inputValue.length < limit) inputValue = '-' + inputValue;
    } else if (inputValue.length < limit && (/^\d$/.test(key) || ((key === ',' || key === '.') && !/[,.]/.test(inputValue)))) {
      inputValue += key;
    }
    renderQuestion();
  }
  function submitResponse() {
    if (view !== 'question' || revealed || !current?.response) return;
    const result = E.evaluateAnswer(current, current.response.type === 'number' ? inputValue : choices);
    if (result === null) return;
    let choiceNote;
    if (curriculum && !result && current.teacherNote) {
      // Nach dem Lernziel folgen die Hinweise in Originalreihenfolge, ohne die richtige Option.
      const [choice] = choices;
      const [correct] = current.response.correct;
      choiceNote = current.teacherNote.split('\n')[choice < correct ? choice + 1 : choice];
    }
    finish(result, choiceNote);
  }
  ['7','8','9','4','5','6','1','2','3',',','0','⌫','±','Löschen'].forEach(k=>{const b=button(k,()=>numberKey(k));if(k==='⌫')b.setAttribute('aria-label','Letzte Ziffer löschen');if(k==='±')b.setAttribute('aria-label','Vorzeichen wechseln');$('numpad').appendChild(b);});
  on($('submit-response'), 'click',submitResponse);
  function menu() {
    $('meta').textContent = 'SPIELEINSTELLUNGEN'; $('names').textContent = '';
    state.names.forEach((name, i) => {
      const label = node('label', 'Team ' + (i + 1)), input = node('input'); input.value = name; input.maxLength = 40;
      input.addEventListener('change', () => { state.names[i] = input.value.trim() || data.teams[i] || 'Team '+(i+1); input.value = state.names[i]; save(); render(); });
      label.appendChild(input); $('names').appendChild(label);
    });
    $('add-team').disabled=state.history.length>0||state.names.length>=6;
    $('remove-team').disabled=state.history.length>0||state.names.length<=2;
    $('team-count-help').textContent=state.history.length?'Die Teamzahl bleibt im laufenden Spiel fest. Für eine andere Teamzahl zuerst zurücksetzen.':'2 bis 6 Teams · Teamzahl vor der ersten Bewertung frei ändern.';
    $('teacher-tools-enabled').checked=teacherTools;
    renderScoring();
    $('rules').textContent = 'Richtige Antworten geben den Kartenwert. Die gewählte Wertung gilt für alle Teams.';
    $('storage-info').textContent = savedOK ? 'Der Spielstand wird nach Möglichkeit in diesem Browser gespeichert. Auf gemeinsam genutzten Geräten vor der nächsten Klasse zurücksetzen.' : 'Dieser Browser erlaubt das Speichern nicht. Beim Schließen oder Neuladen kann der Spielstand verloren gehen.';
    show('menu', 'Menü');
  }
  function renderScoring() {
    $('subtract-on-wrong').checked=state.scoring.subtractOnWrong;
    $('allow-negative-scores').checked=state.scoring.allowNegativeScores;
    $('subtract-on-wrong').disabled=state.history.length>0;
    $('allow-negative-scores').disabled=state.history.length>0||!state.scoring.subtractOnWrong;
    $('scoring-help').textContent=state.history.length?'Die Wertung bleibt im laufenden Spiel fest. Für Änderungen zuerst zurücksetzen.':'Bei aktivem Punktabzug kostet eine falsche Antwort den Kartenwert. Ohne negative Punktestände endet der Abzug bei 0.';
  }
  ['subtract-on-wrong','allow-negative-scores'].forEach(id=>on($(id), 'change',()=>{
    if(state.history.length) {renderScoring();return;}
    state.scoring.subtractOnWrong=$('subtract-on-wrong').checked;
    state.scoring.allowNegativeScores=$('allow-negative-scores').checked;
    renderScoring();save();render();
  }));
  on($('close'), 'click', () => close());
  on($('settings'), 'click', menu);
  on($('teacher-tools-enabled'), 'change',()=>{teacherTools=!autoQuiz && $('teacher-tools-enabled').checked;});
  on($('add-team'), 'click',()=>{if(state.history.length||state.names.length>=6)return;state.names.push('Team '+(state.names.length+1));save();render();menu();$('add-team').focus();});
  on($('remove-team'), 'click',()=>{if(state.history.length||state.names.length<=2)return;state.names.pop();save();render();menu();$('remove-team').focus();});
  on($('reveal'), 'click', reveal); on($('notes-toggle'), 'click', notes);
  on($('correct'), 'click', () => grade(true)); on($('wrong'), 'click', () => grade(false));
  on($('undo'), 'click', () => { if (view || !state.history.length) return; state.history.pop(); save(); render({ undo: true }); if (savedOK) say('Letzte abgeschlossene Karte zurückgenommen.'); });
  on($('reset-open'), 'click', () => { $('meta').textContent = 'NEUES SPIEL'; show('reset', 'Spiel zurücksetzen?', 'reset-cancel'); });
  on($('reset-cancel'), 'click', menu);
  on($('reset-confirm'), 'click', () => { state = E.fresh(data, state.names, state.scoring); choiceOrders = prepare(all); selected = 0; save(); render(); close({ restart: true }); if (savedOK) say('Neues Spiel gestartet.'); });
  // No backdrop close: accidental touches on large classroom screens are common.
  on(document, 'keydown', e => {
    if (e.repeat && ['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); return; }
    if (!view) return;
    if (e.key === 'Tab') {
      const list = Array.from($('dialog').querySelectorAll('button:not(:disabled), input:not(:disabled), summary, [tabindex="0"]')).filter(el => el.getClientRects().length);
      if (!list.length) { e.preventDefault(); return; }
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === $('dialog'))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || document.activeElement === $('dialog'))) { e.preventDefault(); first.focus(); }
      return;
    }
    if (view === 'feedback' && ['Enter', ' '].includes(e.key) && !e.target.closest('.text-size')) { e.preventDefault(); close(); return; }
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if(view==='question'&&!revealed&&current.response&&current.response.type==='number'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat){
      if(/^[0-9,.]$/.test(e.key)){e.preventDefault();numberKey(e.key);return;}
      if(e.key==='Backspace'||e.key==='Delete'||e.key==='-'){e.preventDefault();numberKey(e.key==='Backspace'?'⌫':e.key==='Delete'?'Löschen':'±');return;}
      if(e.key==='Enter'&&e.target===$('number-input')){e.preventDefault();submitResponse();return;}
    }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target!==$('number-input')) || e.target.isContentEditable || view !== 'question') return;
    const key = e.key.toLowerCase();
    if (['a', 'r', 'f', 'h'].includes(key)) e.preventDefault();
    if (key === 'a') reveal(); else if (key === 'r') grade(true); else if (key === 'f') grade(false); else if (key === 'h') notes();
  });
  on(document, 'focusin', e => {
    if (view && !$('dialog').contains(e.target) && !e.target.closest('.studio-editor, [data-turn-host]')) $('dialog').focus();
  });
  if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    $('fullscreen').hidden = false;
    on($('fullscreen'), 'click', () => {
      try { const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (action && action.catch) action.catch(() => say('Vollbild nicht verfügbar. Das Spiel bleibt im Browser bedienbar.')); }
      catch (_) { say('Vollbild nicht verfügbar.'); }
    });
    on(document, 'fullscreenchange', () => { $('fullscreen').textContent = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild'; });
  }
  function destroy() {
    if (listeners.signal.aborted) return;
    listeners.abort();
    clearTimeout(feedbackTimer);
    clock.dispose();
    stopMusic();
    releaseMedia();
    if (customMusic) URL.revokeObjectURL(customMusic);
    $('music-source').textContent = '';
    $('music-default').hidden = true;
    $('overlay').hidden = true;
    lockBackground(false);
    document.documentElement.style.removeProperty('--game-scale');
    for (const id of ['board', 'teams', 'numpad', 'choices', 'names', 'pick-team']) $(id).replaceChildren();
  }
  render(); say(notice); save({ initial: true });
  if (pendingFeedback) showFeedback();
  return destroy;
}
