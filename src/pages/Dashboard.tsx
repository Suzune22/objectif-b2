import { Link } from '../lib/router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { useSettings, getDayProgress } from '../lib/settings'
import { computeStats } from '../lib/stats'
import { toISODate, diffDays, formatFr } from '../lib/dates'
import { weekInfo } from '../lib/plan'
import { plan, TOTAL_WORDS } from '../lib/content'
import { LEVEL_LABEL, IELTS_EQ, levelRank } from '../lib/level'
import { Chart } from '../components/Chart'
import { ProgressBar } from '../components/ui'
import { InstallCard } from '../components/InstallCard'

const BLOCKS = [
  { id: 'vocab', label: 'Vocabulaire' },
  { id: 'listening', label: 'Écoute' },
  { id: 'reading', label: 'Lecture' },
  { id: 'expression', label: 'Expression' },
] as const

export default function Dashboard() {
  const s = useSettings()
  const today = toISODate()
  const stats = useLiveQuery(() => computeStats(today), [today])
  const progress = useLiveQuery(() => getDayProgress(today), [today])
  const tests = useLiveQuery(() => db.tests.orderBy('date').toArray(), [])
  if (!s || !stats || !progress || !tests) return <p className="muted">Chargement…</p>

  const info = weekInfo(today, s.startDate)
  const phase = plan.phases[info.phase - 1]
  const daysLeft = diffDays(today, s.deadline)
  const doneBlocks = BLOCKS.filter((b) => progress[b.id]).length
  const level = s.level ?? tests.at(-1)?.level ?? null
  const hours = stats.totalMinutes / 60
  const targetHours = 31 * 6 // ≈ 186 h sur le plan

  return (
    <div className="space-y-4">
      <section className="card bg-gradient-to-br from-brand-600 to-brand-700 text-white ring-0">
        <p className="text-sm opacity-90">Mon objectif B2 · {formatFr(s.deadline)}</p>
        <p className="mt-1 text-4xl font-bold">{daysLeft > 0 ? `J − ${daysLeft}` : daysLeft === 0 ? "C'est aujourd'hui !" : 'Date passée'}</p>
        <p className="mt-1 text-sm opacity-90">
          {info.started ? `Semaine ${info.index + 1}/31 · Phase ${info.phase} : ${phase.title}` : `Le plan commence le ${formatFr(s.startDate)} — vous pouvez déjà vous entraîner.`}
        </p>
      </section>
      <InstallCard dismissible />

      {!level && (
        <Link to="/test" className="card block ring-2 ring-amber-400">
          <p className="font-semibold">📝 Commencez par le test de niveau (≈ 15 min)</p>
          <p className="muted mt-1">30 questions pour estimer votre niveau CECR et adapter le plan (rythme, difficulté des textes, grammaire).</p>
        </Link>
      )}

      <section className="card">
        <div className="flex items-center justify-between">
          <h2 className="h2">Séance du jour</h2>
          <span className="chip">{doneBlocks}/4 blocs</span>
        </div>
        <ProgressBar value={doneBlocks} max={4} className="my-3" />
        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          {BLOCKS.map((b) => <div key={b.id} className={`rounded-xl p-2 ${progress[b.id] ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-100 dark:bg-slate-800'}`}>{progress[b.id] ? '✓ ' : ''}{b.label}</div>)}
        </div>
        <Link to="/seance" className="btn-primary mt-4 w-full">{doneBlocks === 0 ? '▶ Commencer la séance (60 min)' : doneBlocks < 4 ? '▶ Continuer la séance' : '✓ Séance terminée — revoir'}</Link>
        <p className="muted mt-2 text-center">Aujourd'hui : {stats.todayMinutes} min</p>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Stat icon="🔥" label="Série" value={`${stats.streak} j`} hint="jours consécutifs (dimanche libre)" />
        <Stat icon="⏳" label="Heures cumulées" value={hours.toFixed(1)} hint={`objectif ≈ ${targetHours} h`} />
        <Stat icon="🧠" label="Mots maîtrisés" value={String(stats.mastered)} hint={`${stats.learning} en cours · ${TOTAL_WORDS} au total`} />
        <Stat icon="🎯" label="Niveau estimé" value={level ?? '—'} hint={level ? `IELTS ≈ ${IELTS_EQ[level] ?? '?'} · objectif B2` : 'faites le test'} />
      </section>

      <section className="card">
        <h2 className="h2 mb-2">Progression (12 dernières semaines)</h2>
        <p className="muted mb-1">Minutes d'étude par semaine</p>
        <Chart height={170} data={{ type: 'bar', unit: 'minutes', labels: stats.weekly.map((w) => formatFr(w.week, { day: 'numeric', month: 'short' })), series: [{ name: 'Minutes', values: stats.weekly.map((w) => w.minutes) }] }} />
        <p className="muted mb-1 mt-4">Mots maîtrisés (cumul)</p>
        <Chart height={170} data={{ type: 'line', unit: 'mots', labels: stats.weekly.map((w) => formatFr(w.week, { day: 'numeric', month: 'short' })), series: [{ name: 'Mots maîtrisés', values: stats.weekly.map((w) => w.mastered) }] }} />
        {tests.length > 1 && (
          <>
            <p className="muted mb-1 mt-4">Niveau aux tests (A1 = 1 … B2 = 4)</p>
            <Chart height={170} data={{ type: 'line', unit: 'niveau', labels: tests.map((t) => formatFr(t.date, { day: 'numeric', month: 'short' })), series: [{ name: 'Niveau', values: tests.map((t) => levelRank(t.level)) }] }} />
          </>
        )}
      </section>

      <section className="card">
        <h2 className="h2">Cette semaine</h2>
        <p className="mt-1">{info.week.focusFr}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{info.week.goalsFr.map((g) => <li key={g}>{g}</li>)}</ul>
        <Link to="/plan" className="btn-ghost -ml-2 mt-2 px-2">Voir le plan complet →</Link>
      </section>

      {level && <p className="muted text-center">{LEVEL_LABEL[level]}</p>}
    </div>
  )
}

function Stat({ icon, label, value, hint }: { icon: string; label: string; value: string; hint: string }) {
  return (
    <div className="card">
      <p className="muted">{icon} {label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
    </div>
  )
}
