/**
 * Version site web (Vercel) : serveur de l'application.
 * - Sauvegarde en ligne automatique : chaque appareil reçoit un jeton secret à la première ouverture,
 *   sans rien saisir ; un lien ou un QR code « ajouter un appareil » transmet ce jeton à un autre appareil.
 * - Correction par IA : réservée aux personnes qui ont un code d'accès (ACCESS_CODES).
 * Jeton et code restent sur l'appareil (localStorage) et ne sont jamais inclus dans les sauvegardes.
 */
import { useSyncExternalStore } from 'react'
import { inArtifact, type ClaudeDb, type DbDoc } from './platform'

export interface WebState { checked: boolean; ai: boolean; sync: boolean; code: string; valid: boolean; token: string; pendingLink: string }

/** Vrai sur un site web servi en http(s), hors claude.ai. */
export const onWeb = typeof location !== 'undefined' && !inArtifact && location.protocol.startsWith('http')
const CODE_KEY = 'b2:accessCode'
const TOKEN_KEY = 'b2:syncToken'

function readKey(k: string) { try { return localStorage.getItem(k) ?? '' } catch { return '' } }
function writeKey(k: string, v: string) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k) } catch { /* mémoire seulement */ } }
const readCode = () => readKey(CODE_KEY)
const writeCode = (c: string) => writeKey(CODE_KEY, c)

/** Lien « ajouter un appareil » reçu dans l'adresse (#lier=…) : retiré tout de suite de la barre d'adresse. */
function takeLink(): string {
  if (!onWeb) return ''
  const m = location.hash.match(/^#\/?lier=([A-Za-z0-9_-]{20,64})/)
  if (!m) return ''
  history.replaceState(null, '', location.pathname + location.search + '#/')
  return m[1]
}

let state: WebState = { checked: !onWeb, ai: false, sync: false, code: readCode(), valid: false, token: readKey(TOKEN_KEY), pendingLink: takeLink() }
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
    set({ ai: s.ai && s.codes, sync: s.sync })
    if (state.code) {
      try { await call('/api/status', { code: state.code }); set({ valid: true }) }
      catch (e) { if ((e as WebError).code === 'bad_code') { writeCode(''); set({ code: '', valid: false }) } else set({ valid: true }) /* hors ligne : on garde le code */ }
    }
    // Première ouverture : espace de sauvegarde en ligne créé automatiquement (sauf si un lien d'appareil attend).
    if (s.sync && !state.token && !state.pendingLink) await ensureAccount().catch(() => {})
  } catch { /* pas de serveur (fichier local, aperçu) : mode appareil seul */ }
  set({ checked: true })
}

async function ensureAccount() {
  const r = await call<{ token: string }>('/api/account', { op: 'create', code: state.valid ? state.code : undefined })
  writeKey(TOKEN_KEY, r.token)
  set({ token: r.token })
}

/** Lien à ouvrir sur un autre appareil pour y retrouver la même progression. */
export const deviceLink = () => `${location.origin}${location.pathname}#lier=${state.token}`

/** Extrait le jeton d'un lien collé (ou du jeton seul). */
export function tokenFromText(t: string) {
  const m = t.trim().match(/(?:lier=)?([A-Za-z0-9_-]{20,64})\s*$/)
  return m ? m[1] : ''
}

/** Relie cet appareil au compte d'un autre appareil (après confirmation). */
export async function linkDevice(token: string) {
  await call('/api/account', { op: 'check', token })
  writeKey(TOKEN_KEY, token)
  set({ token, pendingLink: '' })
}

export async function cancelLink() {
  set({ pendingLink: '' })
  if (state.sync && !state.token) await ensureAccount().catch(() => {})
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
const sync = <T>(body: Record<string, unknown>) => call<T>('/api/sync', { token: state.token, ...body })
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

/** Propose de relier cet appareil (même confirmation que pour un lien ouvert). */
export function openLink(token: string) { set({ pendingLink: token }) }
