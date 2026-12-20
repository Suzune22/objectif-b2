/**
 * Version site web (Vercel) : serveur de l'application pour la synchronisation entre appareils
 * et la correction par IA, protégés par un code d'accès personnel.
 * Le code est gardé sur l'appareil (localStorage) et n'est jamais inclus dans les sauvegardes.
 */
import { useSyncExternalStore } from 'react'
import { inArtifact, type ClaudeDb, type DbDoc } from './platform'

export interface WebState { checked: boolean; ai: boolean; sync: boolean; code: string; valid: boolean }

/** Vrai sur un site web servi en http(s), hors claude.ai. */
export const onWeb = typeof location !== 'undefined' && !inArtifact && location.protocol.startsWith('http')
const CODE_KEY = 'b2:accessCode'

function readCode() { try { return localStorage.getItem(CODE_KEY) ?? '' } catch { return '' } }
function writeCode(c: string) { try { if (c) localStorage.setItem(CODE_KEY, c); else localStorage.removeItem(CODE_KEY) } catch { /* mémoire seulement */ } }

let state: WebState = { checked: !onWeb, ai: false, sync: false, code: readCode(), valid: false }
const listeners = new Set<() => void>()
function set(p: Partial<WebState>) { state = { ...state, ...p }; listeners.forEach((l) => l()) }
export const webNow = () => state
export function useWeb(): WebState {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => state, () => state)
}

export class WebError extends Error { code: string; constructor(code: string, message = '') { super(message || code); this.code = code } }

async function call<T>(path: string, body?: unknown, timeout = 20_000): Promise<T> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeout)
  let res: Response
  try {
    res = await fetch(path, body === undefined ? { signal: ctl.signal } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal })
  } catch {
    throw new WebError(navigator.onLine ? 'network' : 'offline')
  } finally { clearTimeout(t) }
  const data = await res.json().catch(() => null) as { error?: { code: string; message?: string } } | null
  if (!res.ok || !data) throw new WebError(data?.error?.code ?? (res.status === 404 ? 'no_server' : 'server_error'), data?.error?.message)
  return data as T
}

/** Interroge le serveur ; vérifie le code enregistré sur l'appareil. */
export async function initWeb() {
  if (!onWeb) return
  try {
    const s = await call<{ ai: boolean; sync: boolean; codes: boolean }>('/api/status', undefined, 8000)
    set({ ai: s.ai && s.codes, sync: s.sync && s.codes })
    if (state.code) {
      try { await call('/api/status', { code: state.code }); set({ valid: true }) }
      catch (e) { if ((e as WebError).code === 'bad_code') { writeCode(''); set({ code: '', valid: false }) } else set({ valid: true }) /* hors ligne : on garde le code */ }
    }
  } catch { /* pas de serveur (fichier local, aperçu) : mode appareil seul */ }
  set({ checked: true })
}

/** Enregistre un code d'accès après vérification par le serveur. */
export async function setAccessCode(code: string) {
  const c = code.trim()
  await call('/api/status', { code: c })
  writeCode(c)
  set({ code: c, valid: true })
}

export function forgetAccessCode() { writeCode(''); set({ code: '', valid: false }) }

/** Correction par IA via le serveur. */
export async function serverAi<T>(model: string, system: string, user: string, schema: Record<string, unknown>): Promise<T> {
  const r = await call<{ result: T }>('/api/ai', { code: state.code, model, system, user, schema }, 150_000)
  return r.result
}

// --- Adaptateur de stockage pour la synchronisation (même interface que la base du compte Claude) ---
const sync = <T>(body: Record<string, unknown>) => call<T>('/api/sync', { code: state.code, ...body })
const idOf = (path: string) => path.split('/').pop()!
const snap = (id: string, exists: boolean, data?: Record<string, unknown>): DbDoc => ({ id, exists, data: () => data })

export function webStore(): ClaudeDb {
  const doc = (path: string) => {
    const id = idOf(path)
    return {
      async get() { const r = await sync<{ exists: boolean; data?: Record<string, unknown> }>({ op: 'get', id }); return snap(id, r.exists, r.data) },
      async set(data: Record<string, unknown>) { await sync({ op: 'set', id, data }) },
      async delete() { await sync({ op: 'delete', id }) },
      /** Pas de connexion permanente : on relit à l'ouverture, au retour sur l'appli et toutes les 30 s. */
      onSnapshot(next: (s: DbDoc) => void) {
        let last = ''
        const check = async () => {
          if (document.visibilityState === 'hidden') return
          try { const s = await this.get(); const k = JSON.stringify(s.data() ?? null); if (k !== last) { last = k; next(s) } } catch { /* nouvel essai plus tard */ }
        }
        const id2 = setInterval(check, 30_000)
        const onVis = () => { if (document.visibilityState === 'visible') check() }
        document.addEventListener('visibilitychange', onVis)
        window.addEventListener('focus', onVis)
        check()
        return () => { clearInterval(id2); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis) }
      },
    }
  }
  return {
    doc,
    collection: () => ({
      doc: (id: string) => doc(id),
      async get() { const r = await sync<{ docs: { id: string; data: Record<string, unknown> }[] }>({ op: 'list' }); return { docs: r.docs.map((d) => snap(d.id, true, d.data)) } },
    }),
  }
}
