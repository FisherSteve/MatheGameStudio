/** @jsxRuntime classic */
import React from './vendor/react.js'
import { GAME_MODES } from './content.js'
import { Icon } from './controls.jsx'
import { exportBlankBingoPdf } from './pdf.js'
import { availableNumbers, boardNumber, checkSelfFillLine, isTwentyPowers, selfFillOptions, selfFillPresets } from './self-fill.js'
import './self-fill.css'

const modes = [...new Set(selfFillPresets.map(item => item.mode))]

function presetLabel(preset) {
  // Raster und Druckauflage werden unabhängig von der ursprünglichen Vorlage gewählt.
  const short = preset.label.replace(/(?:, | · )\d[x×]\d.*$/, '').replace(/4x4 Klassensatz$/, 'Klassensatz')
    .replace(/^[^\d]+ (\d+): /, '$1 · ').replace(/^Klasse 5 · /, '')
  return preset.mode === 'multiplication' ? short + ' · Faktoren 1–' + preset.params.n : short
}

function CountSelect({ label, min, max, value, onChange }) {
  return <label>{label}
    <select className="s6-input" aria-label={label} value={value} onChange={event => onChange(Number(event.target.value))}>
      {Array.from({ length: max - min + 1 }, (_, index) => <option key={index}>{min + index}</option>)}
    </select>
  </label>
}

export function SelfFillSetup({ draft, setDraft, onShow }) {
  const { grid, count, presetId } = draft
  const preset = selfFillPresets.find(item => item.id === presetId)
  const available = React.useMemo(() => availableNumbers(preset), [preset])
  const options = selfFillOptions(grid, available, draft.offer, preset, draft.extra)
  const defaults = selfFillOptions(grid, available, undefined, preset)
  const { offer, extra, error } = options
  const [pdfError, setPdfError] = React.useState('')
  const perPage = grid === 3 ? 4 : 2
  const printReady = Number.isInteger(Number(count)) && count >= 1 && count <= 300

  function choose(changes) {
    setDraft({ grid, count, presetId, extra: draft.extra, ...changes })
    setPdfError('')
  }

  function download() {
    try { exportBlankBingoPdf({ grid, count: Number(count) }) }
    catch (err) { setPdfError(err.message) }
  }

  return <div className="fill-setup">
    <section className="s6-panel">
      <h2>1. Leerkarten drucken</h2>
      <div className="fill-sizes" role="group" aria-label="Bingo-Raster">
        {[3, 4, 5].map(size =>
          <button key={size} aria-pressed={size === grid} onClick={() => { if (size !== grid) choose({ grid: size }) }}>
            <span aria-hidden="true" style={{ '--size': size }} />{size}×{size}
          </button>)}
      </div>
      <label>Anzahl Leerkarten
        <input type="number" className="s6-input" min="1" max="300" value={count} aria-invalid={!printReady}
          onChange={event => { setPdfError(''); setDraft({ ...draft, count: event.target.value }) }} />
      </label>
      {printReady ? <p>{Math.ceil(count / perPage)} × A4 · {perPage} Karten pro Seite mit Schneidelinien</p>
        : <p role="alert">Gib eine ganze Zahl von 1 bis 300 ein.</p>}
      {pdfError && <p role="alert">{pdfError}</p>}
      <button className="s6-secondary" disabled={!printReady} onClick={download}>Leerkarten als PDF</button>
    </section>
    <section className="s6-panel">
      <h2>2. Zahlen für die Klasse auswählen</h2>
      <div className="fill-settings">
        <label>Thema
          <select className="s6-input" aria-label="Thema" value={preset.mode} onChange={event =>
            choose({ presetId: selfFillPresets.find(item => item.mode === event.target.value).id })}>
            {modes.map(mode => <option key={mode} value={mode}>{GAME_MODES[mode].label}</option>)}
          </select>
        </label>
        <label>Vorlage
          <select className="s6-input" aria-label="Vorlage" value={presetId} onChange={event => choose({ presetId: event.target.value })}>
            {selfFillPresets.filter(item => item.mode === preset.mode).map(item =>
              <option key={item.id} value={item.id}>{presetLabel(item)}</option>)}
          </select>
          <span aria-hidden="true" className="bingo-option-label">{presetLabel(preset)}</span>
        </label>
      </div>
      {error ? <p role="alert">{error}</p> : <>
        {isTwentyPowers(preset) && <div className="fill-presets" role="group" aria-label="Zahlenauswahl">
          <button className="s6-secondary" aria-pressed={offer === defaults.offer}
            onClick={() => choose({ offer: defaults.offer })}>
            {grid === 3 ? '6 kleine + 6 große' : '18 Zahlen auslosen'}
          </button>
          <button className="s6-secondary" aria-pressed={offer === available}
            onClick={() => choose({ offer: available })}>Alle 20 Zahlen</button>
        </div>}
        <div className="fill-settings">
          <CountSelect label="Zahlen zur Auswahl" value={offer} min={grid * grid} max={options.maxOffer}
            onChange={offer => choose({ offer })} />
          <CountSelect label="Zusatzaufgaben" value={extra} min={0} max={options.maxExtra}
            onChange={extra => setDraft({ ...draft, extra })} />
        </div>
        <div className="fill-summary" role="status">
          <b>{grid * grid} Felder · {offer} Tafelzahlen · {offer + extra} Aufgaben</b>
          {isTwentyPowers(preset) && offer === 12 && <p>Je sechs {preset.params.powerRootType === 'squares'
            ? 'Quadratzahlen aus 1² bis 10² und 11² bis 20²' : 'Ergebnisse von 1 bis 10 und 11 bis 20'}.
            So kommen mindestens drei große Zahlen auf jede Karte.</p>}
          <p>{extra === 0 ? 'Jedes Ergebnis steht an der Tafel.' : extra === 1
            ? 'Eine Zusatzaufgabe hat keinen Treffer auf den Karten.'
            : extra + ' Zusatzaufgaben haben keinen Treffer auf den Karten.'}</p>
          {draft.extra > options.maxExtra && <p>Bei dieser Auswahl sind höchstens {options.maxExtra} Zusatzaufgaben möglich.</p>}
        </div>
      </>}
      <button className="s6-primary" disabled={!!error} onClick={() => onShow({ grid, presetId, offer, extra, sourceDraft: draft })}>
        Zahlen zeigen
      </button>
    </section>
  </div>
}

function numberGrid({ numbers, digits }, count = numbers.length) {
  return {
    '--columns': Math.min(count, Math.ceil(Math.sqrt(numbers.length))),
    '--digits': digits,
  }
}

export function SelfFillBoard({ round, history, onStart, onBack, onReroll, onRerollNumber }) {
  const { numbers, mode, params: { grid }, available, settings } = round
  const cells = grid * grid
  const checking = history.length > 0
  const full = available === numbers.length
  const canSwap = !checking && !full
  const preset = selfFillPresets.find(item => item.id === settings.presetId)
  const smaller = Math.min(available - 1, selfFillOptions(grid, available).offer)
  function reroll() {
    if (!full) return onReroll(settings)
    const { extra } = selfFillOptions(grid, available, smaller, preset, settings.sourceDraft.extra)
    onReroll({ ...settings, offer: smaller, extra })
  }
  const drawn = new Set(history.map(task => boardNumber(task, mode)))
  const shown = checking ? numbers.filter(n => drawn.has(n)) : numbers
  const misses = [...drawn].filter(n => !numbers.includes(n))
  const notation = mode === 'percentages' ? 'Auch % und € übernehmen.'
    : mode === 'fractions' ? 'Brüche genau so abschreiben.' : ''
  const hint = !full ? 'Zum Tauschen eine Zahl antippen.'
    : available > cells ? 'Alle Zahlen sind dabei. Zum Tauschen erst ' + smaller + ' auslosen.'
    : 'Alle Zahlen sind dabei. Kein Austausch möglich.'
  return <div className="fill-board">
    <h2>{checking ? 'Gezogene Tafelzahlen' : cells === numbers.length
      ? 'Trage alle ' + cells + ' Zahlen ein.' : 'Wähle ' + cells + ' aus ' + numbers.length + ' Zahlen.'}</h2>
    <p>{checking ? 'Vergleicht die markierten Felder eurer Bingo-Reihe mit diesen Ergebnissen.'
      : <>Verteile die Zahlen frei, jede nur einmal. {notation} <b>{hint}</b></>}</p>
    {shown.length ? <ul className={checking ? 'checked-numbers' : 'choice-numbers'} style={numberGrid(round, shown.length)}
      aria-live="polite" aria-atomic={!canSwap}>
      {shown.map((n, i) => <li key={i}>
        {canSwap ? <button aria-label={n + ' neu würfeln'} data-new={i === round.changedIndex || undefined}
          onClick={() => onRerollNumber(i)}>{n}</button> : n}
      </li>)}
    </ul> : <strong>Noch keine Tafelzahl gezogen.</strong>}
    {misses.length > 0 && <p>Ohne Treffer auf den Karten <b>{misses.join(' · ')}</b></p>}
    <div className="fill-board-actions">
      {!checking && available > cells && <button className="fill-reroll" onClick={reroll}>
        <Icon name="reroll" />{full ? smaller + ' Zahlen auslosen' : 'Neu würfeln'}
      </button>}
      <button className="next-action" onClick={checking ? onBack : onStart}>
        <Icon name="play" />{checking ? 'Weiterrechnen' : 'Runde starten'}
      </button>
    </div>
  </div>
}

export function SelfFillLineCheck({ round, history, onBack }) {
  const { numbers, params: { grid } } = round
  const [picked, setPicked] = React.useState([])
  const [result, setResult] = React.useState(null)
  const title = React.useRef(null)
  const complete = picked.length === grid
  const celebrating = result === 'celebrating'

  // Ein zweiter Tipp an derselben Stelle darf die Bestätigung nicht sofort schließen.
  React.useEffect(() => {
    if (!celebrating) return
    title.current.focus({ preventScroll: true })
    const timer = window.setTimeout(() => setResult('won'), 400)
    return () => window.clearTimeout(timer)
  }, [celebrating])

  function choose(next) {
    setResult(null)
    setPicked(next)
  }

  function checkLine() {
    setResult(checkSelfFillLine(round, history, picked) ? 'celebrating' : 'miss')
  }

  const won = celebrating || result === 'won'
  return <div className="fill-board fill-line">
    {won ? <div className="fill-celebration" role="status">
      <div className="fill-confetti" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => <i key={i} style={{
          left: (i * 37 % 98) + '%', animationDelay: (i % 7) * 55 + 'ms',
        }} />)}
      </div>
      <h2 ref={title} tabIndex={-1}><Icon name="trophy" />Bingo!</h2>
      <div className="fill-winning-line">{picked.map(n => <span key={n}>{n}</span>)}</div>
      <p>Alle {grid} Zahlen wurden gezogen. Prüft die Anordnung auf der Karte.</p>
    </div> : <>
      <h2>Wähle die {grid} vorgelesenen Zahlen.</h2>
      <p role="status" aria-atomic="true">
        {result === 'miss' ? <><b>Noch kein Bingo.</b> Mindestens eine Zahl wurde noch nicht gezogen.</>
          : <>{picked.length} von {grid} gewählt · Zum Abwählen erneut antippen.</>}
      </p>
      <ul className="fill-pick" aria-label="Tafelzahlen" style={numberGrid(round)}>
        {numbers.map((n, i) => {
          const selected = picked.includes(n)
          return <li key={n}>
            <button autoFocus={i === 0} aria-label={n} aria-pressed={selected} disabled={complete && !selected}
              onClick={() => choose(selected ? picked.filter(value => value !== n) : [...picked, n])}>
              {n}
            </button>
          </li>
        })}
      </ul>
    </>}
    <div className="fill-line-actions">
      {won
        ? <button className="next-action" disabled={celebrating} onClick={() => choose([])}>Weitere Reihe prüfen</button>
        : <button className="next-action" disabled={!complete} onClick={checkLine}>
            <Icon name="check" />Reihe prüfen
          </button>}
      <button className="s6-secondary" disabled={celebrating} onClick={onBack}><Icon name="play" />Weiterrechnen</button>
    </div>
  </div>
}
