import './appearance.css';

// Nur die Farbwahl wird weitergereicht. Die Spiele benötigen dafür weder
// Browserspeicher noch Zugriff auf eine Klassendatei.
const requested = new URLSearchParams(location.search).get('theme');
const device = matchMedia('(prefers-color-scheme: dark)');

function applyAppearance() {
  const light = requested === 'light' || (requested === 'system' && !device.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
}

applyAppearance();
if (requested === 'system') device.addEventListener('change', applyAppearance);

export function withAppearance(href) {
  if (requested !== 'light' && requested !== 'system') return href;
  const url = new URL(href, location.href);
  url.searchParams.set('theme', requested);
  return url.href;
}
