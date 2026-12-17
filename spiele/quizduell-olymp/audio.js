export function createGameAudio() {
  let enabled = false;
  let context = null;
  let chimeTimer;
  const voices = new Set();

  function tone(frequency, duration, type = 'sine', volume = 0.035) {
    if (!enabled || document.hidden) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      gain.connect(context.destination);
      const start = context.currentTime;
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      try {
        oscillator.start(start);
        oscillator.stop(start + duration);
      } catch {
        oscillator.disconnect();
        gain.disconnect();
        return;
      }
      const voice = { oscillator, gain };
      voices.add(voice);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
        voices.delete(voice);
      };
    } catch { /* Auch ohne Ton bleibt das Spiel bedienbar. */ }
  }

  function chime(correct) {
    if (!enabled || document.hidden) return;
    clearTimeout(chimeTimer);
    if (correct) {
      tone(523, 0.11, 'sine', 0.045);
      chimeTimer = setTimeout(() => tone(659, 0.13, 'sine', 0.04), 90);
    } else {
      tone(180, 0.18, 'sawtooth', 0.028);
    }
  }

  function release() {
    clearTimeout(chimeTimer);
    for (const { oscillator, gain } of voices) {
      oscillator.onended = null;
      try { oscillator.stop(); } catch { /* Die Stimme ist bereits beendet. */ }
      oscillator.disconnect();
      gain.disconnect();
    }
    voices.clear();
    const previous = context;
    context = null;
    if (previous && previous.state !== 'closed') {
      try { previous.close().catch(() => {}); } catch { /* Der Browser hat den Kontext schon freigegeben. */ }
    }
  }

  function toggle() {
    enabled = !enabled;
    if (!enabled) release();
    return enabled;
  }

  return { tone, chime, release, toggle };
}
