// Eine gemeinsame Gerätezeit für Spiel und Präsentationsansicht, unabhängig
// von Pausen, Zeitlimits und der Anzahl der geöffneten Spielbereiche.
const clocks = new Set();
let timeout;

function stop() {
  clearTimeout(timeout);
}

function refresh() {
  stop();
  const now = new Date();
  const value = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
  for (const time of clocks) {
    time.dateTime = value;
    time.textContent = value;
    time.setAttribute('aria-label', 'Uhrzeit ' + value + ' Uhr');
  }
  if (clocks.size && !document.hidden) {
    timeout = setTimeout(refresh, 60_000 - now.getSeconds() * 1000 - now.getMilliseconds());
  }
}

class StudioClock extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host {
          display: inline-flex;
          flex: none;
          align-items: center;
          vertical-align: middle;
          gap: .32em;
          font: 600 clamp(1rem, 1.18vw, 1.5rem)/1.2 system-ui, sans-serif;
          font-variant-numeric: tabular-nums;
          letter-spacing: .01em;
          white-space: nowrap;
          pointer-events: none;
          user-select: none;
        }
        svg { width: 1.1em; height: 1.1em; }
        @media print { :host { display: none !important; } }
      </style>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
           stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l4 2.5"/>
      </svg>
      <time></time>`;
    this.time = root.querySelector('time');
  }

  connectedCallback() {
    clocks.add(this.time);
    refresh();
  }

  disconnectedCallback() {
    clocks.delete(this.time);
    if (!clocks.size) stop();
  }
}

customElements.define('studio-clock', StudioClock);
document.addEventListener('visibilitychange', refresh);
window.addEventListener('pagehide', stop);
window.addEventListener('pageshow', refresh);
