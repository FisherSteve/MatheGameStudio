import { serializeClass } from '../core/class-file.js';

const downloads = new Set();

export function downloadClass(data) {
  const blob = new Blob([serializeClass(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  downloads.add(url);
  const link = document.createElement('a');
  link.href = url;
  const title = data.title.replace(/[<>:"/\\|?*\p{Cc}]/gu, '-').replace(/[. ]+$/u, '');
  link.download = (title || 'Klasse') + '.secret-student.json';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    downloads.delete(url);
  }, 30_000);
  return link.download;
}

window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  for (const url of downloads) URL.revokeObjectURL(url);
  downloads.clear();
});
