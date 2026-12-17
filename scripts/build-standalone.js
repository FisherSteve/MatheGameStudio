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
    '<script>\n' + script.code + '\n</script>' + parts[1]
  return { html, files: [templatePath, ...script.moduleIds.filter(isAbsolute)] }
}

async function buildSingleFile(directory, filename, bundleName, entryFile) {
  const { html } = await renderSingleFile(directory, bundleName, entryFile)
  const outputFile = fileURLToPath(new URL('../dist/standalone/' + filename, import.meta.url))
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

export function buildStandalone() {
  return buildSingleFile('../piloten/stadt-land-mathe/', 'stadt-land-mathe-pilot.html', 'StadtLandMathePilot')
}

export function buildStadtStandalone() {
  return buildSingleFile('../spiele/stadt-land-mathe/', 'stadt-land-mathe.html', 'StadtLandMathe')
}

export function buildBingoStandalone() {
  return buildSingleFile('../spiele/mathematik-bingo/', 'mathematik-bingo.html', 'MathematikBingo')
}

export function buildJeopardyStandalone() {
  return buildSingleFile(jeopardyDirectory, 'mathe-jeopardy.html', 'MatheJeopardy')
}

export function buildKernlehrplanStandalone() {
  return buildSingleFile(jeopardyDirectory, 'kernlehrplan/index.html', 'Kernlehrplan', 'kernlehrplan.js')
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

export function buildQuizduellStandalone() {
  return buildSingleFile(quizduellDirectory, 'quizduell-olymp.html', 'QuizduellOlymp')
}

export function buildWerBinIchStandalone() {
  return buildSingleFile('../spiele/wer-bin-ich/', 'wer-bin-ich.html', 'WerBinIch')
}

export function buildSecretStudentStandalone() {
  return buildSingleFile('../werkzeuge/secret-student/', 'secret-student.html', 'SecretStudent')
}

export function buildBruchatelierStandalone() {
  return buildSingleFile('../spiele/bruchatelier/', 'bruchatelier.html', 'Bruchatelier')
}

export function buildAlleSitzenStandalone() {
  return buildSingleFile('../spiele/alle-sitzen/', 'alle-sitzen.html', 'AlleSitzen')
}

export function buildGluecksradStandalone() {
  return buildSingleFile('../werkzeuge/gluecksrad/', 'gluecksrad.html', 'Gluecksrad')
}

export function buildWinkelStandalone() {
  return buildSingleFile('../werkzeuge/winkel/', 'winkel.html', 'Winkel')
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (existsSync(new URL('../piloten/stadt-land-mathe/index.html', import.meta.url))) {
    console.log('Einzeldatei erstellt unter ' + await buildStandalone())
  }
  console.log('Einzeldatei erstellt unter ' + await buildStadtStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildBingoStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildJeopardyStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildKernlehrplanStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildQuizduellStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildWerBinIchStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildSecretStudentStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildGluecksradStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildWinkelStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildBruchatelierStandalone())
  console.log('Einzeldatei erstellt unter ' + await buildAlleSitzenStandalone())
}
