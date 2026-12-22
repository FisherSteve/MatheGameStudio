// Vorschau und Arbeitsphase teilen sich genau ein Signal, ohne Klassendaten.
let audio;
let rain;
let cleanup;

export function stopReminder() {
  clearTimeout(cleanup);
  rain?.remove();
  rain = null;
  const previous = audio;
  audio = null;
  if (previous) {
    // Schließt auch die bereits für später eingeplanten Töne.
    try { previous.close().catch(() => {}); } catch { /* Audio ist optional. */ }
  }
}

// Direkt aus der Start- oder Testtaste aufrufen, bevor die Nutzergeste endet.
export function prepareJingle() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio = new Audio();
    audio.resume().catch(() => {});
  } catch { /* Der sichtbare Hinweis funktioniert auch ohne Web Audio. */ }
}

async function playJingle() {
  const context = audio;
  if (!context) return;
  try {
    if (context.state === 'suspended') await context.resume();
    if (context !== audio || document.hidden || context.state !== 'running') return;
    const start = context.currentTime;
    // Drei weiche Glockentöne mit kurzem Anschlag und ausklingender Lautstärke.
    for (const [offset, frequency] of [[0, 523.25], [0.23, 659.25], [0.49, 587.33]]) {
      const tone = context.createOscillator();
      const volume = context.createGain();
      const at = start + offset;
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0, at);
      volume.gain.linearRampToValueAtTime(0.105, at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.72);
      tone.connect(volume);
      volume.connect(context.destination);
      tone.start(at);
      tone.stop(at + 0.73);
    }
  } catch { /* Auch bei einer Audiosperre läuft der Countdown weiter. */ }
}

function confetti(host) {
  const layer = document.createElement('div');
  layer.className = 'ss-confetti';
  layer.setAttribute('aria-hidden', 'true');
  const count = Math.min(96, Math.max(32, Math.round(host.clientWidth / 16)));
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('i');
    piece.style.left = `${100 * (i + Math.random()) / count}%`;
    piece.style.animationDelay = `${Math.random() * 0.75}s`;
    piece.style.animationDuration = `${1.25 + Math.random() * 0.9}s`;
    layer.append(piece);
  }
  host.append(layer);
  return layer;
}

export function showReminder(host, { sound, confetti: withConfetti }) {
  const note = host.querySelector('.ss-reminder-note');
  note.hidden = false;
  note.replaceChildren(document.getElementById('ss-reminder-template').content.cloneNode(true));
  if (withConfetti && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    rain = confetti(host);
  }
  if (sound) playJingle();
  if (audio || rain) cleanup = setTimeout(stopReminder, 3000);
}
