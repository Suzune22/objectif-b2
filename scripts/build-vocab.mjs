// Convertit scripts/vocab-src/*.txt (mot|nature|définition|exemple|traduction) en src/data/vocab/*.json
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'

// Phonétique (API, anglais britannique) générée par scripts/phonetics/build-ipa.py.
const IPA = existsSync('scripts/vocab-src/ipa.json') ? JSON.parse(readFileSync('scripts/vocab-src/ipa.json', 'utf8')) : {}

const META = {
  general: { title: 'Essential English', titleFr: 'Anglais général essentiel', icon: '📘' },
  geology: { title: 'Geology', titleFr: 'Géologie', icon: '🪨' },
  hydro: { title: 'Hydrogeology & water management', titleFr: "Hydrogéologie et gestion de l'eau", icon: '💧' },
  environment: { title: 'Environment & climate change', titleFr: 'Environnement et changement climatique', icon: '🌍' },
  mining: { title: 'Mining & artisanal gold mining', titleFr: 'Mines et orpaillage', icon: '⛏️' },
  petroleum: { title: 'Petroleum & refining', titleFr: 'Pétrole et raffinage', icon: '🛢️' },
  academic: { title: 'Academic English', titleFr: 'Anglais académique', icon: '🎓' },
  energy: { title: 'Energy & electricity', titleFr: 'Énergie et électricité', icon: '⚡' },
}
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
let total = 0
let ok = true
for (const file of readdirSync('scripts/vocab-src').filter((f) => f.endsWith('.txt')).sort()) {
  const theme = file.replace('.txt', '')
  const seen = new Set()
  const words = []
  readFileSync(`scripts/vocab-src/${file}`, 'utf8').split('\n').forEach((line, i) => {
    if (!line.trim()) return
    const parts = line.split('|').map((p) => p.trim())
    if (parts.length !== 5 || parts.some((p) => !p)) { console.error(`${file}:${i + 1} format invalide → ${line}`); ok = false; return }
    const [w, pos, def, ex, fr] = parts
    let id = `${theme}:${slug(w)}`
    if (seen.has(`${w}|${pos}`)) { console.warn(`${file}:${i + 1} doublon ignoré → ${w}`); return }
    if (words.some((x) => x.id === id)) id += `-${slug(pos)}`
    seen.add(`${w}|${pos}`)
    words.push({ id, w, ...(IPA[w] ? { ipa: IPA[w] } : {}), pos, def, ex, fr })
  })
  const meta = META[theme]
  if (!meta) { console.error(`Thème inconnu : ${theme}`); ok = false; continue }
  writeFileSync(`src/data/vocab/${theme}.json`, JSON.stringify({ id: theme, ...meta, words }, null, 0).replace(/},{/g, '},\n{'))
  console.log(`${theme.padEnd(12)} ${words.length} mots${words.length < 300 ? '  ⚠ moins de 300' : ''}`)
  total += words.length
}
console.log(`TOTAL ${total} mots`)
if (!ok) process.exit(1)
