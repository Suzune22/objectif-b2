/**
 * Module IA optionnel : correction des écrits et retour sur l'entretien via l'API Claude.
 * La clé API reste dans le navigateur (IndexedDB) et n'est envoyée qu'à api.anthropic.com.
 */
import type Anthropic from '@anthropic-ai/sdk'
import { inArtifact, capsNow } from './platform'
import { webNow, serverAi } from './web'

export const AI_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (meilleure qualité, par défaut)' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (rapide, moins cher)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (très économique)' },
]

/** Le SDK (≈ 380 Ko) n'est téléchargé qu'au premier appel IA. */
async function client(apiKey: string): Promise<Anthropic> {
  const { default: AnthropicSDK } = await import('@anthropic-ai/sdk')
  // Appel direct depuis le navigateur : acceptable ici car c'est VOTRE clé, sur VOTRE appareil.
  // authToken: null → seule la clé saisie par l'utilisateur est utilisée, jamais un jeton d'environnement.
  return new AnthropicSDK({ apiKey, authToken: null, dangerouslyAllowBrowser: true })
}

/** Sans clé sur l'appareil, le site web passe par le serveur de l'application (clé gardée côté serveur). */
const useServer = (apiKey: string) => !apiKey && webNow().ai && webNow().valid

async function structured<T>(apiKey: string, model: string, system: string, user: string, schema: Record<string, unknown>): Promise<T> {
  if (useServer(apiKey)) return serverAi<T>(model, system, user, schema)
  const params = {
    model,
    max_tokens: 8000,
    system,
    messages: [{ role: 'user' as const, content: user }],
    output_config: { effort: 'medium' as const, format: { type: 'json_schema' as const, schema } },
  }
  // Repli automatique côté serveur si le modèle refuse (Opus / Sonnet 5.5) ; Haiku n'a pas ce mécanisme.
  const c = await client(apiKey)
  const res = model === 'claude-haiku-5-5'
    ? await c.beta.messages.create(params)
    : await c.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
  if (res.stop_reason === 'refusal') throw new Error("La demande a été refusée par le modèle. Reformulez votre texte et réessayez.")
  if (res.stop_reason === 'max_tokens') throw new Error('Réponse trop longue, interrompue. Réessayez avec un texte plus court.')
  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
  return JSON.parse(text) as T
}

/** Message d'erreur en français (le SDK étant chargé à la demande, on se base sur le code HTTP). */
const SAMPLE_ERRORS: Record<string, string> = {
  not_granted: "Vous n'avez pas autorisé cette page à utiliser Claude. Vous pouvez changer ce choix dans le menu Permissions de la page.",
  sampling_disabled: "Claude n'est pas disponible pour ce compte.",
  not_declared: "L'IA n'est pas activée pour cette page.",
  capability_disabled: "L'IA n'est pas disponible dans cette vue.",
  capability_removed: "L'IA n'est pas disponible dans cette vue. Mettez à jour l'application Claude ou ouvrez la page dans un navigateur.",
  rate_limited: "Limite d'utilisation de Claude atteinte pour le moment. Réessayez plus tard.",
  session_expired: 'Votre session claude.ai a expiré : reconnectez-vous puis réessayez.',
  refused: 'Claude a refusé cette demande. Reformulez votre texte puis réessayez.',
  empty_completion: "Claude n'a rien répondu. Réessayez avec un texte plus court.",
  invalid_json: "Réponse de l'IA illisible. Réessayez.",
  prompt_too_large: 'Texte trop long pour une seule correction : raccourcissez-le.',
  upstream_error: 'Erreur temporaire du service. Réessayez dans un instant.',
  cancelled: 'Analyse annulée.',
  unavailable: "L'IA n'est pas disponible ici.",
  bad_code: "Code d'accès refusé : saisissez-le de nouveau dans Paramètres.",
  not_configured: "La correction par IA n'est pas encore activée sur le serveur.",
  server_key: 'La clé API enregistrée sur le serveur est refusée par Anthropic : vérifiez ANTHROPIC_API_KEY dans Vercel.',
  bad_request: "Requête refusée par l'IA. Réessayez avec un texte plus court.",
  network: "Impossible de joindre le serveur. Vérifiez la connexion puis réessayez.",
  offline: "Pas de connexion Internet : la correction par IA reprendra en ligne.",
  server_error: 'Erreur du serveur. Réessayez dans un instant.',
  no_server: "Le serveur de l'application est introuvable.",
}

export function explainError(e: unknown): string {
  const err = e as { status?: number; name?: string; message?: string; code?: string }
  if (typeof err?.code === 'string' && SAMPLE_ERRORS[err.code]) return SAMPLE_ERRORS[err.code]
  if (err?.status === 401) return 'Clé API invalide. Vérifiez-la dans les Paramètres.'
  if (err?.status === 403) return "Cette clé n'a pas accès à ce modèle. Choisissez un autre modèle dans les Paramètres."
  if (err?.status === 404) return "Modèle introuvable pour cette clé. Choisissez un autre modèle dans les Paramètres."
  if (err?.status === 429) return 'Trop de requêtes ou crédit épuisé. Patientez une minute puis réessayez.'
  if (err?.status === 400) return `Requête refusée par l'API : ${err.message}`
  if (err?.status && err.status >= 500) return "L'API est momentanément indisponible. Réessayez dans quelques minutes."
  if (err?.name === 'APIConnectionError' || err?.name === 'APIConnectionTimeoutError' || !navigator.onLine) return "Impossible de joindre l'API (pas de connexion Internet ?)."
  if (err instanceof SyntaxError) return "Réponse de l'IA illisible. Réessayez."
  return err?.message ?? String(e)
}

// --- Correction d'écrit ---
export interface WritingFeedback {
  band: number
  cefr: string
  summaryFr: string
  criteria: { name: string; band: number; commentFr: string }[]
  errors: { original: string; correction: string; explanationFr: string }[]
  improvedVersion: string
  tipsFr: string[]
}

const writingSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['band', 'cefr', 'summaryFr', 'criteria', 'errors', 'improvedVersion', 'tipsFr'],
  properties: {
    band: { type: 'number', description: 'Note IELTS estimée de 1 à 9, par demi-points' },
    cefr: { type: 'string', description: 'Niveau CECR estimé : A1, A2, B1, B1+, B2, C1' },
    summaryFr: { type: 'string', description: 'Bilan global en français, 2 à 4 phrases, bienveillant et précis' },
    criteria: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['name', 'band', 'commentFr'], properties: { name: { type: 'string' }, band: { type: 'number' }, commentFr: { type: 'string' } } },
    },
    errors: {
      type: 'array',
      description: 'Les erreurs les plus importantes (10 maximum)',
      items: { type: 'object', additionalProperties: false, required: ['original', 'correction', 'explanationFr'], properties: { original: { type: 'string' }, correction: { type: 'string' }, explanationFr: { type: 'string' } } },
    },
    improvedVersion: { type: 'string', description: "Version améliorée du texte, au niveau visé, en gardant les idées de l'étudiant" },
    tipsFr: { type: 'array', items: { type: 'string' }, description: '3 conseils concrets en français' },
  },
}

const WRITING_SYSTEM = `You are an experienced IELTS examiner and English teacher for French-speaking students.
The learner is a French-speaking engineer or technician from Côte d'Ivoire working in mining, oil and gas, and energy, currently around CEFR A2–B1, who aims for B2 professional English (IELTS 5.5–6.0 equivalent) to work in international companies.
Assess the text honestly and kindly. Use the four official IELTS Writing criteria (Task Achievement/Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy) as the "criteria" items. For a technical proposal section or a professional email, use instead: Clarity, Professional style, Grammar, Persuasiveness — and estimate the band as if it were IELTS writing.
Write every explanation, comment and tip in simple French. Quote the student's original words exactly in "original". Focus on errors typical of French speakers (articles, false friends, tenses, prepositions).
The improved version must stay close to the student's ideas and be written at a solid B2 level, not C2.`

export async function correctWriting(apiKey: string, model: string, task: string, prompt: string, text: string): Promise<WritingFeedback> {
  const user = `Task type: ${task}\nPrompt: ${prompt}\n\nStudent's text (${text.trim().split(/\s+/).length} words):\n"""\n${text}\n"""`
  if (inArtifact) return normalizeWriting(await viaClaude(WRITING_SYSTEM, user, WRITING_FORMAT))
  return structured<WritingFeedback>(apiKey, model, WRITING_SYSTEM, user, writingSchema)
}

// --- Retour sur une réponse d'entretien ---
export interface InterviewFeedback {
  score: number
  contentFr: string
  grammarFr: string
  fluencyFr: string
  corrections: { original: string; correction: string; explanationFr: string }[]
  improvedAnswer: string
  followUpQuestion: string
}

const interviewSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['score', 'contentFr', 'grammarFr', 'fluencyFr', 'corrections', 'improvedAnswer', 'followUpQuestion'],
  properties: {
    score: { type: 'number', description: 'Note globale de 1 à 10' },
    contentFr: { type: 'string', description: 'Retour sur le contenu (pertinence, précision, structure), en français' },
    grammarFr: { type: 'string', description: 'Retour sur la grammaire et le vocabulaire, en français' },
    fluencyFr: { type: 'string', description: 'Retour sur la fluidité (longueur, hésitations, connecteurs, débit), en français' },
    corrections: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['original', 'correction', 'explanationFr'], properties: { original: { type: 'string' }, correction: { type: 'string' }, explanationFr: { type: 'string' } } } },
    improvedAnswer: { type: 'string', description: 'Réponse modèle en anglais, niveau B2, 100 à 180 mots, basée sur les idées du candidat' },
    followUpQuestion: { type: 'string', description: "Question de relance qu'un recruteur ou un responsable pourrait poser, en anglais" },
  },
}

const INTERVIEW_SYSTEM = `You are an experienced recruiter and technical manager in an international mining, oil and energy company, and also a supportive English coach for French speakers.
The candidate is a French-speaking engineer from Côte d'Ivoire answering a job interview question or giving a short professional presentation (exposé).
You receive an automatic speech-to-text transcript of the candidate's spoken answer: ignore missing punctuation and obvious transcription errors, but comment on real grammar mistakes, vocabulary, structure, relevance and fluency.
Judge what recruiters and managers value: a clear structure, concrete examples with figures (STAR method), technical accuracy explained simply, a strong safety attitude, and motivation linked to the company or the project.
Write all feedback in simple French; keep the improved answer and the follow-up question in English.`

export async function interviewFeedback(apiKey: string, model: string, question: string, transcript: string, seconds: number): Promise<InterviewFeedback> {
  const words = transcript.trim().split(/\s+/).filter(Boolean).length
  const user = `Interview question: ${question}\nAnswer duration: ${seconds} seconds (${words} words, about ${seconds ? Math.round((words / seconds) * 60) : 0} words per minute).\n\nTranscript:\n"""\n${transcript}\n"""`
  if (inArtifact) return normalizeInterview(await viaClaude(INTERVIEW_SYSTEM, user, INTERVIEW_FORMAT))
  return structured<InterviewFeedback>(apiKey, model, INTERVIEW_SYSTEM, user, interviewSchema)
}

/** Vérifie la clé avec un appel minimal. */
export async function testKey(apiKey: string, model: string) {
  const res = await (await client(apiKey)).messages.create({ model, max_tokens: 50, messages: [{ role: 'user', content: 'Reply with the single word: OK' }] })
  return res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim()
}

// --- IA intégrée de claude.ai (capacité « sample ») : aucune clé, utilise le compte Claude du lecteur ---

const WRITING_FORMAT = `Reply with ONLY one JSON object (no other text) with exactly these fields:
{"band": number (estimated IELTS band 1-9, half points allowed),
 "cefr": "A1" | "A2" | "B1" | "B1+" | "B2" | "C1",
 "summaryFr": string (2-4 sentences in French),
 "criteria": [{"name": string, "band": number, "commentFr": string}] (exactly 4 items),
 "errors": [{"original": string (exact words from the text), "correction": string, "explanationFr": string}] (the 10 most important at most),
 "improvedVersion": string (the text rewritten at a solid B2 level, same ideas),
 "tipsFr": [string, string, string]}`

const INTERVIEW_FORMAT = `Reply with ONLY one JSON object (no other text) with exactly these fields:
{"score": number (1-10),
 "contentFr": string, "grammarFr": string, "fluencyFr": string (feedback in French),
 "corrections": [{"original": string, "correction": string, "explanationFr": string}] (8 at most),
 "improvedAnswer": string (model answer in English, B2 level, 100-180 words, based on the candidate's ideas),
 "followUpQuestion": string (in English)}`

async function viaClaude(system: string, user: string, format: string): Promise<unknown> {
  const sample = capsNow().sample
  if (!sample) throw { code: 'unavailable' }
  return sample.json(`${system}\n\n${user}\n\n${format}`, { modelTier: 'default' })
}

const num = (v: unknown, min: number, max: number, def: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def }
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const arr = (v: unknown) => (Array.isArray(v) ? v : [])
const fix = (x: unknown) => { const o = (x ?? {}) as Record<string, unknown>; return { original: str(o.original), correction: str(o.correction), explanationFr: str(o.explanationFr) } }

/** La réponse JSON n'est pas validée par la plateforme : on vérifie chaque champ. */
export function normalizeWriting(raw: unknown): WritingFeedback {
  const o = (raw ?? {}) as Record<string, unknown>
  if (typeof o !== 'object' || (o.band === undefined && o.summaryFr === undefined)) throw { code: 'invalid_json' }
  return {
    band: num(o.band, 1, 9, 5),
    cefr: str(o.cefr) || '?',
    summaryFr: str(o.summaryFr),
    criteria: arr(o.criteria).map((c) => { const x = (c ?? {}) as Record<string, unknown>; return { name: str(x.name), band: num(x.band, 1, 9, 5), commentFr: str(x.commentFr) } }),
    errors: arr(o.errors).slice(0, 12).map(fix),
    improvedVersion: str(o.improvedVersion),
    tipsFr: arr(o.tipsFr).map(str).filter(Boolean),
  }
}

export function normalizeInterview(raw: unknown): InterviewFeedback {
  const o = (raw ?? {}) as Record<string, unknown>
  if (typeof o !== 'object' || (o.score === undefined && o.contentFr === undefined)) throw { code: 'invalid_json' }
  return {
    score: num(o.score, 1, 10, 5),
    contentFr: str(o.contentFr),
    grammarFr: str(o.grammarFr),
    fluencyFr: str(o.fluencyFr),
    corrections: arr(o.corrections).slice(0, 10).map(fix),
    improvedAnswer: str(o.improvedAnswer),
    followUpQuestion: str(o.followUpQuestion),
  }
}
