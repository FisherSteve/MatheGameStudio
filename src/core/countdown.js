// Die Uhr meldet Millisekunden. Anzeigen und Spielregeln bleiben beim Aufrufer.
export function createCountdown({
  onTick = () => {},
  onExpire = () => {},
  now = () => performance.now(),
  setInterval: schedule = (callback, delay) => globalThis.setInterval(callback, delay),
  clearInterval: unschedule = (handle) => globalThis.clearInterval(handle),
  intervalMs = 150,
} = {}) {
  let interval = null
  let deadline = 0
  let remaining = 0
  let generation = 0
  let disposed = false

  function clearSchedule() {
    // Ein bereits vorgemerkter Tick darf nach einem Reset keinen neuen Lauf treffen.
    generation += 1
    if (interval !== null) unschedule(interval)
    interval = null
  }

  function expire() {
    clearSchedule()
    remaining = 0
    const finished = generation
    onTick(0)
    if (finished === generation) onExpire()
  }

  function startSchedule() {
    deadline = now() + remaining
    const active = ++generation
    interval = schedule(() => {
      if (active !== generation) return
      remaining = Math.max(0, deadline - now())
      if (remaining === 0) expire()
      else onTick(remaining)
    }, intervalMs)
    onTick(remaining)
  }

  function start(durationMs) {
    if (disposed) return
    if (!Number.isFinite(durationMs) || durationMs <= 0) {
      throw new RangeError('Die Dauer muss positiv und endlich sein.')
    }

    clearSchedule()
    remaining = durationMs
    startSchedule()
  }

  function pause() {
    if (interval === null) return
    remaining = Math.max(0, deadline - now())
    if (remaining === 0) {
      expire()
      return
    }
    clearSchedule()
    onTick(remaining)
  }

  function resume() {
    if (disposed || interval !== null || remaining === 0) return
    startSchedule()
  }

  function reset() {
    clearSchedule()
    remaining = 0
  }

  function dispose() {
    reset()
    disposed = true
  }

  return { start, pause, resume, reset, dispose }
}
