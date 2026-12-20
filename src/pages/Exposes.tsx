import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { exposes, type Expose } from '../lib/content'
import { useSettings } from '../lib/settings'
import { interviewFeedback, explainError, type InterviewFeedback } from '../lib/ai'
import { speak, stopSpeaking, canSpeak, wordCount } from '../lib/speech'
import { logTime } from '../lib/stats'
import { toISODate, formatFr } from '../lib/dates'
import { SpeechInput } from '../components/SpeechInput'
import { InterviewFeedbackView } from '../components/Feedback'
import { AiButton } from '../components/AiButton'
import { useAi } from '../lib/useAi'
import { PageTitle, SpeakButton, useTts, useStopSpeechOnUnmount } from '../components/ui'

/** Préfixe des réponses d'exposé enregistrées dans la table des entretiens. */
export const EXPOSE_PREFIX = 'expose:'

/** Part des mots du modèle que l'on retrouve dans sa propre version (0..1). */
export function coverage(model: string, mine: string): number {
  const words = (s: string) => s.toLowerCase().match(/[a-z']+/g) ?? []
  const target = new Set(words(model).filter((w) => w.length > 3))
  if (!target.size) return 0
  const said = new Set(words(mine))
  let n = 0
  for (const w of target) if (said.has(w)) n++
  return n / target.size
}

/** Exposé du jour (bonus de la séance) : un exposé différent chaque jour. */
export function exposeOfDay(dayIndex: number): Expose {
  return exposes[((dayIndex % exposes.length) + exposes.length) % exposes.length]
}

export default function Exposes() {
  const [current, setCurrent] = useState<Expose | null>(null)
  const done = useLiveQuery(() => db.interviews.where('questionId').startsWith(EXPOSE_PREFIX).toArray(), [])
  useStopSpeechOnUnmount()
  if (current) {
    return (
      <div>
        <button className="btn-ghost -ml-2 mb-2 px-2" onClick={() => { stopSpeaking(); setCurrent(null) }}>← Exposés</button>
        <ExposeView key={current.id} e={current} />
      </div>
    )
  }
  return (
    <div>
      <PageTitle title="Exposés" subtitle="8 exposés modèles à écouter, répéter puis présenter vous-même" />
      <p className="card mb-4 text-sm">🎤 Méthode : 1. écoutez l'exposé en entier ; 2. répétez chaque phrase après la voix ; 3. masquez le texte et présentez-le au micro avec vos propres mots ; 4. demandez un retour à l'IA.</p>
      <ul className="space-y-2">
        {exposes.map((e) => {
          const n = done?.filter((d) => d.questionId === EXPOSE_PREFIX + e.id).length ?? 0
          return (
            <li key={e.id}>
              <button className="card flex w-full items-center gap-3 text-left" onClick={() => setCurrent(e)}>
                <span className="text-3xl" aria-hidden="true">{e.icon}</span>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{e.title}</span><span className="muted block">{e.skillFr}</span></span>
                {n > 0 && <span className="chip text-emerald-700 dark:text-emerald-300">✓ {n}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function ExposeView({ e, onDone }: { e: Expose; onDone?: () => void }) {
  const s = useSettings()
  const ai = useAi()
  const { rate: baseRate, voiceURI } = useTts()
  const [rate, setRate] = useState<number | null>(null)
  const [playing, setPlaying] = useState<number | null>(null)
  const [showFr, setShowFr] = useState(false)
  const [hideEn, setHideEn] = useState(false)
  const [text, setText] = useState('')
  const [secs, setSecs] = useState(0)
  const [fb, setFb] = useState<InterviewFeedback | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const run = useRef(0)
  const history = useLiveQuery(() => db.interviews.where('questionId').equals(EXPOSE_PREFIX + e.id).reverse().sortBy('date'), [e.id])
  const r = rate ?? baseRate
  const model = e.lines.map((l) => l.en).join(' ')
  useEffect(() => () => { run.current++ }, [])

  const playFrom = (i: number) => {
    const id = ++run.current
    const step = (k: number) => {
      if (id !== run.current) return
      if (k >= e.lines.length) { setPlaying(null); return }
      setPlaying(k)
      speak(e.lines[k].en, { rate: r, voiceURI, onEnd: () => setTimeout(() => step(k + 1), 600) })
    }
    step(i)
  }
  const stop = () => { run.current++; stopSpeaking(); setPlaying(null) }

  const save = async (feedback?: InterviewFeedback) => {
    await db.interviews.add({ date: toISODate(), questionId: EXPOSE_PREFIX + e.id, transcript: text, feedback: feedback ? JSON.stringify(feedback) : undefined })
    await logTime('expose', Math.max(2, Math.round(secs / 60) + 3))
    setSaved(true)
  }
  const ask = async () => {
    if (!s || !ai.mode) return
    setLoading(true); setError('')
    try {
      const r2 = await interviewFeedback(s.apiKey, s.aiModel, `Give a short oral presentation (about 1 minute) entitled "${e.title}". A model version is: ${model}`, text, secs)
      setFb(r2); await save(r2)
    } catch (err) { setError(explainError(err)) } finally { setLoading(false) }
  }
  const cov = text ? Math.round(coverage(model, text) * 100) : 0

  return (
    <div className="space-y-4">
      {onDone ? <p className="font-semibold">{e.icon} {e.title} <span className="chip">{e.skillFr}</span></p> : <PageTitle title={`${e.icon} ${e.title}`} subtitle={e.skillFr} />}
      <section className="card space-y-3">
        {canSpeak() ? (
          <div className="flex flex-wrap items-center gap-2">
            {playing === null ? <button className="btn-primary" onClick={() => playFrom(0)}>▶ Écouter l’exposé</button> : <button className="btn-secondary" onClick={stop}>⏹ Stop</button>}
            <label className="flex items-center gap-2 text-sm">Vitesse
              <select className="input w-auto py-1" value={r} onChange={(ev) => setRate(Number(ev.target.value))}>
                {[0.6, 0.7, 0.8, 0.9, 1, 1.1].map((v) => <option key={v} value={v}>{v}×</option>)}
              </select>
            </label>
          </div>
        ) : <p className="text-sm text-red-600">La synthèse vocale n'est pas disponible sur ce navigateur : lisez le texte à voix haute.</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <label className="flex min-h-10 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={showFr} onChange={() => setShowFr(!showFr)} /> Traduction</label>
          <label className="flex min-h-10 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={hideEn} onChange={() => setHideEn(!hideEn)} /> Masquer l’anglais (défi mémoire)</label>
        </div>
        <ol className="space-y-2">
          {e.lines.map((l, i) => (
            <li key={i} className={`flex items-start gap-2 rounded-xl p-2 ${playing === i ? 'bg-brand-50 dark:bg-slate-800' : ''}`} aria-current={playing === i ? 'true' : undefined}>
              <span className="muted w-5 shrink-0 pt-1 text-right text-xs">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className={`en block ${hideEn && playing !== i ? 'select-none blur-sm' : ''}`}>{l.en}</span>
                {showFr && <span className="muted block text-sm">{l.fr}</span>}
              </span>
              <SpeakButton text={l.en} small />
            </li>
          ))}
        </ol>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">🎙️ À vous : présentez l’exposé</h2>
        <p className="muted">Parlez environ une minute. Gardez la structure, mais adaptez avec votre vraie expérience.</p>
        <SpeechInput value={text} onChange={setText} onDuration={setSecs} />
        <p className="muted">{wordCount(text)} mots{secs ? ` · ${secs} s` : ''}{text ? ` · idées clés reprises : ${cov} %` : ''}</p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          <AiButton className="btn-primary" label="Retour IA sur mon exposé" busyLabel="Analyse…" busy={loading} disabled={wordCount(text) < 20} onClick={ask} />
          {!saved && <button className="btn-secondary" disabled={wordCount(text) < 20} onClick={() => save()}>💾 Enregistrer mon exposé</button>}
        </div>
        {saved && <p className="text-sm text-emerald-600">Exposé enregistré ✓</p>}
        {fb && <InterviewFeedbackView fb={fb} />}
      </section>
      {onDone && <button className="btn-primary w-full" onClick={async () => { stop(); if (!saved) await logTime('expose', 10); onDone() }}>✓ Terminer l’exposé du jour</button>}

      {!onDone && history && history.length > 0 && (
        <section>
          <h2 className="h2 mb-2">Mes versions</h2>
          <ul className="space-y-2">{history.map((h) => {
            const f = h.feedback ? (JSON.parse(h.feedback) as InterviewFeedback) : null
            return <li key={h.id} className="card text-sm"><p className="muted">{formatFr(h.date)} {f && <span className="chip ml-1">{f.score}/10</span>}</p><p className="en mt-1 line-clamp-3">{h.transcript}</p></li>
          })}</ul>
        </section>
      )}
    </div>
  )
}
