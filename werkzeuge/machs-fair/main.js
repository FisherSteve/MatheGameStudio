import '../../src/ui/foundation.css';
import '../../src/ui/appearance.js';
import '../../src/ui/wall-clock.js';
import '../../src/ui/studio-home.js';
import { openLaplace } from '../../src/ui/laplace.js';
import './style.css';
import { paintSymbol, pens } from './art.js';
import { createScene, fieldPosition } from './scene.js';
import {
  WHEEL, TRANSFER, NAMES, START, FAIR, EXAMPLE, GATE, HOLD, teams, team, changeTeam,
  symbols, chances, play, advance, snapshot, cassette, compareSeries,
} from './model.js';

const $ = id => document.getElementById(id);
const dialog = $('dialog');
const machine = $('machine');
const zoom = $('zoom');
const experiments = $('experiments');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let quiet = reduced.matches, side = false, running = false, frame, lastTime;
let scene, tab, guide, own, transfer, example, lab, sortProgress, hint;
const marks = new Map();
let painting=false, pen=null, notice='';
function clearPaint() {
  marks.clear();
  painting=false;
  pen=null;
  notice='';
}
const pictures = NAMES.map((_, s) => {
  const img = document.createElement('canvas');
  img.width = img.height = 96;
  const c = img.getContext('2d');
  c.translate(48,48);
  paintSymbol(c,s,46);
  return img.toDataURL();
});
const icon = i => `<i class="symbol" aria-hidden="true" style="--symbol:url(${pictures[i]})"></i>`;
const arrow = '<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
const btn = (id, label, cls = '', extra = '') =>
  `<button data-action="${id}" class="${cls}" ${extra}>${label}</button>`;
const primary = (id,label) => btn(id,label + arrow,'primary');
const pair = (a,b) => `<div class="row">${a}${b}</div>`;
const badge = t => `<b class="team ${t}">${t}</b>`;
const int = n => n.toLocaleString('de-DE');
const newWheelTask = () => ({
  rule:FAIR, checked:false, guess:null, changing:false, attempts:0, lastRule:null,
});
// Auf dem Zehnerrad startet A mit den vier Sternen. Zurückschalten zählt nicht.
function changedSplit() {
  return transfer.rule!==FAIR && transfer.rule!==transfer.lastRule;
}
const plurals = ['Sterne','Blitze','Monde','Sonnen'];
const namedCount = (n,one,many) => n+' '+(n===1 ? one : many);

function reset() {
  stop();
  clearPaint();
  guide = { rule: START, checked: false, guess:null, changing:false };
  own = { rule: START, checked: false };
  transfer = newWheelTask();
  example = { rule: START, run: null, first: null, second: null, revealed:false };
  lab = { series: [], run:null, left:0, right:1, reveal:false, serial:0 };
  tab = 'guide';
  hint = sortProgress = 0;
  side = false;
  render();
}
function runNow() {
  return tab === 'example' ? example.run : tab === 'series' ? lab.run : null;
}
// Die drei Versuche behalten auch bei einem Wechsel ihre eigenen Zuordnungen.
function activity() {
  return {guide, rule:own, transfer, example, series:lab}[tab];
}
function currentRule() {
  if (tab==='series') return lab.opened ? FAIR : null;
  return activity().rule;
}
function goal() {
  return tab === 'transfer' ? TRANSFER : WHEEL;
}
function showBins() {
  if (tab==='example') return example.revealed || (!example.run && example.showStart);
  return Boolean(activity().checked);
}
function canSwap() {
  if (running || zoom.open) return false;
  if (tab==='guide') return guide.changing && guide.rule===START && sortProgress===1;
  return (tab==='rule' || (tab==='transfer' && transfer.changing)) &&
    (!activity().checked || sortProgress===1);
}
function fieldButtons(wheel,active) {
  if (!active) {
    $('fields')?.remove();
    machine.setAttribute('role','img');
    return;
  }
  machine.setAttribute('role','group');
  if (!$('fields')) {
    const fields=document.createElement('div');
    fields.id='fields';
    fields.innerHTML=wheel.map((symbol,i)=>{
      const [x,y]=fieldPosition(i,wheel.length);
      return btn('paint-'+i,'','',`style="left:${x}%;top:${y}%" aria-label="Feld ${i+1}, ${NAMES[symbol]}"`);
    }).join('');
    machine.append(fields);
  }
  Array.from($('fields').children).forEach((el,i)=>{
    el.setAttribute('aria-pressed',String(marks.has(i)));
    el.setAttribute('aria-description',marks.has(i) ? 'Für Team '+marks.get(i)+' markiert. Erneut wählen zum Löschen.' : 'Unmarkiert');
  });
}
function draw() {
  const bins = showBins();
  // Nach dem Wechsel gehören die alten Punkte nur noch in die Vergleichszeile.
  const nextRule = tab==='example' && example.run && example.rule!==example.run.rule;
  const run = bins || nextRule ? null : runNow();
  const points = Boolean(run) || (tab==='example' && !bins);
  const snap = run && snapshot(run);
  const wheel = goal(), rule = currentRule();
  const solo = zoom.open || (!run && (!bins || (tab==='guide' && canSwap())));
  const predicting = (tab==='guide' || tab==='transfer') && !activity().checked && !activity().changing;
  const colored=predicting && marks.size>0 && !zoom.open;
  machine.classList.toggle('solo',solo);
  machine.classList.toggle('editable',canSwap() || (painting && !zoom.open));
  $('stage').classList.toggle('focused',solo);
  $('stage').classList.toggle('painting',painting);
  $('panel').classList.toggle('predicting',predicting);
  $('ruleCue').hidden=!predicting;
  scene.draw({ wheel, rule, run, snap, points, showBins:bins, sortProgress,
    side:!zoom.open && !painting && side, quiet:quiet || zoom.open || painting, solo,
    marks:colored ? marks : null });
  if (painting || $('fields')) fieldButtons(wheel,painting && !zoom.open);
  const sequence='Symbole im Uhrzeigersinn. '+wheel.map((s,i)=>NAMES[s]+
    (colored && marks.has(i) ? ' markiert für Team '+marks.get(i) : '')).join(', ')+'.';
  if (zoom.open) {
    machine.setAttribute('aria-label',sequence);
    return;
  }
  let info = 'Das Rad hat ' + wheel.length + ' gleich wahrscheinliche Felder.' + (painting ? '' : ' '+sequence);
  if (!solo) info += points ? ' Gezählt werden Punkte.' : ' Gezählt werden Felder.';
  if (snap) {
    const {count, bins:results, id, marked} = snap;
    const score = results.A.length + ' : ' + results.B.length;
    info += ' '+teams.map(t=>t+' hat '+namedCount(results[t].length,'Punkt','Punkte')).join(', ')+'.';
    if (marked) info += ' Die aktuelle Marke zeigt das Symbol „' + NAMES[wheel[id]] + '“.';
    if ($('score')) {
      $('score').textContent = score;
      $('played').textContent = count + ' von ' + run.ids.length + ' Punkten';
      $('progress').value = count;
    }
  } else if (bins && sortProgress === 1) {
    const stats = chances(rule,wheel);
    info += ' '+teams.map(t=>t+' hat '+namedCount(stats[t],'Feld','Felder')).join(', ')+'.';
  }
  if (machine.getAttribute('aria-label') !== info) machine.setAttribute('aria-label',info);
}

function stop() {
  running = false;
  cancelAnimationFrame(frame);
}
function tick(now) {
  if (!running) return;
  // Der erste Bildzeitstempel kann vor dem Klick liegen.
  const elapsed = Math.max(0, Math.min(140,now-lastTime));
  lastTime = now;
  const run = runNow();
  if (showBins()) {
    sortProgress = Math.min(1,sortProgress + elapsed/(goal().length*330));
    if (sortProgress === 1) return finish();
  } else if (advance(run,elapsed / (run.ids === EXAMPLE && run.time >= HOLD ? 2350 : 830))) return finish();
  draw();
  frame=requestAnimationFrame(tick);
}
function start() {
  stop();
  if (quiet) return skip();
  running = true;
  render();
  lastTime=performance.now();
  frame=requestAnimationFrame(tick);
}
function finish() {
  stop();
  const run=runNow();
  if (run && tab==='example' && snapshot(run).done) {
    example[run.rule === START ? 'first' : 'second'] = snapshot(run).bins;
  }
  render();
}
function skip() {
  if (showBins()) sortProgress = 1;
  else advance(runNow(),Infinity);
  finish();
}
function pause() {
  if (running) { stop(); render(); }
}
function selectTab(name) {
  stop();
  clearPaint();
  experiments.close();
  activity().progress=sortProgress;
  tab = name;
  side = false;
  sortProgress = activity().progress ?? 0;
  render();
}

function headline(tag,title,copy) {
  $('intro').innerHTML= `<div class="eyebrow">${tag}</div><h2 id="question">${title}</h2><p>${copy}</p>`;
}

function toggles(rule) {
  return `<div class="switches">${symbols(goal()).map((n,i) =>
    `<div class="assignment" role="group" aria-label="${NAMES[i]}">
      ${icon(i)}<strong>${NAMES[i]}</strong><span>× ${n}</span>
      <div class="switch">${teams.map(t=>btn('set-'+i+'-'+t,t,t,
      `aria-label="${NAMES[i]} zu ${t}" aria-pressed="${team(rule,i) === t}"`)).join('')}</div>
    </div>`).join('')}</div>`;
}
function teamSymbols(rule,t) {
  return NAMES.filter((_,i)=>team(rule,i)===t).join(' oder ') || 'kein Symbol';
}
function summary(rule) {
  return `<div class="summary">${teams.map(t=>`<div role="img" aria-label="Team ${t}, ${teamSymbols(rule,t)}">
    ${badge(t)}${teamIcons(rule,t)}</div>`).join('')}</div>`;
}
function fractions(rule, wheel) {
  const c = chances(rule,wheel);
  return `<div class="fractions">${badge('A')} ${c.A}/${c.all} ${badge('B')} ${c.B}/${c.all}<strong>${c.fair ? 'Fair' : 'Ungleich'}</strong></div>`;
}

const tips = {A:'Team A', B:'Team B', equal:'Beide gleich'};
const pencil='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 21 5-1 13-13-4-4L4 16zM14 6l4 4M4 16l4 4"/></svg>';
function teamButton(work,t,brush) {
  const selected=brush ? pen===t : work.guess===t;
  const style=brush || marks.size ? ' inked' : '';
  const label=(brush ? 'Stift ' : '')+tips[t];
  return btn((brush?'pen-':'tip-')+t,tips[t]+teamIcons(work.rule,t),t+style,
    `aria-label="${label}" aria-description="${teamSymbols(work.rule,t)}" aria-pressed="${selected}" style="--pen:${pens[t]}"`);
}
function predict(work, options=tips) {
  return `<div class="choices">${Object.entries(options).map(([key,text])=>{
    if (teams.includes(key)) return teamButton(work,key,false);
    return btn('tip-'+key,text,key,`aria-label="${text}" aria-pressed="${work.guess===key}"`);
  }).join('')}</div>`;
}
function teamIcons(rule,t) {
  const icons=NAMES.map((_,i)=>team(rule,i)===t ? icon(i) : '').join('');
  return `<span class="teamIcons" aria-hidden="true">${icons || '–'}</span>`;
}
function countRows(rule) {
  const values=symbols(goal()), stats=chances(rule,goal());
  return teams.map(t=>{
    const groups=values.flatMap((n,i)=>team(rule,i)===t
      ? [`<span role="img" aria-label="${namedCount(n,NAMES[i],plurals[i])}">${n} ${icon(i)}</span>`] : []);
    return `<div class="sum">${badge(t)} ${groups.join(' + ')}
      <strong>${stats[t]}/${stats.all}</strong></div>`;
  }).join('');
}
function counting() {
  headline('Felder zählen',tab==='example' ? 'Zurück zu den Feldern' : 'Wie viele für jedes Team?',
    'Für jedes Feld kommt eine Marke ins Fach des Teams.');
  $('controls').innerHTML='';
  $('actions').innerHTML=pair(running ? btn('pause','Pause') : btn('play','Weiter'),btn('skip','Alle zeigen'));
}
function paintPanel(work) {
  headline('','Symbole färben',notice || (pen ? 'Tippe die passenden Symbole für Team '+pen+' einzeln an.' : 'Wähle einen Stift. Tippe dann einzelne Symbole an.'));
  $('controls').innerHTML=`<div class="choices">${teams.map(t=>teamButton(work,t,true)).join('')}</div>`;
  $('actions').innerHTML=pair(btn('erase','Alle löschen','',marks.size ? '' : 'disabled'),primary('finishPaint','Zurück zum Tipp'));
}
function predictionPanel() {
  const other=tab==='transfer';
  const work=activity();
  if (!work.checked) {
    if (painting) return paintPanel(work);
    headline(other ? 'Nach 8 Drehungen · 4 : 4 Punkte' : '',
      other ? 'Wer hat beim nächsten Dreh die bessere Chance?' : 'Wer hat die bessere Chance?',
      other ? 'Alle 10 Felder sind gleich wahrscheinlich.' : 'Alle 12 Felder sind gleich wahrscheinlich.');
    $('controls').innerHTML=predict(work);
    const paint=btn('color',pencil+'Symbole färben','paintLink');
    $('actions').innerHTML=work.guess ? pair(paint,primary('check','Felder zählen')) : paint;
    return;
  }
  if (sortProgress<1) return counting();
  if (other) {
    headline('Dein Tipp · '+tips[work.guess], 'B hat die größere Chance', work.guess==='B'
      ? 'Was sagt das 4 : 4 über die bisherigen Punkte?'
      : 'A bekam 4 von 8 Punkten. Wie viele der 10 Felder gehören A beim nächsten Dreh?');
    $('controls').innerHTML=countRows(work.rule);
    $('actions').innerHTML=primary('adjust','Neues Rad fair aufteilen');
    return;
  }
  if (!guide.changing) {
    const feedback={
      A:'Warum reichen zwei Symbole pro Team nicht für gleiche Chancen?',
      B:'Vergleiche die Sterne mit allen Feldern von B. Wodurch hat A den Vorteil?',
      equal:'Beide haben zwei Symbole. Kommen die Symbole auf dem Rad gleich oft vor?',
    };
    headline('Euer Tipp · '+tips[work.guess], 'A hat die bessere Chance', feedback[work.guess]);
    $('controls').innerHTML=countRows(START);
    $('actions').innerHTML=primary('adjust','Regel verbessern');
    return;
  }
  if (guide.rule===START) {
    headline('A hat 7 Felder · B hat 5','Wie bekommen beide gleich viele Felder?',
      'Das Rad bleibt gleich. Tippe auf das Symbol, das zum anderen Team wechseln soll.');
    $('controls').innerHTML='';
    $('actions').innerHTML=`<div class="moves">${NAMES.map((name,i)=>{
      const to=team(changeTeam(START,i),i);
      return btn('move-'+i,icon(i)+name+' → '+badge(to),'',`aria-label="${name} zu ${to}"`);
    }).join('')}</div>`;
    return;
  }
  const stats=chances(guide.rule);
  if (!stats.fair) {
    headline(NAMES[guide.moved]+' jetzt bei '+team(guide.rule,guide.moved), 'Noch nicht fair', stats.A<stats.B
      ? 'A hat zu viele Felder abgegeben. Wie viele der 7 Felder muss A abgeben, damit beide 6 haben?'
      : 'A hat jetzt noch mehr Felder. Welches Symbol könnte A abgeben?');
    $('controls').innerHTML=countRows(guide.rule);
    $('actions').innerHTML=primary('retry','Zurück zu 7 und 5');
    return;
  }
  headline('Sonne bei B','Jetzt ist es fair!', 'Müssen nach 20 Drehungen auch die Punkte gleich sein?');
  $('controls').innerHTML=countRows(guide.rule);
  $('actions').innerHTML=primary('insert','20 Drehungen vergleichen');
}
function rulePanel() {
  const other=tab==='transfer';
  const {rule,checked}=activity();
  if (checked && sortProgress<1) return counting();
  const {fair,A,B}=chances(rule,goal());
  const title=checked ? (fair ? 'Gleiche Chancen!' : other ? 'Noch nicht fair' : 'Welches Team hat mehr Felder?') : 'Wie teilt ihr die Felder fair auf?';
  const question=other ? 'Wie viele Felder muss Team '+(A>B?'A':'B')+' abgeben?' : 'Wie viele Felder muss ein Team abgeben?';
  const copy=checked ? (fair ? 'Erklärt mit den Feldern, warum die Regel fair ist.' : question)
    : 'Das Rad bleibt gleich. Tippe auf ein Symbol oder wähle sein Team.';
  headline(other ? 'Neues Rad · 10 Felder' : 'Frei teilen · 12 Felder',title,copy);
  $('controls').innerHTML=toggles(rule)+(checked ? fractions(rule,goal()) : '');
  if (other) {
    const edit=btn('edit','Ändern',fair?'':'primary');
    if (!checked) {
      $('actions').innerHTML=changedSplit() ? primary('check','Verteilung prüfen')
        : btn('check','Verteilung prüfen','','disabled');
    } else {
      $('actions').innerHTML=fair || transfer.attempts>=2
        ? pair(edit,btn('solution','Auflösen',fair?'primary':'')) : edit;
    }
  } else {
    $('actions').innerHTML=checked
      ? pair(btn('edit','Ändern'),btn('insert','Zum Vergleich','primary'))
      : pair(btn('hint','Tipp'),primary('check','Eigene Regel prüfen'));
  }
}

function transport(run, isExample) {
  const snap=snapshot(run);
  const { id, marked, count }=snap;
  const held = snap.held && !running;
  const beforeStop = isExample && run.time < HOLD;
  const action=running ? btn('pause','Pause','primary') : btn('play',quiet ? (beforeStop ? 'Zum Halt' : 'Zum Ende') : 'Weiter','primary');
  const mark = marked ? icon(WHEEL[id]) + NAMES[WHEEL[id]]+(run.time>count+GATE?' auf dem Weg':' wartet') : count ? 'Zuletzt im Fach · '+NAMES[WHEEL[run.ids[count-1]]] : 'Bereit';
  $('controls').innerHTML = `<div class="scoreBox">
    <div>${badge('A')}<b id="score"></b>${badge('B')}</div>
    <div class="progress"><progress id="progress" max="20"></progress><span id="played"></span></div>
    <div class="marked">${held || !running ? mark : 'Punkte sammeln'}</div></div>`;
  $('actions').innerHTML=held ? primary('step','Punkt vergeben') :
    pair(action,btn('step','Schritt')) + (!quiet ? btn('skip',beforeStop ? 'Bis vor die Sonne' : 'Bis zum Ende','subtle') : '');
}

function record(bins,label) {
  return `<div class="record"><span>${label}</span>${badge('A')}<strong>${bins.A.length} : ${bins.B.length}</strong>${badge('B')}<small class="unit">Punkte</small></div>`;
}
const nextChance = {past:'13 von 20', next:'6 von 12'};
function examplePanel() {
  const {run,rule,first,second,revealed,guess}=example;
  const label=rule===START ? '1 · Startregel · Sonne bei A' : '2 · Sonne bei B';
  if (revealed && sortProgress<1) return counting();
  if (!run) {
    headline(label,'Wir zählen die Punkte', 'Wir spielen dieselben 20 Treffer zweimal durch. Zuerst gehört die Sonne wieder A.');
    $('controls').innerHTML=example.showStart ? fractions(START,WHEEL) : '';
    $('actions').innerHTML=primary('play','20 Drehungen starten')+
      pair(btn('step','Schritt','subtle'),example.showStart ? '' : btn('startChances','Startchancen zeigen','subtle'));
  } else if (!snapshot(run).done) {
    if (snapshot(run).held && !running) {
      headline(label,'Wer bekommt den letzten Punkt?',rule===START
        ? 'Sagt den Endstand für beide Fälle voraus. Einmal gehört die Sonne A, einmal B.'
        : 'Die gleichen 19 Treffer haben wieder 13 zu 6 Punkte gebracht.');
    } else {
      headline(label,rule===START ? 'Punkte der Startregel' : 'Gleiche Treffer, neue Regel',
        rule===START ? 'Das Rad hält vor dem letzten Punkt an.' : 'Wann ändert sich der Spielstand?');
    }
    transport(run,true);
  } else if (!second) {
    const changed=rule === FAIR;
    headline(label,changed ? 'Was ändert sich jetzt?' : 'A bekommt die Sonne',changed
      ? 'Wir zählen dieselben 20 Treffer noch einmal. Nur die Sonne gehört jetzt B.'
      : 'Welchen Endstand erwartet ihr mit der Sonne bei B?');
    $('controls').innerHTML=record(first,'Sonne bei A');
    $('actions').innerHTML=changed ? primary('replay','Gleiche Treffer wiederholen') : primary('switch',icon(3)+'Sonne zu B');
  } else if (!revealed) {
    headline('Dieselben 20 Treffer', 'Wie groß ist die Chance für A beim nächsten Dreh?', 'Begründet eure Wahl am Rad.');
    $('controls').innerHTML=record(first,'Sonne bei A')+record(second,'Sonne bei B')+predict(example,nextChance);
    $('actions').innerHTML=guess ? primary('reveal','Chancen prüfen') : '';
  } else {
    headline('Euer Tipp · '+nextChance[guess],'Beide haben die Chance 1/2',guess==='past'
      ? 'Die bisherigen Punkte ändern das Rad nicht. Welche Felder bringen A den nächsten Punkt?'
      : 'Warum passt der Spielstand 13 : 7 zur fairen Regel?');
    $('controls').innerHTML='<div class="comparison">Bisher für A<strong>13 von 20 Punkten</strong></div>'+
      '<div class="comparison">Nächster Dreh für A<strong>6 von 12 Feldern</strong></div>';
    $('actions').innerHTML=primary('transfer','Neues Rad prüfen')+btn('replay','Gleiche Treffer wiederholen','subtle');
  }
}

function tape(index,sideLabel) {
  const count=lab.stats.counts[index];
  const id=lab.offset+index+1;
  return btn('pick-'+sideLabel,`<span>Serie ${id} ▾</span>
    <span class="slots">${lab.series[index].map(i=>`<i class="${team(FAIR,WHEEL[i])}"></i>`).join('')}</span>
    <strong>A ${count} · B ${20-count}</strong>`,'cassette',`aria-label="Serie ${id} wechseln, A ${count}, B ${20-count} Punkte"`);
}
function seriesPanel() {
  const {run,stats,series,left,right,reveal}=lab;
  const tag='Neue Serien · faire Regel';
  const actions=(many=false)=>`<div class="batchActions">${btn('new','20 neue Drehungen',many?'':'primary')}
    ${btn('batch','100 × 20 neue Drehungen',many?'primary':'')}</div>`;
  if (!lab.opened) {
    headline('Neue Drehungen','Wie viele Punkte bekommt A?', 'Schätzt für 20 Drehungen mit einer fairen Regel.');
    $('controls').innerHTML='';
    $('actions').innerHTML=primary('unlock','Faire Regel zeigen');
  } else if (!run) {
    headline(tag,'Immer 10 zu 10 Punkte?', 'Beide Teams haben die Chance 1/2. Jede Drehung ist unabhängig.');
    $('controls').innerHTML=fractions(FAIR,WHEEL);
    $('actions').innerHTML=actions();
  } else if (!snapshot(run).done) {
    headline('Serie '+(lab.offset+left+1),'20 Drehungen','Auch dasselbe Feld kann mehrmals getroffen werden.');
    transport(run,false);
  } else if (series.length === 1) {
    headline('20 Drehungen · Chance 1/2','Wie oft hat A gepunktet?', 'Vergleicht mit weiteren Drehungen.');
    $('controls').innerHTML=record(snapshot(run).bins,'Serie '+lab.serial);
    $('actions').innerHTML=actions(true)+btn('replay','Gleiche Treffer wiederholen','subtle');
  } else {
    const first=stats.counts[0];
    const direction = ['näher an 50 %','genauso weit von 50 % entfernt','weiter von 50 % entfernt'][stats.distance+1];
    headline('100 Serien · 2 000 Drehungen','Wie nah kommt A an 50 %?',
      reveal ? 'Vergleicht die erste Serie mit allen 100 Serien.' :
      'Die Tasten zeigen Punkte aus je 20 Drehungen. Links seht ihr die Serie im Gerät.');
    $('controls').innerHTML = pair(tape(left,'left'),tape(right,'right')) +
      (reveal ? `<div class="note"><b>Serie ${lab.offset+1} · ${first}/20 = ${5*first} %<br>Gesamt · ${int(stats.a)}/2 000 = ${int(stats.a/20)} %</b><br>${first===10 ?
        'Bei 10 zu 10 ist die Hälfte schon erreicht.' : 'Insgesamt liegt der Anteil '+direction+'.'}</div>` : '');
    $('actions').innerHTML=pair(btn('replay','Links wiederholen'),btn('stats',reveal?'Verdecken':'Anteile zeigen','primary'))+
      pair(btn('new','20 neue Drehungen','subtle'),btn('batch','100 × 20 neue Drehungen','subtle'));
  }
}
function render() {
  const focus=document.activeElement;
  const active=focus?.dataset.action;
  const inPanel=$('panel').contains(focus);
  for(const node of document.querySelectorAll('[data-tab]')) node.setAttribute('aria-pressed',String(node.dataset.tab===tab));
  $('side').setAttribute('aria-pressed',String(side));
  $('side').disabled=painting;
  $('ruleCue').textContent=painting ? 'Zum Löschen erneut antippen.' : 'Das Symbol am Zeiger entscheidet, wer punktet.';
  $('motion').setAttribute('aria-pressed',String(quiet));
  $('motion').querySelector('span').textContent=machine.dataset.renderer==='still' ? 'Standbilder' : 'Ohne Bewegung';
  $('motion').disabled=machine.dataset.renderer==='still';
  if(tab==='guide' || (tab==='transfer' && !transfer.changing)) predictionPanel();
  else if(tab==='example') examplePanel();
  else if(tab==='series') seriesPanel();
  else rulePanel();
  // Sind die Symbole bereits auf den Tasten oder in der Rechnung zugeordnet,
  // ist keine zweite Legende nötig. In der Lupe bleibt nur das Rad.
  const needsLegend=tab==='example' || (tab==='series' && lab.opened) ||
    (showBins() && sortProgress<1) || (tab==='guide' && guide.changing && guide.rule===START);
  $('legend').innerHTML=needsLegend ? summary(currentRule()) : '';
  draw();
  const question=$('question').textContent;
  let status=question+(/[.?!]$/.test(question) ? ' ' : '. ')+
    (painting ? $('intro').querySelector('p').textContent : machine.getAttribute('aria-label'));
  // Auch Vorleseprogramme ohne aria-description erfahren die Regel vor dem Tipp.
  if (!painting && $('panel').classList.contains('predicting')) {
    for (const t of teams) status+=' Team '+t+' punktet bei '+teamSymbols(currentRule(),t)+'.';
  }
  if (running) $('status').textContent='';
  else if ($('status').textContent !== status) $('status').textContent=status;
  if(inPanel) {
    const next=$('panel').querySelector(`[data-action="${active}"]:enabled`) ??
      $('actions').querySelector('button:enabled') ?? $('controls').querySelector('button');
    next?.focus({preventScroll:true});
  }
}

function showDialog(title, html) {
  pause();
  $('dialogTitle').textContent=title;
  $('content').innerHTML=html;
  if(!dialog.open) dialog.showModal();
}
function showHints() {
  const tips=[
    'Zeige alle Stellen, an denen du einen Stern treffen kannst. Wie viele sind es bei der Sonne?',
    'Zeichne zwölf Kästchen ins Heft. Trage für jedes Feld A oder B ein. Vergleiche die Anzahlen.',
    'Ergänze den Satz „Von zwölf gleich wahrscheinlichen Feldern gehören … zu A. Deshalb …“',
  ];
  showDialog('Tipp '+(hint+1)+' von 3',`<p>${tips[hint]}</p>`+
    pair(btn('dismiss','Schließen'),btn('nextHint',hint===2?'Erster Tipp':'Nächster Tipp','primary')));
}
function pick(which) {
  const selected=lab[which];
  const other=lab[which==='left'?'right':'left'];
  showDialog(which==='left'?'Linke Serie':'Rechte Serie',
    `<div class="picker">${lab.series.map((_,i)=>btn('choose-'+which+'-'+i,String(lab.offset+i+1),'',
      `aria-pressed="${selected===i}" ${i===other?'disabled':''}`)).join('')}</div>`);
  $('content').querySelector('[aria-pressed=true]').focus();
}

function beginBatch(number) {
  lab.offset=lab.serial;
  lab.serial+=number;
  lab.left=0;
  lab.right=1;
  lab.reveal=false;
  lab.series=Array.from({length:number},()=>cassette());
  lab.stats=compareSeries(lab.series);
  lab.run=play(lab.series[0],FAIR);
  if(number===1) start();
  else { advance(lab.run,Infinity); render(); }
}

function act(id) {
  const [op,key,value]=id.split('-');
  const work=activity();
  switch(op) {
    case 'color':
      painting=true;
      notice='';
      render();
      return ($('controls').querySelector('[aria-pressed=true]') ?? $('controls').querySelector('button')).focus({preventScroll:true});
    case 'pen': {
      const keyboard=document.activeElement.matches(':focus-visible');
      pen=key;
      notice='';
      render();
      if (keyboard) $('fields').firstElementChild.focus();
      return;
    }
    case 'paint': {
      const field=Number(key);
      if (!painting || zoom.open || goal()[field]===undefined) return;
      notice='';
      if (marks.has(field)) marks.delete(field);
      else if (!pen) notice='Wähle zuerst den Stift für Team A oder Team B.';
      else if (team(work.rule,goal()[field])!==pen) notice='Schau noch einmal. Passt das Symbol zum Stift von Team '+pen+'?';
      else marks.set(field,pen);
      break;
    }
    case 'erase':
      marks.clear();
      notice='';
      break;
    case 'finishPaint':
      painting=false;
      render();
      return $('panel').querySelector('[data-action="color"]').focus({preventScroll:true});
    case 'tip': work.guess=key; break;
    case 'adjust':
      work.changing=true;
      if(tab==='transfer') work.checked=false;
      break;
    case 'move':
      guide.moved=Number(key);
      guide.rule=changeTeam(START,guide.moved);
      sortProgress=0;
      return start();
    case 'retry': guide.rule=START; break;
    case 'set': {
      if(team(work.rule,+key)===value) return;
      stop();
      work.rule=changeTeam(work.rule,Number(key));
      work.checked=false;
      break;
    }
    case 'check':
      clearPaint();
      if(tab==='transfer' && work.changing) {
        if(!changedSplit()) return;
        work.lastRule=work.rule;
        work.attempts++;
      }
      work.checked=true;
      sortProgress=0;
      return start();
    case 'edit': work.checked=false; break;
    case 'hint': hint=0; return showHints();
    case 'nextHint': hint=(hint+1)%3; showHints(); return $('content').querySelector('.primary').focus();
    case 'dismiss': return dialog.close();
    case 'explore': dialog.close(); return selectTab('series');
    case 'solution':
      return showDialog('So wird das neue Rad fair',
        '<p>Beim Stand 4 : 4 hatte A die Hälfte der Punkte. Mit den Sternen gehörten A nur 4 der 10 Felder, B die übrigen 6.</p><p><strong>Stern und Mond</strong> ergeben 4 + 1 Felder, <strong>Blitz und Sonne</strong> ergeben 3 + 2. Beide Teams haben die Chance 5/10. Auch der Teamtausch gilt.</p>'+pair(btn('dismiss','Zurück'),btn('explore','Serien testen','primary')));
    case 'insert':
      example={rule:START,run:null,first:null,second:null,revealed:false};
      return selectTab('example');
    case 'startChances': example.showStart=true; sortProgress=1; break;
    case 'play':
    case 'step':
      if(tab==='example' && !example.run) example.run=play(EXAMPLE,example.rule);
      if(op==='play' || (!running && snapshot(runNow()).held && !quiet)) return start();
      advance(runNow(),0,true);
      if(snapshot(runNow()).held) side=false;
      return finish();
    case 'pause': return pause();
    case 'skip': return skip();
    case 'switch': example.rule=FAIR; break;
    case 'replay':
      if(tab==='series') lab.run=play(lab.series[lab.left],FAIR);
      else {
        example.revealed=false;
        example.guess=null;
        example.run=play(EXAMPLE,example.rule);
      }
      side=false;
      return start();
    case 'reveal':
      example.revealed=true;
      sortProgress=0;
      side=false;
      return start();
    case 'transfer':
      // Der geführte Weg beginnt immer mit der offenen Frage. Das Menü setzt fort.
      transfer=newWheelTask();
      return selectTab('transfer');
    case 'unlock': lab.opened=true; break;
    case 'new': return beginBatch(1);
    case 'batch': return beginBatch(100);
    case 'stats': lab.reveal=!lab.reveal; break;
    case 'pick': return pick(key);
    case 'choose':
      lab[key]=Number(value);
      lab.run=play(lab.series[lab.left],FAIR);
      advance(lab.run,Infinity);
      dialog.close();
      break;
    case 'reset': dialog.close(); reset(); return $('more').focus();
    case 'leave': return location.assign(document.querySelector('[data-studio-home]').href);
  }
  render();
}
function bindScene() {
  scene=createScene(machine,()=>{
    stop();
    quiet=true;
    render();
  });
  if(machine.dataset.renderer==='still') quiet=true;
}
// Das Zahlenrad braucht weder WebGL noch einen Spielstand. Erst beim
// Wechsel werden das Symbolrad und seine erste Frage aufgebaut.
function startSymbolWheel() {
  $('more').hidden=false;
  document.querySelector('main').hidden=false;
  bindScene();
  reset();
  $('question').tabIndex=-1;
  $('question').focus({preventScroll:true});
}

const root=document.documentElement;
const theme=$('theme');
theme.setAttribute('aria-pressed',String(root.dataset.theme==='light'));
theme.addEventListener('click',event=>{
  event.stopPropagation();
  root.dataset.theme=root.dataset.theme==='light'?'dark':'light';
  theme.setAttribute('aria-pressed',String(root.dataset.theme==='light'));
});
zoom.addEventListener('close',()=>{
  $('stage').prepend(machine);
  draw();
  $('enlarge').focus({preventScroll:true});
});

let previousTap;
function duplicateTap(event,action) {
  const samePoint=previousTap && Math.hypot(previousTap.x-event.clientX,previousTap.y-event.clientY)<12;
  const opensResult=['reveal','solution','stats','reset','check','unlock','startChances'].includes(action) || action.startsWith('move-');
  if (event.detail>1 && samePoint && (previousTap.action===action || opensResult)) return true;
  previousTap={action,x:event.clientX,y:event.clientY};
  return false;
}
machine.addEventListener('click',event=>{
  if (zoom.open || event.target.closest('button') || !(painting || canSwap())) return;
  const field=scene.pick(event.clientX,event.clientY,goal());
  if (field===null) return;
  if (painting) {
    if (!duplicateTap(event,'paint-'+field)) act('paint-'+field);
    return;
  }
  const symbol=goal()[field];
  if (duplicateTap(event,'symbol-'+symbol)) return;
  if (tab==='guide') act('move-'+symbol);
  else act('set-'+symbol+'-'+team(changeTeam(currentRule(),symbol),symbol));
});
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button || button.disabled) return;
  // Chromium zählt auch schnelle Tipps auf verschiedene Tasten als Klickfolge.
  // Nur die gleiche Aktion und ein Durchklicken zur Auflösung unterdrücken.
  const action = button.dataset.action || button.dataset.tab || button.id;
  if (duplicateTap(event,action)) return;
  if(button.dataset.tab) return selectTab(button.dataset.tab);
  if(button.dataset.action) return act(button.dataset.action);
  switch(button.id) {
    case 'enlarge':
      pause();
      zoom.prepend(machine);
      zoom.showModal();
      return draw();
    case 'closeZoom': return zoom.close();
    case 'laplace':
      pause();
      experiments.close();
      $('more').focus({preventScroll:true});
      return openLaplace();
    case 'more': pause(); return experiments.showModal();
    case 'closeMore': return experiments.close();
    case 'side': experiments.close(); side=!side; break;
    case 'motion': experiments.close(); stop(); quiet=!quiet; break;
    case 'restart':
      experiments.close();
      return showDialog('Versuch zurücksetzen?', '<p>Alle Regeln, Spielstände und Serien dieser Runde werden gelöscht.</p>'+
        pair(btn('dismiss','Abbrechen'),btn('reset','Zurücksetzen','primary')));
    case 'close': return dialog.close();
    case 'full':
      experiments.close();
      (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
        .catch(()=>showDialog('Vollbild','<p>Vollbild ist in diesem Fenster nicht verfügbar.</p>'));
      return;
  }
  render();
});
$('full').hidden=!document.fullscreenEnabled;
document.addEventListener('fullscreenchange',()=> $('full').setAttribute('aria-pressed',String(Boolean(document.fullscreenElement))));
experiments.addEventListener('click',e=>{
  if(e.target!==experiments) return;
  const r=experiments.getBoundingClientRect();
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) experiments.close();
});
document.addEventListener('keydown',e=>{
  previousTap=null;
  if(painting && !document.querySelector('dialog[open]')) {
    if (e.key==='Escape') return act('finishPaint');
    if(e.target.closest('#fields') && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const fields=$('fields').children;
      const index=Number(e.target.dataset.action.split('-')[1]);
      return fields[(index+fields.length+(e.key==='ArrowRight' ? 1 : -1))%fields.length].focus();
    }
  }
  if(e.key==='Escape' && !dialog.open) pause();
  if(e.key==='Enter' && e.repeat && e.target.closest('button')) e.preventDefault();
});
document.querySelector('[data-studio-home]').addEventListener('click',e=>{
  if(!scene) return;
  if(!marks.size && !guide.guess && !transfer.guess && !own.checked && own.rule===START && !example.run && !lab.run) return;
  e.preventDefault();
  showDialog('Zum Studio zurück?', '<p>Beim Verlassen gehen die Regeln und Serien dieser Runde verloren.</p>'+
    pair(btn('dismiss','Hier bleiben'),btn('leave','Zum Studio','primary')));
});
reduced.addEventListener('change',()=>{
  stop();
  quiet=reduced.matches || machine.dataset.renderer==='still';
  if(scene) render();
});
document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
window.addEventListener('pagehide',()=>{ stop(); scene?.dispose(); });
window.addEventListener('pageshow',e=>{ if(e.persisted && scene) {bindScene();render();} });
openLaplace({introSlot:$('more'), onClose:startSymbolWheel});
