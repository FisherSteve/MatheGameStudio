import { machines, rules, frame, lastHub, lastStep, value } from './model.js';
import { createScene } from './scene.js';
import { sketch } from './sketch.js';

const stages = [
  ['Am Start', 'Was ist schon da?', 'Zählt die gestreiften Würfel. Was kommt beim ersten Schritt zu jedem Turm dazu?', ''],
  ['Gleichstand · je 3 Würfel', 'Bleiben beide gleich hoch?', 'Jeder Turm bekommt jedes Mal so viele Würfel dazu wie im ersten Schritt.', 'Wie viele Würfel nach Schritt 2? Begründet beide Tipps im Heft.'],
  ['Vergleich', '', '', 'Sagt jetzt die Höhen für Schritt 4 voraus.'],
  ['Zwischenstand', 'Noch ein Schritt', 'Passt euer Tipp für Schritt 4? Prüft, wie viele Würfel noch dazukommen.', ''],
  ['Zurückrechnen · Turm A', 'Von 5 auf 9 Würfel', 'Nach Schritt 2 hatte A 5 Würfel, nach Schritt 4 hat A 9.', 'Wie viele kamen pro Schritt dazu? Wie viele waren am Start da? Rechnet im Heft zurück.'],
  ['Würfel umlegen', 'Was kam dazu?', 'Jede Reihe zeigt einen Schritt. Vergleicht A und C.', 'Auch die Würfel auf den Ablagen zählen mit.'],
  ['Würfel umlegen', 'Wächst A schneller?', 'Vergleicht die beiden Reihen. Wie viel gewinnt A pro Schritt gegenüber C?', 'Auch die Würfel auf den Ablagen zählen mit.'],
  ['Gegenprobe', 'Waren am Start je 3 da?', 'Die gestreiften Würfel waren schon da. Was kam im ersten Schritt dazu?', 'Jede Reihe zeigt einen weiteren Schritt. Zählt die Würfel in den Türmen und auf den Ablagen zusammen.'],
];

export function createLab(el, reduced, onCompared) {
  let scene, visible = false, fallback = false, motion = !reduced.matches, values = false;
  let step = 1, last = null, move = null, raf = 0;
  let stepLock = 0;
  let pose = frame(step);

  function draw() {
    if (!visible) return;
    if (scene) scene.draw(pose, values);
    else el('sketch').innerHTML = sketch(pose, values);
    if (move && !loadingHub()) {
      const state = pose.stations[0];
      const packet = 9 - Math.max(move.from, move.to);
      const tray = state.tray > 2 * (4 - packet);
      const description = state.grip ? 'im Greifer' : tray ? 'auf der Ablage' : 'im Schacht';
      const status = `Schritt ${packet} · ${description}`;
      if (el('phase').textContent !== status) {
        el('phase').textContent = status;
        describeCounts();
      }
    }
  }
  function loadingHub() {
    return move && Math.max(move.from, move.to) <= lastHub;
  }
  function describeCounts() {
    if (step === 1 && !move) {
      el('count-description').textContent = machines.map(key =>
        `${key} hat ${rules[key].start} mit Streifen und ${rules[key].gain} mit Plus.`).join(' ');
      return;
    }
    el('count-description').textContent = values ? pose.stations.map(s =>
      `${s.key} hat ${s.shaft} im Schacht, ${s.grip} im Greifer, ${s.tray} auf Ablagen.`).join(' ') : '';
  }
  const heights = {};
  let proof = false;
  // Nach der Tabelle sind die Höhen bei Schritt 2 bekannt. Dann wird aus
  // der Vorhersage eine Rekonstruktion des Zuwachses am selben Würfelbild.
  let known = false;
  const options = [3, 4, 5, 6];
  for (const key of machines) {
    const row = document.createElement('div');
    row.className = 'choices ' + key;
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Würfel in Turm ' + key + ' nach Schritt 2');
    row.innerHTML = `<b>${key}</b>`;
    for (const n of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = n;
      button.dataset.tower = key;
      button.dataset.height = n;
      button.onclick = () => {
        heights[key] = n;
        updatePrediction();
      };
      row.append(button);
    }
    el('prediction').append(row);
  }

  function updatePrediction() {
    const predicting = !move && step === 1;
    const pending = predicting && machines.some(key => heights[key] === undefined);
    for (const button of el('prediction').querySelectorAll('button')) {
      const selected = heights[button.dataset.tower] === Number(button.dataset.height);
      button.setAttribute('aria-pressed', String(selected));
    }
    el('prediction').hidden = !predicting;
    el('playback').hidden = el('options').hidden = predicting;
    el('prev').disabled = !!move || !!stepLock || step === 0;
    el('next').disabled = !!move || !!stepLock || step === lastStep || pending;
    el('pause').disabled = !motion || predicting || (!move && step === lastStep);
  }

  function showState() {
    let [phase, question, instruction, guide] = stages[step];
    const loading = loadingHub();
    if (move) {
      phase = loading ? 'Schritt für Schritt' : 'Würfel umlegen';
      question = loading ? 'Was ändert sich?' : 'Ändert sich die Anzahl?';
      instruction = loading ? 'Zählt erst, wenn die Würfel liegen.' : 'Auch die Würfel im Greifer und auf den Ablagen zählen mit.';
      guide = '';
    } else if (step === 1 && known) {
      phase = 'Schritt 2 ist bekannt';
      question = 'Warum 5 bei A und 4 bei C?';
      instruction = 'Jetzt haben beide 3. Die Pluszeichen zeigen, was bei jedem Schritt dazukommt.';
      guide = 'Wie viele kommen jeweils dazu? Erklärt den Unterschied am Bild.';
    } else if (step === 2) {
      const correct = pose.stations.every(s => heights[s.key] === s.y);
      phase = known ? `Eure Zugabe · A +${heights.A - 3} · C +${heights.C - 3}` :
        `Euer Tipp · A ${heights.A} · C ${heights.C}`;
      question = correct ? 'Warum stimmt das?' : 'Was würdet ihr ändern?';
      instruction = 'Jetzt hat A 5 Würfel und C 4. Zählt nur über dem Strich. Wie viele kamen jeweils dazu?';
      if (!correct) guide = 'Korrigiert euren Tipp. Was erwartet ihr bei Schritt 4?';
      if (values) instruction = pose.stations.map(s =>
        `${s.key} wächst von 3 auf ${s.y}, also um ${s.y - 3}.`).join(' ');
      if (known) guide = 'Sagt beide Höhen für Schritt 4 voraus. Begründet im Heft, wie ihr rechnet.';
    } else if (step === lastStep && values) {
      guide = 'A hat 3 + 3 · 2 = 9 Würfel.\nC hat 3 + 3 · 1 = 6 Würfel.';
    }
    if (proof) {
      phase = 'Zurückrechnen · Turm A';
      question = '5 → 7 → 9';
      instruction = 'Zwei Schritte von 5 bis 9.\nJe Schritt  (9 − 5) : 2 = 2\nAm Start  5 − 2 − 2 = 1';
      guide = 'x zählt die Schritte. Wo seht ihr im Term den Startwert? Wo den Zuwachs pro Schritt?';
    }
    el('phase').textContent = phase;
    el('question').textContent = question;
    el('instruction').textContent = instruction;
    el('guide').textContent = guide;
    el('guide').hidden = !guide;
    el('step').textContent = loading ? `Schritt ${pose.x} → ${move.to}` : `Schritt ${pose.x}`;
    el('values').innerHTML = values ? pose.stations.map(s =>
      `<span>${s.key} = ${s.y}</span>`).join('') : '';
    el('values').title = values ? 'Gesamtbestand einschließlich Greifer und Ablagen' : '';
    describeCounts();
    el('legend').hidden = proof || !!move || step > lastHub;
    el('legend').lastElementChild.hidden = step === 0;
    el('lab-rules').hidden = !proof;
    el('next').textContent = step === 1 && !move ? (known ? 'Zugaben prüfen →' : 'Tipp prüfen →') :
      step < lastHub ? 'Nächster Schritt →' :
      step === lastStep ? 'Alle abgelegt' : `Schritt ${8-step} ablegen →`;
    el('prev').title = step > lastHub ? `Schritt ${9-step} wieder einsetzen` :
      step === 2 ? (known ? 'Zurück zur Zugabe' : 'Zurück zum Tipp') :
      step === 1 ? 'Zurück zum Start' : 'Einen Schritt zurück';
    el('prev').setAttribute('aria-label', el('prev').title);
    el('prev').textContent = step === 1 ? '← Start' :
      step === 2 ? (known ? '← Zugabe' : '← Tipp') : '←';
    el('prev').classList.toggle('with-label', step === 1 || step === 2);
    el('replay').disabled = !motion || !!move || !last;
    el('pause').textContent = move ? (move.paused ? 'Weiter' : 'Pause') : 'Abspielen';
    el('motion').setAttribute('aria-pressed', String(motion));
    el('motion').textContent = motion ? 'Bewegung an' : 'Bewegung aus';
    el('motion').disabled = fallback;
    el('show-values').textContent = values ? 'Zahlen ausblenden' : 'Zahlen zeigen';
    el('show-values').setAttribute('aria-pressed', String(values));
    el('explore').hidden = !!move || step < lastHub;
    el('terms').textContent = proof ? 'Zurück' : 'A nachrechnen';
    el('terms').setAttribute('aria-pressed', String(proof));
    el('terms').classList.toggle('primary', !proof && step === lastHub);
    el('to-transfer').classList.toggle('primary', proof || step > lastHub);
    el('next').classList.toggle('primary', step < lastHub);
    updatePrediction();
    draw();
  }
  function cancel() {
    cancelAnimationFrame(raf);
    move = null;
    pose = frame(step);
  }
  function settle() {
    const { from, to, target } = move;
    step = to;
    if (step === 2) onCompared();
    if (step === 0) for (const key of machines) delete heights[key];
    last = { from, to };
    cancel();
    if (step < target && motion) start(step + 1, target);
    else {
      showState();
      if (visible && document.activeElement === document.body) {
        const targetButton = step === 1 ? el('prediction').querySelector('button') :
          el(step === lastStep || from > to && step > 0 ? 'prev' : 'next');
        targetButton.focus({ preventScroll: true });
      }
    }
  }
  function tick(now) {
    if (!move || move.paused) return;
    if (move.time !== null) move.elapsed += Math.min(120, now - move.time);
    move.time = now;
    const progress = Math.min(1, move.elapsed / move.duration);
    if (progress === 1) return settle();
    pose = frame(move.from, move.to, progress);
    draw();
    raf = requestAnimationFrame(tick);
  }
  function start(to, target = to) {
    if (move || to < 0 || to > lastStep) return;
    proof = false;
    const duration = Math.max(step, to) <= lastHub ? 1350 : 2800;
    move = { from: step, to, target, elapsed: 0, time: null, duration, paused: false };
    if (!motion) return settle();
    showState();
    raf = requestAnimationFrame(tick);
  }
  function pause() {
    if (!move || move.paused) return;
    cancelAnimationFrame(raf);
    move.paused = true;
    move.time = null;
    showState();
  }
  function setMotion(on) {
    motion = on && !fallback;
    if (!motion && move) cancel();
    showState();
  }
  function reset() {
    clearTimeout(stepLock);
    stepLock = 0;
    step = 0;
    proof = false;
    for (const key of machines) delete heights[key];
    last = null;
    cancel();
    values = false;
    showState();
  }

  function stepBy(event, delta) {
    if (stepLock || move) return;
    // Ein Doppeltipp soll auch ohne laufende Animation nur einen Schritt auslösen.
    if (!motion && event.detail) {
      stepLock = setTimeout(() => {
        stepLock = 0;
        updatePrediction();
      }, 250);
    }
    start(step + delta);
  }
  el('next').onclick = event => stepBy(event, 1);
  el('prev').onclick = event => stepBy(event, -1);
  el('replay').onclick = () => {
    if (!motion || !last || move) return;
    step = last.from;
    pose = frame(step);
    start(last.to);
  };
  el('pause').onclick = () => {
    if (!move) start(step + 1, step < 1 ? 1 : step < lastHub ? lastHub : lastStep);
    else if (!move.paused) pause();
    else {
      move.paused = false;
      showState();
      raf = requestAnimationFrame(tick);
    }
  };
  el('terms').onclick = () => { proof = !proof; showState(); };
  el('reset').onclick = reset;
  el('show-values').onclick = () => { values = !values; showState(); };
  el('motion').onclick = () => setMotion(!motion);

  function useSketch() {
    if (fallback) return;
    fallback = true;
    scene?.dispose();
    scene = null;
    el('scene').hidden = true;
    el('sketch').hidden = el('view-label').hidden = false;
    cancel();
    setMotion(false);
  }
  function onVisibility() { if (document.hidden) pause(); }
  function onReduction() { setMotion(!reduced.matches); }
  const resize = new ResizeObserver(draw);

  return {
    compareAtFour() {
      reset();
      step = lastHub;
      pose = frame(step);
      for (const key of machines) heights[key] = value(rules[key], 2);
      values = true;
    },
    tableShown() {
      if (known) return;
      known = true;
      for (const row of el('prediction').children) {
        row.setAttribute('aria-label', 'Neue Würfel je Schritt bei ' + row.firstElementChild.textContent);
        for (const button of row.querySelectorAll('button')) {
          button.textContent = '+' + (Number(button.dataset.height) - 3);
        }
      }
    },
    enter() {
      if (visible) return;
      visible = true;
      if (!fallback) {
        try {
          scene = createScene(el('scene'), useSketch);
          if (!scene) useSketch();
        } catch { useSketch(); }
      }
      if (reduced.matches) setMotion(false);
      resize.observe(el('display'));
      document.addEventListener('visibilitychange', onVisibility);
      reduced.addEventListener('change', onReduction);
      showState();
    },
    leave() {
      proof = false;
      pause();
      visible = false;
      clearTimeout(stepLock);
      stepLock = 0;
      resize.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reduced.removeEventListener('change', onReduction);
      scene?.dispose();
      scene = null;
    },
    reset,
    refresh: draw,
  };
}
