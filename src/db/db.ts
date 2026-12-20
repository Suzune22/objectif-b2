import Dexie, { type EntityTable } from 'dexie'
import type { SrsState } from '../lib/srs'

export interface Card extends SrsState {
  id: string // identifiant du mot : "theme:mot"
  theme: string
  added: string
  lastReview?: string
}

/** Journal du temps passé (une entrée par activité terminée). */
export interface TimeLog {
  id?: number
  date: string
  kind: 'vocab' | 'listening' | 'reading' | 'expression' | 'writing' | 'interview' | 'expose' | 'japanese' | 'test'
  minutes: number
  score?: number // 0..1 quand applicable
}

export interface TestResult {
  id?: number
  date: string
  score: number // 0..1
  level: string // CECR estimé
  bySkill: Record<string, number>
}

export interface Writing {
  id?: number
  date: string
  kind: 'task1' | 'task2' | 'mext' | 'daily'
  promptId: string
  text: string
  feedback?: string // JSON de l'IA
  band?: number
}

export interface Interview {
  id?: number
  date: string
  questionId: string
  transcript: string
  feedback?: string
}

export interface Setting {
  key: string
  value: unknown
}

/** Table conservée pour rester compatible avec les données de la première version (non utilisée). */
export interface KanaStat {
  id: string
  ok: number
  ko: number
}

export class AppDB extends Dexie {
  cards!: EntityTable<Card, 'id'>
  timelog!: EntityTable<TimeLog, 'id'>
  tests!: EntityTable<TestResult, 'id'>
  writings!: EntityTable<Writing, 'id'>
  interviews!: EntityTable<Interview, 'id'>
  settings!: EntityTable<Setting, 'key'>
  kana!: EntityTable<KanaStat, 'id'>

  constructor(name = 'mext-english', options?: ConstructorParameters<typeof Dexie>[1]) {
    super(name, options)
    this.version(1).stores({
      cards: 'id, theme, due, interval, added',
      timelog: '++id, date, kind',
      tests: '++id, date',
      writings: '++id, date, kind, promptId',
      interviews: '++id, date, questionId',
      settings: 'key',
      kana: 'id',
    })
  }
}

export const TABLES = ['cards', 'timelog', 'tests', 'writings', 'interviews', 'settings'] as const

/**
 * Base locale. `let` exporté = liaison vivante : si IndexedDB est bloqué (fichier ouvert depuis un
 * gestionnaire de fichiers Android, navigation privée…), `initStorage()` la remplace par une base en mémoire.
 */
export let db = new AppDB()
export let storageMode: 'persistent' | 'memory' = 'persistent'

function probeIndexedDB(): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(false)
      const req = indexedDB.open('__probe__')
      const timer = setTimeout(() => resolve(false), 3000)
      req.onsuccess = () => { clearTimeout(timer); req.result.close(); resolve(true) }
      req.onerror = () => { clearTimeout(timer); resolve(false) }
      req.onblocked = () => { clearTimeout(timer); resolve(true) }
    } catch {
      resolve(false)
    }
  })
}

export async function initStorage() {
  if (await probeIndexedDB()) {
    try {
      await db.open()
      // Demande au navigateur de ne jamais effacer les progrès pour libérer de la place.
      navigator.storage?.persist?.().catch(() => {})
      return
    } catch { /* repli ci-dessous */ }
  }
  const fake = await import('fake-indexeddb')
  db = new AppDB('mext-english', { indexedDB: fake.indexedDB, IDBKeyRange: fake.IDBKeyRange })
  storageMode = 'memory'
}
