import { json, fail, readBody, validCode, aiConfigured, syncConfigured, codes } from './_lib.js'

/** GET : ce que le serveur sait faire. POST {code} : vérifie un code d'accès. */
export function GET() {
  return json({ ai: aiConfigured(), sync: syncConfigured(), codes: codes().length > 0 })
}

export async function POST(request) {
  const body = await readBody(request)
  if (!codes().length) return fail('not_configured', 503)
  if (!validCode(body?.code)) return fail('bad_code', 403)
  return json({ ok: true, ai: aiConfigured(), sync: syncConfigured() })
}
