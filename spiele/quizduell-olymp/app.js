import { shuffle } from '../../src/core/choice-order.js';
import { createCountdown } from '../../src/core/countdown.js';
import { score, validate } from './engine.js';
import { markup } from './math.js';
import { createGameAudio } from './audio.js';
import {
  activeSide, advanceQuestion, beginFinal, chooseCategory, currentQuestion, drawFinalQuestion,
  finishGame, gradeFinalAnswer, gradeTeamAnswer, newGame, offerCategories, prepareFinal,
  questionsPerRound, roundCount,
} from './game.js';

const letters = ['A', 'B', 'C', 'D'];
const roundNumbers = Array.from({ length: roundCount }, (_, index) => index);
const responseDelay = 450;
const escapeText = text => String(text).replace(/[&<>"']/g,
  char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function mountQuizduell(sourceData) {
  const $ = selector => document.querySelector(selector);
  let data;
  try {
    data = validate(sourceData);
  } catch (error) {
    $('#fatal').hidden = false;
    $('#fatal').textContent = error.message;
    return null;
  }
  $('#fatal').hidden = true;
  document.title = data.title;
  const screen = $('#screen');
  const turnPicker = $('[data-turn-picker]');
  const secretDialog = $('#secretDialog');
  const secretButtons = Array.from(secretDialog.querySelectorAll('[data-secret]'));
  const secretClose = $('#secretClose');
  const toastElement = $('#toast');
  const listeners = new AbortController();
  const on = (target, type, callback) => target.addEventListener(type, callback, { signal: listeners.signal });
  const audio = createGameAudio();
  let state;
  let toastTimer;
  let maskTimer;
  let finalSeconds = 5;
  let continueAfter = 0;
  let timerStarted = false;

  function toast(message) {
    toastElement.textContent = message;
    toastElement.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastElement.classList.remove('show'), 1900);
  }

  function makeFloaters() {
    let html = '';
    for (let index = 0; index < 34; index++) {
      const width = 24 + Math.random() * 82;
      const height = 10 + Math.random() * 32;
      const hot = index % 13 === 0 ? 'hot' : '';
      html += `<i class="floater ${hot}" style="left:${Math.random() * 96}%;top:${Math.random() * 96}%;width:${width}px;height:${height}px;animation-duration:${10 + Math.random() * 12}s;animation-delay:${-Math.random() * 12}s"></i>`;
    }
    $('#floaters').innerHTML = html;
  }

  function stopMask() {
    clearTimeout(maskTimer);
    for (const button of secretButtons) {
      button.classList.remove('conceal-glow');
      button.disabled = false;
    }
    secretClose.disabled = false;
    $('#secretStatus').textContent = '';
  }

  function readFinalSeconds() {
    const input = $('#finalSeconds');
    const seconds = Number(input.value);
    if (!Number.isInteger(seconds) || seconds < 5 || seconds > 600) {
      input.setCustomValidity('Bitte ganze Sekunden von 5 bis 600 eingeben.');
      input.reportValidity();
      return false;
    }
    finalSeconds = seconds;
    input.setCustomValidity('');
    return true;
  }

  function wireFinalSeconds() {
    const input = $('#finalSeconds');
    input.addEventListener('change', readFinalSeconds);
    input.addEventListener('input', () => input.setCustomValidity(''));
  }

  function timerSetting() {
    return `<div class="field">
      <label for="finalSeconds">Finale: Sekunden je Frage (5–600)</label>
      <input id="finalSeconds" type="number" min="5" max="600" step="1" inputmode="numeric" value="${finalSeconds}">
    </div>`;
  }

  function render() {
    clearTimeout(toastTimer);
    toastElement.classList.remove('show');
    screen.dataset.phase = state.view === 'question' ? state.phase : state.view;
    // Vor jeder Finalfrage kann gezogen werden. Die laufende Finalzeit bleibt verbindlich.
    turnPicker.disabled = state.view === 'finalGame' && state.final.stage === 'asking';
    switch (state.view) {
      case 'setup': renderSetup(); break;
      case 'category': renderCategory(); break;
      case 'question': renderQuestion(); break;
      case 'roundEnd': renderRoundEnd(); break;
      case 'finalIntro': renderFinalIntro(); break;
      case 'finalGame': renderFinalGame(); break;
      case 'tiebreak': renderTiebreak(); break;
      case 'winner': renderWinner(); break;
    }
    screen.focus({ preventScroll: true });
  }

  function scoreHeader() {
    const round = Math.min(state.round + 1, roundCount);
    const total = roundCount * questionsPerRound;
    const question = Math.min(state.round * questionsPerRound + state.qIndex + 1, total);
    return `<div class="scorebar">
      <div class="side">
        <div class="score">${state.teamScore}</div>
        <div class="side-badge"><div class="side-name">${escapeText(state.teamName)}</div><div class="side-sub">Herausforderer</div></div>
      </div>
      <div class="roundmark"><div class="big">Runde ${round} / ${roundCount}</div><div class="small">Hauptrunde · ${question} / ${total}</div></div>
      <div class="side right">
        <div class="side-badge"><div class="side-name">${escapeText(state.olympName)}</div><div class="side-sub">Olymp</div></div>
        <div class="score">${state.olympScore}</div>
      </div>
    </div>`;
  }

  function renderSetup() {
    screen.innerHTML = `<section class="hero">
      <div>
        <div class="eyebrow">Offline · Single HTML · 16:9</div>
        <h1 class="hero-title">Quizduell <span>Olymp</span></h1>
        <p class="hero-copy">${escapeText(data.title)}: Sechs Runden à drei Fragen. Der Olymp antwortet zuerst, danach das Team. Richtige Antworten zählen je einen Punkt, falsche null. Jeder Punkt wird zu einer Frage im Finale mit einstellbarer Zeit (Standard: fünf Sekunden).</p>
        <div class="note" style="margin-top:18px">Verwendet neutrale Teamnamen. Die Partie bleibt nur bis zum Schließen oder Neuladen geöffnet.</div>
      </div>
      <div class="panel"><div class="setup-grid">
        <div class="field"><label for="teamInput">Herausforderer</label><input id="teamInput" value="${escapeText(state.teamName)}" maxlength="40"></div>
        <div class="field"><label for="olympInput">Olymp</label><input id="olympInput" value="${escapeText(state.olympName)}" maxlength="40"></div>
        ${timerSetting()}
        <div class="btnrow"><button class="btn primary" id="startBtn">Spiel starten</button></div>
        <div class="note">Olymp: mit <b>1–4</b> einloggen oder die Touch-Eingabe öffnen. Das Team sieht während der Eingabe weg. Eine gemeinsame Anzeige kann keine technisch geheime Eingabe garantieren.</div>
      </div></div>
    </section>`;
    wireFinalSeconds();
    $('#startBtn').addEventListener('click', () => {
      if (!readFinalSeconds()) return;
      state.teamName = $('#teamInput').value.trim() || 'Klasse';
      state.olympName = $('#olympInput').value.trim() || 'Olymp';
      offerCategories(state);
      render();
    });
  }

  function renderCategory() {
    const olympChooses = state.round % 2 === 0;
    const who = olympChooses ? state.olympName : state.teamName;
    const categories = state.offers.map((index, number) => `<button class="cat" data-cat="${index}">
      <div class="cat-index">Kategorie ${number + 1}</div><div class="cat-name">${escapeText(state.bank[index].title)}</div>
    </button>`);
    const progress = roundNumbers.map(index => `<i class="prog-dot ${index < state.round ? 'done' : index === state.round ? 'current' : ''}"></i>`);
    screen.innerHTML = `${scoreHeader()}<section class="category-wrap">
      <div class="eyebrow">Kategoriewahl · ${olympChooses ? 'Der Olymp wählt' : 'Die Herausforderer wählen'}</div>
      <h2 class="screen-title">Drei Kategorien. Eine Entscheidung.</h2>
      <p class="screen-sub">${escapeText(who)} bestimmt die Kategorie für die nächsten drei Fragen.</p>
      <div class="category-grid">${categories.join('')}</div><div class="progress">${progress.join('')}</div>
    </section>`;
    for (const button of screen.querySelectorAll('.cat')) {
      button.addEventListener('click', () => {
        if (!chooseCategory(state, Number(button.dataset.cat))) return;
        audio.tone(440, 0.07);
        render();
      });
    }
  }

  function statusMarkup() {
    if (state.phase === 'olymp') return `<div class="status-card">
      <div><div class="status-main">${escapeText(state.olympName)}: Antwort verdeckt einloggen</div><div class="status-sub">Team bitte wegsehen. Taste 1–4 drücken oder Touch-Eingabe öffnen.</div></div>
      <button class="btn primary" id="touchOlymp">Olymp: Touch-Eingabe</button>
    </div>`;
    if (state.phase === 'team') return `<div class="status-card">
      <div><div class="status-main">${escapeText(state.teamName)} ist dran</div><div class="status-sub">Antwort anklicken oder 1–4 wählen und mit Enter einloggen.</div></div>
      <button class="btn primary" id="lockTeam" ${state.teamAnswer === null ? 'disabled' : ''}>Antwort einloggen</button>
    </div>`;
    return `<div class="status-card">
      <div><div class="status-main">Antwort aufgelöst</div><div class="status-sub">Punkte wurden automatisch addiert.</div></div>
      <button class="btn primary" id="nextQ">${state.qIndex + 1 < questionsPerRound ? 'Nächste Frage' : 'Runde auswerten'}</button>
    </div>`;
  }

  function revealMarkup(question) {
    const teamPoints = score(question.correct, state.teamAnswer);
    const olympPoints = score(question.correct, state.olympAnswer);
    const next = state.qIndex + 1 < questionsPerRound
      ? escapeText(state.olympName) + ' antwortet als Nächstes.'
      : 'Weiter zur Rundenwertung.';
    return `<div class="learning-feedback ${teamPoints ? 'is-correct' : ''}" role="status">
      <h2>${teamPoints ? 'Richtig!' : 'Nicht richtig'} · ${escapeText(state.teamName)} +${teamPoints} · ${escapeText(state.olympName)} +${olympPoints}</h2>
      <p><strong>Richtige Antwort: ${escapeText(question.options[question.correct])}</strong></p>${markup(question.answerMath)}
      <p>${escapeText(question.explanation)}</p><p>${next}</p>
    </div><div class="reveal-grid">
      <div class="reveal-card"><div class="reveal-label">${escapeText(state.teamName)}</div><div class="reveal-answer">${letters[state.teamAnswer]} · ${escapeText(question.options[state.teamAnswer])} ${teamPoints ? '✓' : '✕'}</div></div>
      <div class="reveal-card righty"><div class="reveal-label">${escapeText(state.olympName)}</div><div class="reveal-answer">${letters[state.olympAnswer]} · ${escapeText(question.options[state.olympAnswer])} ${olympPoints ? '✓' : '✕'}</div></div>
    </div>`;
  }

  function renderQuestion() {
    const question = currentQuestion(state);
    const category = escapeText(state.bank[state.category].title);
    const index = `${state.qIndex + 1}/${questionsPerRound}`;
    if (state.phase === 'reveal') {
      screen.innerHTML = `${scoreHeader()}<section class="question-stage">
        <div class="category-pill">${category} · Frage ${index}</div>${revealMarkup(question)}${statusMarkup()}
      </section>`;
      $('#nextQ').addEventListener('click', nextQuestion);
      return;
    }
    const teamPhase = state.phase === 'team';
    const phaseText = teamPhase ? 'Team berät und antwortet' : 'Olymp antwortet verdeckt';
    const options = question.options.map((option, position) => `<button class="answer" data-answer="${position}" aria-pressed="false" ${teamPhase ? '' : 'disabled'}>
      <span class="letter">${letters[position]}</span><span class="txt">${escapeText(option)}</span>
    </button>`);
    screen.innerHTML = `${scoreHeader()}<section class="question-stage">
      <div class="qhead"><div class="category-pill"><i class="dot"></i>${category}${question.level ? ' · ' + escapeText(question.level) : ''} · Frage ${index}</div><div class="phase-pill">${phaseText}</div></div>
      <div class="question-card"><div><div class="question-text">${escapeText(question.question)}</div>${markup(question.questionMath)}</div></div>
      <div class="answers">${options.join('')}</div>${statusMarkup()}
    </section>`;
    if (teamPhase) {
      for (const button of screen.querySelectorAll('.answer')) {
        button.addEventListener('click', () => selectTeam(Number(button.dataset.answer)));
      }
      $('#lockTeam').addEventListener('click', lockTeam);
    } else {
      $('#touchOlymp').addEventListener('click', () => {
        secretDialog.classList.remove('pointer-input');
        secretDialog.showModal();
        $('#secretTitle').focus();
      });
    }
  }

  function validOption(index) {
    return Number.isInteger(index) && index >= 0 && index < letters.length;
  }

  function finishOlympInput() {
    stopMask();
    if (secretDialog.open) secretDialog.close();
    state.phase = 'team';
    render();
    toast('Olymp-Antwort ist eingeloggt.');
  }

  function olympSecret(index) {
    if (state.view !== 'question' || state.phase !== 'olymp' || !validOption(index)) return;
    state.olympAnswer = index;
    audio.tone(330, 0.07);
    if (!secretDialog.open || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishOlympInput();
      return;
    }
    // Die Reihenfolge verwendet weder die gewählte noch die richtige Antwort.
    const order = shuffle(letters.map((_, position) => position));
    state.phase = 'mask';
    screen.dataset.phase = 'mask';
    $('#secretTitle').focus();
    for (const button of secretButtons) button.disabled = true;
    secretClose.disabled = true;
    $('#secretStatus').textContent = 'Antwort eingeloggt.';
    let step = 0;
    function advance() {
      for (const button of secretButtons) button.classList.remove('conceal-glow');
      if (step === order.length) {
        finishOlympInput();
        return;
      }
      secretButtons[order[step++]].classList.add('conceal-glow');
      maskTimer = setTimeout(advance, 400);
    }
    advance();
  }

  function selectTeam(index) {
    if (state.view !== 'question' || state.phase !== 'team' || !validOption(index)) return;
    state.teamAnswer = index;
    audio.tone(430, 0.05);
    for (const button of screen.querySelectorAll('.answer')) {
      const selected = Number(button.dataset.answer) === index;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
    $('#lockTeam').disabled = false;
  }

  function lockTeam() {
    const correct = gradeTeamAnswer(state);
    if (correct === null) return;
    audio.chime(correct);
    continueAfter = performance.now() + responseDelay;
    render();
  }

  function nextQuestion() {
    if (performance.now() >= continueAfter && advanceQuestion(state)) render();
  }

  function renderRoundEnd() {
    const team = state.teamScore - state.roundTeamStart;
    const olymp = state.olympScore - state.roundOlympStart;
    const leader = team > olymp ? state.teamName : state.olympName;
    const summary = team === olymp ? 'Diese Runde endet unentschieden.' : `${leader} gewinnt diese Runde.`;
    const nextRound = state.round + 1 < roundCount;
    const progress = roundNumbers.map(index => `<i class="prog-dot ${index <= state.round ? 'done' : ''}"></i>`);
    screen.innerHTML = `${scoreHeader()}<section class="round-summary">
      <div class="eyebrow">${escapeText(state.bank[state.category].title)} · drei Fragen gespielt</div>
      <h2 class="screen-title">${escapeText(summary)}</h2>
      <div class="duel-score">
        <div><div class="duel-num">${team}</div><div class="mini-label">${escapeText(state.teamName)}</div></div><div class="duel-vs">:</div>
        <div><div class="duel-num olymp">${olymp}</div><div class="mini-label">${escapeText(state.olympName)}</div></div>
      </div>
      <p class="screen-sub">Gesamtstand: ${state.teamScore} : ${state.olympScore}</p>
      <button class="btn orange" id="continueRound">${nextRound ? 'Nächste Runde' : 'Zum Finale'}</button>
      <div class="progress">${progress.join('')}</div>
    </section>`;
    $('#continueRound').addEventListener('click', () => {
      audio.tone(510, 0.07);
      if (nextRound) {
        state.round++;
        offerCategories(state);
      } else {
        prepareFinal(state, data.finalQuestions);
      }
      render();
    });
  }

  function sideName(side) {
    return side === 'team' ? state.teamName : state.olympName;
  }

  function announceTurn(previous) {
    if (state.view === 'finalGame' && previous !== activeSide(state)) {
      toast(`${sideName(activeSide(state))} ist jetzt dran.`);
    }
  }

  function renderFinalIntro() {
    const final = state.final;
    screen.innerHTML = `<section class="final-intro">
      <div class="eyebrow">Das Finale</div><h2 class="screen-title">Jeder Punkt wird zur Finalfrage.</h2>
      <p class="screen-sub">${escapeText(sideName(final.first))} beginnt mit der niedrigeren bzw. gleichen Anzahl an Fragen. Die Zeit gilt für beide Seiten und lässt sich hier vor dem Start einstellen.</p>
      <div class="final-pairs">
        <div class="final-side"><div class="mini-label">${escapeText(state.teamName)}</div><div class="final-qcount">${final.questions.team}<span>Fragen</span></div></div>
        <div class="final-side ol"><div class="mini-label">${escapeText(state.olympName)}</div><div class="final-qcount">${final.questions.olymp}<span>Fragen</span></div></div>
      </div>${timerSetting()}<button class="btn orange" id="startFinal">Finale starten</button>
    </section>`;
    wireFinalSeconds();
    $('#startFinal').addEventListener('click', () => {
      if (!readFinalSeconds()) return;
      const previous = activeSide(state);
      beginFinal(state);
      render();
      announceTurn(previous);
    });
  }

  function renderFinalGame() {
    const final = state.final;
    const side = activeSide(state);
    const ready = final.stage === 'ready';
    const asking = final.stage === 'asking';
    const judging = final.stage === 'judging';
    const question = final.question;
    const level = question?.level ? ' · ' + escapeText(question.level) : '';
    screen.innerHTML = `<section class="final-game">
      <div class="eyebrow" style="text-align:center">Finale · ${escapeText(sideName(side))} · Frage ${final.qIndex + 1} von ${final.questions[side]}${level}</div>
      <div class="final-stats"><div class="stat"><b>${final.correct.team}</b><span>${escapeText(state.teamName)} richtig</span></div><div class="stat"><b>${final.correct.olymp}</b><span>${escapeText(state.olympName)} richtig</span></div></div>
      ${ready ? '' : `<div class="timer-ring" id="timerRing" style="--t:${final.time / finalSeconds}"><div class="timer-num" id="timerNum" role="timer" aria-live="off">${Math.ceil(final.time)}</div></div>`}
      <div class="final-question">${ready ? 'Bereit für die nächste Finalfrage?' : escapeText(question.question)}</div>
      ${ready ? '' : markup(question.questionMath)}
      ${judging ? `<div class="status-card" style="margin-top:18px"><div><div class="status-main">Lösung: ${escapeText(question.answer)}</div><div class="status-sub">${escapeText(question.explanation)}</div>${markup(question.answerMath)}</div></div>` : ''}
      ${ready ? '<div class="judge"><button class="btn orange" id="goFinal">Frage starten</button></div>' : ''}
      ${asking ? `<div class="status-card" style="margin-top:18px"><div><div class="status-main" id="timerStatus">${finalSeconds} Sekunden laufen …</div><div class="status-sub">Antwort laut geben. Danach bewertet die Spielleitung.</div></div><button class="btn primary" id="stopFinal">Antwort gegeben · aufdecken</button></div>` : ''}
      ${judging ? '<div class="judge"><button class="btn good" id="judgeRight">Richtig</button><button class="btn bad" id="judgeWrong">Falsch</button></div>' : ''}
    </section>`;
    if (ready) $('#goFinal').addEventListener('click', startFinalQuestion);
    if (asking) $('#stopFinal').addEventListener('click', revealFinal);
    if (judging) {
      $('#judgeRight').addEventListener('click', () => judgeFinal(true));
      $('#judgeWrong').addEventListener('click', () => judgeFinal(false));
    }
  }

  const clock = createCountdown({
    intervalMs: 70,
    onTick: remaining => {
      state.final.time = remaining / 1000;
      $('#timerNum').textContent = Math.ceil(state.final.time);
      $('#timerRing').style.setProperty('--t', state.final.time / finalSeconds);
    },
    onExpire: () => {
      revealFinal();
      audio.tone(145, 0.22, 'square', 0.03);
    },
  });

  function resumeTimer() {
    if (document.hidden || state.view !== 'finalGame' || state.final.stage !== 'asking') return;
    if (timerStarted) clock.resume();
    else {
      timerStarted = true;
      clock.start(state.final.time * 1000);
    }
  }

  function stopTimer() {
    clock.reset();
    timerStarted = false;
  }

  function startFinalQuestion() {
    if (!drawFinalQuestion(state, finalSeconds)) return;
    render();
    resumeTimer();
  }

  function revealFinal() {
    if (state.view !== 'finalGame' || state.final.stage !== 'asking') return;
    stopTimer();
    state.final.stage = 'judging';
    continueAfter = performance.now() + responseDelay;
    render();
  }

  function judgeFinal(correct) {
    if (state.view !== 'finalGame' || performance.now() < continueAfter) return;
    const previous = activeSide(state);
    if (!gradeFinalAnswer(state, correct)) return;
    audio.chime(correct);
    render();
    announceTurn(previous);
  }

  function renderTiebreak() {
    const question = state.tieQuestion;
    screen.innerHTML = `<section class="final-game">
      <div class="eyebrow">Gleichstand · Stichfrage</div><h2 class="screen-title">Eine Frage entscheidet.</h2>
      <div class="final-question">${escapeText(question.question)}</div>${markup(question.questionMath)}
      ${state.tieRevealed ? `<div class="learning-feedback"><strong>Lösung: ${escapeText(question.answer)}</strong>${markup(question.answerMath)}<p>${escapeText(question.explanation)}</p></div>
        <p>Die Spielleitung entscheidet, wer zuerst korrekt geantwortet hat.</p>
        <div class="judge"><button class="btn primary" id="teamTie">${escapeText(state.teamName)} gewinnt</button><button class="btn orange" id="olympTie">${escapeText(state.olympName)} gewinnt</button><button class="btn ghost" id="drawTie">Niemand richtig · Unentschieden</button></div>`
        : '<p>Antwort zuerst mündlich geben. Danach gemeinsam aufdecken.</p><button class="btn primary" id="revealTie">Antwort anzeigen</button>'}
    </section>`;
    if (state.tieRevealed) {
      for (const side of ['team', 'olymp', 'draw']) {
        $(`#${side}Tie`).addEventListener('click', () => {
          finishGame(state, side);
          render();
        });
      }
    } else {
      $('#revealTie').addEventListener('click', () => {
        state.tieRevealed = true;
        render();
      });
    }
  }

  function restart(replay) {
    const { teamName, olympName } = state;
    stopTimer();
    stopMask();
    audio.release();
    continueAfter = 0;
    state = newGame(data);
    if (replay) {
      state.teamName = teamName;
      state.olympName = olympName;
      offerCategories(state);
    }
    render();
  }

  function confetti() {
    const colors = ['#5aa2ff', '#8e6cff', '#ffc35a', '#fff', '#47df9a'];
    let html = '<div class="confetti">';
    for (let index = 0; index < 55; index++) {
      html += `<i style="left:${Math.random() * 100}%;--d:${3.5 + Math.random() * 4}s;--delay:${-Math.random() * 6}s;--x:${-100 + Math.random() * 200}px;--c:${colors[index % colors.length]}"></i>`;
    }
    return html + '</div>';
  }

  function renderWinner() {
    const winner = state.winner === 'draw' ? 'Unentschieden' : `Sieg für<br><em>${escapeText(sideName(state.winner))}</em>`;
    screen.innerHTML = `${confetti()}<section class="winner">
      <div class="eyebrow">Quizduell Olymp · Schulmodus</div><div class="winner-big">${winner}</div>
      <p class="screen-sub">Hauptrunde ${state.teamScore} : ${state.olympScore} · Finale ${state.final.correct.team} : ${state.final.correct.olymp}</p>
      <div class="btnrow" style="justify-content:center"><button class="btn orange" id="againBtn">Neue Partie</button><button class="btn ghost" id="setupBtn">Zurück zum Start</button></div>
    </section>`;
    audio.chime(true);
    $('#againBtn').addEventListener('click', () => restart(true));
    $('#setupBtn').addEventListener('click', () => restart(false));
  }

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function toggleHints() {
    $('#shortcuts').classList.toggle('hidden');
  }

  function globalKey(event) {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target instanceof Element && (target.matches('input, textarea, select') || target.isContentEditable)) return;
    const number = /^[1-4]$/.test(event.key);
    if (secretDialog.open) {
      if (number) {
        event.preventDefault();
        olympSecret(Number(event.key) - 1);
      }
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'h' || key === 'v') {
      event.preventDefault();
      if (key === 'h') toggleHints();
      else toggleFull();
      return;
    }
    if (number && state.view === 'question') {
      if (state.phase === 'olymp') olympSecret(Number(key) - 1);
      else if (state.phase === 'team') selectTeam(Number(key) - 1);
      return;
    }
    if (event.key === 'Enter' && !(target instanceof Element && target.closest('button, a[href]'))) {
      event.preventDefault();
      if (state.view === 'question' && state.phase === 'team') lockTeam();
      else if (state.view === 'question' && state.phase === 'reveal') nextQuestion();
      else if (state.view === 'finalGame' && state.final.stage === 'ready') startFinalQuestion();
      return;
    }
    if (state.view === 'finalGame' && (key === 'r' || key === 'f')) judgeFinal(key === 'r');
  }

  on(document, 'keydown', globalKey);
  on($('[data-studio-home]'), 'click', event => {
    if (state.view === 'setup' || state.view === 'winner' ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    clock.pause();
    if (!window.confirm('Zurück zum Studio? Die laufende Partie geht verloren.')) {
      event.preventDefault();
      resumeTimer();
    }
  });
  on($('#fullBtn'), 'click', toggleFull);
  on($('#hintBtn'), 'click', toggleHints);
  on($('#soundBtn'), 'click', () => {
    const enabled = audio.toggle();
    $('#soundBtn').textContent = enabled ? '♪' : '×';
    $('#soundBtn').setAttribute('aria-pressed', String(enabled));
    toast(enabled ? 'Ton an' : 'Ton aus');
  });
  on(secretClose, 'click', () => {
    if (state.phase !== 'mask') secretDialog.close();
  });
  on(secretDialog, 'cancel', event => { if (state.phase === 'mask') event.preventDefault(); });
  on(secretDialog, 'pointerdown', () => secretDialog.classList.add('pointer-input'));
  on(secretDialog, 'keydown', () => secretDialog.classList.remove('pointer-input'));
  for (const button of secretButtons) {
    on(button, 'click', () => olympSecret(Number(button.dataset.secret)));
  }
  if (!document.documentElement.requestFullscreen) $('#fullBtn').hidden = true;

  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      clock.pause();
      audio.release();
    } else resumeTimer();
  });
  on(window, 'pagehide', event => {
    if (!event.persisted) {
      destroy();
      return;
    }
    clock.pause();
    audio.release();
    clearTimeout(toastTimer);
    toastElement.classList.remove('show');
    clearTimeout(maskTimer);
  });
  on(window, 'pageshow', event => {
    if (!event.persisted) return;
    if (state.phase === 'mask') finishOlympInput();
    resumeTimer();
  });

  function destroy() {
    if (listeners.signal.aborted) return;
    listeners.abort();
    stopMask();
    if (secretDialog.open) secretDialog.close();
    clock.dispose();
    audio.release();
    clearTimeout(toastTimer);
    toastElement.classList.remove('show');
    screen.replaceChildren();
  }

  makeFloaters();
  state = newGame(data);
  render();
  return destroy;
}
