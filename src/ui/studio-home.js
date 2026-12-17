import './studio-home.css';

// Statische Kopfzeilen und die wechselnden Ansichten von Bingo teilen sich
// denselben Link. Der relative Pfad erhält den Pages- oder Windows-Unterpfad.
export function setupStudioHome(link) {
  if (!link) return;
  if (location.protocol === 'file:' || document.querySelector('script[data-studio-standalone]')) {
    link.hidden = true;
    link.removeAttribute('href');
    return;
  }
  if (!link.hasAttribute('href')) link.setAttribute('href', '../../index.html');
  link.setAttribute('aria-label', 'Zur Studio-Übersicht');
  link.title = 'Zur Studio-Übersicht';
  link.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 11l9-8 9 8m-16-1v10h5v-6h4v6h5V10"/>
  </svg><span>Studio</span>`;
  link.hidden = false;
}

for (const link of document.querySelectorAll('a[data-studio-home]')) setupStudioHome(link);
