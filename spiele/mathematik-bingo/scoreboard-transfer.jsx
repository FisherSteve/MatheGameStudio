/** @jsxRuntime classic */
import React from './vendor/react.js';
import { parseScoreboardImport } from './storage.js';

export function ScoreboardTransfer({ entries, onImport, onDownload }) {
  const [text, setText] = React.useState('');
  const [pending, setPending] = React.useState(null);
  const [message, setMessage] = React.useState('');
  const latestFile = React.useRef(0);

  function preview(data) {
    setPending(null);
    try {
      setPending(parseScoreboardImport(data));
      setMessage('');
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function selectFile(event) {
    const input = event.currentTarget;
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const request = ++latestFile.current;
    setPending(null);
    setText('');
    try {
      if (file.size > 24 * 1024 * 1024) throw new Error('Die Wertungsdatei ist zu groß.');
      const data = await file.text();
      if (request === latestFile.current) preview(data);
    } catch (error) {
      if (request === latestFile.current) setMessage(error.message || 'Die Wertungsdatei ließ sich nicht öffnen.');
    }
  }

  return <details className="s6-disclosure mt-4">
    <summary>Wertung übertragen</summary>
    <div className="p-4 space-y-3">
      <p>Verwende neutrale Kürzel. Die Wertung enthält Punkte und vergebene Kartentreffer. Sie wird lokal übertragen.</p>
      <button type="button" className="s6-secondary" disabled={!entries.length} onClick={() => {
        try { onDownload(JSON.stringify(entries, null, 2), 'mathe-bingo.wertung.json'); }
        catch { setMessage('Die Wertung konnte nicht gespeichert werden.'); }
      }}>Wertung als JSON speichern</button>
      <label className="block">Wertungsdatei laden
        <input type="file" accept=".json,application/json" className="block max-w-full" onChange={selectFile} />
      </label>
      <label className="block">Oder JSON-Wertung einfügen
        <textarea className="block w-full rounded-lg border p-2" rows="3" value={text} onChange={event => {
          latestFile.current++;
          setText(event.target.value);
          setPending(null);
          setMessage('');
        }} />
      </label>
      <button type="button" className="s6-secondary" disabled={!text.trim()} onClick={() => preview(text)}>Wertung prüfen</button>
      {pending && <div className="space-y-2">
        <p role="status">Einträge in der vorbereiteten Wertung: {pending.length}. {entries.length > 0 && 'Bei Übernahme wird die aktuelle Wertung ersetzt.'}</p>
        <button type="button" className="s6-secondary" onClick={() => {
          onImport(pending);
          setPending(null);
          setText('');
          setMessage('Wertung übernommen.');
        }}>Diese Wertung übernehmen</button>
        <button type="button" className="s6-secondary" onClick={() => setPending(null)}>Import abbrechen</button>
      </div>}
      <p role="status">{message}</p>
    </div>
  </details>;
}
