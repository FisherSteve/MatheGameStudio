// Nur das Windows-Startprogramm ergänzt dieses Merkmal in der ausgelieferten
// Seite. Statische Vorschau und Einzeldateien öffnen keinerlei Verbindung.
function connect(meta) {
  const endpoint = new URL(meta.content, location.origin);
  if (endpoint.origin !== location.origin || location.hostname !== '127.0.0.1') return null;
  let channel;
  try { channel = new BroadcastChannel('mgs-' + meta.content); } catch { /* Fokuswechsel genügt als Rückfall. */ }
  const changes = ['choose', 'default', 'select', 'forget', 'save', 'create', 'createList', 'award'];
  async function send(action, args = {}) {
    let result;
    try {
      const response = await fetch(endpoint, {
        method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error',
        headers: { 'Content-Type': 'application/json', 'X-Studio-Page': meta.dataset.key },
        body: JSON.stringify({ action, ...args }),
      });
      if (response.status !== 200) throw new Error();
      result = await response.json();
    } catch {
      throw new Error('Das Windows-Studio ist nicht erreichbar. Prüfe, ob das Startfenster noch geöffnet ist.');
    }
    if (result.error) throw new Error(result.error);
    const turnChanged = action === 'turn' && result.value?.token !== args.token &&
      ['draw', 'auto', 'pass', 'play', 'new', 'attendance', 'assign'].includes(args.command);
    if ((changes.includes(action) || turnChanged) && !result.value?.cancelled) {
      // Andere Tabs lesen ihren jeweils erlaubten Ausschnitt selbst neu ein.
      try { channel?.postMessage(turnChanged ? 'turn' : 'changed'); } catch { /* Rückfall bei Fokuswechsel */ }
    }
    return result.value;
  }
  function subscribe(callback, includeTurns = false) {
    const notify = event => { if (includeTurns || event.data !== 'turn') callback(); };
    const visible = () => { if (!document.hidden) callback(); };
    const restored = event => { if (event.persisted) visible(); };
    channel?.addEventListener('message', notify);
    window.addEventListener('pageshow', restored);
    window.addEventListener('focus', visible);
    document.addEventListener('visibilitychange', visible);
    return () => {
      channel?.removeEventListener('message', notify);
      window.removeEventListener('pageshow', restored);
      window.removeEventListener('focus', visible);
      document.removeEventListener('visibilitychange', visible);
    };
  }
  return Object.freeze({
    status: () => send('status'),
    list: () => send('list'),
    choose: () => send('choose'),
    useDefault: () => send('default'),
    forget: () => send('forget'),
    remember: remember => send('remember', { remember }),
    select: (id, remember) => send('select', { id, remember }),
    active: () => send('active'),
    createList: ({ title, names }, remember, context) => send('createList', { title, names, remember, context }),
    create: data => send('create', { data }),
    save: ({ id, revision }, data) => send('save', { id, revision, data }),
    award: ({ id, revision }, round) => send('award', { id, revision, round }),
    turn: (command, token, { attending, team, groups } = {}) => send('turn', { command, token, attending, team, groups }),
    subscribe,
  });
}
const marker = typeof document !== 'undefined' && document.querySelector('meta[name="mgs-folder"]');
export const classFolder = marker ? connect(marker) : null;
