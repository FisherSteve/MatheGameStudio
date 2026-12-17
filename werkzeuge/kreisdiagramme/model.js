import { reduceFraction } from '../../src/math/rational.js';

export const examples = [
  { title: 'Schulweg', rows: [['Fahrrad', 3], ['Zu Fuß', 4], ['Bus', 3], ['Auto', 2]] },
  { title: 'Lieblingseis', rows: [['Schoko', 8], ['Vanille', 5], ['Erdbeere', 4], ['Zitrone', 2], ['Mango', 1]] },
  { title: 'Bücher im Regal', rows: [['Krimi', 5], ['Fantasy', 6], ['Comic', 3], ['Sachbuch', 3]] },
  { title: 'Wetter im Mai', rows: [['Sonnig', 14], ['Bewölkt', 9], ['Regen', 7], ['Gewitter', 1], ['Schnee', 0]] },
];

export const labels = {
  name: 'Kategorie', count: 'Anzahl', fraction: 'Bruch', decimal: 'Dezimalzahl', percent: 'Prozent', angle: 'Winkel',
};
export const steps = ['fraction', 'decimal', 'percent', 'angle'];
export const maxRows = 12;

export function validateData(title, rows) {
  const clean = value => String(value ?? '').normalize().trim().replace(/\s+/gu, ' ');
  title = clean(title);
  if (!title || title.length > 40) throw new Error('Gib einen Titel mit 1 bis 40 Zeichen ein.');
  if (!rows.length || rows.length > maxRows) throw new Error('Wähle 1 bis 12 Kategorien.');
  const seen = new Set();
  rows = rows.map(([name, count], i) => {
    name = clean(name);
    const key = name.toLowerCase();
    const prefix = 'Zeile ' + (i + 1) + ' · ';
    if (!name || name.length > 32) throw new Error(prefix + 'Gib eine Kategorie mit 1 bis 32 Zeichen ein.');
    if (seen.has(key)) throw new Error(prefix + 'Diese Kategorie gibt es schon.');
    seen.add(key);
    const digits = String(count).trim();
    if (!/^\d+$/.test(digits) || Number(digits) > 999) {
      throw new Error(prefix + 'Die Anzahl muss eine ganze Zahl von 0 bis 999 sein.');
    }
    return [name, Number(digits)];
  });
  if (!rows.some(([, count]) => count > 0)) {
    throw new Error('Gesamtzahl 0 · Ohne Beobachtungen gibt es keine Anteile. Erhöhe eine Anzahl.');
  }
  return { title, rows };
}

// Erst die letzte Stelle der Anzeige runden. Im zulässigen Bereich bleiben
// auch die skalierten Zähler und der doppelte Rest sichere ganze Zahlen.
function measure(count, total, factor, places, unit) {
  const scaled = count * factor * 10 ** places;
  const remainder = scaled % total;
  const rounded = (scaled - remainder) / total + Number(2 * remainder >= total);
  const value = String(rounded).padStart(places + 1, '0');
  const split = value.length - places;
  const digits = value.slice(split).replace(/0+$/, '');
  const number = value.slice(0, split) + (digits ? ',' + digits : '');
  return { text: number + unit, number, value: rounded / 10 ** places, approximate: remainder !== 0 };
}

export function calculate({ title, rows }) {
  const data = validateData(title, rows);
  const total = data.rows.reduce((sum, [, count]) => sum + count, 0);
  return planAngles({
    title: data.title, total,
    rows: data.rows.map(([name, count], index) => {
      const { numerator, denominator } = reduceFraction(count, total);
      return {
        index, name, count, total, numerator, denominator,
        fraction: { text: numerator + '/' + denominator },
        decimal: measure(count, total, 1, 4, ''),
        percent: measure(count, total, 100, 2, ' %'),
        roundedAngle: measure(count, total, 360, 0, '°'),
      };
    }),
  });
}

// Auf Papier schließt die freie Fläche den Kreis. Eine Kategorie mit
// Häufigkeit 0 bekommt nie einen Rundungsrest. Die Reihenfolge darf sich
// während der Übung ändern, ohne den Datensatz selbst zu verändern.
export function planAngles(data, order = data.rows.map(row => row.index)) {
  const rows = data.rows.map(row => ({ ...row, angle: row.roundedAngle }));
  const positive = order.map(index => rows[index]).filter(row => row.count > 0);
  const rounded = positive.map(row => row.roundedAngle.value);
  // Bei extrem kleinen Anteilen könnte eine freie Wahl der Reihenfolge
  // einen Sektor verschwinden lassen. Die Grafik bleibt dann durchgehend
  // maßstäblich, auch wenn später eine andere Kategorie gewählt wird.
  const exactGeometry = rounded.includes(0) ||
    rounded.reduce((sum, value) => sum + value, 0) - Math.min(...rounded) >= 360;
  let used = 0;
  for (const row of positive) {
    const remaining = 360 - used;
    if ((positive.length > 1 && row === positive.at(-1)) || row.angle.value > remaining) {
      row.angle = {
        value: remaining, number: String(remaining), text: remaining + '°',
        rest: true, used, approximate: exactGeometry && remaining * data.total !== row.count * 360,
      };
    }
    used += row.angle.value;
  }
  return { ...data, rows, exactGeometry };
}

export function displayValue(row, key) {
  const field = row[key];
  if (key === 'name' || key === 'count') return String(field);
  return (field.approximate ? '≈ ' : '') + field.text;
}

export function checkAnswer(row, key, answer) {
  const input = answer.trim();
  if (key === 'fraction') {
    const parts = /^(\d{1,8})\s*\/\s*(\d{1,8})$/.exec(input);
    if (!parts || Number(parts[2]) === 0) return 'Schreibe einen Bruch mit einem Nenner größer als 0.';
    return Number(parts[1]) * row.total === Number(parts[2]) * row.count
      ? '' : 'Prüfe, was im Zähler steht und was im Nenner.';
  }
  const digits = key === 'percent' ? input.replace(/\s*%$/, '')
    : key === 'angle' ? input.replace(/\s*°$/, '') : input;
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(digits)) return 'Gib eine nicht negative Zahl ein.';
  const normal = ('0' + digits.replace('.', ',')).replace(/^0+(?=\d)/, '')
    .replace(/(,\d*?)0+$/, '$1').replace(/,$/, '');
  if (normal === row[key].number) return '';
  if (key === 'angle' && row.angle.rest) return 'Ziehe die bisherigen Winkel von 360° ab.';
  if (key === 'angle') return 'Nimm den genauen Bruch und runde den Winkel auf ganze Grad.';
  return key === 'decimal' ? 'Teile die Anzahl durch die Gesamtzahl. Prüfe die Rundung.'
    : 'Nimm den genauen Bruch und runde erst das Ergebnis.';
}

// Beim Üben nur bekannte Sektoren in der Reihenfolge ihrer Fertigstellung
// anlegen. Sonst könnten schon die Lücken weitere Lösungen verraten.
export function sectors(data, order, base) {
  let sum = 0;
  return order.map(index => {
    const row = data.rows[index];
    const start = data.exactGeometry ? 360 * sum / data.total : sum;
    sum += data.exactGeometry ? row.count : row.angle.value;
    const end = data.exactGeometry ? 360 * sum / data.total : sum;
    return { row, start: base + start, end: base + end };
  });
}

export function limitAngle(value) {
  return Math.max(0, Math.min(360, Math.round(value)));
}

export function dragDelta(previous, current) {
  return ((current - previous + 540) % 360) - 180;
}

export function protractorPose(origin, angle) {
  const offset = angle > 180 ? 180 : 0;
  return { zero: (origin + offset) % 360, reading: angle - offset, offset };
}
