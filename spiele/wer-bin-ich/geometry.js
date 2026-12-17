const coordinateLimit = 1000;

function subtract([x1, y1], [x2, y2]) {
  return [x1 - x2, y1 - y2];
}

function cross([x1, y1], [x2, y2]) {
  return x1 * y2 - y1 * x2;
}

function dot([x1, y1], [x2, y2]) {
  return x1 * x2 + y1 * y2;
}

function sidesOf(points) {
  if (!Array.isArray(points) || (points.length !== 3 && points.length !== 4)) {
    throw new Error('Eine Figur braucht drei oder vier Eckpunkte.');
  }
  for (const point of points) {
    if (!Array.isArray(point) || point.length !== 2 ||
        [...point].some(number => !Number.isInteger(number) || Math.abs(number) > coordinateLimit)) {
      throw new Error('Jeder Eckpunkt braucht zwei ganze Koordinaten zwischen −1000 und 1000.');
    }
  }
  const sides = points.map((point, index) => subtract(points[(index + 1) % points.length], point));
  const turns = sides.map((side, index) => cross(side, sides[(index + 1) % sides.length]));
  // For triangles and quadrilaterals, equal nonzero turning signs certify a simple, strictly convex polygon.
  if (!turns.every(turn => turn > 0) && !turns.every(turn => turn < 0)) {
    throw new Error('Die Eckpunkte müssen in Umlaufrichtung ein konvexes Vieleck ohne gerade Ecken bilden.');
  }
  return sides;
}

export function geometryProperties(points) {
  const sides = sidesOf(points);
  const quadrilateral = sides.length === 4;
  const lengths = sides.map(side => dot(side, side));
  const cornerDots = sides.map((side, index) => dot(side, sides[(index + 1) % sides.length]));
  const allSidesEqual = lengths.every(length => length === lengths[0]);
  const parallelPairs = quadrilateral ? Number(cross(sides[0], sides[2]) === 0) +
    Number(cross(sides[1], sides[3]) === 0) : 0;
  const rectangle = quadrilateral && cornerDots.every(value => value === 0);
  const kite = quadrilateral && ((lengths[0] === lengths[1] && lengths[2] === lengths[3]) ||
    (lengths[1] === lengths[2] && lengths[3] === lengths[0]));

  return {
    triangle: !quadrilateral,
    quadrilateral,
    equalSidePair: new Set(lengths).size < lengths.length,
    allSidesEqual,
    rightAngle: cornerDots.includes(0),
    obtuseAngle: cornerDots.some(value => value > 0),
    allAnglesAcute: cornerDots.every(value => value < 0),
    oneParallelPair: parallelPairs === 1,
    parallelogram: parallelPairs === 2,
    rectangle,
    square: rectangle && allSidesEqual,
    rhombus: quadrilateral && allSidesEqual,
    kite,
    trapezoid: parallelPairs >= 1,
  };
}
