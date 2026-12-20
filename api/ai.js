import { json, fail, readBody, validCode, aiConfigured } from './_lib.js'

const MODELS = new Set(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'])

/**
 * Correction par IA : la clé de l'API Claude reste sur le serveur.
 * POST {code, model, system, user, schema} → l'objet JSON produit par le modèle.
 */
export async function POST(request) {
  const body = await readBody(request)
  if (!body) return fail('bad_request', 400)
  if (!validCode(body.code)) return fail('bad_code', 403)
  if (!aiConfigured()) return fail('not_configured', 503)
  const { system, user, schema } = body
  if (typeof system !== 'string' || typeof user !== 'string' || typeof schema !== 'object' || system.length + user.length > 60_000) return fail('bad_request', 400)
  const model = MODELS.has(body.model) ? body.model : 'claude-opus-5-5'
  const fallback = model !== 'claude-haiku-5-5'
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
      ...(fallback ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}),
    },
    body: JSON.stringify({
      model,
      max_tokens: 8000,
      system,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
      ...(fallback ? { fallbacks: 'default' } : {}),
    }),
  }).catch(() => null)
  if (!res) return fail('upstream_error', 502)
  const out = await res.json().catch(() => null)
  if (!res.ok) {
    const code = res.status === 401 ? 'server_key' : res.status === 429 ? 'rate_limited' : res.status >= 500 ? 'upstream_error' : 'bad_request'
    return fail(code, res.status === 429 ? 429 : 502, out?.error?.message ?? '')
  }
  if (out.stop_reason === 'refusal') return fail('refused', 422)
  if (out.stop_reason === 'max_tokens') return fail('prompt_too_large', 422)
  const text = (out.content ?? []).map((b) => (b.type === 'text' ? b.text : '')).join('')
  try { return json({ result: JSON.parse(text) }) } catch { return fail('invalid_json', 502) }
}
