import { existsSync } from 'node:fs'
import { defineConfig } from 'vite'
import { copyLegacyGames, gamePublicDir } from './scripts/copy-legacy-games.js'
import { quizCreatorTemplates, threeLicenseBanner } from './scripts/build-standalone.js'

const loopback = '127.0.0.1'

export default defineConfig(async ({ isPreview, mode }) => {
  if (!isPreview) await copyLegacyGames()

  // Die Beispiele stehen nur in der lokalen Entwicklungsumgebung zur Verfügung.
  const examples = mode === 'pages' ? [] : [
    ['piloten/stadt-land-mathe/index.html', 'Countdown-Pilot für Stadt-Land-Mathe'],
    ['design/index.html', 'UI-Referenz'],
  ].filter(([path]) => existsSync(new URL(path, import.meta.url)))

  return {
    base: './',
    appType: 'mpa',
    plugins: [quizCreatorTemplates(), {
      name: 'studio-lokale-beispiele',
      transformIndexHtml(html) {
        return html.replace('<!-- lokale-beispiele -->', examples.map(([path, title]) =>
          `<a href="./${path}">${title}</a>`).join('\n'))
      },
    }],
    input: [
      'index.html',
      'vorlagen/index.html',
      'material/index.html',
      'spiele/mathematik-bingo/index.html',
      'spiele/stadt-land-mathe/index.html',
      'spiele/mathe-jeopardy/index.html',
      'spiele/mathe-jeopardy/erstellen/index.html',
      'spiele/quizduell-olymp/index.html',
      'spiele/quizduell-olymp/erstellen/index.html',
      'spiele/wer-bin-ich/index.html',
      'spiele/bruchatelier/index.html',
      'spiele/alle-sitzen/index.html',
      'spiele/paws-patches/index.html',
      'spiele/winkel-golf/index.html',
      'werkzeuge/machs-fair/index.html',
      'werkzeuge/wuerfeltisch/index.html',
      'werkzeuge/blackbox/index.html',
      'werkzeuge/flaechenbaumeister/index.html',
      'werkzeuge/secret-student/index.html',
      'werkzeuge/gluecksrad/index.html',
      'werkzeuge/winkel/index.html',
      'werkzeuge/kreisdiagramme/index.html',
      ...examples.map(([path]) => path),
    ],
    publicDir: gamePublicDir,
    server: {
      host: loopback,
      port: 5173,
      strictPort: true,
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/legacy/secret_student_project/**'],
      },
    },
    preview: { host: loopback, port: 4173, strictPort: true },
    build: {
      outDir: 'dist/studio',
      rolldownOptions: { output: { postBanner: threeLicenseBanner } },
    },
  }
})
