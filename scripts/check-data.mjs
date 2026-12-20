// Vérifie la cohérence de tout le contenu pédagogique JSON.
import { readFileSync, readdirSync } from 'node:fs'
const load = (p) => JSON.parse(readFileSync(new URL(`../src/data/${p}`, import.meta.url), 'utf8'))
const errors = []
const check = (cond, msg) => { if (!cond) errors.push(msg) }
const checkMcq = (q, where) => {
  check(Array.isArray(q.options) && q.options.length >= 2, `${where}: options manquantes`)
  check(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, `${where}: index de réponse invalide`)
}
const unique = (arr, where) => { const s = new Set(); for (const id of arr) { check(!s.has(id), `${where}: id en double ${id}`); s.add(id) } }

const grammar = load('grammar.json')
unique(grammar.map((g) => g.id), 'grammar')
grammar.forEach((g) => { check(g.exercises.length >= 6, `${g.id}: moins de 6 exercices`); g.exercises.forEach((e, i) => checkMcq(e, `${g.id}#${i}`)) })
const gIds = new Set(grammar.map((g) => g.id))

const themes = readdirSync(new URL('../src/data/vocab/', import.meta.url)).map((f) => f.replace('.json', ''))
let words = 0
for (const t of themes) {
  const b = load(`vocab/${t}.json`)
  check(b.words.length >= 300, `vocab ${t}: ${b.words.length} < 300`)
  unique(b.words.map((w) => w.id), `vocab ${t}`)
  b.words.forEach((w) => check(w.w && w.def && w.ex && w.fr, `vocab ${t}: champ vide ${w.id}`))
  words += b.words.length
  for (const w of b.words) check(typeof w.ipa === "string" && /^\/.+\/$/.test(w.ipa), `vocab ${t}: phonétique manquante pour « ${w.w} »`)
}

const plan = load('plan.json')
check(plan.weeks.length === 31, 'plan: 31 semaines attendues')
plan.weeks.forEach((w) => {
  check(gIds.has(w.grammar), `plan S${w.week}: grammaire inconnue ${w.grammar}`)
  w.vocab.forEach((v) => check(v === 'review' || themes.includes(v), `plan S${w.week}: thème inconnu ${v}`))
})

const placement = load('placement.json')
unique(placement.map((q) => q.id), 'placement')
placement.forEach((q) => checkMcq(q, q.id))
for (const lvl of ['A1', 'A2', 'B1', 'B2', 'C1']) check(placement.filter((q) => q.level === lvl).length === 6, `placement: 6 questions ${lvl}`)

for (const f of ['listening.json', 'reading.json']) {
  const items = load(f)
  unique(items.map((x) => x.id), f)
  for (const ph of [1, 2, 3, 4]) check(items.filter((x) => x.phase === ph).length >= 6, `${f}: phase ${ph} < 6`)
  items.forEach((x) => { check(x.text && x.fr, `${x.id}: texte/traduction`); x.questions.forEach((q, i) => checkMcq(q, `${x.id}#${i}`)) })
}

const writing = load('writing.json')
unique(writing.daily.map((d) => d.id), 'writing.daily')
writing.task1.forEach((t) => t.chart.series.forEach((s) => check(s.values.length === t.chart.labels.length, `${t.id}: série ${s.name} de mauvaise longueur`)))
check(writing.mext.length === 5, 'writing.mext: 5 sections')

const interview = load('interview.json')
unique(interview.questions.map((q) => q.id), 'interview')
const cats = new Set(interview.categories.map((c) => c.id))
interview.questions.forEach((q) => check(cats.has(q.cat), `${q.id}: catégorie inconnue`))

const exposes = load('exposes.json')
unique(exposes.map((e) => e.id), 'exposes')
check(exposes.length === 8, 'exposés: 8 attendus')
exposes.forEach((e) => check(e.lines.length >= 6 && e.lines.every((l) => l.en && l.fr), `exposé ${e.id}: phrases`))

if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
console.log(`✔ Contenu valide : ${grammar.length} leçons de grammaire, ${words} mots (${themes.length} banques), ${placement.length} questions de test, ${load('listening.json').length} écoutes, ${load('reading.json').length} lectures, ${writing.daily.length + writing.task1.length + writing.task2.length} sujets d'écriture, ${interview.questions.length} questions d'entretien, ${exposes.length} exposés.`)
