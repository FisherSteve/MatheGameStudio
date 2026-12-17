import { copyFile, mkdir, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const quizSource = 'Jeopardy_fuer_den_Unterricht-main/Jeopardy_fuer_den_Unterricht-main'
const quizFiles = [
  'index.html',
  'Spiel-Erstellen.html',
  'Prompt-Jeopardy.md',
  'Prompt-Quizduell.md',
  'spiele/allgemeinwissen-erwachsene/index.html',
  'spiele/elektronikerausbildung-abschluss-wiederholung/index.html',
  'spiele/faechermix-klasse-6/index.html',
  'spiele/klasse-10-start-meme-wissen/index.html',
  'spiele/mathematik-klasse-5/index.html',
  'spiele/mathematik-klasse-8-nrw/index.html',
  'spiele/meme-mix-ab-14/index.html',
  'spiele/quizduell-englisch-ende-klasse-5-nrw/index.html',
  'spiele/quizduell-mathematik-ende-klasse-8-nrw/index.html',
  'spiele/quizduell-olymp-mathe-8-13/index.html',
]

export const gamePublicDir = join(root, 'node_modules', '.cache', 'mathe-game-studio', 'public')

export const legacyGameFiles = [
  ['Bingo_fur_den_Matheunterricht-main/index.html', 'spiele/bingo/index.html'],
  ['stadt_land_mathe/Stadt-Land-Mathe.html', 'legacy-spiele/stadt-land-mathe/index.html'],
  ...quizFiles.map((file) => [quizSource + '/' + file, 'spiele/quizsammlung/' + file]),
]

export async function copyLegacyGames() {
  // Eine alte Cache-Kopie darf den neuen Studio-Einstieg nicht überlagern.
  await rm(join(gamePublicDir, 'spiele', 'stadt-land-mathe', 'index.html'), { force: true })
  for (const [source, target] of legacyGameFiles) {
    const destination = join(gamePublicDir, target)
    await mkdir(dirname(destination), { recursive: true })
    await copyFile(join(root, 'legacy', source), destination)
  }
  // Historischer Dateiname für die unveränderten Spielseiten. Im Build
  // immer die frei lizenzierte Aufnahme verwenden, auch bei altem Cache.
  const music = join(root, 'spiele', 'mathe-jeopardy')
  const catalog = join(gamePublicDir, 'spiele', 'quizsammlung')
  await copyFile(join(music, 'studio-musik.mp3'), join(catalog, 'Jeopardy-theme-song.mp3'))
  await copyFile(join(music, 'Musik.md'), join(catalog, 'Musik.md'))
}
