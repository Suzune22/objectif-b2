// Construit les versions HTML de l'application :
//  1. dist-html/objectif-b2.html : UN fichier autonome (tout le code, le style et le contenu inclus) ;
//  2. dist-artifact/             : la page à publier sur claude.ai (index.artifact.html + assets/).
import { build } from 'vite'
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs'

const read = (p) => readFileSync(p, 'utf8')
const THEME_SCRIPT = `<script>try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.classList.add(t)}catch(e){}</script>`

// --- 1. Fichier unique ---
await build({ mode: 'single', logLevel: 'warn' })
let html = read('dist-single/index.html')
// Le caractère U+FFFD (présent tel quel dans le SDK) est réécrit en séquence d'échappement équivalente.
const escapeChars = (js) => js.replaceAll('\uFFFD', '\\uFFFD')
const escapeScript = (js) => escapeChars(js).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
html = html.replace(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/, (_, f) => `<script type="module">${escapeScript(read(`dist-single/${f}`))}</script>`)
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/, (_, f) => `<style>${read(`dist-single/${f}`)}</style>`)
html = html.replace('href="./favicon.svg"', `href="data:image/svg+xml;base64,${readFileSync('public/favicon.svg').toString('base64')}"`)
html = html.replace('href="./icon-192.png"', `href="data:image/png;base64,${readFileSync('public/icon-192.png').toString('base64')}"`)
if (/src="\.\/assets|href="\.\/assets/.test(html)) throw new Error('Une ressource externe reste dans le fichier unique')
mkdirSync('dist-html', { recursive: true })
writeFileSync('dist-html/objectif-b2.html', html)
copyFileSync('dist-html/objectif-b2.html', 'objectif-b2.html')
console.log(`✔ dist-html/objectif-b2.html (${(html.length / 1024 / 1024).toFixed(2)} Mo, autonome) – copié à la racine du projet`)

// --- 2. Page claude.ai ---
await build({ mode: 'artifact', logLevel: 'warn' })
for (const f of readdirSync('dist-artifact/assets').filter((n) => n.endsWith('.js'))) {
  const p = `dist-artifact/assets/${f}`
  const js = read(p)
  if (js.includes('\uFFFD')) writeFileSync(p, escapeChars(js))
}
const src = read('dist-artifact/index.html')
const css = [...src.matchAll(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+)"[^>]*>/g)].map((m) => m[1])
const preload = [...src.matchAll(/<link rel="modulepreload"[^>]*href="\.\/(assets\/[^"]+)"[^>]*>/g)].map((m) => m[1])
const entry = src.match(/<script type="module"[^>]*src="\.\/(assets\/[^"]+)"/)[1]
// La plateforme ajoute elle-même <!doctype>, <head> et <body> : on n'écrit que le contenu.
const fragment = [
  '<title>Objectif B2</title>',
  '<meta name="claude:search" content="Application d\'anglais professionnel pour passer du niveau A2 au B2 dans les mines, le pétrole et l\'énergie. On suit une séance quotidienne d\'une heure : cartes de vocabulaire, écoute, lecture, grammaire, écriture corrigée, simulateur d\'entretien d\'embauche et exposés oraux à répéter. Interface mobile avec barre de navigation en bas, comme un cours de langue type Duolingo pour ingénieurs.">',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  THEME_SCRIPT,
  ...css.map((f) => `<link rel="stylesheet" href="${f}">`),
  ...preload.map((f) => `<link rel="modulepreload" href="${f}">`),
  '<div id="root"></div>',
  `<script type="module" src="${entry}"></script>`,
  '',
].join('\n')
writeFileSync('dist-artifact/index.artifact.html', fragment)
const files = readdirSync('dist-artifact/assets').sort()
writeFileSync('dist-artifact/files.json', JSON.stringify(Object.fromEntries(files.map((f) => [`assets/${f}`, `dist-artifact/assets/${f}`])), null, 1))
console.log(`✔ dist-artifact/index.artifact.html + ${files.length} fichiers (liste : dist-artifact/files.json)`)
