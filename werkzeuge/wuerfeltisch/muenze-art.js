const size = 1024;
const { PI, sin, cos } = Math;

function circle(ctx, radius, width, color) {
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, 2 * PI);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function star(ctx, x, y, radius) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * .4 : radius;
    const a = i * PI / 5;
    ctx.lineTo(x + r * sin(a), y - r * cos(a));
  }
  ctx.closePath();
  ctx.fill();
}

function eagle(ctx) {
  ctx.fillStyle = '#ddd';
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6;
    star(ctx, 420 * sin(a), -420 * cos(a), 42);
  }
  // Gespiegelte Schwingen, Fänge und Schwanzfedern, dann der Kopf im Profil.
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    ctx.fill(new Path2D('M0 -139 Q59 -137 111 -167 Q185 -214 234 -201 Q179 -184 169 -150 Q211 -153 246 -180 Q247 -149 185 -125 L135 -102 L36 3 L0 24Z'));
    for (let i = 0; i < 5; i++) {
      const x = 183 - i * 27;
      const y = -132 + i * 15;
      const tip = 299 - i * 26 - i * i * 3;
      const low = -15 + i * 36;
      ctx.fill(new Path2D(`M${x} ${y} C${x + 42} ${y + 6},${tip - 32} ${low - 33},${tip} ${low - 14}
        Q${tip - 23} ${low + 3} ${tip - 53} ${low - 29} L${x - 30} ${y + 19}Z`));
    }
    ctx.fill(new Path2D('M0 -102 Q90 -134 72 -17 Q64 48 43 72 L101 132 L85 152 L27 105 L42 167 Q49 219 106 209 Q101 240 75 235 L83 257 Q52 252 42 228 L39 265 L9 238 L0 213Z'));
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#ddd';
    ctx.stroke(new Path2D('M89 133 L141 178 M114 198 Q117 165 144 177 L175 203 M143 177 L192 173 M142 177 L162 155 Q177 147 188 153'));
    ctx.restore();
  }
  ctx.fill(new Path2D('M-50 -86 Q-14 -182 -39 -220 Q-56 -241 -99 -224 Q-97 -254 -59 -258 L-67 -274 Q-24 -270 0 -264 L61 -270 Q27 -223 44 -174 L67 -114Z'));
  ctx.fillStyle = '#333';
  ctx.fill(new Path2D('M-41 -254 L-5 -249 Q-24 -228 -41 -254Z'));
  ctx.strokeStyle = '#ccc';
  ctx.lineWidth = 6;
  ctx.stroke(new Path2D('M-28 -208 Q-78 -191 -106 -214'));
  ctx.fillStyle = '#bbb';
  ctx.font = 'bold 42px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('2026', 0, 310);
}

function value(ctx) {
  for (let i = 0; i < 6; i++) {
    const x = 25 + i * 68;
    const y = Math.sqrt(426 ** 2 - x ** 2);
    ctx.strokeStyle = '#999';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, -y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#ccc';
    star(ctx, x, -y, 27);
    star(ctx, x, y, 27);
  }
  // Iberische Halbinsel, Italien, Skandinavien und Inseln als zusammenhängendes Relief.
  ctx.fillStyle = '#aaa';
  ctx.fill(new Path2D(`M-39 183 L-6 153 L36 162 L53 146 L42 103 L19 88 L48 78 L72 47 L95 22
    L132 10 L142 -19 L156 -6 L164 19 L206 14 L231 5 L224 -27 L254 -51 L235 -74 L247 -103
    L283 -139 L267 -172 L284 -223 L258 -226 L238 -177 L213 -144 L219 -107 L192 -56
    L167 -79 L166 -113 L139 -91 L116 -111 L122 -155 L157 -188 L165 -216 L208 -263
    L227 -312 L247 -298 L285 -329 L301 -303 L332 -313 L304 -277 L310 -226 L335 -203
    L322 -167 L344 -125 L314 -94 L343 -71 L310 -41 L328 -13 L306 24 L337 51 L316 96
    L280 125 L302 142 L281 170 L239 161 L244 189 L219 210 L247 232 L226 237 L242 265
    L211 247 L195 208 L156 160 L136 157 L148 189 L190 220 L170 220 L177 239 L159 250
    L154 224 L134 210 L107 167 L77 174 L64 200 L38 204 L26 243 L-21 258 L-43 240Z
    M4 -79 L29 -106 L21 -80 L36 -61 L27 -42 L51 -9 L43 11 L-7 20 L12 -5 L-3 -19 L6 -36 L-8 -50Z
    M-28 -51 L-10 -40 L-25 -9 L-53 -11 L-46 -34Z M104 213 L112 236 L97 245 L92 215Z
    M128 255 L150 254 L150 271Z M262 277 L287 283 L277 291Z`));
  ctx.fillStyle = '#eee';
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 10;
  const one = new Path2D('M-347 -150 Q-232 -176 -189 -313 L-88 -313 L-88 311 L-226 311 L-226 -95 Q-279 -55 -347 -50Z');
  ctx.stroke(one);
  ctx.fill(one);
  ctx.font = '900 135px Arial';
  ctx.textAlign = 'left';
  ctx.lineWidth = 15;
  ctx.strokeText('EURO', -50, 93);
  ctx.fillText('EURO', -50, 93);
}

// Aus einer Höhenzeichnung entstehen Lichtkante und Schlagschatten. Das
// Metall bleibt auch im 2D-Pfad sichtbar. Der Shader ergänzt bewegliche Reflexe.
export function makeFace(side) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#555';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(512, 512);
  ctx.lineJoin = ctx.lineCap = 'round';
  circle(ctx, 341, 8, '#111');
  circle(ctx, 334, 5, '#888');
  if (side === 0) value(ctx);
  else eagle(ctx);
  circle(ctx, 484, 7, '#222');
  circle(ctx, 499, 18, '#ccc');
  circle(ctx, 509, 4, '#444');
  ctx.resetTransform();
  ctx.filter = 'blur(3px)';
  ctx.drawImage(canvas, 0, 0);
  const relief = ctx.getImageData(0, 0, size, size).data;
  const bump = document.createElement('canvas');
  bump.width = bump.height = size;
  bump.getContext('2d').drawImage(canvas, 0, 0);
  const image = ctx.createImageData(size, size);
  const pixels = image.data;
  const dx = (size + 1) * 4;
  let grain = 17;
  for (let y = -512, i = 0; y < 512; y++) {
    for (let x = -512; x < 512; x++, i += 4) {
      const r = Math.sqrt(x * x + y * y);
      if (r > 512) continue;
      const gold = r > 341;
      const t = (x + .62 * y) / 512;
      const light = 27 * cos(t * 5 + 2.5) + 10 * cos(t * 10 - .3) + 8 * sin((y - x) * .012);
      grain = (Math.imul(grain, 1664525) + 1013904223) >>> 0;
      const brushed = ((grain >>> 24) - 128) * .12 + 3 * sin(r * 2.1);
      const bevel = ((relief[i + dx * 3] ?? 0) - (relief[i - dx * 3] ?? 0)) * 1.34;
      const shade = light + brushed + bevel + (relief[i] - 85) * .26;
      pixels[i] = (gold ? 199 : 167) + shade;
      pixels[i + 1] = (gold ? 154 : 169) + shade;
      pixels[i + 2] = (gold ? 76 : 170) + shade;
      pixels[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return { color: canvas, bump };
}
