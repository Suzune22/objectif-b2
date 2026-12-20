import { useSettings, setSetting } from '../lib/settings'
import { plan, grammarById } from '../lib/content'
import { weekInfo, grammarIdFor, adaptation } from '../lib/plan'
import { toISODate, addDays, formatFr } from '../lib/dates'
import { PageTitle } from '../components/ui'

export default function Plan() {
  const s = useSettings()
  if (!s) return null
  const today = toISODate()
  const cur = weekInfo(today, s.startDate)
  const a = adaptation(s.level)
  return (
    <div>
      <PageTitle title="Plan de progression" subtitle="31 semaines · décembre 2026 → juin 2027 · 1 h/jour, 6 j/7" />
      <div className="card mb-4 space-y-2 text-sm">
        <p><span className="font-semibold">Niveau pris en compte :</span> {s.level ?? 'non testé (plan standard A2)'}</p>
        <p>{a.noteFr}</p>
        <label className="label mt-2" htmlFor="start">Date de début du plan (un lundi de préférence)</label>
        <input id="start" type="date" className="input" value={s.startDate} onChange={(e) => e.target.value && setSetting('startDate', e.target.value)} />
      </div>
      {plan.phases.map((ph) => (
        <section key={ph.id} className="mb-5">
          <h2 className="h2">Phase {ph.id} · {ph.title}</h2>
          <p className="muted mb-2">{ph.subtitle}</p>
          <ol className="space-y-2">
            {plan.weeks.filter((w) => w.phase === ph.id).map((w) => {
              const idx = w.week - 1
              const start = addDays(s.startDate, idx * 7)
              const g = grammarById.get(grammarIdFor(idx, s.level))!
              const isCur = cur.started && cur.index === idx
              const past = cur.started && idx < cur.index
              return (
                <li key={w.week} className={`card ${isCur ? 'ring-2 ring-brand-500' : ''} ${past ? 'opacity-70' : ''}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">Semaine {w.week} {isCur && <span className="chip ml-1 bg-brand-600 text-white">en cours</span>}{past && ' ✓'}</p>
                    <span className="muted">{formatFr(start, { day: 'numeric', month: 'short' })} – {formatFr(addDays(start, 5), { day: 'numeric', month: 'short' })}</span>
                  </div>
                  <p className="mt-1 text-sm">{w.focusFr}</p>
                  <p className="mt-1 text-sm"><span className="font-medium">Grammaire :</span> {g.titleFr}</p>
                  <p className="text-sm"><span className="font-medium">Vocabulaire :</span> {w.vocab.join(', ')}</p>
                  <ul className="mt-1 list-disc pl-5 text-sm text-slate-600 dark:text-slate-300">{w.goalsFr.map((x) => <li key={x}>{x}</li>)}</ul>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
