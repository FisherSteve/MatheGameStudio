import klasse5 from './presets/mathematik-klasse-5.json' with { type: 'json' };
import klasse8 from './presets/mathematik-klasse-8-nrw.json' with { type: 'json' };
import faechermix from './presets/faechermix-klasse-6.json' with { type: 'json' };
import klasse10 from './presets/klasse-10-start-meme-wissen.json' with { type: 'json' };
import memeMix from './presets/meme-mix-ab-14.json' with { type: 'json' };
import allgemeinwissen from './presets/allgemeinwissen-erwachsene.json' with { type: 'json' };
import elektronik from './presets/elektronikerausbildung-abschluss-wiederholung.json' with { type: 'json' };
import kernlehrplan from './presets/kernlehrplan-mathematik-rs-nrw.json' with { type: 'json' };
import ferienmodusV2 from './presets/ferienmodus-klasse-9-v2.json' with { type: 'json' };

// Bestehende Studio-Links bleiben gültig. Die V2-Importkennung bleibt für private Kopien frei.
const ferienmodus = { ...ferienmodusV2, id: 'ferienmodus-klasse-9' };

export const jeopardyPresets = [klasse5, klasse8, faechermix, klasse10, memeMix, allgemeinwissen, elektronik, kernlehrplan, ferienmodus];
