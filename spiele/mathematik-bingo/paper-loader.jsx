/** @jsxRuntime classic */
import React from './vendor/react.js'
import { visibleModeEntries } from './content.js'
import { previewPaperSettings, projectParams } from './codes.js'
import { describeBingoSettings, paperFields } from './paper-settings.js'

function PaperField({ field, value, onChange }) {
  const { key, label, min, max, bool, options, labels, choices } = field
  if (choices) return <fieldset className="paper-choices">
    <legend>{label}</legend>
    {choices.map(({ label: name }, i) => <label key={name}>
      <input type="checkbox" checked={Boolean(value & (1 << i))} onChange={() => onChange(value ^ (1 << i))} />
      {name}
    </label>)}
  </fieldset>
  if (bool) return <label className="paper-check">
    <input type="checkbox" checked={value} onChange={event => onChange(event.target.checked)} />
    {label}
  </label>
  const grid = key === 'grid'
  return <label>{label}
    {options || grid
      ? <select aria-label={label} value={value} className="s6-input mt-2"
          onChange={event => onChange(grid ? Number(event.target.value) : event.target.value)}>
          {grid ? Array.from({ length: max - min + 1 }, (_, i) => min + i).map(n =>
            <option key={n} value={n}>{n}×{n}</option>)
            : options.map((option, i) => <option key={option} value={option}>{labels[i]}</option>)}
        </select>
      : <input className="s6-input mt-2" type="number" min={min} max={max} required value={value}
          onChange={event => onChange(event.target.value === '' ? '' : Number(event.target.value))} />}
  </label>
}

export function PaperLoader({ onAccept }) {
  const [mode, setMode] = React.useState('multiplication')
  const [values, setValues] = React.useState(() => projectParams(mode, {}))
  const [start, setStart] = React.useState('')
  const [error, setError] = React.useState('')
  const [preview, setPreview] = React.useState(null)
  const result = React.useRef(null)
  const fields = paperFields(mode, values)

  function update(key, value) {
    const next = { ...values, [key]: value }
    if (next.geometryTaskType === 'formulaToFigure' || next.geometryLabelMode === 'letters') next.geometryAnswerMode = 'equationResult'
    if (next.geometrySolidLabelMode === 'letters') next.geometrySolidAnswerMode = 'equationResult'
    setValues(next)
  }

  function check(event) {
    event.preventDefault()
    try {
      setPreview(previewPaperSettings(mode, values, start))
      setError('')
    } catch (err) {
      setError(err.message)
      setPreview(null)
    }
    requestAnimationFrame(() => result.current?.focus())
  }

  return <>
    <p className="text-sm">Übertrage die Angaben vom Deckblatt.{fields.some(field => field.bool) && ' Bei „Ja“ setzt du einen Haken.'} Bindestriche und Großschreibung sind beim Startcode optional.</p>
    <form onSubmit={check} onChange={() => { setPreview(null); setError('') }}>
      <div className="paper-fields">
        <label>Thema<select aria-label="Thema" className="s6-input mt-2" value={mode}
          onChange={event => {
            const nextMode = event.target.value
            setMode(nextMode)
            setValues(projectParams(nextMode, { cards: values.cards, grid: values.grid }))
          }}>
          {visibleModeEntries().map(([key, def]) => <option key={key} value={key}>{def.label}</option>)}
        </select></label>
        {fields.map(field => <PaperField key={field.key} field={field}
          value={values[field.key]} onChange={value => update(field.key, value)} />)}
      </div>
      <div className="bingo-load">
        <label><span className="mb-2 block text-sm font-bold text-indigo-900">Startcode vom Deckblatt</span>
          <input required className="s6-input bingo-code" spellCheck={false} autoComplete="off" autoCapitalize="characters"
            value={start} onChange={event => setStart(event.target.value)} placeholder="4 oder 8 Zeichen" />
        </label>
        <button type="submit" className="s6-primary">Karten prüfen</button>
      </div>
    </form>
    {error && <p ref={result} tabIndex={-1} role="alert" className="mt-2 rounded-xl bg-amber-50 p-3 text-amber-950">{error}</p>}
    {preview && <section ref={result} tabIndex={-1} className="bingo-paper" aria-label="Karten vor Übernahme vergleichen">
      <p>Vorschau · {describeBingoSettings(preview)}</p>
      <p>Kartenabgleich <strong className="bingo-code">{preview.comparisonCode}</strong></p>
      <p>Steht dieser Abgleich auf deinen Karten? Falls er abweicht, korrigiere oben die Einstellungen oder den Startcode.</p>
      <div><button className="s6-primary" onClick={() => onAccept(preview)}>Abgleich stimmt – Satz übernehmen</button>
        <button className="s6-secondary" onClick={() => setPreview(null)}>Abbrechen</button></div>
    </section>}
  </>
}
