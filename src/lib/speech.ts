/** Synthèse et reconnaissance vocales du navigateur (Web Speech API) + enregistrement audio. */
import { capsNow, inArtifact } from './platform'

/** Synthèse vocale du navigateur. */
export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

/**
 * Voix Claude (page publiée sur claude.ai) : utilisée seulement si le navigateur n'a pas de voix
 * pour la langue demandée ou pas de synthèse vocale du tout.
 */
function claudeVoiceFor(lang: string) {
  const t = capsNow().tts
  if (!t) return null
  if (!ttsSupported) return t
  const voices = speechSynthesis.getVoices()
  if (!voices.length) return t
  return voices.some((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())) ? null : t
}

/** Vrai si un bouton « écouter » peut fonctionner ici. */
export const canSpeak = () => ttsSupported || !!capsNow().tts

const vlang = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase()

/** Voix « gadget » d'Apple et voix de synthèse très robotiques : jamais proposées. */
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|fred|espeak|pipe organ/i

/** Note de qualité : voix neuronales et voix Google / Apple « améliorées » d'abord. */
export function voiceScore(v: SpeechSynthesisVoice): number {
  const n = v.name
  let s = 0
  if (/natural|neural|online|premium|enhanced|améliorée/i.test(n)) s += 60
  if (/google/i.test(n)) s += 45
  if (/samantha|daniel|karen|moira|serena|arthur|martha|tessa|aria|jenny|guy|libby|sonia|ryan/i.test(n)) s += 30
  const l = vlang(v)
  if (l === 'en-gb') s += 12
  else if (l === 'en-us') s += 10
  else if (/^en-(au|ie|ca|nz)/.test(l)) s += 5
  if (v.default) s += 3
  if (/compact|eloquence|microsoft (david|zira|mark|hazel|george|susan)(?! .*online)/i.test(n)) s -= 25
  return s
}

/** Voix anglaises de l'appareil, de la plus naturelle à la moins naturelle. */
export function englishVoices(): SpeechSynthesisVoice[] {
  if (!ttsSupported) return []
  return speechSynthesis.getVoices()
    .filter((v) => vlang(v).startsWith('en') && !NOVELTY.test(v.name))
    .sort((a, b) => voiceScore(b) - voiceScore(a))
}

/** Les voix se chargent de façon asynchrone sur Chrome/Android. */
export function onVoicesReady(cb: () => void) {
  if (!ttsSupported) return () => {}
  speechSynthesis.addEventListener('voiceschanged', cb)
  cb()
  return () => speechSynthesis.removeEventListener('voiceschanged', cb)
}

export interface SpeakOptions { rate?: number; voiceURI?: string; lang?: string; onEnd?: () => void; onBoundary?: (charIndex: number) => void }

export function speak(text: string, opts: SpeakOptions = {}) {
  const lang = opts.lang ?? 'en-GB'
  const claude = claudeVoiceFor(lang)
  if (claude) {
    stopSpeaking()
    const done = () => opts.onEnd?.()
    claude.speak(text.slice(0, 2000), { rate: Math.min(1.5, Math.max(0.7, opts.rate ?? 0.9)), language: lang.slice(0, 2) }).then(done, done)
    return
  }
  if (!ttsSupported) return
  const id = ++run
  paused = null
  speechSynthesis.cancel()
  // Chrome Android reste parfois bloqué en pause après une interruption.
  try { speechSynthesis.resume() } catch { /* sans effet ailleurs */ }
  // Chrome sur ordinateur coupe les lectures de plus de ~15 s : on découpe seulement les longs textes.
  const chunks = text.length > 220 ? (text.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [text]) : [text]
  const all = speechSynthesis.getVoices()
  const wanted = (opts.lang ?? 'en-GB').slice(0, 2).toLowerCase()
  const voice = all.find((v) => v.voiceURI === opts.voiceURI)
    ?? (wanted === 'en' ? englishVoices()[0] : all.find((v) => vlang(v).startsWith(wanted)))
  // Phrases lues une par une : chaque nouvelle lecture ou arrêt change `run`, ce qui empêche
  // la suite de partir (sur Chrome Android, cancel() ne vide pas toujours la file d'attente).
  const offsets: number[] = []
  let offset = 0
  for (const c of chunks) { offsets.push(offset); offset += c.length }
  const say = (i: number) => {
    if (id !== run) return
    if (i >= chunks.length) { if (id === run) { current = null; opts.onEnd?.() } return }
    const u = new SpeechSynthesisUtterance(chunks[i].trim())
    // Android donne parfois « en_GB » : sans tiret, Chrome ignore la langue et lit avec la voix française du téléphone.
    u.lang = (voice?.lang ?? opts.lang ?? 'en-GB').replace('_', '-')
    if (voice) u.voice = voice
    u.rate = opts.rate ?? 0.9
    u.onboundary = (e) => { if (id === run) opts.onBoundary?.(offsets[i] + e.charIndex) }
    let next = false
    const go = () => { if (next) return; next = true; if (id === run && current) current.index = i + 1; say(i + 1) }
    u.onend = go
    u.onerror = go
    if (current) current.index = i
    speechSynthesis.speak(u)
  }
  current = { id, index: 0, chunks, opts }
  say(0)
}

let run = 0
let current: { id: number; index: number; chunks: string[]; opts: SpeakOptions } | null = null
let paused: { chunks: string[]; index: number; opts: SpeakOptions } | null = null

/** Met la lecture en pause (reprise à la phrase en cours avec resumeSpeaking). */
export function pauseSpeaking(): boolean {
  if (!current) return false
  paused = { chunks: current.chunks, index: current.index, opts: current.opts }
  run++
  current = null
  if (ttsSupported) speechSynthesis.cancel()
  return true
}

/** Reprend une lecture mise en pause, au début de la phrase interrompue. */
export function resumeSpeaking(): boolean {
  if (!paused) return false
  const { chunks, index, opts } = paused
  paused = null
  speak(chunks.slice(index).join(' '), opts)
  return true
}

export function stopSpeaking() {
  run++
  current = null
  paused = null
  if (ttsSupported) speechSynthesis.cancel()
  capsNow().tts?.stop().catch(() => {})
}

// --- Reconnaissance vocale ---
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean
  start(): void; stop(): void; abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
const RecognitionCtor: (new () => Recognition) | undefined =
  typeof window !== 'undefined' ? ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => Recognition) | undefined : undefined

/** Reconnaissance vocale du navigateur ; bloquée dans la page publiée (on y utilise la dictée de claude.ai). */
export const sttSupported = !!RecognitionCtor && !inArtifact

export interface Listener { stop(): void }

/** Démarre une dictée continue ; onText reçoit (texte final cumulé, texte provisoire). */
export function startListening(onText: (finalText: string, interim: string) => void, onStop: (error?: string) => void, lang = 'en-US'): Listener | null {
  if (!RecognitionCtor) return null
  const rec = new RecognitionCtor()
  rec.lang = lang
  rec.continuous = true
  rec.interimResults = true
  let finalText = ''
  let stopped = false
  rec.onresult = (e) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]
      if (r.isFinal) finalText += r[0].transcript.trim() + ' '
      else interim += r[0].transcript
    }
    onText(finalText.trim(), interim)
  }
  rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') { stopped = true; onStop(e.error) } }
  // Android arrête la reconnaissance après un silence : on relance tant que l'utilisateur n'a pas cliqué sur Stop.
  rec.onend = () => { if (!stopped) { try { rec.start() } catch { onStop() } } else onStop() }
  try { rec.start() } catch { return null }
  return { stop: () => { stopped = true; rec.stop() } }
}

// --- Enregistrement audio (pour se réécouter) ---
/** Sur téléphone, le micro ne peut pas servir à la fois à l'enregistrement et à la transcription. */
export const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
export const recorderSupported = typeof window !== 'undefined' && !inArtifact && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined' && !(isMobile && sttSupported)

const STT_ERRORS: Record<string, string> = {
  'not-allowed': "Micro refusé : autorisez l'accès au micro pour ce site (icône du cadenas dans la barre d'adresse).",
  'service-not-allowed': "La reconnaissance vocale est bloquée sur ce navigateur : ouvrez le site dans Chrome ou Safari.",
  'audio-capture': 'Aucun micro détecté ou micro déjà utilisé par une autre application.',
  network: 'La reconnaissance vocale a besoin d’Internet : vérifiez la connexion.',
  'language-not-supported': "L'anglais n'est pas disponible pour la dictée sur cet appareil.",
}
export const sttErrorMessage = (code: string) => STT_ERRORS[code] ?? `Reconnaissance interrompue (${code}). Réessayez ou tapez votre réponse.`

export async function startRecording(): Promise<{ stop: () => Promise<string> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const rec = new MediaRecorder(stream)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => chunks.push(e.data)
  rec.start()
  return {
    stop: () => new Promise((resolve) => {
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        resolve(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })))
      }
      rec.stop()
    }),
  }
}

export const wordCount = (s: string) => (s.trim().match(/\S+/g) ?? []).length
