import { clampNumber } from './math.js';

function graphYValue(item, x) {
  return item.graphType === 'quadratic'
    ? item.a * Math.pow(x - item.b, 2) + item.c
    : item.m * x + item.b;
}

// A single finite plot model drives SVG and exported PDF, including scale.
function graphPoints(item) {
  // Step towards the x-axis so both integer reference points fit the shared
  // range without enlarging the viewport for individual lines.
  const direction = item.b * item.m > 0 ? -1 : 1;
  return item.graphType === 'linear' ? [[0, item.b], [direction, item.m * direction + item.b]] : [[item.b, item.c], [item.b + 1, item.c + item.a]];
}

function getGraphBounds(item, params = {}) {
  if (item.graphType === 'linear') {
    // The complete configured pool, never the current line, sets the range.
    const extent = Math.max(clampNumber(params.linearFunctionBMax, 0, 30, 30), clampNumber(params.linearFunctionSlopeMax, 1, 12, 12)) + 1;
    return { xMin: -extent, xMax: extent, yMin: -extent, yMax: extent };
  }
  const range = clampNumber(params.vertexRange ?? params.n, 2, 20, 20);
  const coeffMax = clampNumber(params.vertexCoeffMax, 1, 8, 8);
  const zeros = params.vertexTaskType === 'zeros' || item.subtype === 'zeros';
  const zeroRadius = Math.max(1, Math.min(3, Math.floor(range / 2)));
  const extent = zeros ? Math.max(range + 1, coeffMax * zeroRadius * zeroRadius) + 1 : range + coeffMax + 1;
  return { xMin: -extent, xMax: extent, yMin: -extent, yMax: extent };
}

function integerTicks(min, max, step = 1) {
  const first = Math.ceil(min / step) * step;
  return Array.from({ length: Math.max(0, Math.floor((max - first) / step) + 1) }, (_, i) => first + i * step);
}

function graphTickStep(span, maxTicks) {
  const wanted = span / maxTicks;
  const power = 10 ** Math.floor(Math.log10(Math.max(1, wanted)));
  return [1, 2, 5, 10].map(n => n * power).find(n => n >= wanted) || power * 10;
}

export function graphLayout(item, width, height, params) {
  const bounds = getGraphBounds(item, params);
  let left = width * 0.13, right = width * 0.93, top = height * 0.18, bottom = height * 0.82;
  // Every function graph uses a square unit grid and one range per set.
  // Only number labels may be sparser for large freely chosen ranges.
  top = height * 94 / 520; bottom = height * 496 / 520;
  const centerY = (top + bottom) / 2;
  const unit = Math.min((right - left) / (bounds.xMax - bounds.xMin), (bottom - top) / (bounds.yMax - bounds.yMin));
  const xHalf = bounds.xMax, yHalf = bounds.yMax;
  left = width / 2 - xHalf * unit; right = width / 2 + xHalf * unit;
  top = centerY - yHalf * unit; bottom = centerY + yHalf * unit;
  const xStep = 1, yStep = 1;
  const xLabelStep = graphTickStep(bounds.xMax - bounds.xMin, (right - left) / 28);
  const yLabelStep = graphTickStep(bounds.yMax - bounds.yMin, (bottom - top) / 28);
  const sx = x => left + (x - bounds.xMin) / (bounds.xMax - bounds.xMin) * (right - left);
  const sy = y => bottom - (y - bounds.yMin) / (bounds.yMax - bounds.yMin) * (bottom - top);
  const segments = []; let segment = [];
  // Include every sample in one shared clipped path; never bridge hidden parts.
  for (let i = 0; i <= 600; i++) {
    const x = bounds.xMin + (bounds.xMax - bounds.xMin) * i / 600, y = graphYValue(item, x);
    if (y >= bounds.yMin && y <= bounds.yMax) segment.push([sx(x), sy(y)]);
    else if (segment.length) { segments.push(segment); segment = []; }
  }
  if (segment.length) segments.push(segment);
  return { bounds, left, right, top, bottom, sx, sy, xStep, yStep, xLabelStep, yLabelStep,
    xTicks: integerTicks(bounds.xMin, bounds.xMax, xStep), yTicks: integerTicks(bounds.yMin, bounds.yMax, yStep),
    xLabels: integerTicks(bounds.xMin, bounds.xMax, xLabelStep), yLabels: integerTicks(bounds.yMin, bounds.yMax, yLabelStep),
    segments, points: graphPoints(item) };
}

export function graphInstruction(item) {
  if (item.subtype === 'zeros') return 'Lies die Nullstelle(n) ab.';
  return item.graphType === 'quadratic' ? 'Bestimme die Scheitelpunktform.' : 'Bestimme die Funktionsgleichung.';
}

// Shared textbook-style labels and arrowheads for screen and PDF.
export function graphAxisModel(item, g) {
  const x0 = g.sx(0), y0 = g.sy(0);
  return {
    color: '#111827',
    xLabels: g.xLabels.filter(v => v !== 0).map(v => [v, g.sx(v), y0 + 20]),
    yLabels: g.yLabels.filter(v => v !== 0).map(v => [v, x0 - 7, g.sy(v) + 4]),
    xName: [g.right + 25, y0 + 18],
    yName: [x0 - 15, g.top - 10],
    arrows: [
      [[g.right + 13, y0], [g.right, y0 - 5], [g.right, y0 + 5]],
      [[x0, g.top - 13], [x0 - 5, g.top], [x0 + 5, g.top]]
    ]
  };
}

export function geometryFigureModel(item) {
  const perimeter = item.measure === 'perimeter';
  const val = key => item.values?.[key] != null ? `${key}=${item.values[key]}` : key;
  const model = { polygons: [], lines: [], circles: [], texts: [] };
  const poly = points => model.polygons.push(points);
  const line = (a,b) => model.lines.push([a,b]);
  const text = (x,y,t) => model.texts.push([x,y,t]);
  const rightAngle = (x,y) => { line([x,y-12],[x+12,y-12]); line([x+12,y-12],[x+12,y]); };
  text(260,24,`${item.shapeLabel} · ${perimeter ? 'Umfang U' : 'Flächeninhalt A'}`);
  text(260,344,`schematisch · ${item.labelMode === 'numbers' ? 'Längen in cm' : 'Buchstaben: Formel gesucht'}`);
  switch (item.shapeKey) {
    case 'square': poly([[170,75],[350,75],[350,255],[170,255]]); text(260,282,val('a')); break;
    case 'rectangle': poly([[130,105],[390,105],[390,245],[130,245]]); text(260,276,val('a')); text(85,180,val('b')); break;
    case 'triangle':
      poly([[120,260],[400,260],[260,75]]);
      if(perimeter) { text(260,290,val('c'));text(152,165,val('a'));text(375,165,val('b')); }
      else { line([260,75],[260,260]);rightAngle(260,260);text(300,185,val('h'));text(260,290,val('g')); }
      break;
    case 'parallelogram':
      poly([[120,260],[365,260],[425,100],[180,100]]);
      text(260,291,val(perimeter ? 'a' : 'g'));
      if(perimeter) text(427,188,val('b')); else { line([180,100],[180,260]);rightAngle(180,260);text(224,192,val('h')); } break;
    case 'trapezoid':
      poly([[110,260],[410,260],[345,100],[175,100]]);text(260,290,val('a'));text(260,80,val('c'));
      if(perimeter) {text(110,180,val('d'));text(410,180,val('b'));} else {line([175,100],[175,260]);rightAngle(175,260);text(218,190,val('h'));} break;
    case 'rhombus':
      poly([[260,65],[420,180],[260,295],[100,180]]);
      if(perimeter) text(365,105,val('a')); else {line([100,180],[420,180]);line([260,65],[260,295]);rightAngle(260,180);text(184,164,val('e'));text(305,238,val('f'));} break;
    case 'circle': model.circles.push([260,185,100]);line([260,185],[360,185]);text(312,165,val('r')); break;
  }
  return model;
}
