import '../../src/ui/wall-clock.js';
import './style.css';
import '../../src/ui/touch-input.js';
import { mountJeopardy } from './app.js';
import kernlehrplan from './presets/kernlehrplan-mathematik-rs-nrw.json' with { type: 'json' };

// Verhindert auch beim statischen Hosting die automatische Suche nach /favicon.ico.
const icon = document.createElement('link');
icon.rel = 'icon';
icon.href = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#19263c"/><path d="M7 10h8m-4-4v8m7-4h8M8 19l6 6m0-6-6 6m10-5h8m-8 4h8" stroke="#84e3d6" stroke-width="2.5"/></svg>');
document.head.append(icon);
mountJeopardy(kernlehrplan);
