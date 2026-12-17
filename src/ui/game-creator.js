export const MAX_INPUT_SIZE = 1_000_000
const escapedCharacters = { '<': '\\u003c', '\u2028': '\\u2028', '\u2029': '\\u2029' }

export function readPresetText(text) {
  const raw = text.trim()
  if (raw.length > MAX_INPUT_SIZE) {
    throw new Error('Der Aufgabensatz ist zu groß (maximal 1 MB).')
  }
  if (!raw) throw new Error('Füge einen JSON-Aufgabensatz ein oder wähle eine JSON-Datei.')
  const json = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    return JSON.parse(json)
  } catch (error) {
    throw new Error('Der Aufgabensatz muss gültiges JSON sein.\n' + error.message)
  }
}

export function insertGamePreset(template, marker, data) {
  const markerStart = template.indexOf(marker)
  if (markerStart < 0 || markerStart !== template.lastIndexOf(marker)) {
    throw new Error('Die lokale Spielvorlage ist unvollständig.')
  }
  const json = JSON.stringify(data).replace(/[<\u2028\u2029]/g, character => escapedCharacters[character])
  const script = '<script id="game-data" type="application/json">' + json + '</script>'
  return template.slice(0, markerStart) + script + template.slice(markerStart + marker.length)
}

export function mountGameCreator({ readPreset, makeHtml, summarize }) {
  const form = document.querySelector('#creator')
  const json = form.querySelector('#json')
  const fileInput = form.querySelector('#file')
  const download = form.querySelector('#download')
  const result = form.querySelector('#result')
  let revision = 0
  let downloadUrl = null

  function clearDownload() {
    revision += 1
    if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    downloadUrl = null
    download.hidden = true
    download.removeAttribute('href')
    download.removeAttribute('download')
    result.hidden = true
  }

  function message(text, isError = false) {
    result.hidden = false
    result.classList.toggle('error', isError)
    result.textContent = text
  }

  json.addEventListener('input', clearDownload)

  fileInput.addEventListener('change', async () => {
    clearDownload()
    const file = fileInput.files[0]
    fileInput.value = ''
    if (!file) return
    if (file.size > MAX_INPUT_SIZE) {
      message('Die Datei ist zu groß. Bitte nur den JSON-Aufgabensatz auswählen (maximal 1 MB).', true)
      return
    }
    const inputRevision = revision
    try {
      const text = await file.text()
      if (inputRevision !== revision) return
      json.value = text
      message('Datei geladen. Jetzt „Prüfen und Spiel erstellen“ drücken.')
    } catch {
      if (inputRevision === revision) message('Die Datei konnte nicht gelesen werden.', true)
    }
  })

  form.addEventListener('submit', event => {
    event.preventDefault()
    clearDownload()
    let data
    try {
      data = readPreset(json.value)
    } catch (error) {
      message('Noch kein Spiel erstellt. Prüfe den vollständigen Aufgabensatz.\n\n' + error.message, true)
      return
    }

    try {
      const blob = new Blob([makeHtml(data)], { type: 'text/html;charset=utf-8' })
      downloadUrl = URL.createObjectURL(blob)
      download.href = downloadUrl
      download.download = data.id + '.html'
      download.hidden = false
      message(`Fertig: ${data.title}\n${summarize(data)}\nJetzt „Spiel herunterladen“ drücken.`)
      download.focus()
    } catch {
      message('Das Spiel konnte nicht erstellt werden. Die lokale Spielvorlage ist nicht verfügbar.', true)
    }
  })

  window.addEventListener('pagehide', clearDownload)
}
