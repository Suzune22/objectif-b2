import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { plan } from './content'

export interface Settings {
  theme: 'system' | 'light' | 'dark'
  startDate: string
  deadline: string
  reminderOn: boolean
  reminderTime: string
  apiKey: string
  aiModel: string
  ttsVoice: string
  ttsRate: number | null // null = vitesse adaptée au niveau
  level: string | null // niveau estimé par le dernier test
  newPerDay: number | null // null = selon le niveau
  lastReminder: string
  exposeOn: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  startDate: plan.startDate,
  deadline: '2027-07-25',
  reminderOn: false,
  reminderTime: '19:00',
  apiKey: '',
  aiModel: 'claude-opus-5-5',
  ttsVoice: '',
  ttsRate: null,
  level: null,
  newPerDay: null,
  lastReminder: '',
  exposeOn: true,
}

const KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]

export async function getSettings(): Promise<Settings> {
  const rows = await db.settings.where('key').anyOf(KEYS as string[]).toArray()
  const s = { ...DEFAULT_SETTINGS } as Record<string, unknown>
  for (const r of rows) s[r.key] = r.value
  return s as unknown as Settings
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db.settings.put({ key, value })
  if (key === 'theme') applyTheme(value as Settings['theme'])
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(getSettings, [])
}

/**
 * « Auto » suit le thème de l'hôte (attribut data-theme posé par claude.ai) puis celui du système,
 * entièrement en CSS ; « Clair » / « Sombre » forcent le choix avec une classe sur <html>.
 */
export function applyTheme(theme: Settings['theme']) {
  try { localStorage.setItem('theme', theme) } catch { /* stockage indisponible */ }
  const el = document.documentElement
  el.classList.remove('dark', 'light')
  if (theme === 'dark' || theme === 'light') el.classList.add(theme)
}

/** Progression de la séance du jour, stockée dans la table settings sous « session:AAAA-MM-JJ ». */
export type BlockId = 'vocab' | 'listening' | 'reading' | 'expression' | 'expose'
export type DayProgress = Partial<Record<BlockId, boolean>>

export async function getDayProgress(date: string): Promise<DayProgress> {
  return ((await db.settings.get(`session:${date}`))?.value as DayProgress) ?? {}
}
export async function markBlockDone(date: string, block: BlockId) {
  const p = await getDayProgress(date)
  p[block] = true
  await db.settings.put({ key: `session:${date}`, value: p })
}
