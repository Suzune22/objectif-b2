import { useEffect, useState, type ReactNode } from 'react'
import { Link } from '../lib/router'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSettings, getDayProgress, markBlockDone, type BlockId } from '../lib/settings'
import { buildSession } from '../lib/session'
import { toISODate, formatFr } from '../lib/dates'
import { logTime } from '../lib/stats'
import { plan, type TextItem, type DailyPrompt } from '../lib/content'
import { speak, stopSpeaking, pauseSpeaking, resumeSpeaking, canSpeak, wordCount } from '../lib/speech'
import { saveNow, useSyncStatus } from '../lib/cloud'
import { storageMode } from '../db/db'
import { useInstall } from '../lib/install'
import { onWeb } from '../lib/web'
import { useCaps } from '../lib/platform'
import { correctWriting, interviewFeedback, explainError, type WritingFeedback, type InterviewFeedback } from '../lib/ai'
import { db } from '../db/db'
import { Flashcards } from '../components/Flashcards'
import { Quiz } from '../components/Quiz'
import { TappableText } from '../components/TappableText'
import { SpeechInput } from '../components/SpeechInput'
import { WritingFeedbackView, InterviewFeedbackView } from '../components/Feedback'
import { AiButton } from '../components/AiButton'
import { useAi } from '../lib/useAi'
import { exposeOfDay } from './Exposes'
import { PageTitle, SpeakButton, TranslationToggle, useTts, useElapsedMinutes, useStopSpeechOnUnmount } from '../components/ui'

export default function Today() {
  const s = useSettings()
  const today = toISODate()
  const progress = useLiveQuery(() => getDayProgress(today), [today])
  const [open, setOpen] = useState<BlockId | null>(null)
  useStopSpeechOnUnmount()
  if (!s || !progress) return <p className="muted">Chargement…</p>
  const session = buildSession(today, s.startDate, s.level, s.newPerDay)
  const finish = async (block: BlockId, minutes: number, score?: number, kind: Parameters<typeof logTime>[0] = block as Parameters<typeof logTime>[0]) => {
    stopSpeaking()
    await logTime(kind, minutes, score)
    await markBlockDone(today, block)
    setOpen(null)
    saveNow().catch(() => {})
  }
  const blocks: { id: BlockId; title: string; subtitle: string; render: () => ReactNode; optional?: boolean }[] = [
    { id: 'vocab', title: '1. Vocabulaire · 15 min', subtitle: `Cartes mémoire SM-2 · thèmes : ${session.vocabThemes.slice(0, 3).join(', ')}`, render: () => <VocabBlock session={session} onDone={(m) => finish('vocab', m)} /> },
    { id: 'listening', title: '2. Écoute · 15 min', subtitle: session.listening.title, render: () => <ListeningBlock item={session.listening} onDone={(m, sc) => finish('listening', m, sc)} /> },
    { id: 'reading', title: '3. Lecture et grammaire · 15 min', subtitle: `${session.reading.title} · ${session.grammar.titleFr}`, render: () => <ReadingBlock session={session} onDone={(m, sc) => finish('reading', m, sc)} /> },
    { id: 'expression', title: '4. Expression · 15 min', subtitle: session.expression.mode === 'write' ? '✍️ Écrire un paragraphe' : '🎙️ Répondre à l’oral', render: () => <ExpressionBlock prompt={session.expression} onDone={(m) => finish('expression', m)} /> },
  ]

  const ex = exposeOfDay(session.info.daysSinceStart)
  const phase = plan.phases[session.info.phase - 1]
  return (
    <div>
      <PageTitle title="Séance du jour" subtitle={`${formatFr(today, { weekday: 'long', day: 'numeric', month: 'long' })} · Semaine ${session.info.index + 1} · Phase ${phase.id} (${phase.title})`} />
      <SaveStatus />
      {session.isRestDay && <p className="card mb-3 text-sm">🌴 Dimanche : jour de repos prévu (6 jours sur 7). Vous pouvez quand même étudier si vous le souhaitez.</p>}
      {!session.info.started && <p className="card mb-3 text-sm">⏳ Le plan officiel commence le {formatFr(s.startDate)}. Cette séance utilise le contenu de la semaine 1.</p>}
      <div className="space-y-3">
        {blocks.map((b) => (
          <section key={b.id} className="card p-0">
            <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => { stopSpeaking(); setOpen(open === b.id ? null : b.id) }} aria-expanded={open === b.id}>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${progress[b.id] ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{progress[b.id] ? '✓' : b.optional ? '★' : b.title[0]}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{b.title}</span>
                <span className="muted block truncate">{b.subtitle}</span>
              </span>
              <span className="text-slate-400">{open === b.id ? '▲' : '▼'}</span>
            </button>
            {open === b.id && <div className="border-t border-slate-200 p-4 dark:border-slate-800">{b.render()}</div>}
          </section>
        ))}
      </div>
      <Link to="exposes" className="card mt-3 flex items-center gap-3 text-left">
        <span className="text-2xl" aria-hidden="true">🎤</span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">Envie d’en faire plus ? Exposé</span><span className="muted block truncate">Suggestion du jour : {ex.icon} {ex.title}</span></span>
        <span className="text-slate-400">→</span>
      </Link>
      {['vocab', 'listening', 'reading', 'expression'].every((k) => progress[k as BlockId]) && (
        <div className="card mt-4 text-center"><p className="text-3xl">🎉</p><p className="font-semibold">Séance terminée ! Great job!</p><Link to="/" className="btn-secondary mt-3">Voir mes progrès</Link></div>
      )}
    </div>
  )
}

type Session = ReturnType<typeof buildSession>

function VocabBlock({ session, onDone }: { session: Session; onDone: (minutes: number) => void }) {
  const elapsed = useElapsedMinutes()
  return <Flashcards themes={session.vocabThemes} newPerDay={session.newPerDay} onFinish={() => onDone(elapsed())} />
}

export function ListeningPlayer({ item, stopSignal = 0 }: { item: TextItem; stopSignal?: number }) {
  const { rate: baseRate, voiceURI } = useTts()
  const [rate, setRate] = useState<number | null>(null)
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [plays, setPlays] = useState(0)
  useCaps()
  const r = rate ?? baseRate
  const done = () => setState('idle')
  const play = () => { setState('playing'); setPlays((p) => p + 1); speak(item.text, { rate: r, voiceURI, onEnd: done }) }
  const pause = () => { if (pauseSpeaking()) setState('paused'); else { stopSpeaking(); setState('idle') } }
  const resume = () => { if (resumeSpeaking()) setState('playing'); else play() }
  const stop = () => { stopSpeaking(); setState('idle') }
  useEffect(() => { if (stopSignal) stop() }, [stopSignal]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!canSpeak()) return <p className="text-sm text-red-600">La synthèse vocale n'est pas disponible sur ce navigateur : lisez le texte à la place.</p>
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
      <div className="flex flex-wrap items-center gap-2">
        {state === 'idle' && <button className="btn-primary" onClick={play}>▶ {plays ? 'Réécouter' : 'Écouter'}</button>}
        {state === 'playing' && <button className="btn-secondary" onClick={pause}>⏸ Pause</button>}
        {state === 'paused' && <button className="btn-primary" onClick={resume}>▶ Reprendre</button>}
        {state !== 'idle' && <button className="btn-secondary" onClick={stop}>⏹ Stop</button>}
        <label className="flex items-center gap-2 text-sm">Vitesse
          <select className="input w-auto py-1" value={r} onChange={(e) => setRate(Number(e.target.value))}>
            {[0.6, 0.7, 0.8, 0.9, 1, 1.1].map((v) => <option key={v} value={v}>{v}×</option>)}
          </select>
        </label>
        <span className="muted">Écoutes : {plays}</span>
      </div>
      <p className="muted mt-2 text-xs">Conseil : répondez aux questions pendant l’écoute ; la lecture s’arrête dès que vous avez tout répondu. Réécoutez ensuite si besoin, puis lisez le texte pour vérifier.</p>
    </div>
  )
}

function ListeningBlock({ item, onDone }: { item: TextItem; onDone: (minutes: number, score: number) => void }) {
  const [showText, setShowText] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const elapsed = useElapsedMinutes()
  return (
    <div className="space-y-4">
      <p className="font-semibold">🎧 {item.title} <span className="chip">{item.level}</span></p>
      <ListeningPlayer item={item} stopSignal={score === null ? 0 : 1} />
      <Quiz questions={item.questions} seed={item.id} onComplete={(sc) => setScore(sc)} />
      <button className="btn-secondary w-full" onClick={() => setShowText(!showText)}>{showText ? 'Masquer le texte' : '📄 Afficher le texte (transcription)'}</button>
      {showText && <div className="space-y-2"><TappableText text={item.text} /><TranslationToggle fr={item.fr} /></div>}
      <button className="btn-primary w-full" disabled={score === null} onClick={() => onDone(elapsed(), score ?? 0)}>{score === null ? 'Répondez aux questions pour terminer' : '✓ Terminer l’écoute'}</button>
    </div>
  )
}

function ReadingBlock({ session, onDone }: { session: Session; onDone: (minutes: number, score: number) => void }) {
  const [readScore, setReadScore] = useState<number | null>(null)
  const [gramScore, setGramScore] = useState<number | null>(null)
  const elapsed = useElapsedMinutes()
  const { reading: item, grammar: g } = session
  return (
    <div className="space-y-5">
      <article className="space-y-2">
        <div className="flex items-center justify-between gap-2"><p className="font-semibold">📖 {item.title} <span className="chip">{item.level}</span></p><SpeakButton text={item.text} small /></div>
        <TappableText text={item.text} />
        <TranslationToggle fr={item.fr} />
      </article>
      <Quiz questions={item.questions} seed={item.id} onComplete={(sc) => setReadScore(sc)} />
      <hr className="border-slate-200 dark:border-slate-800" />
      <section className="space-y-3">
        <p className="font-semibold">🧩 Grammaire : {g.titleFr} <span className="chip">{g.level}</span></p>
        <p className="en text-sm italic">{g.title}</p>
        <p className="rounded-xl bg-sky-50 p-3 text-sm leading-relaxed dark:bg-sky-950/40">{g.explanationFr}</p>
        <ul className="space-y-1">{g.examples.map((e) => <li key={e} className="en flex items-center gap-2 text-sm"><SpeakButton text={e} small /> {e}</li>)}</ul>
        <Quiz questions={session.grammarExercises} seed={g.id + session.date} onComplete={(sc) => setGramScore(sc)} />
      </section>
      <button className="btn-primary w-full" disabled={readScore === null || gramScore === null} onClick={() => onDone(elapsed(), ((readScore ?? 0) + (gramScore ?? 0)) / 2)}>
        {readScore === null || gramScore === null ? 'Terminez la lecture et les exercices' : '✓ Terminer lecture et grammaire'}
      </button>
    </div>
  )
}

export function ExpressionBlock({ prompt, onDone }: { prompt: DailyPrompt; onDone: (minutes: number) => void }) {
  const s = useSettings()
  const ai = useAi()
  const [text, setText] = useState('')
  const [secs, setSecs] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [wfb, setWfb] = useState<WritingFeedback | null>(null)
  const [ifb, setIfb] = useState<InterviewFeedback | null>(null)
  const elapsed = useElapsedMinutes()
  const n = wordCount(text)
  const enough = n >= Math.min(30, prompt.minWords)
  const save = async (feedback?: unknown, band?: number) => {
    await db.writings.add({ date: toISODate(), kind: 'daily', promptId: prompt.id, text, feedback: feedback ? JSON.stringify(feedback) : undefined, band })
  }
  const askAi = async () => {
    if (!s || !ai.mode) return
    setLoading(true); setError('')
    try {
      if (prompt.mode === 'write') { const fb = await correctWriting(s.apiKey, s.aiModel, 'Short paragraph (daily practice)', prompt.prompt, text); setWfb(fb); await save(fb, fb.band) }
      else { const fb = await interviewFeedback(s.apiKey, s.aiModel, prompt.prompt, text, secs); setIfb(fb); await save(fb) }
    } catch (e) { setError(explainError(e)) } finally { setLoading(false) }
  }
  return (
    <div className="space-y-3">
      <p className="en font-semibold">{prompt.prompt}</p>
      <TranslationToggle fr={prompt.fr} label="Consigne" />
      <p className="muted">Objectif : {prompt.minWords} mots environ · {prompt.mode === 'write' ? 'à l’écrit' : 'à l’oral (le micro transcrit votre réponse)'}</p>
      {prompt.mode === 'write'
        ? <textarea className="input min-h-48" value={text} onChange={(e) => setText(e.target.value)} placeholder="Écrivez en anglais…" spellCheck={false} />
        : <SpeechInput value={text} onChange={setText} onDuration={setSecs} />}
      <p className={`text-sm ${n >= prompt.minWords ? 'text-emerald-600' : 'muted'}`}>{n} / {prompt.minWords} mots</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        <AiButton label="Correction IA" busyLabel="Analyse en cours…" busy={loading} disabled={!enough} onClick={askAi} />
        <button className="btn-primary" disabled={!enough} onClick={async () => { if (!wfb && !ifb) await save(); onDone(elapsed()) }}>✓ Terminer l’expression</button>
      </div>
      {wfb && <WritingFeedbackView fb={wfb} />}
      {ifb && <InterviewFeedbackView fb={ifb} />}
    </div>
  )
}

/** Où sont enregistrés les progrès, visible en haut de la séance. */
function SaveStatus() {
  const sync = useSyncStatus()
  const { inApp } = useInstall()
  const box = 'mb-3 rounded-xl px-3 py-2 text-sm'
  if (storageMode === 'memory' && sync.state !== 'synced') {
    return <p className={`${box} bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100`} role="status">⚠️ Progrès <b>non enregistrés</b> : ce navigateur (navigation privée ?) efface tout à la fermeture. Ouvrez l’appli dans Chrome ou depuis son icône.</p>
  }
  return (
    <div className="mb-3 space-y-2">
      {inApp && <p className={`${box} bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100`} role="status">⚠️ Vous êtes dans le navigateur de WhatsApp/Facebook : il a sa <b>propre sauvegarde</b>, séparée de Chrome. Ouvrez plutôt l’appli dans Chrome (menu ⋮ → « Ouvrir dans Chrome ») ou depuis son icône.</p>}
      <p className="muted text-xs" role="status">{
        sync.state === 'synced' ? '☁️ Progrès enregistrés' + (onWeb ? ' en ligne' : ' dans votre compte')
        : sync.state === 'saving' || sync.state === 'connecting' ? '⏳ Enregistrement…'
        : sync.state === 'error' ? '💾 Progrès enregistrés sur cet appareil · envoi en ligne en attente'
        : '💾 Progrès enregistrés sur cet appareil'
      }</p>
    </div>
  )
}
