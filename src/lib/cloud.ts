/**
 * Sauvegarde et synchronisation entre appareils :
 * - page publiée sur claude.ai : dans le compte Claude ;
 * - site web (Vercel) : sur le serveur de l'application, avec un code d'accès personnel (voir web.ts).
 *
 * La base locale (IndexedDB) reste la base de travail : l'interface ne change pas.
 * Un instantané de toutes les tables est découpé en documents ≤ 150 Ko et écrit dans
 * `data/users/<id>/`, l'espace privé de l'utilisateur (invisible pour toute autre personne).
 * Un document `meta` horodaté permet de savoir quel appareil a la version la plus récente.
 */
import { useSyncExternalStore } from 'react'
import { liveQuery } from 'dexie'
import { db, TABLES } from '../db/db'
import { getCap, inArtifact, type ClaudeDb } from './platform'
import { exportData, importData, BACKUP_FORMAT } from './backup'
import { onWeb, webNow, webStore } from './web'

export interface SyncStatus { state: 'off' | 'connecting' | 'synced' | 'saving' | 'error' | 'unavailable'; at?: number; message?: string }
interface Meta { updatedAt: number; device: string; counts: Record<string, number>; version: number }
type Rows = Record<string, unknown[]>

export const CHUNK_BYTES = 150_000

let status: SyncStatus = { state: inArtifact ? 'connecting' : 'off' }
const listeners = new Set<() => void>()
function setStatus(s: SyncStatus) { status = s; listeners.forEach((l) => l()) }
export function useSyncStatus() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => status, () => status)
}

// --- Petites valeurs propres à cet appareil (localStorage, avec repli en mémoire) ---
const mem = new Map<string, string>()
const local = {
  get(k: string) { try { return localStorage.getItem(k) ?? mem.get(k) ?? null } catch { return mem.get(k) ?? null } },
  set(k: string, v: string) { mem.set(k, v); try { localStorage.setItem(k, v) } catch { /* mémoire seulement */ } },
}
const K = { hash: 'b2sync:lastHash', remoteAt: 'b2sync:lastRemoteAt', changedAt: 'b2sync:changedAt', device: 'b2sync:device', profile: 'b2sync:profile' }
function deviceId() {
  let d = local.get(K.device)
  if (!d) { d = Math.random().toString(36).slice(2, 10); local.set(K.device, d) }
  return d
}

/** Empreinte rapide d'une chaîne (cyrb53). */
export function hashString(str: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** Découpe chaque table en morceaux dont le JSON reste sous `limit` octets. */
export function chunkTables(tables: Rows, limit = CHUNK_BYTES): { docs: Record<string, { table: string; n: number; rows: unknown[] }>; counts: Record<string, number> } {
  const docs: Record<string, { table: string; n: number; rows: unknown[] }> = {}
  const counts: Record<string, number> = {}
  for (const table of Object.keys(tables)) {
    let n = 0, size = 0, rows: unknown[] = []
    const flush = () => { if (rows.length) { docs[`chunk-${table}-${n}`] = { table, n, rows }; n++; rows = []; size = 0 } }
    for (const row of tables[table]) {
      const len = new Blob([JSON.stringify(row)]).size + 1
      if (size + len > limit && rows.length) flush()
      rows.push(row)
      size += len
    }
    flush()
    counts[table] = n
  }
  return { docs, counts }
}

/** Réassemble les tables à partir des documents distants ; null si un morceau manque. */
export function assembleTables(docs: { id: string; data: Record<string, unknown> }[], counts: Record<string, number>): Rows | null {
  const parts: Record<string, unknown[][]> = {}
  for (const d of docs) {
    if (!d.id.startsWith('chunk-')) continue
    const { table, n, rows } = d.data as { table: string; n: number; rows: unknown[] }
    ;(parts[table] ??= [])[n] = rows
  }
  const out: Rows = {}
  for (const t of TABLES) {
    const expected = counts[t] ?? 0
    const got = parts[t] ?? []
    for (let i = 0; i < expected; i++) if (!got[i]) return null
    out[t] = got.slice(0, expected).flat()
  }
  return out
}

async function snapshot() {
  const { data } = await exportData(false)
  const tables = JSON.parse(JSON.stringify(data)) as Rows // JSON pur (sans undefined)
  const json = JSON.stringify(tables)
  const empty = TABLES.every((t) => !(tables[t]?.length))
  return { tables, hash: hashString(json), empty }
}

function explain(e: unknown): string {
  const code = (e as { code?: string })?.code
  if (code === 'quota_exceeded') return 'Espace de sauvegarde plein : supprimez d’anciens textes dans « Mes textes ».'
  if (code === 'invalid_argument') return 'Un élément est trop volumineux pour être sauvegardé.'
  if (code === 'revoked' || code === 'not_granted') return 'Accès à la sauvegarde retiré pour cette page.'
  if (code === 'bad_code') return "Code d'accès refusé : saisissez-le de nouveau dans Paramètres."
  if (code === 'bad_token') return 'Sauvegarde en ligne introuvable : reliez de nouveau cet appareil dans Paramètres.'
  if (code === 'not_configured') return "La synchronisation n'est pas encore activée sur le serveur."
  if (code === 'offline') return 'Hors connexion : vos progrès seront envoyés au retour du réseau.'
  return 'Sauvegarde momentanément impossible (connexion ?). Nouvel essai à la prochaine modification.'
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn() } catch (e) {
    const code = (e as { code?: string })?.code
    if (code !== 'unavailable' && code !== 'network' && code !== 'server_error') throw e
    await new Promise((r) => setTimeout(r, 500 + Math.random() * 1000))
    return fn()
  }
}

let store: ClaudeDb | null = null
let colPath = ''
let pulling = false
let pushing = false
let pushAgain = false
let remoteCounts: Record<string, number> = {}
const lastWritten = new Map<string, string>()

async function push() {
  if (!store || pulling) return
  if (pushing) { pushAgain = true; return }
  pushing = true
  try {
    const snap = await snapshot()
    if (snap.hash === local.get(K.hash)) { setStatus({ state: 'synced', at: Number(local.get(K.remoteAt)) || undefined }); return }
    setStatus({ state: 'saving' })
    const { docs, counts } = chunkTables(snap.tables)
    for (const [id, body] of Object.entries(docs)) {
      const json = JSON.stringify(body)
      if (lastWritten.get(id) === json) continue
      await withRetry(() => store!.doc(`${colPath}/${id}`).set(body))
      lastWritten.set(id, json)
    }
    for (const [table, n] of Object.entries(remoteCounts)) {
      for (let i = counts[table] ?? 0; i < n; i++) {
        await withRetry(() => store!.doc(`${colPath}/chunk-${table}-${i}`).delete())
        lastWritten.delete(`chunk-${table}-${i}`)
      }
    }
    const meta: Meta = { updatedAt: Date.now(), device: deviceId(), counts, version: 1 }
    await withRetry(() => store!.doc(`${colPath}/meta`).set({ ...meta }))
    remoteCounts = counts
    local.set(K.remoteAt, String(meta.updatedAt))
    local.set(K.hash, snap.hash)
    setStatus({ state: 'synced', at: meta.updatedAt })
  } catch (e) {
    setStatus({ state: 'error', message: explain(e) })
  } finally {
    pushing = false
    if (pushAgain) { pushAgain = false; schedulePush(500) }
  }
}

async function pull(meta: Meta) {
  if (!store) return
  pulling = true
  setStatus({ state: 'saving', message: 'Récupération de vos progrès…' })
  try {
    const q = await withRetry(() => store!.collection(colPath).get())
    const docs = q.docs.filter((d) => d.exists).map((d) => ({ id: d.id, data: d.data() ?? {} }))
    const tables = assembleTables(docs, meta.counts ?? {})
    if (!tables) throw { code: 'unavailable' }
    for (const d of docs) if (d.id.startsWith('chunk-')) lastWritten.set(d.id, JSON.stringify(d.data))
    // La clé API éventuelle reste propre à cet appareil.
    const key = await db.settings.get('apiKey')
    await importData({ format: BACKUP_FORMAT, version: 1, data: tables }, 'replace')
    if (key) await db.settings.put(key)
    remoteCounts = meta.counts ?? {}
    const after = await snapshot()
    local.set(K.hash, after.hash)
    local.set(K.remoteAt, String(meta.updatedAt))
    setStatus({ state: 'synced', at: meta.updatedAt })
  } catch (e) {
    setStatus({ state: 'error', message: explain(e) })
  } finally {
    pulling = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
function schedulePush(delay = 4000) {
  clearTimeout(timer)
  timer = setTimeout(() => { push() }, delay)
}

/** Décide entre envoyer et récupérer quand l'autre appareil a écrit. */
async function reconcile(meta: Meta | null) {
  const snap = await snapshot()
  const lastHash = local.get(K.hash)
  const lastRemoteAt = Number(local.get(K.remoteAt) || 0)
  if (!meta) { if (!snap.empty) await push(); else setStatus({ state: 'synced' }); return }
  remoteCounts = meta.counts ?? {}
  if (meta.updatedAt === lastRemoteAt) {
    if (snap.hash !== lastHash) await push()
    else setStatus({ state: 'synced', at: meta.updatedAt })
    return
  }
  const localChanged = !snap.empty && !!lastHash && snap.hash !== lastHash
  const changedAt = Number(local.get(K.changedAt) || 0)
  if (localChanged && changedAt > meta.updatedAt) await push() // modifications locales plus récentes
  else await pull(meta)
}

let watching = false
let stopMeta: (() => void) | undefined

/** Branche la synchronisation sur un stockage et compare avec la version distante. */
async function connect(target: ClaudeDb, path: string) {
  stopMeta?.()
  store = target
  colPath = path
  remoteCounts = {}
  lastWritten.clear()
  setStatus({ state: 'connecting' })
  try {
    const metaSnap = await withRetry(() => store!.doc(`${colPath}/meta`).get())
    await reconcile(metaSnap.exists ? (metaSnap.data() as unknown as Meta) : null)
  } catch (e) {
    setStatus({ state: 'error', message: explain(e) })
  }
  if (!watching) {
    watching = true
    // Modifications locales → envoi groupé quelques secondes plus tard.
    let first = true
    liveQuery(() => Promise.all(TABLES.map((t) => db.table(t).toArray()))).subscribe({
      next: () => {
        if (first) { first = false; return }
        if (pulling || !store) return
        local.set(K.changedAt, String(Date.now()))
        schedulePush()
      },
    })
    window.addEventListener('pagehide', () => { if (timer && store) { clearTimeout(timer); push() } })
    // Sur téléphone, l'appli passe souvent en arrière-plan sans être fermée : on envoie tout de suite.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer && store) { clearTimeout(timer); push() } })
    window.addEventListener('online', () => { if (store) syncNow() })
  }
  // Modifications faites sur un autre appareil → récupération.
  const mine = store
  stopMeta = store.doc(`${colPath}/meta`).onSnapshot((snap) => {
    if (store !== mine || !snap.exists || pushing || pulling) return
    const m = snap.data() as unknown as Meta
    if (m.device === deviceId() || m.updatedAt === Number(local.get(K.remoteAt) || 0)) return
    reconcile(m)
  }, () => { /* l'écoute s'arrête ; la synchronisation continue à chaque modification */ })
}

export async function startCloudSync() {
  if (onWeb) return startWebSync()
  if (!inArtifact) return
  const [dbCap, user] = await Promise.all([getCap('db'), getCap('user')])
  const uid = user ? await user.id().catch(() => null) : null
  if (!dbCap || !uid) {
    setStatus({ state: 'unavailable', message: 'Sauvegarde dans le compte indisponible ici : vos progrès restent sur cet appareil. Pensez à exporter.' })
    return
  }
  await connect(dbCap, `data/users/${uid}`)
}

/**
 * Site web : synchronise avec le profil du code d'accès enregistré sur l'appareil.
 * À rappeler après la saisie d'un nouveau code.
 */
export async function startWebSync() {
  const w = webNow()
  if (!w.sync || !w.token) { stopMeta?.(); store = null; setStatus({ state: 'off' }); return }
  // Nouveau compte sur cet appareil : on oublie l'état de synchronisation précédent.
  const profile = hashString('profile:' + w.token)
  if (local.get(K.profile) !== profile) {
    for (const k of [K.hash, K.remoteAt, K.changedAt]) local.set(k, '')
    local.set(K.profile, profile)
  }
  await connect(webStore(), 'p')
}

/** Envoie immédiatement les dernières modifications (fin d'un bloc de la séance…). */
export async function saveNow() {
  if (!store) return
  clearTimeout(timer)
  local.set(K.changedAt, String(Date.now()))
  await push()
}

/** Bouton « Synchroniser maintenant ». */
export async function syncNow() {
  if (!store) return
  const m = await store.doc(`${colPath}/meta`).get().catch(() => null)
  await reconcile(m?.exists ? (m.data() as unknown as Meta) : null)
}
