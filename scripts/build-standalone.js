import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const moduleTag = '<script type="module" src="./main.js"></script>'
const jeopardyDirectory = '../spiele/mathe-jeopardy/'
const quizduellDirectory = '../spiele/quizduell-olymp/'

// Der Lizenzhinweis reist mit dem 3D-Code, auch innerhalb einer einzelnen HTML-Datei.
export async function threeLicenseBanner(chunk) {
  const notices = []
  for (const name of ['three', 'cannon-es']) {
    if (!chunk.moduleIds.some(id => id.replaceAll('\\', '/').includes('/node_modules/' + name + '/'))) continue
    const text = (await readFile(new URL('../node_modules/' + name + '/LICENSE', import.meta.url), 'utf8')).trim()
    notices.push(text.startsWith('/*') ? text : '/*!\n' + text + '\n*/')
  }
  return notices.join('\n')
}

async function renderSingleFile(directory, bundleName, entryFile = 'main.js') {
  const entry = new URL(directory, import.meta.url)
  const templatePath = fileURLToPath(new URL('index.html', entry))
  const template = await readFile(templatePath, 'utf8')
  const parts = template.split(moduleTag)
  if (parts.length !== 2 || !parts[0].includes('</head>')) {
    throw new Error('Das Spiel-HTML braucht genau einen Moduleinstieg nach dem Kopfbereich.')
  }
  const markup = parts.join('')
  if (/<[^>]*\s(?:src|srcset|href|poster)\s*=|<(?:script|style|link|base|object|embed|iframe)\b/i.test(markup)) {
    throw new Error('Das Spiel-HTML enthält zusätzliche Ressourcenverweise.')
  }

  const result = await build({
    root,
    configFile: false,
    envDir: false,
    publicDir: false,
    build: {
      write: false,
      modulePreload: false,
      cssCodeSplit: false,
      rolldownOptions: { output: { postBanner: threeLicenseBanner } },
      lib: {
        entry: fileURLToPath(new URL(entryFile, entry)),
        name: bundleName,
        formats: ['iife'],
      },
    },
  })

  const builds = Array.isArray(result) ? result : [result]
  const output = builds[0].output ?? []
  const script = output.find((item) => item.type === 'chunk' && item.isEntry)
  const stylesheet = output.find((item) => item.type === 'asset' && item.fileName.endsWith('.css'))
  if (builds.length !== 1 || output.length !== 2 || !script || !stylesheet ||
      script.imports.length || script.dynamicImports.length || /\bimport\s*\(/.test(script.code)) {
    throw new Error('Der Export erwartet ein klassisches Skript ohne Laufzeitimports und genau ein Stylesheet.')
  }

  const css = Buffer.from(stylesheet.source).toString('utf8')
  const hasLinkedCss = /@import\b/i.test(css) ||
    [...css.matchAll(/\burl\(\s*['"]?([^)]*)\)/gi)].some((match) => !/^(?:data:|#)/i.test(match[1]))
  if (/<\/script/i.test(script.code) || /<\/style/i.test(css) || hasLinkedCss) {
    throw new Error('Skript oder Stylesheet lässt sich nicht sicher direkt einbetten.')
  }

  const html = parts[0].replace('</head>', () => '  <style>\n' + css + '\n  </style>\n</head>') +
    '<script data-studio-standalone>\n' + script.code + '\n</script>' + parts[1]
  return { html, files: [templatePath, ...script.moduleIds.filter(isAbsolute)] }
}

async function writeSingleFile(output, html) {
  const outputFile = resolve(root, output)
  await mkdir(dirname(outputFile), { recursive: true })
  const temporary = outputFile + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, html, { encoding: 'utf8', flag: 'wx' })
    await rename(temporary, outputFile)
  } finally {
    await rm(temporary, { force: true })
  }
  return outputFile
}

export function quizCreatorTemplates() {
  const templates = new Map([
    ['virtual:jeopardy-html', { directory: jeopardyDirectory, bundleName: 'MatheJeopardy' }],
    ['virtual:quizduell-html', { directory: quizduellDirectory, bundleName: 'QuizduellOlymp' }],
  ])
  return {
    name: 'quiz-creator-templates',
    resolveId(source) {
      if (templates.has(source)) return '\0' + source
    },
    async load(source) {
      if (!source.startsWith('\0')) return
      const template = templates.get(source.slice(1))
      if (!template) return
      const { html, files } = await renderSingleFile(template.directory, template.bundleName)
      for (const file of files) this.addWatchFile(file)
      return 'export default ' + JSON.stringify(html)
    },
  }
}

// Der Menüstart und der Gesamtexport verwenden dieselben festen Ziele.
// Ein übergebener Pfad wählt nur einen Eintrag aus und wird nie zum Schreibziel.
const builders = new Map()

function standalone(directory, filename, bundleName, entryFile) {
  const output = 'dist/standalone/' + filename
  const create = async () => {
    const { html } = await renderSingleFile(directory, bundleName, entryFile)
    return writeSingleFile(output, html)
  }
  builders.set(output, create)
  return create
}

export const buildStandalone = standalone('../piloten/stadt-land-mathe/', 'stadt-land-mathe-pilot.html', 'StadtLandMathePilot')
export const buildStadtStandalone = standalone('../spiele/stadt-land-mathe/', 'stadt-land-mathe.html', 'StadtLandMathe')
export const buildBingoStandalone = standalone('../spiele/mathematik-bingo/', 'mathematik-bingo.html', 'MathematikBingo')
export const buildJeopardyStandalone = standalone(jeopardyDirectory, 'mathe-jeopardy.html', 'MatheJeopardy')
export const buildKernlehrplanStandalone = standalone(jeopardyDirectory, 'kernlehrplan/index.html', 'Kernlehrplan', 'kernlehrplan.js')
export const buildQuizduellStandalone = standalone(quizduellDirectory, 'quizduell-olymp.html', 'QuizduellOlymp')
export const buildWerBinIchStandalone = standalone('../spiele/wer-bin-ich/', 'wer-bin-ich.html', 'WerBinIch')
export const buildSecretStudentStandalone = standalone('../werkzeuge/secret-student/', 'secret-student.html', 'SecretStudent')
export const buildBruchatelierStandalone = standalone('../spiele/bruchatelier/', 'bruchatelier.html', 'Bruchatelier')
export const buildAlleSitzenStandalone = standalone('../spiele/alle-sitzen/', 'alle-sitzen.html', 'AlleSitzen')
export const buildPawsStandalone = standalone('../spiele/paws-patches/', 'paws-patches.html', 'PawsPatches')
export const buildWinkelGolfStandalone = standalone('../spiele/winkel-golf/', 'winkel-golf.html', 'WinkelGolf')
export const buildMachsFairStandalone = standalone('../werkzeuge/machs-fair/', 'machs-fair.html', 'MachsFair')
export const buildWuerfeltischStandalone = standalone('../werkzeuge/wuerfeltisch/', 'wuerfeltisch.html', 'Wuerfeltisch')
export const buildBlackboxStandalone = standalone('../werkzeuge/blackbox/', 'blackbox.html', 'MatheBlackbox')
export const buildFlaechenbaumeisterStandalone = standalone('../werkzeuge/flaechenbaumeister/', 'flaechenbaumeister.html', 'Flaechenbaumeister')
export const buildGluecksradStandalone = standalone('../werkzeuge/gluecksrad/', 'gluecksrad.html', 'Gluecksrad')
export const buildWinkelStandalone = standalone('../werkzeuge/winkel/', 'winkel.html', 'Winkel')
export const buildKreisdiagrammeStandalone = standalone('../werkzeuge/kreisdiagramme/', 'kreisdiagramme.html', 'Kreisdiagramme')

const holidayOutput = 'output/Jeopardy-Ferienmodus-Klasse-9-v2.html'
async function buildHolidayStandalone() {
  const { insertPreset, readPresetInput } = await import('../spiele/mathe-jeopardy/erstellen/preset.js')
  const source = new URL(jeopardyDirectory + 'presets/ferienmodus-klasse-9-v2.json', import.meta.url)
  const preset = readPresetInput(await readFile(source, 'utf8'))
  const { html } = await renderSingleFile(jeopardyDirectory, 'MatheJeopardy')
  return writeSingleFile(holidayOutput, insertPreset(html, preset))
}
builders.set(holidayOutput, buildHolidayStandalone)

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const target = process.argv[2]?.replaceAll('\\', '/')
  if (process.argv.length > 3 || (target !== undefined && !builders.has(target))) {
    throw new Error('Unbekannter Einzelstart. Prüfe den Dateinamen im Testmenü.')
  }
  for (const [file, create] of builders) {
    if (target && file !== target) continue
    if (!target && create === buildStandalone && !existsSync(resolve(root, 'piloten/stadt-land-mathe/index.html'))) continue
    console.log('Einzeldatei erstellt unter ' + await create())
  }
}
