import './automat.css';
import { Sorter, batchSize, duration } from './automat-model.js';
import { createMachineArt } from './automat-art.js';

const labels = { L:'Links', R:'Rechts', equal:'Beide gleich' };
const button = (action, text, cls='', extra='') =>
  `<button type="button" class="${cls}" data-wa="${action}" ${extra}>${text}</button>`;
const coinIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M12 5v6M4 13l-2 7h20l-2-7M8 17h8"/></svg>';
const primary = (action,label) => button(action,label,'primary');
const pair = (a,b) => `<div class="wa-pair">${a}${b}</div>`;
const number = n => n.toLocaleString('de-DE');

function tally(m) {
  return `<div class="wa-tally">${['L','R'].map(side=>`<div class="wa-${side}">
    <span>${labels[side]}</span><b>${number(m.counts[side])}</b></div>`).join('')}</div>
    <p class="wa-total">${number(m.total)} ${m.total===1 ? 'Einwurf' : 'Einwürfe'} insgesamt</p>`;
}
function trail(m) {
  return `<div class="wa-trail" role="img" aria-label="Letzte Ausgänge in Reihenfolge. ${m.tail.map(t=>labels[t]).join(', ')}">
    ${m.tail.map(s=>`<b class="wa-${s}">${s}</b>`).join('')}</div>`;
}
function compare(m) {
  return `<div class="wa-comparison">${m.batches.map(({start,L,R})=>`
    <div><p>Einwürfe ${number(start)} bis ${number(start+batchSize-1)}</p>
      <div class="wa-bar" aria-hidden="true"><i class="wa-L" style="width:${100*L/batchSize}%"></i></div>
      <div class="wa-labels"><b>Links ${L}</b><b>Rechts ${R}</b></div></div>`).join('')}</div>`;
}

export function mount(root, options={}) {
  const events=new AbortController();
  const model=new Sorter();
  let active=true, moving=false, frame, lastTime, drag, lastClick;
  let suppressDrop=false;
  let series=false, replayed=false, guess=null, checked=false;
  root.classList.add('wa');
  root.innerHTML=`<div class="wa-layout">
    <div class="wa-figure">
      <div class="wa-illustration"></div>
      ${button('drop','','wa-slot','aria-label="Münze oben einwerfen"')}
    </div>
    <div class="wa-panel">
      <div class="wa-content"></div>
      <div class="wa-tools">
        <label><input type="checkbox"> Ohne Bewegung</label>
        ${button('reset','Zurücksetzen')}
      </div>
    </div>
    <p role="status" class="ui-visually-hidden wa-status"></p>
    <dialog aria-labelledby="wa-confirm-title">
      <h2 id="wa-confirm-title">Zählung löschen?</h2>
      <p>Alle Einwürfe und Serien gehen verloren.</p>
      ${pair(button('cancel','Abbrechen','','autofocus'),primary('confirm','Löschen'))}
    </dialog>
  </div>`;
  const get=selector=>root.querySelector(selector);
  const draw=createMachineArt(get('.wa-illustration'));
  const box=get('.wa-content'), slot=get('.wa-slot'), quiet=get('input');
  const dialog=get('dialog'), reset=get('[data-wa="reset"]');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  quiet.checked=options.quiet ?? media.matches;
  const on=(node,type,listener)=>node.addEventListener(type,listener,{signal:events.signal});
  const focus=action => get(`[data-wa="${action}"]`)?.focus({preventScroll:true});
  const paint = () => {
    const f=model.flight;
    draw(f && { t:f.time/duration, side:f.side },model.last,drag?.offset);
  };

  function transport() {
    const f=model.flight;
    const progress = f.time/duration;
    const side = f.side==='L' ? 'linken' : 'rechten';
    const stage = progress<.245 ? 'Am Einwurf' : progress<.4 ? 'An der Weiche' :
      progress<.73 ? 'In der '+side+' Rutsche' : 'Am '+side+' Ausgang';
    return `<h2>${f.replay?'Wiederholung':'Wo landet die Münze?'}</h2>
      <p>${f.replay?'Die Zählung bleibt gleich.':'Erst am Ausgang zählt die Münze.'}</p>
      ${model.total?tally(model):''}
      <progress max="1" value="${progress}" aria-label="Weg der Münze"></progress>
      ${moving ? primary('pause','Pause') :
        `<p>${stage}</p>${quiet.checked ? primary('step','Schritt') : pair(primary('go','Weiter'),button('step','Schritt'))}`}
      ${button('finish','Zum Ende')}`;
  }
  function question() {
    const heading=`<p class="wa-kicker">${number(model.streak)}-mal ${labels[model.last].toLowerCase()} in Folge</p>`;
    if (checked) return heading+`<h2>Beide Seiten haben die Chance ½.</h2>
      <p>${guess==='equal' ? 'Richtig. ' : ''}Die Maschine entscheidet jedes Mal neu. Auch noch einmal ${labels[model.last].toLowerCase()} ist möglich.</p>`;
    return heading+`<h2>Was kommt als Nächstes?</h2>
      <p>Was ist jetzt wahrscheinlicher?</p>
      <div class="wa-guesses">${Object.entries(labels).map(([v,text])=>
        button('guess'+v,text,'',`aria-pressed="${guess===v}"`)).join('')}</div>
      ${guess ? primary('check','Tipp prüfen') : ''}`;
  }
  function idle() {
    const drop=primary('insert',coinIcon+'Münze einwerfen');
    if (!model.total) return `<h2>Links oder rechts?</h2>
      <p>Zeigt mit der Hand, wo ihr die Münze erwartet.</p>${drop}`;
    const ask=model.streak>=3 && !series;
    const heading=series ? `<h2>${model.batches.length===1?'Genau zehn auf jeder Seite?':'Beide Male gleich oft links?'}</h2>` :
      ask ? question() : `<h2>${labels[model.last]}!</h2>`;
    return `${heading}
      ${replayed?'<p class="wa-replayed">Wiederholung · kein neuer Einwurf</p>':''}
      ${series?compare(model):trail(model)}
      ${tally(model)}${ask && !checked ? button('insert',coinIcon+'Münze einwerfen') : drop}
      ${pair(button('replay',series?'Letzte Münze zeigen':'Wiederholen','','aria-description="Letzte Münze ohne Zählen noch einmal zeigen"'),
        button('series','20 neue Münzen'))}`;
  }
  function render(nextFocus) {
    const inside=box.contains(document.activeElement);
    const previous=document.activeElement?.dataset.wa;
    const flying=Boolean(model.flight);
    box.innerHTML=flying ? transport() : idle();
    slot.disabled=flying;
    reset.hidden=!model.total && !flying;
    paint();
    const status=get('.wa-status');
    status.textContent=flying
      ? (moving ? box.querySelector('h2').textContent : 'Pause. '+box.querySelector('p:last-of-type').textContent)
      : [...box.querySelectorAll('h2,p,.wa-labels,.wa-tally')].map(node=>node.innerText).join(' ');
    if (nextFocus) focus(nextFocus);
    else if (inside) focus(get(`[data-wa="${previous}"]`) ? previous : flying ? (moving?'pause':quiet.checked?'step':'go') : 'insert');
  }
  function stop() {
    moving=false;
    cancelAnimationFrame(frame);
  }
  function pause() {
    if (!moving) return;
    stop();
    render();
  }
  function arrived(replay) {
    stop();
    replayed=replay;
    if (!replay) {
      series=false;
      guess=null;
      checked=false;
    }
    render();
  }
  function tick(now) {
    if (!active || !moving) return;
    const elapsed=Math.max(0,Math.min(100,now-lastTime));
    lastTime=now;
    const replay=model.flight.replay;
    if(model.advance(elapsed)) return arrived(replay);
    paint();
    get('progress').value=model.flight.time/duration;
    frame=requestAnimationFrame(tick);
  }
  function play() {
    moving=true;
    lastTime=performance.now();
    frame=requestAnimationFrame(tick);
    render('pause');
  }
  function begin(replay=false, offset=0) {
    if (!model.start(replay)) return;
    if (offset>0) model.advance(duration*.245*Math.sqrt(offset/172));
    if (!quiet.checked) return play();
    if (replay) return render('step');
    model.advance(Infinity);
    arrived(false);
  }
  function advance(end) {
    if (!model.flight) return;
    stop();
    const {replay}=model.flight;
    if (end ? model.advance(Infinity) : model.step()) return arrived(replay);
    render('step');
  }
  function act(action) {
    switch (action) {
      case 'drop':
      case 'insert': return begin();
      case 'replay': return begin(true);
      case 'pause': return pause();
      case 'go': return play();
      case 'step': return advance(false);
      case 'finish': return advance(true);
      case 'series':
        model.batch();
        replayed=false; series=true; guess=null; checked=false;
        return render();
      case 'guessL':
      case 'guessR':
      case 'guessequal': guess=action.slice(5); return render();
      case 'check': checked=true; return render('insert');
      case 'reset':
        pause();
        dialog.showModal();
        return;
      case 'cancel': return dialog.close();
      case 'confirm':
        dialog.close();
        model.reset();
        series=false; replayed=false; guess=null; checked=false;
        return render('insert');
    }
  }
  on(root,'click',e=>{
    const button=e.target.closest('[data-wa]');
    if (!button || button.disabled) return;
    if (button===slot && e.detail && suppressDrop) return;
    // Ein Doppeltipp am selben Ort darf keine zweite Buchung oder Auflösung auslösen.
    if (e.detail>1 && lastClick && e.timeStamp-lastClick.time<250 &&
        ['insert','drop','series','confirm','check'].includes(button.dataset.wa) &&
        Math.hypot(lastClick.x-e.clientX,lastClick.y-e.clientY)<12) return;
    lastClick={x:e.clientX,y:e.clientY,time:e.timeStamp};
    act(button.dataset.wa);
  });
  on(root,'keydown',e=>{
    if (!root.contains(e.target) || document.querySelector('dialog[open]') ||
        document.activeElement?.matches('[data-turn-host]')) return;
    lastClick=null;
    if (e.key==='Escape') pause();
    if (e.repeat && (e.key==='Enter'||e.key===' ')) e.preventDefault();
  });
  function applyMotion() {
    if (quiet.checked) stop();
    if (model.flight) render();
  }
  on(quiet,'change',applyMotion);
  on(media,'change',()=>{ quiet.checked=media.matches; applyMotion(); });

  on(slot,'pointerdown', e=>{
    if (e.button!==0 || !e.isPrimary || model.flight) return;
    suppressDrop=false;
    drag={id:e.pointerId, y:e.clientY, offset:0};
    slot.setPointerCapture(e.pointerId);
  });
  on(slot,'pointermove',e=>{
    if (drag?.id!==e.pointerId) return;
    const dy=(e.clientY-drag.y)*620/get('.wa-art').getBoundingClientRect().height;
    if (Math.abs(dy)>10) suppressDrop=true;
    drag.offset=Math.max(0,Math.min(83,dy));
    paint();
  });
  on(slot,'pointerup',e=>{
    if (drag?.id!==e.pointerId) return;
    const {offset}=drag;
    drag=null;
    if (offset>18) begin(false,offset);
    else paint();
  });
  function cancelDrag() {
    if (!drag) return;
    suppressDrop=true;
    const id=drag.id;
    drag=null;
    if (slot.hasPointerCapture(id)) slot.releasePointerCapture(id);
    paint();
  }
  on(slot,'lostpointercapture',cancelDrag);
  on(slot,'pointercancel',cancelDrag);
  render();
  return {
    hasProgress:()=>Boolean(model.flight || model.total),
    suspend() { cancelDrag(); pause(); },
    destroy() {
      active=false;
      stop();
      cancelDrag();
      events.abort();
      if (dialog.open) dialog.close();
      root.classList.remove('wa');
      root.replaceChildren();
    },
  };
}
