// Für den fairen Vergleich zählt jede Kombination einmal. Gleiche Summen
// fassen wir nach jedem Würfel zusammen, auch bei 20^6 Möglichkeiten.
function fairSums(dice) {
  let counts = [1];
  for (const { sides } of dice) {
    const next = Array(counts.length + sides - 1).fill(0);
    for (let i = 0; i < counts.length; i++) {
      for (let j = 0; j < sides; j++) next[i + j] += counts[i];
    }
    counts = next;
  }
  return counts;
}

export function createStats(dice) {
  const rolls = [];
  function distribution(first, counts) {
    return {
      total: counts.reduce((a, b) => a + b, 0),
      rows: counts.map((ways, i) => ({
        value: first + i, ways, count: 0,
        get frequency() { return rolls.length ? this.count / rolls.length : null; },
      })),
    };
  }
  const single = dice.map(({ sides }) => distribution(1, Array(sides).fill(1)));
  const sum = distribution(dice.length, fairSums(dice));
  function record(values) {
    if (values.length !== single.length || single.some(({ rows }, i) =>
      !Number.isInteger(values[i]) || values[i] < 1 || values[i] > rows.length)) {
      throw new RangeError('Ungültiges Würfelergebnis.');
    }
    rolls.push([...values]);
    values.forEach((value, i) => single[i].rows[value - 1].count++);
    sum.rows[values.reduce((a, b) => a + b, 0) - single.length].count++;
  }
  return { single, sum, rolls, record };
}
