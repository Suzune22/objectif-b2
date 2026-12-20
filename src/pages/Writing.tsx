import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { writing, type MextSection } from '../lib/content'
import { useSettings } from '../lib/settings'
import { correctWriting, explainError, type WritingFeedback } from '../lib/ai'
import { wordCount } from '../lib/speech'
import { logTime } from '../lib/stats'
import { toISODate, formatFr } from '../lib/dates'
import { Chart } from '../components/Chart'
import { WritingFeedbackView } from '../components/Feedback'
import { AiButton } from '../components/AiButton'
import { useAi } from '../lib/useAi'
import { PageTitle, Tabs, TranslationToggle } from '../components/ui'

type Tab = 'task1' | 'task2' | 'mext' | 'email' | 'history'

export default function Writing() {
  const [tab, setTab] = useState<Tab>('task1')
  return (
    <div>
      <PageTitle title="Atelier d'écriture" subtitle="IELTS Writing Task 1 et 2 · proposition technique · e-mail de candidature" />
      <Tabs value={tab} onChange={setTab} items={[{ id: 'task1', label: 'Task 1' }, { id: 'task2', label: 'Task 2' }, { id: 'mext', label: 'Projet technique' }, { id: 'email', label: 'E-mail' }, { id: 'history', label: 'Mes textes' }]} />
      {tab === 'task1' && <TaskPicker key="task1" kind="task1" />}
      {tab === 'task2' && <TaskPicker key="task2" kind="task2" />}
      {tab === 'mext' && <MextPlan />}
      {tab === 'email' && <Editor kind="mext" promptId="email" taskLabel="Formal job application email" prompt="Write an email to a recruiter to apply for an engineering position in a mining, oil or energy company, with your CV attached." minWords={180} initial={writing.emailTemplate} />}
      {tab === 'history' && <History />}
    </div>
  )
}

function TaskPicker({ kind }: { kind: 'task1' | 'task2' }) {
  const items = kind === 'task1' ? writing.task1 : writing.task2
  const [id, setId] = useState(items[0].id)
  const t1 = writing.task1.find((t) => t.id === id)
  const t2 = writing.task2.find((t) => t.id === id)
  return (
    <div className="space-y-3">
      <select className="input" value={id} onChange={(e) => setId(e.target.value)} aria-label="Choisir un sujet">
        {kind === 'task1' ? writing.task1.map((t) => <option key={t.id} value={t.id}>{t.title}</option>) : writing.task2.map((t, i) => <option key={t.id} value={t.id}>{i + 1}. {t.type} – {t.prompt.slice(0, 50)}…</option>)}
      </select>
      <div className="card space-y-2">
        <p className="chip">{kind === 'task1' ? 'Task 1 · 20 min · 150 mots min.' : `Task 2 · ${t2?.type} · 40 min · 250 mots min.`}</p>
        <p className="en font-medium">{kind === 'task1' ? t1!.prompt : t2!.prompt}</p>
        {t1 && kind === 'task1' && <Chart data={t1.chart} />}
        <TranslationToggle label="Méthode" fr={kind === 'task1'
          ? "Structure conseillée : 1) Introduction : reformulez la consigne (The chart shows/compares…). 2) Vue d'ensemble (Overall, …) : 2 tendances principales, sans chiffres. 3) Paragraphe de détails n°1 avec chiffres et comparaisons. 4) Paragraphe de détails n°2. Pas d'opinion personnelle, pas de conclusion."
          : "Structure conseillée (4 paragraphes) : 1) Introduction : reformulez le sujet + votre position. 2) Idée n°1 + explication + exemple. 3) Idée n°2 (ou point de vue opposé) + explication + exemple. 4) Conclusion qui reprend votre position. Utilisez des connecteurs variés et évitez les contractions."} />
      </div>
      <Editor key={id} kind={kind} promptId={id} taskLabel={kind === 'task1' ? 'IELTS Academic Writing Task 1' : 'IELTS Writing Task 2'} prompt={kind === 'task1' ? `${t1!.prompt}\nData: ${JSON.stringify(t1!.chart)}` : t2!.prompt} minWords={kind === 'task1' ? 150 : 250} timerMin={kind === 'task1' ? 20 : 40} />
    </div>
  )
}

/** Éditeur avec brouillon auto-enregistré, compteur de mots, chronomètre et correction IA. */
function Editor({ kind, promptId, taskLabel, prompt, minWords, timerMin, initial = '' }: { kind: 'task1' | 'task2' | 'mext'; promptId: string; taskLabel: string; prompt: string; minWords: number; timerMin?: number; initial?: string }) {
  const s = useSettings()
  const ai = useAi()
  const key = `draft:${kind}:${promptId}`
  const [text, setText] = useState<string | null>(null)
  const [fb, setFb] = useState<WritingFeedback | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [timerStart, setTimerStart] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const opened = useRef(Date.now())

  useEffect(() => { db.settings.get(key).then((r) => setText((r?.value as string) ?? initial)) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (text === null) return; const id = setTimeout(() => db.settings.put({ key, value: text }), 600); return () => clearTimeout(id) }, [text, key])
  useEffect(() => { if (!timerStart) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [timerStart])
  if (text === null) return null
  const n = wordCount(text)
  const remaining = timerStart && timerMin ? Math.max(0, timerMin * 60 - Math.round((now - timerStart) / 1000)) : null

  const submit = async (withAi: boolean) => {
    setError('')
    let feedback: WritingFeedback | undefined
    if (withAi && s && ai.mode) {
      setLoading(true)
      try { feedback = await correctWriting(s.apiKey, s.aiModel, taskLabel, prompt, text); setFb(feedback) } catch (e) { setError(explainError(e)); setLoading(false); return }
      setLoading(false)
    }
    await db.writings.add({ date: toISODate(), kind, promptId, text, feedback: feedback ? JSON.stringify(feedback) : undefined, band: feedback?.band })
    await logTime('writing', Math.max(1, Math.min(60, Math.round((Date.now() - opened.current) / 60000))))
    opened.current = Date.now()
    setSaved('Texte enregistré dans « Mes textes » ✓')
  }

  return (
    <div className="space-y-2">
      {timerMin && (
        <div className="flex items-center gap-2">
          {!timerStart ? <button className="btn-secondary" onClick={() => { setTimerStart(Date.now()); setNow(Date.now()) }}>⏱ Démarrer le chrono ({timerMin} min)</button>
            : <span className={`chip text-base ${remaining === 0 ? 'bg-red-600 text-white' : ''}`}>⏱ {Math.floor((remaining ?? 0) / 60)}:{String((remaining ?? 0) % 60).padStart(2, '0')}</span>}
          {timerStart && <button className="btn-ghost" onClick={() => setTimerStart(null)}>Réinitialiser</button>}
        </div>
      )}
      <textarea className="input min-h-72 font-[inherit]" value={text} onChange={(e) => { setText(e.target.value); setSaved('') }} placeholder="Écrivez votre texte en anglais… (brouillon enregistré automatiquement)" spellCheck={false} />
      <p className={`text-sm ${n >= minWords ? 'text-emerald-600' : 'muted'}`}>{n} / {minWords} mots</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-emerald-600">{saved}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        <button className="btn-secondary" disabled={n < 20} onClick={() => submit(false)}>💾 Enregistrer une version</button>
        <AiButton className="btn-primary" label="Corriger et noter (IA)" busyLabel="Correction en cours (≈ 30 à 60 s)…" busy={loading} disabled={n < 20} onClick={() => submit(true)} />
      </div>
      {fb && <WritingFeedbackView fb={fb} />}
    </div>
  )
}

function MextPlan() {
  const [sec, setSec] = useState<MextSection>(writing.mext[0])
  return (
    <div className="space-y-3">
      <div className="card text-sm">
        <p className="font-semibold">Module guidé « Field of Study and Research Program Plan »</p>
        <p className="mt-1">Rédigez une proposition technique (amélioration, projet énergie, sécurité…) section par section, comme pour la présenter à votre direction. Chaque brouillon est enregistré automatiquement. Visez 600 à 900 mots au total, soit environ 2 pages.</p>
      </div>
      <div className="flex gap-1 overflow-x-auto">
        {writing.mext.map((m, i) => <button key={m.id} onClick={() => setSec(m)} className={`btn shrink-0 ${sec.id === m.id ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{i + 1}. {m.titleFr}</button>)}
      </div>
      <div className="card space-y-3">
        <p className="h2">{sec.titleFr}</p>
        <p className="en muted">{sec.title}</p>
        <p className="text-sm">{sec.guidanceFr}</p>
        <div><p className="text-sm font-semibold">Questions à vous poser</p><ul className="list-disc pl-5 text-sm">{sec.questionsFr.map((q) => <li key={q}>{q}</li>)}</ul></div>
        <div><p className="text-sm font-semibold">Phrases utiles</p><ul className="en space-y-1 text-sm">{sec.phrases.map((p) => <li key={p} className="rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800">{p}</li>)}</ul></div>
        <details className="text-sm"><summary className="cursor-pointer font-semibold">Exemple (à ne pas copier)</summary><p className="en mt-2 rounded-lg bg-emerald-50 p-2 dark:bg-emerald-950/40">{sec.example}</p></details>
      </div>
      <Editor key={sec.id} kind="mext" promptId={sec.id} taskLabel={`Technical proposal – section "${sec.title}"`} prompt={`${sec.title}. Guidance: ${sec.guidanceFr}`} minWords={sec.minWords} />
      <FullPlanPreview />
    </div>
  )
}

function FullPlanPreview() {
  const drafts = useLiveQuery(() => Promise.all(writing.mext.map((m) => db.settings.get(`draft:mext:${m.id}`))), [])
  const [copied, setCopied] = useState('')
  if (!drafts) return null
  const full = writing.mext.map((m, i) => `${i + 1}. ${m.title}\n${(drafts[i]?.value as string) ?? ''}`).join('\n\n')
  const total = wordCount(drafts.map((d) => (d?.value as string) ?? '').join(' '))
  return (
    <details className="card">
      <summary className="cursor-pointer font-semibold">📄 Aperçu du projet complet ({total} mots)</summary>
      <pre id="full-plan" className="en mt-3 whitespace-pre-wrap text-sm font-[inherit]">{full}</pre>
      <button className="btn-secondary mt-3" onClick={() => {
        navigator.clipboard.writeText(full).then(() => setCopied('Copié ✓'), () => {
          const pre = document.getElementById('full-plan')
          if (pre) { const r = document.createRange(); r.selectNodeContents(pre); const sel = getSelection(); sel?.removeAllRanges(); sel?.addRange(r) }
          setCopied('Copie automatique impossible : le texte est sélectionné, copiez-le avec le menu.')
        })
      }}>📋 Copier le texte</button>
      {copied && <p className="muted mt-1">{copied}</p>}
    </details>
  )
}

function History() {
  const items = useLiveQuery(() => db.writings.orderBy('date').reverse().toArray(), [])
  const [open, setOpen] = useState<number | null>(null)
  if (!items) return null
  if (!items.length) return <p className="muted">Aucun texte enregistré pour l'instant.</p>
  const label = { task1: 'Task 1', task2: 'Task 2', mext: 'Projet', daily: 'Séance' } as const
  return (
    <ul className="space-y-2">
      {items.map((w) => (
        <li key={w.id} className="card">
          <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(open === w.id ? null : w.id!)}>
            <span><span className="chip mr-2">{label[w.kind]}</span>{formatFr(w.date)} · {wordCount(w.text)} mots</span>
            {w.band != null && <span className="font-bold text-brand-600">{w.band.toFixed(1)}</span>}
          </button>
          {open === w.id && (
            <div className="mt-3 space-y-3">
              <p className="en whitespace-pre-wrap text-sm">{w.text}</p>
              {w.feedback && 'band' in JSON.parse(w.feedback) && <WritingFeedbackView fb={JSON.parse(w.feedback)} />}
              <button className="btn-ghost text-red-600" onClick={() => db.writings.delete(w.id!)}>Supprimer</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
