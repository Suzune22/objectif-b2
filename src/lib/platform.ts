/**
 * Détection de l'environnement d'exécution.
 * - Fichier HTML autonome ou site web : API du navigateur (IndexedDB, Web Speech, clé API Claude).
 * - Page publiée sur claude.ai : capacités de la plateforme via `window.claude.use()`
 *   (stockage dans le compte, IA intégrée, dictée, voix, téléchargements).
 */
import { useSyncExternalStore } from 'react'

export type CapName = 'db' | 'user' | 'sample' | 'dictation' | 'downloads' | 'tts'

// Types minimaux des capacités utilisées (contrat runtime 0.2.x).
export interface DbDoc { exists: boolean; id: string; data(): Record<string, unknown> | undefined }
export interface DbDocRef { get(): Promise<DbDoc>; set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void>; onSnapshot(next: (s: DbDoc) => void, err?: (e: { code: string }) => void): () => void }
export interface DbCollection { doc(id: string): DbDocRef; get(): Promise<{ docs: DbDoc[] }> }
export interface ClaudeDb { doc(path: string): DbDocRef; collection(path: string): DbCollection }
export interface ClaudeUser { id(): Promise<string | null> }
export type ClaudeSample = ((input: string, opts?: Record<string, unknown>) => Promise<{ text: string; truncated: boolean }>) & {
  json<T = unknown>(input: string, opts?: Record<string, unknown>): Promise<T>
}
export interface ClaudeDictation {
  start(o?: { language?: string }): Promise<void>
  stop(): Promise<void>
  onPartial(h: (e: { text: string }) => void): () => void
  onFinal(h: (e: { text: string }) => void): () => void
  onState(h: (e: { state: string; reason?: string }) => void): () => void
}
export interface ClaudeDownloads { save(r: { filename: string; data: string | Blob }): Promise<{ status: string }> }
export interface ClaudeTts {
  speak(text: string, o?: { rate?: number; language?: string }): Promise<void>
  stop(): Promise<void>
}
interface CapMap { db: ClaudeDb; user: ClaudeUser; sample: ClaudeSample; dictation: ClaudeDictation; downloads: ClaudeDownloads; tts: ClaudeTts }

const runtime = (globalThis as { claude?: { use?: (n: string) => Promise<unknown> } }).claude
/** Vrai quand la page est affichée par claude.ai (artifact). */
export const inArtifact = typeof runtime?.use === 'function'

const NAMES: CapName[] = ['db', 'user', 'sample', 'dictation', 'downloads', 'tts']
type Caps = { [K in CapName]?: CapMap[K] | null } & { ready: boolean }
let caps: Caps = { ready: !inArtifact }
const listeners = new Set<() => void>()
const promises = new Map<CapName, Promise<unknown>>()

export function getCap<K extends CapName>(name: K): Promise<CapMap[K] | null> {
  if (!inArtifact) return Promise.resolve(null)
  let p = promises.get(name)
  if (!p) {
    p = Promise.resolve().then(() => runtime!.use!(name)).then((v) => v ?? null, () => null)
    promises.set(name, p)
  }
  return p as Promise<CapMap[K] | null>
}

/** Résout toutes les capacités sans bloquer le premier affichage. */
export function initCapabilities() {
  if (!inArtifact) return
  let pending = NAMES.length
  for (const n of NAMES) {
    getCap(n).then((v) => {
      caps = { ...caps, [n]: v, ready: --pending === 0 }
      listeners.forEach((l) => l())
    })
  }
}

/** Instantané synchrone (pour un appel direct depuis un clic, ex. dictée). */
export const capsNow = () => caps

export function useCaps(): Caps {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => caps, () => caps)
}
