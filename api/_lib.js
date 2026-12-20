/**
 * Outils communs aux fonctions serveur (Vercel).
 * Variables d'environnement (Vercel → Settings → Environment Variables) :
 * - ACCESS_CODES       : codes d'accès autorisés, séparés par des virgules (un code = un profil de progression) ;
 * - ANTHROPIC_API_KEY  : clé de l'API Claude pour la correction par IA ;
 * - KV_REST_API_URL / KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN) :
 *   base Upstash Redis ajoutée depuis Vercel → Storage, pour la synchronisation.
 */
import { createHash, timingSafeEqual } from 'node:crypto'

export const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
export const fail = (code, status, message = '') => json({ error: { code, message } }, status)

export function codes() {
  return (process.env.ACCESS_CODES ?? '').split(',').map((c) => c.trim()).filter(Boolean)
}

/** Compare le code reçu à la liste, en temps constant. */
export function validCode(code) {
  if (typeof code !== 'string' || !code.trim()) return false
  const a = createHash('sha256').update(code.trim()).digest()
  return codes().some((c) => timingSafeEqual(a, createHash('sha256').update(c).digest()))
}

/** Identifiant de profil dérivé du code (le code lui-même n'est jamais stocké). */
export const profileOf = (code) => createHash('sha256').update('objectif-b2:' + code.trim()).digest('hex').slice(0, 32)

function redisConf() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? { url: url.replace(/\/$/, ''), token } : null
}
export const syncConfigured = () => !!redisConf()
export const aiConfigured = () => !!process.env.ANTHROPIC_API_KEY

/** Exécute une commande Redis via l'API REST d'Upstash. */
export async function redis(...command) {
  const conf = redisConf()
  if (!conf) throw Object.assign(new Error('sync not configured'), { code: 'not_configured' })
  const res = await fetch(conf.url, { method: 'POST', headers: { Authorization: `Bearer ${conf.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(command) })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || body.error) throw Object.assign(new Error(body.error ?? `redis ${res.status}`), { code: 'storage_error' })
  return body.result
}

export async function readBody(request) {
  try { return await request.json() } catch { return null }
}
