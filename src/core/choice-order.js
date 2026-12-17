export function shuffle(items, random = Math.random) {
  const out = items.slice();
  for (let index = out.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [out[index], out[other]] = [out[other], out[index]];
  }
  return out;
}

export function prepare(questions, random = Math.random) {
  const orders = new Map();
  const groups = new Map();
  for (const question of questions) {
    const response = question.response;
    if (!response || response.type !== 'choice') continue;
    if (response.correct.length !== 1) {
      orders.set(question.id, shuffle(response.options.map((_, index) => index), random));
      continue;
    }
    const size = response.options.length;
    if (!groups.has(size)) groups.set(size, []);
    groups.get(size).push(question);
  }
  for (const [size, group] of groups) {
    // Richtige Positionen sind über gleich große Antwortsätze zufällig und ausgeglichen verteilt.
    const offset = shuffle(Array.from({ length: size }, (_, index) => index), random);
    const targets = shuffle(group.map((_, index) => offset[index % size]), random);
    group.forEach((question, index) => {
      const correct = question.response.correct[0];
      const incorrect = question.response.options.map((_, position) => position).filter(position => position !== correct);
      const order = shuffle(incorrect, random);
      order.splice(targets[index], 0, correct);
      orders.set(question.id, order);
    });
  }
  return orders;
}
