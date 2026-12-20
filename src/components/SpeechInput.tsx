import { useEffect, useRef, useState } from 'react'
import { startListening, sttSupported, recorderSupported, startRecording, sttErrorMessage, type Listener } from '../lib/speech'
import { inArtifact, useCaps } from '../lib/platform'

const DICTATION_ERRORS: Record<string, string> = {
  not_granted: 'Dictée refusée pour cette page : vous pouvez la réactiver dans le menu Permissions de la page, ou taper votre réponse.',
  unavailable: "La dictée n'est pas disponible ici : tapez votre réponse.",
  rate_limited: 'Le micro est déjà utilisé. Réessayez dans un instant.',
  upstream_error: 'Le micro ou le service de dictée a eu un problème. Réessayez.',
  time_limit: 'Durée maximale atteinte.',
}

/**
 * Réponse orale avec transcription.
 * - Page publiée sur claude.ai : dictée de la plateforme (Chrome, application de bureau).
 * - Fichier HTML / site web : reconnaissance vocale du navigateur + enregistrement pour se réécouter.
 * Partout : la réponse peut aussi être tapée.
 */
export function SpeechInput({ value, onChange, onDuration }: { value: string; onChange: (t: string) => void; onDuration?: (s: number) => void }) {
  const caps = useCaps()
  const dictation = inArtifact ? caps.dictation ?? null : null
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const [audio, setAudio] = useState('')
  const [seconds, setSeconds] = useState(0)
  const listener = useRef<Listener | null>(null)
  const recorder = useRef<{ stop: () => Promise<string> } | null>(null)
  const started = useRef(0)
  const base = useRef('')
  const valueRef = useRef(value)
  const onChangeRef = useRef(onChange)
  const onDurationRef = useRef(onDuration)
  valueRef.current = value
  onChangeRef.current = onChange
  onDurationRef.current = onDuration

  useEffect(() => {
    if (!listening) return
    const id = setInterval(() => setSeconds(Math.round((Date.now() - started.current) / 1000)), 500)
    return () => clearInterval(id)
  }, [listening])
  useEffect(() => () => { listener.current?.stop(); recorder.current?.stop() }, [])

  // Dictée claude.ai : abonnement unique aux événements.
  useEffect(() => {
    if (!dictation) return
    const offFinal = dictation.onFinal(({ text }) => {
      const cur = valueRef.current
      const next = cur ? cur + text : text.trimStart()
      valueRef.current = next
      onChangeRef.current(next)
    })
    const offPartial = dictation.onPartial(({ text }) => setInterim(text))
    const offState = dictation.onState(({ state, reason }) => {
      const on = state !== 'idle'
      setListening(on)
      if (!on) {
        setInterim('')
        onDurationRef.current?.(Math.round((Date.now() - started.current) / 1000))
        if (reason && DICTATION_ERRORS[reason]) setError(DICTATION_ERRORS[reason])
      }
    })
    return () => { offFinal(); offPartial(); offState(); dictation.stop().catch(() => {}) }
  }, [dictation])

  const startDictation = () => {
    // Appel synchrone depuis le clic : exigé par la plateforme.
    setError('')
    started.current = Date.now()
    setSeconds(0)
    dictation!.start({ language: 'en' }).catch((e: { code?: string }) => {
      if (e?.code && e.code !== 'stopped' && e.code !== 'dismissed') setError(DICTATION_ERRORS[e.code] ?? 'Dictée impossible. Tapez votre réponse.')
    })
  }

  const startBrowser = async () => {
    setError('')
    setAudio('')
    base.current = value ? value + ' ' : ''
    started.current = Date.now()
    setSeconds(0)
    if (recorderSupported) {
      try { recorder.current = await startRecording() } catch { setError("Micro refusé : autorisez l'accès au micro dans le navigateur."); return }
    }
    listener.current = startListening(
      (final, inter) => { onChange((base.current + final).trim()); setInterim(inter) },
      (err) => { if (err) { setError(sttErrorMessage(err)); setListening(false); setInterim('') } },
    )
    if (!listener.current && !recorder.current) { setError("La transcription automatique n'est pas disponible sur ce navigateur : ouvrez le site dans Chrome ou Safari, ou tapez votre réponse."); return }
    setListening(true)
  }
  const stopBrowser = async () => {
    listener.current?.stop()
    listener.current = null
    setListening(false)
    setInterim('')
    onDuration?.(Math.round((Date.now() - started.current) / 1000))
    if (recorder.current) { setAudio(await recorder.current.stop()); recorder.current = null }
  }

  const canTalk = dictation ? true : sttSupported || recorderSupported
  const start = dictation ? startDictation : startBrowser
  const stop = dictation ? () => { dictation.stop().catch(() => {}) } : stopBrowser

  return (
    <div className="space-y-2">
      {canTalk && (
        <div className="flex flex-wrap items-center gap-2">
          {!listening
            ? <button type="button" className="btn-primary" onClick={start}>🎙️ {value ? 'Continuer à parler' : 'Parler (en anglais)'}</button>
            : <button type="button" className="btn bg-red-600 text-white" onClick={stop}>⏹ Arrêter ({seconds}s)</button>}
          {listening && <span className="inline-flex items-center gap-1 text-sm text-red-600"><span className="h-2 w-2 animate-pulse rounded-full bg-red-600" /> J'écoute…</span>}
        </div>
      )}
      {!canTalk && (
        <p className="muted text-xs">
          {inArtifact
            ? caps.ready ? "La dictée n'est pas proposée dans cette vue (application mobile Claude, Safari ou Firefox). Ouvrez la page dans Chrome pour parler, ou tapez votre réponse." : 'Préparation du micro…'
            : "La transcription automatique n'est pas disponible sur ce navigateur : ouvrez le site dans Chrome (Android, ordinateur) ou Safari (iPhone), pas dans WhatsApp ou Facebook. Vous pouvez aussi taper votre réponse."}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <textarea id="spoken-answer" className="input min-h-32" value={value + (interim ? ' ' + interim : '')} onChange={(e) => onChange(e.target.value)} placeholder="La transcription apparaît ici (vous pouvez la corriger ou taper directement)…" />
      {audio && <audio controls src={audio} className="w-full" />}
    </div>
  )
}
