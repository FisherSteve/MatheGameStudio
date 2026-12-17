import { lineSlopeTriangle } from './content.js'

const lightPalette = {
  background: '#fff', ink: '#172d23', labelHalo: 'white',
  bar: '#2c775b', winner: '#174b37', guide: '#d1dad5', barAxis: '#385447',
  heading: '#e5eee9', total: '#f0f5f2', border: '#547063',
  ray: '#163f36', given: '#12674f', solution: '#834118', givenFill: '#cceadc', sector: '#f0f3f1',
  grid: '#c9d8d1', axis: '#27443d', label: '#223f37', curve: '#157452',
  point: '#25578d', slope: '#895707', slopeLabel: '#754700', symmetry: '#96640c',
}

const darkPalette = {
  background: '#142320', ink: '#eef9f4', labelHalo: '#142320',
  bar: '#6cd5b0', winner: '#ffda78', guide: '#67867c', barAxis: '#cadfd5',
  heading: '#315246', total: '#223b33', border: '#91b7a6',
  ray: '#e9f4ef', given: '#83edc3', solution: '#ffbb84', givenFill: '#285849', sector: '#364641',
  grid: '#5b7c73', axis: '#c0dace', label: '#e8f4f0', curve: '#5aefad',
  point: '#91c8ff', slope: '#ffcb54', slopeLabel: '#ffdb83', symmetry: '#ffd16a',
}

function drawBarDiagram(context, width, height, graph, showSolution, palette) {
  context.save();
  context.fillStyle = palette.background;
  context.fillRect(0, 0, width, height);
  const left = 62;
  const right = width - 25;
  const top = 100;
  const bottom = height - 58;
  const highest = Math.max(...graph.series.map(({ value }) => value));
  const step = (bottom - top) / (highest + 1);
  const slot = (right - left) / graph.series.length;

  context.fillStyle = palette.ink;
  context.textAlign = 'center';
  context.font = '700 27px system-ui, sans-serif';
  context.fillText('Schulwege in einer Klasse', width / 2, 39);
  context.textAlign = 'left';
  context.font = '600 19px system-ui, sans-serif';
  context.fillText('Anzahl Kinder', left - 11, 77);

  context.textAlign = 'right';
  context.textBaseline = 'middle';
  context.font = '17px system-ui, sans-serif';
  for (let mark = 0; mark <= highest; mark++) {
    const y = bottom - mark * step;
    context.strokeStyle = palette.guide;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left - 5, y);
    context.lineTo(right, y);
    context.stroke();
    context.fillText(String(mark), left - 10, y);
  }

  graph.series.forEach(({ label, value }, index) => {
    const center = left + (index + 0.5) * slot;
    const y = bottom - value * step;
    const barWidth = slot * 0.54;
    context.fillStyle = showSolution && graph.winner === index ? palette.winner : palette.bar;
    context.fillRect(center - barWidth / 2, y, barWidth, bottom - y);
    context.fillStyle = palette.ink;
    context.textAlign = 'center';
    context.font = '600 18px system-ui, sans-serif';
    context.fillText(label === 'zu Fuß' ? 'Zu Fuß' : label, center, bottom + 21);
    if (showSolution) context.fillText(String(value), center, y - 14);
  });

  context.strokeStyle = palette.barAxis;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(left, top);
  context.lineTo(left, bottom);
  context.lineTo(right, bottom);
  context.stroke();
  context.restore();
}

function drawContingencyTable(context, width, height, graph, showSolution, palette) {
  context.save();
  context.fillStyle = palette.background;
  context.fillRect(0, 0, width, height);
  context.fillStyle = palette.ink;
  context.textAlign = 'center';
  context.font = '700 27px system-ui, sans-serif';
  context.fillText('Schulweg und Verein', width / 2, 64);
  context.font = '500 18px system-ui, sans-serif';
  context.fillText('R = Rad · V = Verein', width / 2, 94);

  const left = 21;
  const top = 132;
  const labelWidth = 131;
  const valueWidth = (width - 2 * left - labelWidth) / 3;
  const startingX = [left, left + labelWidth, left + labelWidth + valueWidth, left + labelWidth + 2 * valueWidth];
  const rowHeight = 75;
  const displayTotal = value => showSolution ? String(value) : '';
  const rows = [
    ['', 'V: ja', 'V: nein', 'Insgesamt'],
    ['R: ja', ...graph.cells[0].map(String), displayTotal(graph.rowTotals[0])],
    ['R: nein', ...graph.cells[1].map(String), displayTotal(graph.rowTotals[1])],
    ['Insgesamt', ...graph.columnTotals.map(displayTotal), displayTotal(graph.total)]
  ];

  context.textBaseline = 'middle';
  rows.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
    const x = startingX[columnIndex];
    const y = top + rowIndex * rowHeight;
    const size = columnIndex === 0 ? labelWidth : valueWidth;
    const total = rowIndex === 3 || columnIndex === 3;
    const label = rowIndex === 0 || columnIndex === 0;
    context.fillStyle = label ? palette.heading : total ? palette.total : palette.background;
    context.fillRect(x, y, size, rowHeight);
    context.strokeStyle = palette.border;
    context.lineWidth = 1.15;
    context.strokeRect(x, y, size, rowHeight);
    context.fillStyle = palette.ink;
    context.font = label ? '600 17px system-ui, sans-serif' : '700 25px system-ui, sans-serif';
    context.fillText(value, x + size / 2, y + rowHeight / 2);
  }));
  context.restore();
}

function drawAngleDiagram(context, width, height, graph, showSolution, palette) {
  const ink = palette.ray;
  const givenColor = palette.given;
  const solutionColor = palette.solution;
  const radians = value => value * Math.PI / 180;
  const polar = (origin, angle, radius) => ({
    x: origin.x + radius * Math.cos(angle), y: origin.y + radius * Math.sin(angle)
  });

  function line(from, to) {
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
  }

  function mark(vertex, start, end, label, given = false) {
    const color = given ? givenColor : showSolution ? solutionColor : ink;
    const arcRadius = 34;
    context.beginPath();
    context.moveTo(vertex.x, vertex.y);
    context.arc(vertex.x, vertex.y, arcRadius, start, end);
    context.closePath();
    context.fillStyle = given ? palette.givenFill : palette.sector;
    context.fill();
    context.beginPath();
    context.arc(vertex.x, vertex.y, arcRadius, start, end);
    context.strokeStyle = color;
    context.lineWidth = 2.4;
    context.stroke();

    const position = polar(vertex, (start + end) / 2, 70);
    context.fillStyle = color;
    context.font = '750 26px Segoe UI, sans-serif';
    context.fillText(label, position.x, position.y);
  }

  function measures(given, solutions) {
    context.fillStyle = givenColor;
    context.font = '700 23px Segoe UI, sans-serif';
    context.fillText(given, width / 2, height - 76);
    if (showSolution) {
      context.fillStyle = solutionColor;
      context.font = '650 22px Segoe UI, sans-serif';
      context.fillText(solutions, width / 2, height - 39);
    }
  }

  context.save();
  context.fillStyle = palette.background;
  context.fillRect(0, 0, width, height);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  context.lineCap = 'round';

  const { angleA, angleB } = graph;
  if (graph.kind === 'crossing') {
    const center = { x: width / 2, y: (height - 110) / 2 };
    const radius = Math.min(width - 70, height - 160) / 2;
    const first = radians(-120);
    const second = first + radians(angleA);
    const straight = Math.PI;
    mark(center, first, second, 'A', true);
    mark(center, second, first + straight, 'B');
    mark(center, first + straight, second + straight, 'C');
    mark(center, second + straight, first + 2 * straight, 'D');
    context.strokeStyle = ink;
    context.lineWidth = 4;
    line(polar(center, first, radius), polar(center, first + straight, radius));
    line(polar(center, second, radius), polar(center, second + straight, radius));
    measures(`Gegeben: A = ${angleA}°`, `B = ${180 - angleA}°   ·   C = ${angleA}°   ·   D = ${180 - angleA}°`);
  } else {
    const angleC = 180 - angleA - angleB;
    const apexDistance = Math.sin(radians(angleB)) / Math.sin(radians(angleC));
    const unitHeight = apexDistance * Math.sin(radians(angleA));
    const scale = Math.min((width - 72) / 1.38, (height - 192) / unitHeight);
    const baseY = (height - 120 + unitHeight * scale) / 2;
    const pointA = { x: (width - 1.38 * scale) / 2, y: baseY };
    const pointB = { x: pointA.x + scale, y: baseY };
    const pointC = polar(pointA, -radians(angleA), apexDistance * scale);
    const outside = { x: pointB.x + 0.38 * scale, y: baseY };
    const rayToA = Math.atan2(pointA.y - pointC.y, pointA.x - pointC.x);
    const rayToB = Math.atan2(pointB.y - pointC.y, pointB.x - pointC.x);
    const rayToC = -Math.PI + radians(angleB);
    mark(pointA, -radians(angleA), 0, 'A', true);
    mark(pointB, -Math.PI, rayToC, 'B', true);
    mark(pointC, rayToB, rayToA, 'C');
    mark(pointB, rayToC, 0, 'D');
    context.strokeStyle = ink;
    context.lineWidth = 4;
    line(pointA, pointB);
    line(pointA, pointC);
    line(pointB, pointC);
    context.setLineDash([8, 7]);
    line(pointB, outside);
    context.setLineDash([]);
    measures(`Gegeben: A = ${angleA}°   ·   B = ${angleB}°`, `C = ${angleC}°   ·   D = ${180 - angleB}°`);
  }
  context.restore();
}

function drawLineGraph(context, width, height, graph, showSolution, palette) {
  const { x, y, step } = drawCoordinateGrid(context, width, height, palette);
  const { slope, intercept, rise, run, targetX } = graph;
  const evaluate = input => slope * input + intercept;

  context.save();
  context.beginPath();
  context.rect(x(-5), y(5), 10 * step, 10 * step);
  context.clip();
  context.beginPath();
  context.strokeStyle = palette.curve;
  context.lineWidth = 4.3;
  context.moveTo(x(-5), y(evaluate(-5)));
  context.lineTo(x(5), y(evaluate(5)));
  context.stroke();
  context.restore();
  if (!showSolution) return;

  const root = -intercept / slope;
  const atTarget = evaluate(targetX);
  const triangle = lineSlopeTriangle(graph, root);
  const annotations = [];
  context.save();

  context.beginPath();
  context.strokeStyle = palette.point;
  context.lineWidth = 2.4;
  context.setLineDash([6, 5]);
  context.moveTo(x(targetX), y(0));
  context.lineTo(x(targetX), y(atTarget));
  context.lineTo(x(0), y(atTarget));
  context.stroke();
  context.setLineDash([]);

  if (triangle) {
    const { leftX, leftY, rightX, rightY } = triangle;
    context.beginPath();
    context.strokeStyle = palette.slope;
    context.lineWidth = 3;
    context.moveTo(x(leftX), y(leftY));
    context.lineTo(x(rightX), y(leftY));
    context.lineTo(x(rightX), y(rightY));
    context.stroke();
    annotations.push(
      { text: `Δx = ${run}`, px: x((leftX + rightX) / 2), py: y(leftY) + (rise > 0 ? 17 : -9), align: 'center', color: palette.slopeLabel },
      { text: `Δy = ${rise > 0 ? '+' : '−'}${Math.abs(rise)}`, px: x(rightX) + 9, py: y((leftY + rightY) / 2) + 5, align: 'left', color: palette.slopeLabel }
    );
  }

  const markers = [
    { x: 0, y: intercept, text: 'b', px: x(0) + 10, py: y(intercept) - 10, align: 'left' },
    { x: root, y: 0, text: 'x₀', px: x(root), py: y(0) - 12, align: 'center' },
    { x: targetX, y: atTarget, text: 'f(' + String(targetX).replace('-', '−') + ')', px: x(targetX) + 11, py: y(atTarget) + (slope > 0 ? 16 : -9), align: 'left' }
  ];
  context.lineWidth = 2.2;
  context.strokeStyle = palette.labelHalo;
  context.fillStyle = palette.point;
  for (const marker of markers) {
    context.beginPath();
    context.arc(x(marker.x), y(marker.y), 6, 0, 2 * Math.PI);
    context.fill();
    context.stroke();
    annotations.push({ ...marker, color: palette.point });
  }

  context.font = '650 16px Segoe UI, sans-serif';
  context.lineJoin = 'round';
  context.lineWidth = 4;
  for (const { text, px, py, align, color } of annotations) {
    context.textAlign = align;
    context.fillStyle = color;
    context.strokeText(text, px, py);
    context.fillText(text, px, py);
  }
  context.restore();
}

function drawCoordinateGrid(context, width, height, palette) {
  const step = 42;
  const x = value => width / 2 + value * step;
  const y = value => height / 2 - value * step;

  context.fillStyle = palette.background;
  context.fillRect(0, 0, width, height);
  context.beginPath();
  context.strokeStyle = palette.grid;
  context.lineWidth = 1.35;
  for (let tick = -5; tick <= 5; tick++) {
    context.moveTo(x(tick), y(5));
    context.lineTo(x(tick), y(-5));
    context.moveTo(x(-5), y(tick));
    context.lineTo(x(5), y(tick));
  }
  context.stroke();
  context.beginPath();
  context.strokeStyle = palette.axis;
  context.lineWidth = 2.4;
  context.moveTo(x(-5.25), y(0));
  context.lineTo(x(5.35), y(0));
  context.lineTo(x(5.17), y(.12));
  context.moveTo(x(5.35), y(0));
  context.lineTo(x(5.17), y(-.12));
  context.moveTo(x(0), y(-5.25));
  context.lineTo(x(0), y(5.32));
  context.lineTo(x(-.12), y(5.13));
  context.moveTo(x(0), y(5.32));
  context.lineTo(x(.12), y(5.13));
  context.stroke();
  context.font = "650 19px Segoe UI, sans-serif";
  context.lineJoin = "round";
  context.fillStyle = palette.label;
  context.strokeStyle = palette.labelHalo;
  context.lineWidth = 4;
  function axisLabel(label, px, py) {
    context.strokeText(label, px, py);
    context.fillText(label, px, py);
  }
  for (let tick = -5; tick <= 5; tick++) {
    if (tick === 0) continue;
    const label = String(tick).replace("-", "−");
    context.textAlign = "center";
    axisLabel(label, x(tick), y(0) + 22);
    context.textAlign = "right";
    axisLabel(label, x(0) - 8, y(tick) + 6);
  }
  context.textAlign = "right";
  axisLabel("0", x(0) - 8, y(0) + 22);
  context.textAlign = "center";
  axisLabel("x", x(5.43), y(0) + 22);
  axisLabel("y", x(0) + 14, y(5.37));
  return {x, y, step};
}

function drawGraphContent(context, width, height, graph, showSolution, palette) {
  if (graph.type === "bar") {
    drawBarDiagram(context, width, height, graph, showSolution, palette);
    return;
  }
  if (graph.type === "contingency") {
    drawContingencyTable(context, width, height, graph, showSolution, palette);
    return;
  }
  if (graph.type === "angles") {
    drawAngleDiagram(context, width, height, graph, showSolution, palette);
    return;
  }
  if (graph.type === "line") {
    drawLineGraph(context, width, height, graph, showSolution, palette);
    return;
  }
  const { x, y, step } = drawCoordinateGrid(context, width, height, palette);
  if (showSolution) {
    context.save();
    context.beginPath();
    context.strokeStyle = palette.symmetry;
    context.lineWidth = 2.8;
    context.setLineDash([6, 6]);
    context.moveTo(x(graph.h), y(5));
    context.lineTo(x(graph.h), y(-5));
    context.stroke();
    context.restore();
  }
  context.save();
  context.beginPath();
  context.rect(x(-5), y(5), 10 * step, 10 * step);
  context.clip();
  context.beginPath();
  context.strokeStyle = palette.curve;
  context.lineWidth = 4.3;
  for (let pixel = 0; pixel <= 10 * step; pixel++) {
    const value = -5 + pixel / step;
    const output = graph.a * ((value - graph.h) ** 2 - graph.d ** 2);
    if (pixel === 0) context.moveTo(x(value), y(output));
    else context.lineTo(x(value), y(output));
  }
  context.stroke();
  context.restore();
  if (showSolution) {
    const { a, h, d } = graph;
    const markers = [[h - d, 0], [h + d, 0], [0, a * (h ** 2 - d ** 2)], [h, -a * d ** 2]];
    context.fillStyle = palette.curve;
    context.strokeStyle = palette.labelHalo;
    context.lineWidth = 2;
    for (const [px, py] of markers) {
      context.beginPath();
      context.arc(x(px), y(py), 5.2, 0, 2 * Math.PI);
      context.fill();
      context.stroke();
    }
  }
}

export function drawGraph(canvas, graph, showSolution = false, dark = false) {
  const context = canvas.getContext("2d");
  if (!context) return;

  context.save();
  try {
    context.setTransform(2, 0, 0, 2, 0, 0);
    drawGraphContent(context, canvas.width / 2, canvas.height / 2, graph, showSolution, dark ? darkPalette : lightPalette);
  } finally {
    context.restore();
  }
}
