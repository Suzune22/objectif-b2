import { json, fail, readBody, validCode, profileOf, redis } from './_lib.js'

const ID = /^[A-Za-z0-9_.:-]{1,80}$/
const MAX_DOC = 400_000

/**
 * Stockage de la progression : un hachage Redis par profil, un champ par document
 * (« meta » + morceaux « chunk-<table>-<n> », comme la sauvegarde dans le compte Claude).
 * POST {code, op: 'get'|'set'|'delete'|'list', id?, data?}
 */
export async function POST(request) {
  const body = await readBody(request)
  if (!body) return fail('bad_request', 400)
  if (!validCode(body.code)) return fail('bad_code', 403)
  const key = `b2:${profileOf(body.code)}`
  const { op, id } = body
  if (op !== 'list' && !(typeof id === 'string' && ID.test(id))) return fail('bad_request', 400)
  try {
    if (op === 'get') {
      const v = await redis('HGET', key, id)
      return json(v == null ? { exists: false } : { exists: true, data: JSON.parse(v) })
    }
    if (op === 'set') {
      const v = JSON.stringify(body.data ?? {})
      if (v.length > MAX_DOC) return fail('too_large', 413)
      await redis('HSET', key, id, v)
      return json({ ok: true })
    }
    if (op === 'delete') {
      await redis('HDEL', key, id)
      return json({ ok: true })
    }
    if (op === 'list') {
      const flat = (await redis('HGETALL', key)) ?? []
      const docs = []
      for (let i = 0; i < flat.length; i += 2) docs.push({ id: flat[i], data: JSON.parse(flat[i + 1]) })
      return json({ docs })
    }
    return fail('bad_request', 400)
  } catch (e) {
    return fail(e.code ?? 'storage_error', e.code === 'not_configured' ? 503 : 502)
  }
}
