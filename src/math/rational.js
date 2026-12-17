export function reduceFraction(numerator, denominator) {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator)) {
    throw new TypeError('Zähler und Nenner müssen sichere ganze Zahlen sein.');
  }
  if (denominator === 0) throw new RangeError('Der Nenner darf nicht 0 sein.');
  if (numerator === 0) return { numerator: 0, denominator: 1 };

  let divisor = Math.abs(numerator);
  let remainder = Math.abs(denominator);
  while (remainder !== 0) {
    [divisor, remainder] = [remainder, divisor % remainder];
  }
  return {
    numerator: (denominator < 0 ? -numerator : numerator) / divisor,
    denominator: Math.abs(denominator) / divisor,
  };
}
