import { EZ_PRESETS, GAME_MODES } from './content.js';
import { generateCards, getRulesError } from './game.js';
import { canonicalParamsForMode, GEOMETRY_ALL_SHAPES_MASK, GEOMETRY_ALL_SOLIDS_MASK } from './math.js';

const CODE_GENERATOR = 'G4';
const CODE_CATALOG = 'P4';
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

// Never regenerate this bundle in place. Changed cards require a new bundle.
const PAPER_BUNDLE = '5';
const PAPER_GENERATOR = 'G4';
const PAPER_CATALOG = 'P4';

const MODE_CODE = { multiplication: 'M', fractions: 'F', primes: 'R', simplifyTerms: 'T', linearEquations: 'E', vertexForm: 'V', powerRoots: 'W', percentages: 'P', linearFunctions: 'L', geometry2d: 'G', geometry3d: 'K', pythagoras: 'H', smartArithmetic: 'S' };
const CODE_MODE = Object.fromEntries(Object.entries(MODE_CODE).map(([key, value]) => [value, key]));

const CODE_VALUE_OPTIONS = {
  smartLevel: ['easy', 'standard'],
  smartFamily: ['mixed', 'combine', 'addNear', 'subtractNear', 'bundle', 'commute', 'associate', 'brackets', 'lawsMixed'],
  scaleMode: ['k1only', 'random', 'product'],
  fractionTaskType: ['reduce', 'expand', 'mixed'],
  fractionShape: ['any', 'proper', 'improper'],
  termTopic: ['mixed', 'collect', 'mix', 'powers', 'distribute', 'factor', 'products', 'binomial'],
  termVariables: ['x', 'ab', 'xy', 'random'],
  eqType: ['mixed', 'add', 'multiply', 'linear', 'bothSides', 'brackets', 'negative'],
  eqVariable: ['x', 'a', 't'],
  vertexTaskType: ['vertex', 'graphToFormula', 'formulaToGraph', 'zeros'],
  powerRootType: ['mixed', 'squares', 'roots'],
  percentType: ['mixed', 'percentValue', 'baseValue', 'rate', 'discount', 'increase'],
  linearFunctionTaskType: ['yValue', 'xValue', 'zero', 'graphToFormula', 'formulaToGraph'],
  geometryTaskType: ['mixed', 'area', 'perimeter', 'formulaToFigure'],
  geometryLabelMode: ['mixed', 'letters', 'numbers'],
  geometryAnswerMode: ['equationResult', 'resultOnly'],
  geometrySolidTaskType: ['mixed', 'volume', 'surface', 'lateral', 'base'],
  geometrySolidLabelMode: ['mixed', 'letters', 'numbers'],
  geometrySolidAnswerMode: ['equationResult', 'resultOnly'],
  pythagorasTaskType: ['mixed', 'hypotenuse', 'leg'],
  pythagorasLabels: ['abc', 'xyz', 'mixed']
};

const CODE_SCHEMA = {
  smartArithmetic: [
    { key: 'grid', min: 2, max: 5 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'smartLevel', options: CODE_VALUE_OPTIONS.smartLevel },
    { key: 'smartFamily', options: CODE_VALUE_OPTIONS.smartFamily }
  ],
  multiplication: [
    { key: 'n', min: 2, max: 80 },
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 }
  ],
  primes: [
    { key: 'n', min: 2, max: 80 },
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 }
  ],
  fractions: [
    { key: 'n', min: 2, max: 80 },
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'scaleMode', options: CODE_VALUE_OPTIONS.scaleMode },
    { key: 'k1', min: 2, max: 50 },
    { key: 'k2', min: 2, max: 50 },
    { key: 'k3', min: 2, max: 50 },
    { key: 'fractionTaskType', options: CODE_VALUE_OPTIONS.fractionTaskType },
    { key: 'fractionShape', options: CODE_VALUE_OPTIONS.fractionShape },
    { key: 'fractionMixedNumbers', bool: true }
  ],
  simplifyTerms: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'termTopic', options: CODE_VALUE_OPTIONS.termTopic },
    { key: 'termDifficulty', min: 1, max: 5 },
    { key: 'termVariables', options: CODE_VALUE_OPTIONS.termVariables },
    { key: 'termCoeffMax', min: 2, max: 12 },
    { key: 'termNegatives', bool: true },
    { key: 'termConstants', bool: true },
    { key: 'termPowers', bool: true }
  ],
  linearEquations: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'eqType', options: CODE_VALUE_OPTIONS.eqType },
    { key: 'eqDifficulty', min: 1, max: 5 },
    { key: 'eqMin', min: -30, max: 30 },
    { key: 'eqMax', min: -30, max: 30 },
    { key: 'eqAllowNegative', bool: true },
    { key: 'eqAllowNegativeNumbers', bool: true },
    { key: 'eqCoeffMax', min: 2, max: 12 },
    { key: 'eqConstantMax', min: 2, max: 30 },
    { key: 'eqBrackets', bool: true },
    { key: 'eqVariable', options: CODE_VALUE_OPTIONS.eqVariable }
  ],
  vertexForm: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'vertexRange', min: 2, max: 20 },
    { key: 'vertexCoeffMax', min: 1, max: 8 },
    { key: 'vertexAllowNegativeA', bool: true },
    { key: 'vertexTaskType', options: CODE_VALUE_OPTIONS.vertexTaskType }
  ],
  powerRoots: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'powerRootMaxBase', min: 2, max: 30 },
    { key: 'powerRootType', options: CODE_VALUE_OPTIONS.powerRootType }
  ],
  percentages: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'percentMaxBase', min: 20, max: 1000 },
    { key: 'percentMaxRate', min: 5, max: 100 },
    { key: 'percentType', options: CODE_VALUE_OPTIONS.percentType }
  ],
  linearFunctions: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'linearFunctionSlopeMax', min: 1, max: 12 },
    { key: 'linearFunctionXMin', min: -20, max: 20 },
    { key: 'linearFunctionXMax', min: -20, max: 20 },
    { key: 'linearFunctionBMax', min: 0, max: 30 },
    { key: 'linearFunctionNegativeSlopes', bool: true },
    { key: 'linearFunctionNegativeIntercepts', bool: true },
    { key: 'linearFunctionTaskType', options: CODE_VALUE_OPTIONS.linearFunctionTaskType }
  ],
  geometry2d: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'geometryTaskType', options: CODE_VALUE_OPTIONS.geometryTaskType },
    { key: 'geometryLabelMode', options: CODE_VALUE_OPTIONS.geometryLabelMode },
    { key: 'geometryAnswerMode', options: CODE_VALUE_OPTIONS.geometryAnswerMode },
    { key: 'geometryShapeMask', min: 1, max: GEOMETRY_ALL_SHAPES_MASK }
  ],
  geometry3d: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'geometrySolidTaskType', options: CODE_VALUE_OPTIONS.geometrySolidTaskType },
    { key: 'geometrySolidLabelMode', options: CODE_VALUE_OPTIONS.geometrySolidLabelMode },
    { key: 'geometrySolidAnswerMode', options: CODE_VALUE_OPTIONS.geometrySolidAnswerMode },
    { key: 'geometrySolidMask', min: 1, max: GEOMETRY_ALL_SOLIDS_MASK }
  ],
  pythagoras: [
    { key: 'grid', min: 2, max: 8 },
    { key: 'cards', min: 1, max: 300 },
    { key: 'pythagorasMaxSide', min: 5, max: 40 },
    { key: 'pythagorasTaskType', options: CODE_VALUE_OPTIONS.pythagorasTaskType },
    { key: 'pythagorasLabels', options: CODE_VALUE_OPTIONS.pythagorasLabels }
  ]
};

const CODE_DEFAULT_RULES = { rules: { rows: true, cols: true, diags: true, corners: false, fullHouse: false }, threshold: 3 };

function utf8Bytes(text) {
  return Array.from(unescape(encodeURIComponent(text)), ch => ch.charCodeAt(0));
}

function sha256(text) {
  const bytes = utf8Bytes(text);
  const bitLength = bytes.length * 8;
  bytes.push(128);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bitLength / 2 ** (i * 8)) & 255);
  const k = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  let h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const rotate = (x, n) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < bytes.length; offset += 64) {
    const w = new Array(64);
    for (let i = 0; i < 16; i++) w[i] = (bytes[offset+i*4]<<24) | (bytes[offset+i*4+1]<<16) | (bytes[offset+i*4+2]<<8) | bytes[offset+i*4+3];
    for (let i = 16; i < 64; i++) {
      const a = w[i-15], b = w[i-2];
      w[i] = (w[i-16] + (rotate(a,7)^rotate(a,18)^(a>>>3)) + w[i-7] + (rotate(b,17)^rotate(b,19)^(b>>>10))) | 0;
    }
    let [a,b,c,d,e,f,g,z] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (z + (rotate(e,6)^rotate(e,11)^rotate(e,25)) + ((e&f)^(~e&g)) + k[i] + w[i]) | 0;
      const t2 = ((rotate(a,2)^rotate(a,13)^rotate(a,22)) + ((a&b)^(a&c)^(b&c))) | 0;
      z=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
    }
    h = h.map((value, i) => (value + [a,b,c,d,e,f,g,z][i]) | 0);
  }
  return h.map(value => (value >>> 0).toString(16).padStart(8, '0')).join('');
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(item => stableStringify(item)).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).filter(key => value[key] !== undefined).sort().map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

function encodeCodeBytes(bytes) {
  let bits = 0, buffer = 0, result = '';
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte; bits += 8;
    while (bits >= 5) { bits -= 5; result += CODE_ALPHABET[(buffer >>> bits) & 31]; }
  }
  if (bits) result += CODE_ALPHABET[(buffer << (5 - bits)) & 31];
  return result;
}

function decodeCodeBytes(text) {
  let bits = 0, buffer = 0;
  const bytes = [];
  for (const character of text) {
    const value = CODE_ALPHABET.indexOf(character);
    if (value < 0) throw new Error('Der Code enthält ein nicht erlaubtes Zeichen. Zeichen nicht ersetzen, sondern mit dem Original vergleichen.');
    buffer = (buffer << 5) | value; bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((buffer >>> bits) & 255); }
  }
  if (encodeCodeBytes(bytes) !== text) throw new Error('Der Code ist abgeschnitten oder enthält zusätzliche Daten.');
  return bytes;
}

function hexCodeBytes(hex) { return hex.match(/../g).map(pair => parseInt(pair, 16)); }
function groupCode(text) { return text.match(/.{1,4}/g)?.join('-') || ''; }
function formatSetCode(parts) { return parts.map((part, index) => index >= 4 ? groupCode(part) : part).join('.'); }

function codeChecksum(body) { return encodeCodeBytes(hexCodeBytes(sha256(body).slice(0, 8))); }
function finishSetCode(parts) { return formatSetCode([...parts, codeChecksum(parts.join('.'))]); }

function validateCardSeed(cardSeed) {
  if (typeof cardSeed !== 'string' || !cardSeed || cardSeed.trim() !== cardSeed || /[\u0000-\u001f\u007f-\u009f]/.test(cardSeed)) throw new Error('Kartenseed: 1 bis 64 Zeichen ohne Steuerzeichen oder äußere Leerzeichen verwenden.');
  let bytes;
  try { bytes = utf8Bytes(cardSeed); } catch { throw new Error('Der Kartenseed enthält ein ungültiges Unicode-Zeichen.'); }
  if (Array.from(cardSeed).length > 64 || bytes.length > 128) throw new Error('Kartenseed zu lang: höchstens 64 Zeichen und 128 UTF-8-Bytes.');
  return bytes;
}

function decodeCardSeed(text) {
  const bytes = decodeCodeBytes(text);
  if (bytes.length > 128) throw new Error('Der Kartenseed im Code ist zu lang.');
  let seed;
  try { seed = decodeURIComponent(escape(String.fromCharCode(...bytes))); } catch { throw new Error('Der Kartenseed ist kein gültiger UTF-8-Text.'); }
  validateCardSeed(seed);
  return seed;
}

export function projectParams(mode, params) {
  const schema = CODE_SCHEMA[mode];
  if (!schema) throw new Error('Unbekannter Modus im Satzcode.');
  const stable = canonicalParamsForMode(mode, params);
  return Object.fromEntries(schema.map(field => [field.key, stable[field.key]]));
}

export function cardParameterFields(mode) {
  if (!Object.hasOwn(CODE_SCHEMA, mode)) throw new Error('Unbekannter Modus im Satzcode.');
  return CODE_SCHEMA[mode].map(field => ({ ...field, ...(field.options ? { options: [...field.options] } : {}) }));
}

function codeFieldBits(field) { return field.bool ? 1 : Math.ceil(Math.log2(field.options ? field.options.length : field.max - field.min + 1)); }

// G4 used three bits for smartFamily. Preserve every old free-set code;
// only lawsMixed needs the longer (four-character) parameter payload.
function codeSchemaForPayload(mode, extended = false) {
  const schema = CODE_SCHEMA[mode];
  return mode === 'smartArithmetic' && !extended
    ? schema.map(field => field.key === 'smartFamily' ? { ...field, options: field.options.slice(0, 8) } : field)
    : schema;
}

function packCodeParams(mode, params) {
  const projected = projectParams(mode, params);
  let packed = 0n, bits = 0;
  for (const field of codeSchemaForPayload(mode, params.smartFamily === 'lawsMixed')) {
    const value = projected[field.key];
    const raw = field.bool ? (value ? 1 : 0) : field.options ? field.options.indexOf(value) : value - field.min;
    if (!Number.isSafeInteger(raw) || raw < 0 || (field.options && raw >= field.options.length) || (!field.options && !field.bool && value > field.max)) throw new Error(`Ungültige Einstellung: ${field.key}`);
    const width = codeFieldBits(field); packed = (packed << BigInt(width)) | BigInt(raw); bits += width;
  }
  let result = '';
  do { result = CODE_ALPHABET[Number(packed & 31n)] + result; packed >>= 5n; } while (packed);
  return result.padStart(Math.ceil(bits / 5), CODE_ALPHABET[0]);
}

function unpackCodeParams(mode, payload) {
  const schema = codeSchemaForPayload(mode, mode === 'smartArithmetic' && payload.length === 4);
  if (!schema) throw new Error('Unbekannter Modus im Satzcode.');
  const length = Math.ceil(schema.reduce((sum, field) => sum + codeFieldBits(field), 0) / 5);
  if (payload.length !== length) throw new Error('Die Einstellungen im Satzcode sind unvollständig oder zu lang.');
  let packed = 0n;
  for (const ch of payload) {
    const value = CODE_ALPHABET.indexOf(ch);
    if (value < 0) throw new Error('Nicht erlaubtes Zeichen im Einstellungscode.');
    packed = (packed << 5n) | BigInt(value);
  }
  const data = {};
  for (let i = schema.length - 1; i >= 0; i--) {
    const field = schema[i], width = codeFieldBits(field);
    const raw = Number(packed & ((1n << BigInt(width)) - 1n)); packed >>= BigInt(width);
    if (field.options && raw >= field.options.length || !field.options && !field.bool && raw > field.max - field.min) throw new Error(`Ungültiger Wert im Satzcode: ${field.key}`);
    data[field.key] = field.bool ? raw === 1 : field.options ? field.options[raw] : raw + field.min;
  }
  if (packed !== 0n) throw new Error('Der Satzcode enthält unbekannte Einstellungsdaten.');
  const params = canonicalParamsForMode(mode, data);
  // A redundant or conflicting representation must not normalize to another set.
  if (packCodeParams(mode, params) !== payload) throw new Error('Widersprüchliche Einstellungen im Satzcode. Bitte den vollständigen Originalcode verwenden.');
  return params;
}

export function paramsEqual(a, b, mode = 'multiplication') { return stableStringify(projectParams(mode, a)) === stableStringify(projectParams(mode, b)); }
export function findMatchingPreset(mode, params, cardSeed) {
  return EZ_PRESETS.find(preset => preset.mode === mode && preset.cardSeed === cardSeed && paramsEqual(preset.params, params, mode));
}

function cardSetFingerprint({ mode, params, cards }) {
  return sha256(stableStringify({ model: 'CARD1', mode, params: projectParams(mode, params), cards })).slice(0, 24);
}

const PAPER_MANIFEST_G4 = [
  { id: 'mul-01', fingerprint: '6e52e5f7ead037428479a701' },
  { id: 'mul-02', fingerprint: '67273242de7afebb21b1388d' },
  { id: 'mul-03', fingerprint: 'e9a932ec9c9b57e708baced7' },
  { id: 'mul-04', fingerprint: '4a96391d28b2ea63aa1ba45a' },
  { id: 'mul-05', fingerprint: '63f87762ba9bf9a7fbd1baf7' },
  { id: 'mul-06', fingerprint: 'f823775c504420940171fe95' },
  { id: 'mul-07', fingerprint: '70fbd8630ed6e5c00680da9e' },
  { id: 'mul-08', fingerprint: '334d8b5d8d1a82b738e17e98' },
  { id: 'mul-09', fingerprint: 'adf02f8c8eddd22cb57028f9' },
  { id: 'mul-10', fingerprint: '9d35d454afd7a133e5b06ea9' },
  { id: 'frac-01', fingerprint: '58d06f420bdf5aa469c35f51' },
  { id: 'frac-02', fingerprint: 'b0f4043cbef2961aee261b6c' },
  { id: 'frac-03', fingerprint: '579288e9f96d11cb2306fd3b' },
  { id: 'frac-04', fingerprint: 'e2b06019a24ad47cb0e2e134' },
  { id: 'frac-05', fingerprint: 'b3d1bc53a18803e975f3241e' },
  { id: 'frac-06', fingerprint: '2763adb8d23fe729af3797c3' },
  { id: 'frac-07', fingerprint: '2c7a054079367e6472b91034' },
  { id: 'frac-08', fingerprint: '1944cd8aa268f1927ade9a54' },
  { id: 'frac-09', fingerprint: '2b48338d49b8a1538abafac6' },
  { id: 'frac-10', fingerprint: '2be4eed6b3f79b5666869ef1' },
  { id: 'frac-11', fingerprint: '9bbc6ad7e7f9f8d82acabba9' },
  { id: 'frac-12', fingerprint: '9bc84c5d7f3ccfdb23689851' },
  { id: 'term-01', fingerprint: '1596aeeba8e46c5c9e7c1628' },
  { id: 'term-02', fingerprint: '90477987d5888380f591e8f7' },
  { id: 'term-03', fingerprint: 'a9c940649583c979e03f8a43' },
  { id: 'term-04', fingerprint: 'f2c24a0af6559ffb9c0f2435' },
  { id: 'term-05', fingerprint: 'ddd8099977a0de71f34ac18f' },
  { id: 'term-06', fingerprint: '26091967dfc03fd29970488f' },
  { id: 'term-07', fingerprint: '08c2d5bbda5cdda294c9fe9a' },
  { id: 'term-08', fingerprint: '4499d441c3861221aba14fb8' },
  { id: 'term-09', fingerprint: '75338e9925348caeae9b9a69' },
  { id: 'term-10', fingerprint: 'ea476aaec5628104439e4137' },
  { id: 'eq-01', fingerprint: 'dd0f1879d72d9972c3a9c5ee' },
  { id: 'eq-02', fingerprint: 'af66ec011b0487dadc08287f' },
  { id: 'eq-03', fingerprint: '1145a97223d972e595609700' },
  { id: 'eq-04', fingerprint: 'bc4a5536664776fdc82ff6f9' },
  { id: 'eq-05', fingerprint: '631b20b72dd54eb8574920bf' },
  { id: 'eq-06', fingerprint: 'a320193919959269662bb1e3' },
  { id: 'eq-07', fingerprint: 'dcb428fce54f1937ba115a70' },
  { id: 'eq-08', fingerprint: '46f82a095b405311c559ffdb' },
  { id: 'eq-09', fingerprint: '64c3b81f2deb3b2eb2873375' },
  { id: 'eq-10', fingerprint: '0473fa58d396c6940dcd62de' },
  { id: 'vertex-01', fingerprint: 'eecb6fc819d6368ea39b63d7' },
  { id: 'vertex-02', fingerprint: '79cd5ce9c1bed334b074e44a' },
  { id: 'vertex-03', fingerprint: 'bd5632a9eb932ae9fafe1b9a' },
  { id: 'vertex-04', fingerprint: '14062fb63800b07ce2013537' },
  { id: 'vertex-05', fingerprint: 'eba1f59badd9d1cd6f31799f' },
  { id: 'vertex-06', fingerprint: '20687e868a7db8765d35e628' },
  { id: 'vertex-07', fingerprint: '8351783722a35ba907883e23' },
  { id: 'vertex-08', fingerprint: 'f2fd5d22faf07ab421a355ce' },
  { id: 'vertex-09', fingerprint: '849d3c6e657dc6b7f9a98ff7' },
  { id: 'vertex-10', fingerprint: '493f65c3aceed88e95af3097' },
  { id: 'vertex-11', fingerprint: 'd2a2565202e697aa480bd207' },
  { id: 'vertex-12', fingerprint: 'd8926856895b5f8465d43e37' },
  { id: 'vertex-13', fingerprint: '83965fe3a72f3e1f4e933360' },
  { id: 'powroot-01', fingerprint: 'b71cc1afb8bc4f291164fc05' },
  { id: 'powroot-02', fingerprint: '445a78f4c1bea0387449924b' },
  { id: 'powroot-03', fingerprint: '7a99680e828ffa152e14c157' },
  { id: 'powroot-04', fingerprint: '9fad1f54f25944993cf750b0' },
  { id: 'powroot-05', fingerprint: '8eedc5bc51449cb6ace40870' },
  { id: 'powroot-06', fingerprint: '73dcb28100f987d1ee670b7e' },
  { id: 'powroot-07', fingerprint: '2de47eb0b80196b8735eda3e' },
  { id: 'powroot-08', fingerprint: 'd86fa806431d4be7556d4af5' },
  { id: 'powroot-09', fingerprint: 'd604ca333c5fdd746bb03b06' },
  { id: 'powroot-10', fingerprint: '9ec9c25700d490b3ee213ebd' },
  { id: 'percent-01', fingerprint: 'a9e248374428b0fbf891b455' },
  { id: 'percent-02', fingerprint: 'abdc857aa6765a2825f66745' },
  { id: 'percent-03', fingerprint: '0ce7b67f4fd4275c7b3c4c1e' },
  { id: 'percent-04', fingerprint: '8ca845287d093f8ac684adf0' },
  { id: 'percent-05', fingerprint: '3feb1ba878be47d31422138a' },
  { id: 'percent-06', fingerprint: '461f12353eefd14ec06f7b87' },
  { id: 'percent-07', fingerprint: '09bbb97a4b4548c93470855d' },
  { id: 'percent-08', fingerprint: '37cfea67d34848173ba0a8f4' },
  { id: 'percent-09', fingerprint: '515371384d3f77e243a77a67' },
  { id: 'percent-10', fingerprint: 'c226ee1389436637ea4005e9' },
  { id: 'linfunc-01', fingerprint: '928f382ed6ed28e01c65cd43' },
  { id: 'linfunc-02', fingerprint: '70492412143b367969831f2e' },
  { id: 'linfunc-03', fingerprint: '56a17e68dc551e812e22ce1e' },
  { id: 'linfunc-04', fingerprint: '6504e1259c0e19d428cff16b' },
  { id: 'linfunc-05', fingerprint: '68a92dcb73154488f1351e70' },
  { id: 'linfunc-06', fingerprint: '54bf28a2b8db8514b5fcad9e' },
  { id: 'linfunc-07', fingerprint: '6c586b484504756d0b21475f' },
  { id: 'linfunc-08', fingerprint: '580fee55ff620d8fd54eb929' },
  { id: 'linfunc-09', fingerprint: '78677cc0003e94f48d460714' },
  { id: 'linfunc-10', fingerprint: '7e92ed9a28d7cf496e2cf1ec' },
  { id: 'linfunc-11', fingerprint: '1fe834b7d25dd17f1a865620' },
  { id: 'linfunc-12', fingerprint: '46252f3f0c3a56f7b3117eb5' },
  { id: 'linfunc-13', fingerprint: 'c6fc20fa2c12ad07e2f5b83d' },
  { id: 'linfunc-14', fingerprint: '11f41d70d9c0f3f8e0cb5056' },
  { id: 'geo2d-01', fingerprint: 'fd436716a39f12edc2ff38ad' },
  { id: 'geo2d-02', fingerprint: '86f6b9a73cbf32e0775ce6bc' },
  { id: 'geo2d-03', fingerprint: 'f19a452b39fc418a0e104d7e' },
  { id: 'geo2d-04', fingerprint: '315a6ddee890250423b93e80' },
  { id: 'geo2d-05', fingerprint: 'f9c7b199f7b2ddc9b741c222' },
  { id: 'geo3d-01', fingerprint: '9ec8abd972ca9fe38c261468' },
  { id: 'geo3d-02', fingerprint: 'd678c45fa9b40e5b787503d9' },
  { id: 'geo3d-03', fingerprint: 'a0f83a2d08810d91ceeeee89' },
  { id: 'pyth-01', fingerprint: 'd0aa3d36bd91e44a7fa8b715' },
  { id: 'pyth-02', fingerprint: 'b37923b5a66dd63702b3abea' },
  { id: 'pyth-03', fingerprint: 'c9d4de433c15b54fbfe99c43' },
  { id: 'smart-01', fingerprint: '565e0b4a8f549c03c2c94da2' },
  { id: 'smart-02', fingerprint: '9814404599c9cb3662946cc0' },
  { id: 'smart-03', fingerprint: 'f70526499d5e120fd2c0bf1d' },
  { id: 'smart-04', fingerprint: '798d8a682c0ba93df15b2374' },
  { id: 'smart-05', fingerprint: '17912f27a7a3d622e40971cc' },
  { id: 'smart-06', fingerprint: 'e19396efa2f63bab4ff39732' },
  { id: 'smart-07', fingerprint: '1c702c29fb0e802d76560369' },
  { id: 'smart-08', fingerprint: '57d939e323c23b63601d62a6' },
  { id: 'smart-09', fingerprint: '92d5efef9f0c4e75a14b759d' },
  { id: 'smart-10', fingerprint: '40482d4d4a95d92060200cd0' },
  { id: 'smart-11', fingerprint: 'd8ecb9303c40c1c32bd76641' },
  { id: 'smart-12', fingerprint: '93289e72fd744cf543083ef7' },
  { id: 'smart-13', fingerprint: '58d50c88ba33f28f141b28d8' },
  { id: 'smart-14', fingerprint: 'e3da4c07ea0333294f999a0e' },
  { id: 'smart-15', fingerprint: 'bc1c9fb8354116738bdfa120' },
  { id: 'smart-16', fingerprint: 'b6f1186bf4a3e0f52f38a430' },
  { id: 'smart-17', fingerprint: '979bd427940acf192bae13d0' },
  { id: 'smart-18', fingerprint: '66a172984e1eba3193fde447' }
];

function encodePaperCode(slot) {
  if (!Number.isSafeInteger(slot) || slot < 0 || slot >= PAPER_MANIFEST_G4.length) throw new Error('Unbekannte Papiervorlage.');
  const header = 'B4' + PAPER_BUNDLE + CODE_ALPHABET[Math.floor(slot / 32)] + CODE_ALPHABET[slot % 32];
  return groupCode(header + codeChecksum(header));
}

function parsePaperCode(normalized) {
  if (normalized.length !== 12 || !/^B4[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10}$/.test(normalized)) throw new Error('Spielcode nicht erkannt. Bitte den Anfang und die Länge mit dem Deckblatt vergleichen. Vorlagencodes haben 12 Zeichen, freie Spielcodes sind länger.');
  const header = normalized.slice(0, 5);
  if (codeChecksum(header) !== normalized.slice(5)) throw new Error('Spielcode nicht erkannt. Bitte alle Zeichen mit dem Deckblatt vergleichen. Der bisherige Satz bleibt erhalten.');
  if (normalized[2] !== PAPER_BUNDLE || CODE_GENERATOR !== PAPER_GENERATOR || CODE_CATALOG !== PAPER_CATALOG) throw new Error('Diese Spielcode-Version passt nicht zu dieser App. Bitte die passende App-Version verwenden. Der bisherige Satz bleibt erhalten.');
  const slot = CODE_ALPHABET.indexOf(normalized[3]) * 32 + CODE_ALPHABET.indexOf(normalized[4]);
  const record = PAPER_MANIFEST_G4[slot];
  const preset = record && EZ_PRESETS.find(item => item.id === record.id);
  if (!preset) throw new Error('Diese Papiervorlage ist nicht verfügbar. Es wurde keine Ersatzvorlage geladen.');
  const prepared = createCardSet(preset);
  if (prepared.fingerprint !== record.fingerprint) throw new Error('Die Karten dieser Vorlage haben sich geändert. Bitte die passende App-Version verwenden. Der bisherige Satz bleibt erhalten.');
  return { ...prepared, code: encodePaperCode(slot), displayCode: encodePaperCode(slot), paperCode: encodePaperCode(slot), codeKind: 'preset' };
}

// Frozen G4 wire format. A changed preset retains its original seed even
// after switching topics. Encode the literal seed, never a live catalog index.
const SEED_FAMILIES = ['MUL', 'FRAC', 'PRIME', 'TERM', 'EQ', 'VERTEX', 'POWROOT', 'PERCENT', 'LINFUNC', 'GEO2D', 'GEO3D', 'PYTH', 'SCHLAU'];

export function isFreePaperCode(text) {
  return /^B4[FVX]/.test(text);
}

// Only automatically generated seeds and preset seeds have a short, unambiguous
// spelling. Never fold case or truncate an arbitrary user-supplied seed.
export function paperStartCode(set) {
  if (GAME_MODES[set.mode].hidden) return '';
  const code = set.paperCode.replaceAll('-', '');
  if (code.startsWith('B4F')) return groupCode(set.cardSeed);
  if (code.startsWith('B4V')) return code.slice(-6, -2);
  return '';
}

// A seed by itself has no integrity check. This result is a preview only.
// The teacher must compare the printed card identifier before accepting it.
export function previewPaperSettings(mode, settings, input) {
  if (typeof input !== 'string' || input.length > 64 || !/^[a-zA-Z2-9\s-]+$/.test(input)) {
    throw new Error('Bitte nur die Buchstaben und Ziffern aus dem Feld „Startcode“ auf dem Deckblatt eingeben.');
  }
  const text = input.replace(/[\s-]/g, '').toUpperCase();
  if (!/^(?:[2-9A-HJ-NP-Z]{4}){1,2}$/.test(text)) {
    throw new Error('Bitte die 4 oder 8 Zeichen aus dem Feld „Startcode“ auf dem Deckblatt eingeben.');
  }
  const params = projectParams(mode, settings);
  if (Object.entries(params).some(([key, value]) => settings[key] !== value)) {
    throw new Error('Bitte alle Einstellungen mit dem Deckblatt vergleichen und die Wertebereiche beachten.');
  }
  const cardSeed = text.length === 8 ? text : presetSeedFromCode(text.slice(0, 2));
  const set = createCardSet({ mode, params, cardSeed });
  if (paperStartCode(set).replaceAll('-', '') !== text) {
    throw new Error('Einstellungen und Startcode passen nicht zusammen. Bitte mit dem Deckblatt vergleichen.');
  }
  return set;
}

function presetSeedFromCode(pair) {
  const family = SEED_FAMILIES[CODE_ALPHABET.indexOf(pair[0])];
  if (!family) throw new Error('Startcode nicht erkannt. Bitte die Zeichen auf dem Deckblatt prüfen.');
  return `EZ-${family}-${String(CODE_ALPHABET.indexOf(pair[1])).padStart(2, '0')}`;
}

// One check symbol over the entire string including the card check below.
// Multiplication by x in GF(32) detects single errors and adjacent swaps.
function checkSymbol(body) {
  let check = 0;
  for (const ch of body) {
    check ^= CODE_ALPHABET.indexOf(ch);
    check = (check << 1) ^ (check & 16 ? 0x25 : 0);
  }
  return CODE_ALPHABET[check];
}

function freePaperCode(mode, payload, seed, encodedSeed, fingerprint) {
  const content = MODE_CODE[mode] + payload;
  const match = /^EZ-([A-Z0-9]+)-(\d\d)$/.exec(seed);
  const family = match ? SEED_FAMILIES.indexOf(match[1]) : -1;
  let body;
  if (/^[2-9A-HJ-NP-Z]{8}$/.test(seed)) {
    body = 'B4F' + content + seed;
  } else if (family >= 0 && Number(match[2]) < 32) {
    body = 'B4V' + content + CODE_ALPHABET[family] + CODE_ALPHABET[Number(match[2])];
  } else {
    // Both the UTF-8 seed and smartArithmetic's G4 payload vary in length.
    body = 'B4X' + content + encodedSeed + CODE_ALPHABET[payload.length];
  }
  const checked = body + codeChecksum(body + '.' + fingerprint).slice(0, 3);
  return groupCode(checked + checkSymbol(checked));
}

function parseFreePaperCode(text) {
  const invalid = new Error('Spielcode nicht erkannt. Bitte die Gruppen mit dem Deckblatt vergleichen. Der bisherige Satz bleibt erhalten.');
  if (CODE_GENERATOR !== 'G4') throw new Error('Für diesen Spielcode wird die Bingo-Version mit Generator G4 benötigt.');
  if (text.length < 13 || text.length > 224 || !/^[2-9A-HJ-NP-Z]+$/.test(text) || checkSymbol(text.slice(0, -1)) !== text.at(-1)) throw invalid;
  const mode = CODE_MODE[text[3]];
  if (!mode) throw invalid;
  const body = text.slice(4, -4);
  let payload, cardSeed;
  if (text[2] === 'F') {
    payload = body.slice(0, -8);
    cardSeed = body.slice(-8);
  } else if (text[2] === 'V') {
    payload = body.slice(0, -2);
    cardSeed = presetSeedFromCode(body.slice(-2));
  } else {
    const length = CODE_ALPHABET.indexOf(body.at(-1));
    payload = body.slice(0, length);
    cardSeed = decodeCardSeed(body.slice(length, -1));
  }
  const params = unpackCodeParams(mode, payload);
  const set = createCardSet({ mode, params, cardSeed });
  if (set.paperCode !== groupCode(text)) throw new Error('Die erzeugten Karten passen nicht zum Spielcode. Bitte Deckblatt und App-Version prüfen. Der bisherige Satz bleibt erhalten.');
  return set;
}

export function createCardSet({ mode, params, cardSeed }, generated) {
  const seedBytes = validateCardSeed(cardSeed);
  const stableParams = canonicalParamsForMode(mode, params);
  const cards = generated || generateCards({ mode, params: stableParams, cardSeed });
  const fingerprint = cardSetFingerprint({ mode, params: stableParams, cards });
  const fingerprintCode = encodeCodeBytes(hexCodeBytes(fingerprint));
  const payload = packCodeParams(mode, stableParams);
  const encodedSeed = encodeCodeBytes(seedBytes);
  const longCode = finishSetCode(['MB3', CODE_GENERATOR, 'F', MODE_CODE[mode], payload, encodedSeed, fingerprintCode]);
  const preset = findMatchingPreset(mode, stableParams, cardSeed);
  const slot = preset ? PAPER_MANIFEST_G4.findIndex(record => record.id === preset.id && record.fingerprint === fingerprint) : -1;
  const presetCode = slot >= 0 && CODE_GENERATOR === PAPER_GENERATOR && CODE_CATALOG === PAPER_CATALOG ? encodePaperCode(slot) : '';
  const paperCode = preset || CODE_GENERATOR !== 'G4' ? presetCode : freePaperCode(mode, payload, cardSeed, encodedSeed, fingerprint);
  const code = paperCode || longCode;
  return { mode, params: stableParams, cardSeed, cards, code, displayCode: code, paperCode, comparisonCode: groupCode(fingerprintCode.slice(0, 8)), longCode, fingerprint, setId: `${CODE_GENERATOR}-${groupCode(fingerprintCode)}`, generatorVersion: CODE_GENERATOR, codeKind: presetCode ? 'preset' : 'free', recommendedRules: { rules: { ...CODE_DEFAULT_RULES.rules }, threshold: CODE_DEFAULT_RULES.threshold } };
}

export function parseGameCode(code) {
  if (typeof code !== 'string' || code.length > 4096 || !/^[a-zA-Z0-9.\s-]+$/.test(code)) throw new Error('Bitte den Spielcode vom Deckblatt eingeben. Andere Zeichen werden nicht automatisch ersetzt.');
  const normalized = code.replace(/[\s-]/g, '').toUpperCase();
  if (/^(?:[2-9A-HJ-NP-Z]{4}){1,2}$/.test(normalized)) throw new Error('Für einen Startcode wähle „Einstellungen und Startcode“. Der Kartenabgleich dient nur zum Vergleichen. Hier bitte den Spielcode vom Deckblatt eingeben.');
  if (isFreePaperCode(normalized)) return parseFreePaperCode(normalized);
  if (normalized.startsWith('B4')) return parsePaperCode(normalized);
  if (normalized.length > 1024) throw new Error('Der Satzcode ist zu lang.');
  const parts = normalized.split('.');
  if (parts[0] !== 'MB3') throw new Error('Spielcode nicht erkannt. Bitte den Anfang mit dem Deckblatt vergleichen. Unterstützt werden B4 und MB3.');
  if (parts[1] !== CODE_GENERATOR) throw new Error(`Dieser Satz benötigt die Generatorversion ${parts[1] || '(fehlt)'}. Unterstützt wird ${CODE_GENERATOR}; der bisherige Satz bleibt erhalten.`);
  const isFree = parts[2] === 'F';
  if (!isFree && parts[2] !== CODE_CATALOG) throw new Error('Unbekannte Vorlagenversion. Dieser Satz ist mit der App nicht kompatibel.');
  if (parts.length !== (isFree ? 8 : 6) || parts.some(part => !part)) throw new Error('Der Satzcode ist unvollständig oder enthält zusätzliche Abschnitte.');
  const checksum = parts[parts.length - 1];
  if (checksum !== codeChecksum(parts.slice(0, -1).join('.'))) throw new Error('Die Prüfsumme stimmt nicht. Bitte den Satzcode mit dem Original vergleichen oder erneut kopieren. Es wurde kein anderer Satz geladen.');
  const fingerprintText = parts[parts.length - 2];
  const fingerprintBytes = decodeCodeBytes(fingerprintText);
  if (fingerprintBytes.length !== 12) throw new Error('Die Satzkennung im Code ist unvollständig.');
  let config;
  if (isFree) {
    const mode = CODE_MODE[parts[3]];
    const params = unpackCodeParams(mode, parts[4]);
    config = { mode, params, cardSeed: decodeCardSeed(parts[5]) };
  } else {
    const preset = EZ_PRESETS.find(item => item.id.replace(/-/g, '').toUpperCase() === parts[3]);
    if (!preset) throw new Error('Diese Vorlage existiert nicht. Es wurde keine Ersatzvorlage geladen.');
    config = { mode: preset.mode, params: preset.params, cardSeed: preset.cardSeed };
  }
  const prepared = createCardSet(config);
  if (encodeCodeBytes(hexCodeBytes(prepared.fingerprint)) !== fingerprintText) throw new Error('Satzkennung stimmt nicht mit den erzeugten Karten überein. Generator oder Vorlage haben sich geändert, oder der Code ist beschädigt. Bitte die passende App-Version verwenden; die laufende Runde bleibt erhalten.');
  return { ...prepared, code: formatSetCode(parts), displayCode: formatSetCode(parts), codeKind: isFree ? 'free' : 'preset' };
}

function validateSetFileSettings(data, cardSet) {
  const ruleKeys = ['rows', 'cols', 'diags', 'corners', 'fullHouse'];
  if (!data.rules || typeof data.rules !== 'object' || Array.isArray(data.rules) || Object.keys(data.rules).length !== ruleKeys.length || ruleKeys.some(key => typeof data.rules[key] !== 'boolean')) throw new Error('Die Satzdatei enthält ungültige Spielregeln.');
  if (!Number.isSafeInteger(data.threshold)) throw new Error('Die Satzdatei enthält eine ungültige Siegschwelle.');
  const ruleError = getRulesError(data.rules, cardSet.params.grid, data.threshold);
  if (ruleError) throw new Error(ruleError);
  const ids = data.activeCardIds;
  if (!Array.isArray(ids) || !ids.length || ids.length > cardSet.cards.length || new Set(ids).size !== ids.length || ids.some(id => !Number.isSafeInteger(id) || !cardSet.cards.some(card => card.id === id))) throw new Error('Die Satzdatei enthält eine ungültige Kartenauswahl.');
}

export function serializeSetFile({ cardSet, rules, threshold, activeCardIds }) {
  if (!cardSet) throw new Error('Zuerst einen Kartensatz laden.');
  const data = { format: 'MATHE-BINGO-SATZ', version: 1, code: cardSet.longCode, rules, threshold, activeCardIds: Array.from(activeCardIds) };
  validateSetFileSettings(data, cardSet);
  return JSON.stringify(data, null, 2);
}

export function parseSetFile(text) {
  if (typeof text !== 'string' || text.length > 32768) throw new Error('Die Satzdatei ist zu groß oder nicht lesbar.');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Dies ist keine gültige Bingo-Satzdatei. Bitte die .bingo.json-Datei wählen, kein PDF.'); }
  const keys = ['format', 'version', 'code', 'rules', 'threshold', 'activeCardIds'];
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length !== keys.length || keys.some(key => !Object.prototype.hasOwnProperty.call(data, key)) || data.format !== 'MATHE-BINGO-SATZ' || data.version !== 1 || typeof data.code !== 'string') throw new Error('Unbekanntes Satzdateiformat oder unbekannte Version. Der bisherige Satz bleibt erhalten.');
  const prepared = parseGameCode(data.code);
  validateSetFileSettings(data, prepared);
  return { ...prepared, recommendedRules: { rules: { ...data.rules }, threshold: data.threshold }, importedActiveCardIds: [...data.activeCardIds] };
}
