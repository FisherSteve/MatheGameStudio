/** @jsxRuntime classic */
import React from './vendor/react.js'

const icons = {
  pencil: 'M4 16 16 4l4 4L8 20l-5 1ZM13 7l4 4M13 21h8',
  reroll: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1',
  cards: 'M6 17 3 6l12-3 1 4M8 9h13v12H8zM8 15h13M14.5 9v12',
  folder: 'M3 19V5h6l2 3h10v11H3Zm9-8v5m-2-2 2 2 2-2',
  play: 'M6 4v16l13-8Z',
  next: 'M4 12h16m-7-7 7 7-7 7',
  full: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  exit: 'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5',
  check: 'M5 4h14v16H5zM8.5 12l2.5 2.5 5-5',
  trophy: 'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2v1a6 6 0 0 0 6 6M18 5h4v1a6 6 0 0 1-6 6M12 14v6M7 21h10',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  stop: 'M5 5h14v14H5Z',
}

export function Icon({ name }) {
  return <svg aria-hidden="true" className="bingo-icon" viewBox="0 0 24 24" fill={name === 'play' || name === 'stop' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>
}

export function BingoMark() {
  return <svg aria-hidden="true" width="42" height="42" viewBox="0 0 42 42">
    <rect width="42" height="42" rx="11" fill="#4338ca" />
    {Array.from({ length: 9 }, (_, i) => <rect key={i} x={7 + (i % 3) * 10.5} y={7 + Math.floor(i / 3) * 10.5}
      width="7" height="7" rx={i % 4 ? 1.5 : 4} fill={i % 4 ? 'white' : '#ffd76d'} />)}
  </svg>
}

export function BingoExample() {
  return <svg className="bingo-example" aria-hidden="true" viewBox="0 0 360 200" fontWeight="800" textAnchor="middle">
    <path d="M56 133v22m-11-11h22M162 12v16m-8-8h16m154 88 16 16m0-16-16 16" stroke="#aaaaf7" strokeWidth="5" strokeLinecap="round" />
    <g transform="rotate(9 228 100)">
      <rect x="158" y="23" width="147" height="164" rx="14" fill="#141044" opacity=".35" />
      <rect x="158" y="18" width="147" height="164" rx="14" fill="white" />
      <text x="234" y="45" fontSize="19" letterSpacing="5" fill="#4438c8">BINGO</text>
      {[6, 25, 4, 9, 12, 16, 8, 20, 15].map((n, i) =>
        <g key={n} transform={`translate(${191 + (i % 3) * 41} ${71 + Math.floor(i / 3) * 41})`}>
          <rect x="-18" y="-18" width="36" height="36" rx="7" fill={i === 4 ? '#ffda70' : '#eceefe'} />
          <text y="7" fontSize="18" fill="#241f61">{n}</text>
        </g>)}
      <ellipse cx="232" cy="112" rx="22" ry="21" stroke="#c26906" strokeWidth="3" fill="none" />
    </g>
    <g transform="rotate(-9 92 85)">
      <rect x="26" y="50" width="132" height="67" rx="14" fill="#ffda70" />
      <text x="92" y="96" fontSize="36" fill="#241f61">3 · 4</text>
    </g>
    <path d="M112 132q32 34 88-5m-6 15 6-15-16-1" stroke="#ffda70" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

export function intervalMs(value, unit) {
  const number = String(value).trim().replace(',', '.')
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(number)) return NaN
  return Number(number) * (unit === 's' ? 1000 : 1)
}

export function validInterval(ms) {
  return ms >= 100 && ms <= 3600000
}

function formatTime(ms, unit) {
  return String(unit === 's' ? ms / 1000 : ms).replace('.', ',') + ' ' + unit
}

export function TimeControls({
  value, unit, setValue, setUnit, auto, setAuto, solutions, setSolutions, started, finished, strategy,
}) {
  const ms = intervalMs(value, unit)
  const valid = validInterval(ms)

  function setDuration(duration, nextUnit = unit) {
    const number = nextUnit === 's' ? duration / 1000 : duration
    setValue(String(Number(number.toPrecision(14))).replace('.', ','))
    setUnit(nextUnit)
  }

  function adjust(step) {
    const next = (valid ? ms : 5000) + step
    setDuration(Math.min(3600000, Math.max(100, next)))
  }

  return <section className="time-panel" aria-label="Zeit und Lösungen">
    <div className="time-editor">
      <h2><Icon name="clock" />Zeit pro Aufgabe</h2>
      <div className="time-stepper">
        <button aria-label="Eine Sekunde weniger" disabled={ms === 100} onClick={() => adjust(-1000)}><Icon name="minus" /></button>
        <div className="time-value">
          <input aria-label="Auto-Intervall" inputMode="decimal" value={value} aria-invalid={!valid}
            className={String(value).length > 5 ? 'long-duration' : ''}
            onFocus={event => event.target.select()} onChange={event => setValue(event.target.value)} />
          <select aria-label="Zeiteinheit" value={unit} onChange={event => {
            if (Number.isFinite(ms)) setDuration(ms, event.target.value)
            else setUnit(event.target.value)
          }}>
            <option value="s">s</option>
            <option value="ms">ms</option>
          </select>
        </div>
        <button aria-label="Eine Sekunde mehr" disabled={ms === 3600000} onClick={() => adjust(1000)}><Icon name="plus" /></button>
      </div>
      <div className="time-presets">
        {[5, 10, 20, 30].map(seconds =>
          <button key={seconds} aria-pressed={ms === seconds * 1000} onClick={() => setDuration(seconds * 1000, 's')}>{seconds} s</button>)}
      </div>
      {!valid && <p role="alert">Auto-Intervall ungültig. Wähle 0,1 bis 3600 s oder 100 bis 3600000 ms. Auto-Ziehen ist aus.</p>}
    </div>
    <label className="bingo-switch">
      <span>Auto-Ziehen<small>{finished ? 'Alle Aufgaben gezogen' : auto ? (started ? 'Ein' : 'Ab Rundenstart') : 'Aus · von Hand ziehen'}</small></span>
      <input type="checkbox" aria-label="Auto-Ziehen" checked={auto} disabled={finished} onChange={event => setAuto(valid && event.target.checked)} />
    </label>
    <label className="bingo-switch">
      <span>Vorherige Lösungen<small>{solutions ? (strategy ? 'Ein · mit Rechenweg' : 'Ein · ab Aufgabe 2') : 'Aus · verdeckt'}</small></span>
      <input type="checkbox" aria-label="Vorherige Lösungen" checked={solutions} onChange={event => setSolutions(event.target.checked)} />
    </label>
  </section>
}

export function Countdown({ remaining, duration, unit, onStop }) {
  const time = remaining ?? duration
  return <div className="draw-countdown">
    <div>
      <p>Nächste Ziehung in <strong>{formatTime(unit === 's' ? Math.ceil(time / 100) * 100 : time, unit)}</strong></p>
      <div className="countdown-track"><div style={{ width: Math.min(100, 100 * time / duration) + '%' }} /></div>
    </div>
    <button onClick={onStop}><Icon name="stop" />Stopp</button>
  </div>
}
