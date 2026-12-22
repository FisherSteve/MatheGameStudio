export const SIDES = ['Zahl', 'Adler'];
export const HALF_HEIGHT = .094; // Radius 1, Dicke ca. 9,4 % des Durchmessers.
const { PI, sin, cos } = Math;

export function toss(from, direction = 1, byte = crypto.getRandomValues(new Uint8Array(1))[0]) {
  // Das niederwertigste Bit entscheidet allein. Wischen ändert nur den Flug.
  return { from, side: byte & 1, turns: 2 + ((byte >> 1) & 1), direction };
}

export function support(normalY) {
  return Math.abs(normalY) * HALF_HEIGHT + Math.sqrt(Math.max(0, 1 - normalY ** 2));
}

// Euler-Reihenfolge YZX. Die Z-Achse zeigt von der Adlerseite zur Zahl.
export function coinPose({ from, side, turns, direction }, progress) {
  const start = (from - .5) * PI;
  const end = start + direction * (turns * 2 + Number(from !== side)) * PI;
  const release = .24;
  if (progress < .7) {
    const u = progress / .7;
    const arc = sin(PI * u);
    // Beim Abheben dreht die Münze zunächst über den Rand, dann gleichförmig.
    const ramp = .12;
    const rest = Math.min(u, 1 - u);
    const rotation = (rest < ramp ? rest ** 2 / (2 * ramp) : rest - ramp / 2) / (1 - ramp);
    const pitch = start + (end + direction * release - start) * (u < .5 ? rotation : 1 - rotation);
    const tilt = .14 * arc;
    const contact = support(-sin(pitch) * cos(tilt));
    const height = HALF_HEIGHT + 8.6 * u * (1 - u) + (support(cos(release)) - HALF_HEIGHT) * u;
    return {
      pitch, tilt, yaw: .26 * arc * direction,
      x: direction * .32 * arc, y: Math.max(height, contact), z: .31 * arc
    };
  }
  // Zwei kleine Sprünge, dann läuft der Auflagepunkt um den Rand.
  const p = (progress - .7) / .3;
  const amplitude = release * (1 - p) ** 2;
  const pitch = end + direction * amplitude * cos(6 * PI * p);
  const tilt = amplitude * sin(6 * PI * p);
  const bounce = (offset, duration, high) => {
    const u = (p - offset) / duration;
    return high * Math.max(0, 4 * u * (1 - u));
  };
  return {
    pitch, tilt, yaw: 0, x: 0, z: 0,
    y: support(-sin(pitch) * cos(tilt)) + bounce(0, .39, .17) + bounce(.39, .25, .045)
  };
}
