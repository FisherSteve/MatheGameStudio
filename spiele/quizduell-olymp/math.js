const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 80;
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeText = value => value.replace(/[&<>"']/g, character => entities[character]);

export function validate(field) {
  if (!field || typeof field !== 'object' || Array.isArray(field)) throw new Error('Mathefeld: Objekt erforderlich.');
  let valid = false;
  let keys = [];
  if (field.type === 'matrix') {
    keys = ['type', 'rows'];
    const rows = field.rows;
    const width = Array.isArray(rows?.[0]) ? rows[0].length : 0;
    valid = Array.isArray(rows) && rows.length >= 1 && rows.length <= 4 && width >= 1 && width <= 4 &&
      rows.every(row => Array.isArray(row) && row.length === width && row.every(text));
  } else if (field.type === 'integral') {
    keys = ['type', 'lower', 'upper', 'integrand', 'variable'];
    const noBounds = field.lower === undefined && field.upper === undefined;
    valid = text(field.integrand) && typeof field.variable === 'string' && /^[a-zA-Z]$/.test(field.variable) &&
      (noBounds || (text(field.lower) && text(field.upper)));
  }
  if (!valid || Object.keys(field).some(key => !keys.includes(key))) {
    throw new Error('Mathefeld: matrix mit 1–4 × 1–4 Textzellen oder integral mit integrand, variable und optional lower/upper erforderlich.');
  }
  return field;
}

export function markup(field) {
  if (!field) return '';
  validate(field);
  let body;
  let label;
  if (field.type === 'matrix') {
    const rows = field.rows.map(row => '<mtr>' + row.map(value => '<mtd><mtext>' + escapeText(value) + '</mtext></mtd>').join('') + '</mtr>');
    const description = field.rows.map((row, index) => `Zeile ${index + 1}: ${row.join(', ')}`).join('; ');
    label = `Matrix, ${field.rows.length} Zeilen und ${field.rows[0].length} Spalten: ${description}`;
    body = `<mrow><mo stretchy="true">(</mo><mtable>${rows.join('')}</mtable><mo stretchy="true">)</mo></mrow>`;
  } else {
    const bounded = field.lower !== undefined;
    const type = bounded ? `Integral von ${field.lower} bis ${field.upper}` : 'Integral';
    const sign = bounded
      ? `<msubsup><mo>∫</mo><mtext>${escapeText(field.lower)}</mtext><mtext>${escapeText(field.upper)}</mtext></msubsup>`
      : '<mo>∫</mo>';
    label = `${type} über ${field.integrand} bezüglich ${field.variable}`;
    body = `${sign}<mspace width="0.3em"/><mtext>${escapeText(field.integrand)}</mtext><mspace width="0.3em"/><mi mathvariant="normal">d</mi><mi>${field.variable}</mi>`;
  }
  return `<div class="math-block"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block" aria-label="${escapeText(label)}"><mrow>${body}</mrow></math></div>`;
}
