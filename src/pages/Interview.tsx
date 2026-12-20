import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { interview, type InterviewQ } from '../lib/content'
import { useSettings } from '../lib/settings'
import { interviewFeedback, explainError, type InterviewFeedback } from '../lib/ai'
import { speak, wordCount, canSpeak } from '../lib/speech'
import { logTime } from '../lib/stats'
import { toISODate, formatFr } from '../lib/dates'
import { SpeechInput } from '../components/SpeechInput'
import { InterviewFeedbackView } from '../components/Feedback'
import { AiButton } from '../components/AiButton'
import { useAi } from '../lib/useAi'
import { PageTitle, TranslationToggle, SpeakButton, useTts, useStopSpeechOnUnmount } from '../components/ui'

const SELF_CHECK = [
  'Ma réponse dure entre 45 secondes et 2 minutes',
  'J’ai donné un exemple concret ou un chiffre',
  'J’ai relié ma réponse au poste ou à l’entreprise',
  'J’ai utilisé au moins 2 connecteurs (first, moreover, for example…)',
  'J’ai terminé par une phrase de conclusion claire',
]

export default function Interview() {
  const [cat, setCat] = useState<string>('all')
  const [mock, setMock] = useState<InterviewQ[] | null>(null)
  const [mockIdx, setMockIdx] = useState(0)
  const [q, setQ] = useState<InterviewQ | null>(null)
  const history = useLiveQuery(() => db.interviews.orderBy('date').reverse().filter((h) => !h.questionId.startsWith('expose:')).limit(20).toArray(), [])
  useStopSpeechOnUnmount()

  const startMock = () => {
    const pickCat = (c: string, n: number) => interview.questions.filter((x) => x.cat === c).sort(() => Math.random() - 0.5).slice(0, n)
    const seq = [interview.questions[0], ...pickCat('motivation', 2), ...pickCat('technical', 2), ...pickCat('safety', 1), ...pickCat('future', 1), ...pickCat('personal', 1)]
    setMock(seq); setMockIdx(0); setQ(seq[0])
  }

  if (q) {
    return (
      <div>
        <button className="btn-ghost -ml-2 mb-2 px-2" onClick={() => { setQ(null); setMock(null) }}>← Questions</button>
        {mock && <p className="chip mb-2">Entretien complet · question {mockIdx + 1} / {mock.length}</p>}
        <QuestionPractice key={q.id} q={q} onNext={mock ? () => { if (mockIdx + 1 < mock.length) { setMockIdx(mockIdx + 1); setQ(mock[mockIdx + 1]) } else { setQ(null); setMock(null) } } : undefined} />
      </div>
    )
  }
  const list = interview.questions.filter((x) => cat === 'all' || x.cat === cat)
  return (
    <div>
      <PageTitle title="Simulateur d'entretien d'embauche" subtitle="Écoutez la question, répondez au micro, obtenez un retour" />
      <button className="btn-primary mb-4 w-full" onClick={startMock}>🎤 Entretien complet (8 questions, ≈ 15 min)</button>
      <div className="mb-3 flex gap-1 overflow-x-auto">
        {[{ id: 'all', label: 'Toutes' }, ...interview.categories].map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={`btn shrink-0 ${cat === c.id ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{c.label}</button>)}
      </div>
      <ul className="space-y-2">
        {list.map((x) => {
          const done = history?.some((h) => h.questionId === x.id)
          return (
            <li key={x.id}>
              <button className="card flex w-full items-center gap-3 text-left" onClick={() => setQ(x)}>
                <span className="en flex-1">{x.q}</span>{done && <span className="text-emerald-600">✓</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {history && history.length > 0 && (
        <section className="mt-6">
          <h2 className="h2 mb-2">Mes dernières réponses</h2>
          <ul className="space-y-2">{history.map((h) => {
            const fb = h.feedback ? (JSON.parse(h.feedback) as InterviewFeedback) : null
            return <li key={h.id} className="card text-sm"><p className="muted">{formatFr(h.date)} {fb && <span className="chip ml-1">{fb.score}/10</span>}</p><p className="en font-medium">{interview.questions.find((x) => x.id === h.questionId)?.q}</p><p className="en mt-1 line-clamp-3">{h.transcript}</p></li>
          })}</ul>
        </section>
      )}
    </div>
  )
}

function QuestionPractice({ q, onNext }: { q: InterviewQ; onNext?: () => void }) {
  const s = useSettings()
  const ai = useAi()
  const { rate, voiceURI } = useTts()
  const [text, setText] = useState('')
  const [secs, setSecs] = useState(0)
  const [fb, setFb] = useState<InterviewFeedback | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showSample, setShowSample] = useState(false)
  const [checks, setChecks] = useState<boolean[]>(SELF_CHECK.map(() => false))
  const [saved, setSaved] = useState(false)

  const save = async (feedback?: InterviewFeedback) => {
    await db.interviews.add({ date: toISODate(), questionId: q.id, transcript: text, feedback: feedback ? JSON.stringify(feedback) : undefined })
    await logTime('interview', Math.max(1, Math.round(secs / 60) + 2))
    setSaved(true)
  }
  const ask = async () => {
    if (!s || !ai.mode) return
    setLoading(true); setError('')
    try { const r = await interviewFeedback(s.apiKey, s.aiModel, q.q, text, secs); setFb(r); await save(r) } catch (e) { setError(explainError(e)) } finally { setLoading(false) }
  }
  return (
    <div className="space-y-3">
      <div className="card space-y-2">
        <p className="muted">Le recruteur demande :</p>
        <p className="en text-lg font-semibold">{q.q}</p>
        {canSpeak() && <div className="flex flex-wrap gap-2"><button className="btn-secondary" onClick={() => speak(q.q, { rate, voiceURI })}>🔊 Écouter la question</button></div>}
        <TranslationToggle fr={q.fr} />
        <p className="rounded-xl bg-sky-50 p-3 text-sm dark:bg-sky-950/40">💡 {q.tipFr}</p>
      </div>
      <SpeechInput value={text} onChange={setText} onDuration={setSecs} />
      <p className="muted">{wordCount(text)} mots{secs ? ` · ${secs} s · ≈ ${Math.round((wordCount(text) / Math.max(1, secs)) * 60)} mots/min` : ''}</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        <AiButton className="btn-primary" label="Retour IA (contenu, grammaire, fluidité)" busyLabel="Analyse…" busy={loading} disabled={wordCount(text) < 10} onClick={ask} />
        <button className="btn-secondary" onClick={() => setShowSample(!showSample)}>{showSample ? 'Masquer' : '📄 Voir une réponse modèle'}</button>
      </div>
      {showSample && <div className="card space-y-2"><div className="flex items-center gap-2"><p className="font-semibold">Réponse modèle</p><SpeakButton text={q.sample} small /></div><p className="en text-sm">{q.sample}</p><p className="muted text-xs">Adaptez-la à votre vraie situation : ne l'apprenez pas par cœur mot pour mot.</p></div>}
      {fb && <InterviewFeedbackView fb={fb} />}
      {!fb && wordCount(text) >= 10 && (
        <div className="card">
          <p className="mb-2 font-semibold">Auto-évaluation</p>
          {SELF_CHECK.map((c, i) => <label key={c} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={checks[i]} onChange={() => setChecks(checks.map((x, k) => (k === i ? !x : x)))} /> {c}</label>)}
          {!saved && <button className="btn-secondary mt-2 w-full" onClick={() => save()}>💾 Enregistrer ma réponse</button>}
        </div>
      )}
      {saved && <p className="text-sm text-emerald-600">Réponse enregistrée ✓</p>}
      {onNext && <button className="btn-primary w-full" onClick={onNext}>Question suivante →</button>}
    </div>
  )
}
