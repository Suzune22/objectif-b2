import { json, fail, readBody, redis, validCode, profileOf, newToken, accountKey, dataKey, TOKEN } from './_lib.js'

/**
 * Comptes de sauvegarde automatiques.
 * POST {op: 'create', code?} → {token} : crée l'espace en ligne d'un nouvel appareil, sans rien demander.
 *   Avec un code d'accès valide, renvoie toujours le même jeton (reprend la progression déjà liée à ce code).
 * POST {op: 'check', token} → {ok} : vérifie un lien « ajouter un appareil ».
 */
export async function POST(request) {
  const body = await readBody(request)
  if (!body) return fail('bad_request', 400)
  try {
    if (body.op === 'check') {
      if (typeof body.token !== 'string' || !TOKEN.test(body.token)) return fail('bad_token', 400)
      return (await redis('EXISTS', accountKey(body.token))) ? json({ ok: true }) : fail('bad_token', 404)
    }
    if (body.op === 'create') {
      // Limite anti-abus : 30 créations par heure et par adresse IP.
      const ip = (request.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim()
      const rl = `b2rl:${ip}:${Math.floor(Date.now() / 3_600_000)}`
      const n = await redis('INCR', rl)
      if (n === 1) await redis('EXPIRE', rl, 3700)
      if (n > 30) return fail('rate_limited', 429)
      const code = validCode(body.code) ? body.code : null
      const token = newToken(code)
      await redis('SET', accountKey(token), String(Date.now()), 'NX')
      // Ancienne sauvegarde liée au code (version précédente) : déplacée vers le compte.
      if (code) {
        const old = `b2:${profileOf(code)}`
        if ((await redis('EXISTS', old)) && !(await redis('EXISTS', dataKey(token)))) await redis('RENAME', old, dataKey(token))
      }
      return json({ token })
    }
    return fail('bad_request', 400)
  } catch (e) {
    return fail(e.code ?? 'storage_error', e.code === 'not_configured' ? 503 : 502)
  }
}
