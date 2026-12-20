import { useMemo, useState } from 'react'
import { Link } from '../lib/router'
import { useLiveQuery } from 'dexie-react-hooks'
import { placement } from '../lib/content'
import { estimateLevel, LEVEL_LABEL, IELTS_EQ } from '../lib/level'
import { adaptation } from '../lib/plan'
import { setSetting } from '../lib/settings'
import { logTime } from '../lib/stats'
import { toISODate, formatFr } from '../lib/dates'
import { db } from '../db/db'
import { shuffleIdx } from '../components/Quiz'
import { PageTitle, ProgressBar } from '../components/ui'

const SKILL_FR: Record<string, string> = { grammar: 'Grammaire', vocab: 'Vocabulaire', reading: 'Compréhension écrite' }

export default function Placement() {
  const [started, setStarted] = useState(false)
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<number[]>([])
  const [startTime] = useState(() => Date.now())
  const [result, setResult] = useState<ReturnType<typeof estimateLevel> | null>(null)
  const history = useLiveQuery(() => db.tests.orderBy('date').reverse().toArray(), [])
  const orders = useMemo(() => placement.map((q) => shuffleIdx(q.options.length, q.id + Date.now().toString().slice(0, 7))), [])

  const answer = async (opt: number) => {
    const next = [...answers, opt]
    setAnswers(next)
    if (next.length < placement.length) { setI(i + 1); return }
    const res = estimateLevel(placement.map((q, k) => ({ level: q.level, skill: q.skill, correct: next[k] === q.answer })))
    setResult(res)
    await db.tests.add({ date: toISODate(), score: res.score, level: res.level, bySkill: res.bySkill })
    await setSetting('level', res.level)
    await logTime('test', Math.max(5, Math.round((Date.now() - startTime) / 60000)), res.score)
  }

  if (result) {
    const a = adaptation(result.level)
    return (
      <div className="space-y-4">
        <PageTitle title="Résultat du test" />
        <div className="card text-center">
          <p className="muted">Niveau estimé</p>
          <p className="text-5xl font-bold text-brand-600">{result.level}</p>
          <p className="mt-1">{LEVEL_LABEL[result.level]} · IELTS ≈ {IELTS_EQ[result.level] ?? '< 3'}</p>
          <p className="muted mt-1">{Math.round(result.score * 100)} % de bonnes réponses</p>
        </div>
        <div className="card space-y-2">
          <h2 className="h2">Par compétence</h2>
          {Object.entries(result.bySkill).map(([k, v]) => (
            <div key={k}><div className="flex justify-between text-sm"><span>{SKILL_FR[k] ?? k}</span><span>{Math.round(v * 100)} %</span></div><ProgressBar value={v} /></div>
          ))}
          <h2 className="h2 pt-2">Par niveau</h2>
          {Object.entries(result.byLevel).map(([k, v]) => (
            <div key={k}><div className="flex justify-between text-sm"><span>{k}</span><span>{Math.round(v * 100)} %</span></div><ProgressBar value={v} /></div>
          ))}
        </div>
        <div className="card">
          <h2 className="h2">Votre plan est adapté</h2>
          <p className="mt-1 text-sm">{a.noteFr}</p>
          <p className="muted mt-2">Refaites ce test à la fin de chaque phase (semaines 9, 17, 23 et 31) pour mesurer vos progrès.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-secondary" onClick={() => { setResult(null); setStarted(false); setI(0); setAnswers([]) }}>Recommencer</button>
          <Link to="/seance" className="btn-primary">Commencer la séance</Link>
        </div>
      </div>
    )
  }

  if (!started) {
    return (
      <div className="space-y-4">
        <PageTitle title="Test de niveau" subtitle="30 questions · grammaire, vocabulaire, compréhension · ≈ 15 min" />
        <div className="card space-y-2 text-sm">
          <p>Les questions vont du niveau A1 au niveau C1. C'est normal de ne pas savoir répondre aux dernières : ne devinez pas au hasard, choisissez la réponse qui vous semble la plus probable.</p>
          <p>Le résultat adapte automatiquement votre plan : nombre de nouveaux mots par jour, vitesse de lecture audio, difficulté des textes et progression grammaticale.</p>
        </div>
        <button className="btn-primary w-full" onClick={() => setStarted(true)}>Commencer le test</button>
        {history && history.length > 0 && (
          <div className="card">
            <h2 className="h2 mb-2">Historique</h2>
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {history.map((t) => <li key={t.id} className="flex justify-between py-2"><span>{formatFr(t.date)}</span><span className="font-semibold">{t.level} · {Math.round(t.score * 100)} %</span></li>)}
            </ul>
          </div>
        )}
      </div>
    )
  }

  const q = placement[i]
  return (
    <div className="space-y-4">
      <PageTitle title="Test de niveau" subtitle={`Question ${i + 1} / ${placement.length}`} right={<span className="chip">{SKILL_FR[q.skill]}</span>} />
      <ProgressBar value={i} max={placement.length} />
      <div className="card space-y-3">
        {q.passage && <p className="en rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">{q.passage}</p>}
        <p className="en text-lg font-medium">{q.q}</p>
        <div className="grid gap-2">
          {orders[i].map((oi) => <button key={oi} className="min-h-12 rounded-xl px-3 text-left ring-1 ring-slate-200 hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800" onClick={() => answer(oi)}>{q.options[oi]}</button>)}
          <button className="btn-ghost" onClick={() => answer(-1)}>Je ne sais pas</button>
        </div>
      </div>
    </div>
  )
}
