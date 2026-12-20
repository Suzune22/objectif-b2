import { describe, expect, it, vi, afterEach } from 'vitest'
import { correctWriting, interviewFeedback, explainError } from './ai'

const feedback = { band: 5.5, cefr: 'B1+', summaryFr: 'Bien.', criteria: [], errors: [], improvedVersion: 'Text.', tipsFr: ['a'] }
function mockApi(body: unknown, stop = 'end_turn', status = 200) {
  const calls: { url: string; headers: Headers; body: Record<string, unknown> }[] = []
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) })
    const payload = status === 200
      ? { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: stop, stop_details: null, content: [{ type: 'text', text: JSON.stringify(body) }], usage: { input_tokens: 1, output_tokens: 1 } }
      : { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }
    return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } })
  }))
  return calls
}
afterEach(() => vi.unstubAllGlobals())

describe('module IA', () => {
  it('envoie une requête structurée avec repli serveur et renvoie la correction', async () => {
    const calls = mockApi(feedback)
    const fb = await correctWriting('sk-test', 'claude-opus-5-5', 'IELTS Task 2', 'Prompt', 'My text is here.')
    expect(fb.band).toBe(5.5)
    const c = calls[0]
    expect(c.url).toContain('/v1/messages')
    // Le SDK envoie la clé saisie en « Authorization: Bearer » (jamais un jeton d'environnement).
    expect(c.headers.get('authorization')).toBe('Bearer sk-test')
    expect(c.headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01')
    expect(c.body.model).toBe('claude-opus-5-5')
    expect(c.body.fallbacks).toBe('default')
    expect((c.body.output_config as { format: { type: string } }).format.type).toBe('json_schema')
  })
  it("n'envoie pas de repli serveur pour Haiku", async () => {
    const calls = mockApi({ score: 7, contentFr: '', grammarFr: '', fluencyFr: '', corrections: [], improvedAnswer: '', followUpQuestion: '' })
    const fb = await interviewFeedback('sk-test', 'claude-haiku-5-5', 'Why our company?', 'Because your company has expertise.', 30)
    expect(fb.score).toBe(7)
    expect(calls[0].body.fallbacks).toBeUndefined()
  })
  it('signale un refus du modèle', async () => {
    mockApi({}, 'refusal')
    await expect(correctWriting('sk', 'claude-opus-5-5', 't', 'p', 'x')).rejects.toThrow(/refusée/)
  })
  it('traduit une clé invalide en message français', async () => {
    mockApi({}, 'end_turn', 401)
    const err = await correctWriting('bad', 'claude-opus-5-5', 't', 'p', 'x').catch((e) => e)
    expect(explainError(err)).toMatch(/Clé API invalide/)
  })
})
