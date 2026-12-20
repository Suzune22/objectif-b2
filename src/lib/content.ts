/** Accès typé à tout le contenu pédagogique (fichiers JSON de src/data). */
import grammarData from '../data/grammar.json'
import planData from '../data/plan.json'
import placementData from '../data/placement.json'
import listeningData from '../data/listening.json'
import readingData from '../data/reading.json'
import writingData from '../data/writing.json'
import interviewData from '../data/interview.json'
import exposesData from '../data/exposes.json'
import general from '../data/vocab/general.json'
import geology from '../data/vocab/geology.json'
import hydro from '../data/vocab/hydro.json'
import environment from '../data/vocab/environment.json'
import mining from '../data/vocab/mining.json'
import petroleum from '../data/vocab/petroleum.json'
import academic from '../data/vocab/academic.json'
import energy from '../data/vocab/energy.json'

export interface Mcq { q: string; options: string[]; answer: number; fr?: string; passage?: string }
export interface GrammarTopic { id: string; level: string; title: string; titleFr: string; explanationFr: string; examples: string[]; exercises: Mcq[] }
export interface PlanWeek { week: number; phase: number; grammar: string; vocab: string[]; focusFr: string; goalsFr: string[] }
export interface Phase { id: number; title: string; subtitle: string }
export interface PlacementQ extends Mcq { id: string; level: string; skill: string }
export interface TextItem { id: string; phase: number; level: string; title: string; text: string; fr: string; questions: Mcq[] }
export interface Word { id: string; w: string; ipa?: string; pos: string; def: string; ex: string; fr: string }
export interface VocabBank { id: string; title: string; titleFr: string; icon: string; words: Word[] }
export interface DailyPrompt { id: string; phase: number; mode: 'write' | 'speak'; prompt: string; fr: string; minWords: number }
export interface Chart { type: 'bar' | 'line'; unit: string; labels: string[]; series: { name: string; values: number[] }[] }
export interface Task1 { id: string; title: string; prompt: string; chart: Chart }
export interface Task2 { id: string; type: string; prompt: string }
export interface MextSection { id: string; title: string; titleFr: string; guidanceFr: string; questionsFr: string[]; phrases: string[]; example: string; minWords: number }
export interface InterviewQ { id: string; cat: string; q: string; fr: string; tipFr: string; sample: string }
export interface Expose { id: string; title: string; icon: string; skillFr: string; lines: { en: string; fr: string }[] }

export const grammar = grammarData as GrammarTopic[]
export const plan = planData as { startDate: string; phases: Phase[]; weeks: PlanWeek[] }
export const placement = placementData as PlacementQ[]
export const listening = listeningData as TextItem[]
export const reading = readingData as TextItem[]
export const writing = writingData as { daily: DailyPrompt[]; task1: Task1[]; task2: Task2[]; mext: MextSection[]; emailTemplate: string }
export const interview = interviewData as { categories: { id: string; label: string }[]; questions: InterviewQ[] }
export const exposes = exposesData as Expose[]

export const vocabBanks: VocabBank[] = [general, geology, hydro, environment, mining, petroleum, energy, academic] as VocabBank[]
export const bankById = new Map(vocabBanks.map((b) => [b.id, b]))
export const wordById = new Map<string, Word>()
for (const b of vocabBanks) for (const w of b.words) wordById.set(w.id, w)
export const TOTAL_WORDS = wordById.size

/** Dictionnaire mot → entrée, pour la recherche au toucher dans les textes. */
const lookup = new Map<string, Word>()
for (const b of vocabBanks) for (const w of b.words) {
  const key = w.w.toLowerCase()
  if (!lookup.has(key)) lookup.set(key, w)
}
export function lookupWord(raw: string): Word | undefined {
  const t = raw.toLowerCase().replace(/[^a-z'-]/g, '')
  if (!t) return undefined
  const candidates = [t, t.replace(/'s$/, ''), t.replace(/ies$/, 'y'), t.replace(/es$/, ''), t.replace(/s$/, ''), t.replace(/ed$/, ''), t.replace(/ed$/, 'e'), t.replace(/ing$/, ''), t.replace(/ing$/, 'e'), t.replace(/ly$/, '')]
  for (const c of candidates) { const w = lookup.get(c); if (w) return w }
  return undefined
}

export const grammarById = new Map(grammar.map((g) => [g.id, g]))
export const listeningById = new Map(listening.map((x) => [x.id, x]))
export const readingById = new Map(reading.map((x) => [x.id, x]))
