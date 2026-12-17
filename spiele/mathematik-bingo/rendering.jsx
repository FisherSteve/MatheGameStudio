/** @jsxRuntime classic */
import React from './vendor/react.js'
import { GAME_MODES } from './content.js'
import { splitMixedFraction } from './math.js'
import { geometryFigureModel, graphAxisModel, graphInstruction, graphLayout } from './figures.js'

function Fraction({ num, den, mixed = false, forceFraction = false, className = '' }) {
  if (den === 1 && !forceFraction) return <span className={`inline-flex items-center leading-none ${className}`}>{num}</span>;
  const mixedParts = mixed ? splitMixedFraction(num, den) : { whole: 0, num, den };
  if (mixedParts.whole && mixedParts.num) {
    return <span className={`inline-flex items-center gap-1 leading-none ${className}`}><span>{mixedParts.whole}</span><Fraction num={mixedParts.num} den={mixedParts.den} /></span>;
  }
  if (mixedParts.whole && !mixedParts.num) return <span className={`inline-flex items-center leading-none ${className}`}>{mixedParts.whole}</span>;
  return (
    <span className={`inline-flex flex-col items-center leading-none ${className}`} style={{ verticalAlign: 'middle' }}>
      <span className="border-b-[0.1em] border-current px-1 pb-[0.1em] leading-tight">{mixedParts.num}</span>
      <span className="px-1 pt-[0.1em] leading-tight">{mixedParts.den}</span>
    </span>
  );
}

function RootExpression({ radicand }) {
  return (
    <span className="root-expression" aria-label={`Wurzel aus ${radicand}`}>
      <span className="root-symbol">√</span>
      <span className="root-radicand">{radicand}</span>
    </span>
  );
}

function FunctionGraph({ item, small = false, params, separateInstruction = false }) {
  const width = 520, height = 520;
  const g = graphLayout(item, width, height, params), { sx, sy } = g;
  const visibleHeight = separateInstruction ? 532 : 512;
  const axes = graphAxisModel(item, g);
  // Auf der Tafel können Kurve und Punktkreuze die Skala an den Achsen verdecken.
  // Gitter und Wertebereich bleiben identisch mit der gedruckten Karte.
  if (separateInstruction) {
    const spacing = sx(g.xLabelStep) - sx(0);
    const step = g.bounds.xMax >= 10 && spacing < 38 ? 2 * g.xLabelStep : g.xLabelStep;
    axes.xLabels = g.xLabels.filter(v => v % step === 0).map(v => [v, sx(v), g.bottom + 25]);
    axes.yLabels = g.yLabels.filter(v => v % step === 0).map(v => [v, g.left - 20, sy(v) + 7]);
    axes.xName = [g.right + 28, sy(0) + 7];
    axes.yName = [sx(0) + 20, g.top - 10];
  }
  const labelSize = separateInstruction ? 20 : 14;
  const gridColor = separateInstruction ? '#cbd5e1' : '#e2e8f0';
  const text = (x, y, label, anchor = 'middle', size = 19) => <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight="600" fill="#0f172a">{label}</text>;
  return <svg width={width} height={visibleHeight} style={{width:small ? '100%' : undefined,height:'auto'}} viewBox={`0 0 ${width} ${visibleHeight}`} role="img" aria-label="Funktionsgraph mit beschrifteten Achsen und Skalen" className="bingo-graph inline-block max-w-full rounded-xl bg-white/95 text-slate-800 shadow-sm">
    {!small && !separateInstruction && text(width/2, 28, graphInstruction(item), 'middle', 22)}
    {text(width/2, separateInstruction ? 40 : 57, `Markierte Punkte: ${g.points.map(([x,y]) => `(${x}|${y})`).join('; ')}`, 'middle', separateInstruction ? 24 : small ? 22 : 19)}
    {g.xTicks.map(v => <line key={`gx${v}`} className="graph-grid" x1={sx(v)} x2={sx(v)} y1={g.top} y2={g.bottom} stroke={gridColor} strokeWidth="1" />)}
    {g.yTicks.map(v => <line key={`gy${v}`} className="graph-grid" x1={g.left} x2={g.right} y1={sy(v)} y2={sy(v)} stroke={gridColor} strokeWidth="1" />)}
    <line x1={g.left} x2={g.right} y1={sy(0)} y2={sy(0)} stroke={axes.color} strokeWidth="2" />
    <line x1={sx(0)} x2={sx(0)} y1={g.top} y2={g.bottom} stroke={axes.color} strokeWidth="2" />
    {g.xTicks.map(v => <line key={`tx${v}`} x1={sx(v)} x2={sx(v)} y1={sy(0)-4} y2={sy(0)+4} stroke={axes.color} />)}
    {g.yTicks.map(v => <line key={`ty${v}`} x1={sx(0)-4} x2={sx(0)+4} y1={sy(v)} y2={sy(v)} stroke={axes.color} />)}
    {axes.xLabels.map(([v,x,y]) => <React.Fragment key={v}>{text(x, y, v, 'middle', labelSize)}</React.Fragment>)}
    {axes.yLabels.map(([v,x,y]) => <React.Fragment key={v}>{text(x, y, v, 'end', labelSize)}</React.Fragment>)}
    {axes.arrows.map((points,i) => <polygon key={`arrow${i}`} points={points.map(p=>p.join(',')).join(' ')} fill={axes.color} />)}
    {text(...axes.xName, 'x')}{text(...axes.yName, 'y')}
    {g.segments.map((segment,i) => <polyline key={i} points={segment.map(p=>p.join(',')).join(' ')} fill="none" stroke="#4f46e5" strokeWidth={separateInstruction ? 4 : 3} strokeLinecap="round" strokeLinejoin="round" />)}
    {g.points.map(([x,y],i) => <path key={i} d={`M ${sx(x)-4} ${sy(y)-4} L ${sx(x)+4} ${sy(y)+4} M ${sx(x)-4} ${sy(y)+4} L ${sx(x)+4} ${sy(y)-4}`} fill="none" stroke="#000000" strokeWidth="2" strokeLinecap="round" />)}
  </svg>;
}

function GeometryFigure({ item, small = false }) {
  const m = geometryFigureModel(item);
  return <svg width={520} height={360} style={{width:small ? '100%' : undefined,height:'auto'}} viewBox="0 0 520 360" role="img" aria-label={`${item.shapeLabel}, schematische Zeichnung`} className="bingo-sketch inline-block max-w-full rounded-xl bg-white/95 text-slate-800 shadow-sm">
    {m.polygons.map((p,i)=><polygon key={`p${i}`} points={p.map(q=>q.join(',')).join(' ')} fill="#eef6ff" stroke="#334155" strokeWidth="3" strokeLinejoin="round" />)}
    {m.circles.map(([x,y,r],i)=><circle key={`c${i}`} cx={x} cy={y} r={r} fill="#eef6ff" stroke="#334155" strokeWidth="3" />)}
    {m.lines.map(([a,b],i)=><line key={`l${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#4f46e5" strokeWidth="2" />)}
    {m.texts.map(([x,y,t],i)=><text key={`t${i}`} x={x} y={y} textAnchor="middle" fontSize={i<2 ? 18 : 23} fontWeight="700" fill="#0f172a">{t}</text>)}
  </svg>;
}

export function figureInstruction(item) {
  if (item.kind === 'graph') return graphInstruction(item);
  if (item.kind === 'pythagorasFigure') return `Berechne die Länge von ${item.labels[item.missing]} in cm.`;
  if (item.kind !== 'geometryFigure') return '';
  if (item.labelMode === 'letters') return 'Gib die passende Formel an.';
  if (item.answerMode === 'resultOnly') return 'Berechne das Ergebnis mit Einheit.';
  return 'Gib die passende Zahlenrechnung und das Ergebnis mit Einheit an.';
}

function GeometryTask({ item }) {
  if(item.kind !== 'geometryFigure') return <span className="whitespace-pre-line" style={{fontSize:'0.55em',lineHeight:1.2}}>{item.label}</span>;
  return <span className="inline-flex max-w-full flex-col items-center gap-2"><GeometryFigure item={item} /><span className="whitespace-normal" style={{fontSize:'0.3em',lineHeight:1.2,maxWidth:'32em'}}>{figureInstruction(item)}</span></span>;
}

function SolidTask({ item }) {
  const lines = item.label.split('\n');
  return <span className="inline-flex max-w-full flex-col items-center gap-3 whitespace-normal" style={{fontSize:'0.42em',lineHeight:1.25}}>{lines.map((line,i)=><span key={i} style={{maxWidth:'30em'}}>{line}</span>)}</span>;
}

function FunctionTask({ item, params }) {
  if(item.kind === 'graph') return <FunctionGraph item={item} params={params} />;
  const instruction = item.graphType === 'quadratic' ? (item.subtype === 'formulaToGraph' ? 'Ordne den passenden Graphen zu.' : 'Bestimme den Scheitelpunkt.') : item.subtype === 'formulaToGraph' ? 'Ordne den passenden Graphen zu.' : item.subtype === 'yValue' ? 'Berechne den Funktionswert y.' : item.subtype === 'xValue' ? 'Bestimme die Stelle x.' : 'Bestimme die Nullstelle.';
  return <span className="inline-flex flex-col items-center gap-3"><span style={{fontSize:'0.35em'}}>{instruction}</span><span className="whitespace-pre-line">{item.label}</span></span>;
}

function PythagorasFigure({ item, small = false }) {
  const width = small ? 190 : 560;
  const height = small ? 150 : 360;
  const f = small ? 0.72 : 1;
  const labels = item.labels || { legA: 'a', legB: 'b', hyp: 'c' };
  const sideValue = key => {
    if (item.missing === key) return '?';
    if (key === 'legA') return item.triple.a;
    if (key === 'legB') return item.triple.b;
    return item.triple.c;
  };
  const textSize = small ? 11 : 25;
  const labelText = (x, y, content, anchor = 'middle') => <text x={x} y={y} textAnchor={anchor} fontSize={textSize} fontWeight="900" fill="#0f172a">{content}</text>;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="bingo-sketch inline-block max-w-full rounded-xl bg-white/95 text-slate-800 shadow-sm">
      <text x={width / 2} y={small ? 14 : 32} textAnchor="middle" fontSize={small ? 10 : 21} fontWeight="900" fill="#475569">rechtwinklig · schematisch · Längen in cm</text>
      <polygon points={`${width * 0.22},${height * 0.76} ${width * 0.78},${height * 0.76} ${width * 0.22},${height * 0.24}`} fill="#eef6ff" stroke="#334155" strokeWidth={small ? 2 : 4} strokeLinejoin="round" />
      <path d={`M ${width * 0.22} ${height * 0.68} L ${width * 0.30} ${height * 0.68} L ${width * 0.30} ${height * 0.76}`} fill="none" stroke="#64748b" strokeWidth={small ? 1.4 : 3} />
      {labelText(width * 0.5, height * 0.76 + 28 * f, `${labels.legA} = ${sideValue('legA')}`)}
      {labelText(width * 0.18, height * 0.52, `${labels.legB} = ${sideValue('legB')}`, 'end')}
      {labelText(width * 0.56, height * 0.44, `${labels.hyp} = ${sideValue('hyp')}`)}
    </svg>
  );
}

function renderCardEntry(entry, mode, className = '', params) {
  if (entry.kind === 'fraction') return <Fraction num={entry.num} den={entry.den} mixed={entry.mixed} className={className} />;
  if (entry.kind === 'graph') return <FunctionGraph item={entry} small params={params} />;
  if (entry.kind === 'geometryFigure') return <GeometryFigure item={entry} small />;
  return <span className={className}>{entry.label}</span>;
}

function BingoCard({ card, size, mode, params }) {
  return (
    <div className={`rounded-3xl border border-slate-200 bg-white p-4 shadow-sm ${size > 4 || card.entries.some(entry => ['graph','geometryFigure'].includes(entry.kind)) ? 'md:col-span-2 xl:col-span-3' : ''}`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-[0.25em] text-indigo-500 font-bold">Bingo</div>
          <div className="text-lg font-bold text-slate-800">Karte #{card.id}</div>
          <div className="mt-1 text-xs text-slate-500">{GAME_MODES[mode].label} · {size}×{size}</div>
        </div>
      </div>
      <div className="bingo-preview" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {card.entries.map((entry, idx) => (
          <div key={`${card.id}-${idx}-${entry.targetKey}`} className="bingo-cell rounded-2xl bg-white p-2 flex items-center justify-center text-center border border-slate-200">
            {renderCardEntry(entry, mode, 'text-[clamp(0.64rem,1.15vw,0.92rem)] leading-tight font-semibold text-slate-700 break-words', params)}
          </div>
        ))}
      </div>
    </div>
  );
}

const taskRenderers = {
  smartArithmetic: task => <span data-testid="smart-task">{task.label}</span>,
  multiplication: task => <span>{task.label}</span>,
  fractions: task => task.subtype === 'expand' ? <span className="inline-flex flex-wrap items-center justify-center gap-4"><Fraction num={task.num} den={task.den} forceFraction className="font-black" /><span className="text-[0.45em] font-black uppercase tracking-[0.08em]">erweitern mit</span><span>{task.k}</span></span> : <span className="inline-flex flex-col items-center gap-3"><span className="text-[0.35em]">Vollständig kürzen</span><Fraction num={task.displayNum ?? task.num} den={task.displayDen ?? task.den} mixed={false} className="font-black" /></span>,
  primes: task => <span>{task.label}</span>,
  simplifyTerms: task => <span className="inline-flex flex-col items-center gap-3"><span className="text-[0.35em]">{task.subtype === 'factor' ? 'Ausklammern · Produkt mit Klammer' : 'Zusammenfassen / ausmultiplizieren · ohne Klammer'}</span><span>{task.label}</span></span>,
  linearEquations: task => <span>{task.label}</span>,
  vertexForm: (task, params) => <FunctionTask item={task} params={params} />,
  powerRoots: task => task.subtype === 'root' ? <RootExpression radicand={task.radicand} /> : <span>{task.label}</span>,
  percentages: task => <span className="whitespace-pre-line">{task.label}</span>,
  linearFunctions: (task, params) => <FunctionTask item={task} params={params} />,
  geometry2d: task => <GeometryTask item={task} />,
  geometry3d: task => <SolidTask item={task} />,
  pythagoras: task => <PythagorasFigure item={task} />,
}

export function renderTask(mode, task, params, { separateInstruction = false } = {}) {
  if (separateInstruction && task.kind === 'graph') return <FunctionGraph item={task} params={params} separateInstruction />
  if (separateInstruction && task.kind === 'geometryFigure') return <GeometryFigure item={task} />
  return taskRenderers[mode](task, params)
}

// Erst die maximale Tafelschrift versuchen. Lange Terme und mehrzeilige
// Aufgaben teilen sich den verbleibenden Platz mit Lösung und Ziehung.
export function BoardTask({ mode, task, params, showLastSolution, autoRunning }) {
  const ref = React.useRef(null);
  React.useLayoutEffect(() => {
    const node = ref.current;
    const overlay = node.closest('.fs-overlay');
    const stage = node.closest('.play-stage');
    function fit() {
      node.style.removeProperty('font-size');
      node.classList.remove('wrap-task');
      let high = Math.floor(parseFloat(getComputedStyle(node).fontSize));
      let low = Math.min(high, mode === 'geometry3d' ? 46 : 30);
      const maxHeight = Math.max(360, window.innerHeight * .57);
      const fits = () => node.scrollWidth <= node.clientWidth && (overlay
        ? overlay.scrollHeight <= overlay.clientHeight
        : stage.offsetHeight <= maxHeight);
      if (!fits()) {
        while (low < high) {
          const size = Math.ceil((low + high) / 2);
          node.style.fontSize = size + 'px';
          if (fits()) low = size;
          else high = size - 1;
        }
        node.style.fontSize = low + 'px';
      }
      if (node.scrollWidth > node.clientWidth) node.classList.add('wrap-task');
    }
    fit();
    window.addEventListener('resize', fit);
    const observer = new ResizeObserver(fit);
    overlay?.querySelectorAll('.fs-topbar, .time-panel').forEach(el => observer.observe(el));
    return () => {
      window.removeEventListener('resize', fit);
      observer.disconnect();
    };
  }, [task, mode, showLastSolution, autoRunning]);
  return <div ref={ref} className="fs-task-text animate-result-flip">{renderTask(mode, task, params)}</div>;
}

export { BingoCard, renderCardEntry }
