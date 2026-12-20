import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { vocabBanks, type VocabBank } from '../lib/content'
import { useSettings } from '../lib/settings'
import { adaptation } from '../lib/plan'
import { addWordToReview } from '../lib/vocab'
import { MASTERED_INTERVAL } from '../lib/srs'
import { toISODate } from '../lib/dates'
import { Flashcards } from '../components/Flashcards'
import { PageTitle, ProgressBar, SpeakButton, Tabs } from '../components/ui'
import { IpaGuide } from '../components/IpaGuide'

export default function Vocabulary() {
  const [tab, setTab] = useState<'review' | 'banks'>('review')
  const [bank, setBank] = useState<VocabBank | null>(null)
  const [reviewThemes, setReviewThemes] = useState<string[] | null>(null)
  const s = useSettings()
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const stats = useMemo(() => {
    const m = new Map<string, { seen: number; mastered: number }>()
    for (const c of cards ?? []) {
      const x = m.get(c.theme) ?? { seen: 0, mastered: 0 }
      x.seen++
      if (c.interval >= MASTERED_INTERVAL) x.mastered++
      m.set(c.theme, x)
    }
    return m
  }, [cards])
  const due = (cards ?? []).filter((c) => c.due <= toISODate()).length

  if (bank) return <BankView bank={bank} onBack={() => setBank(null)} />
  return (
    <div>
      <PageTitle title="Vocabulaire" subtitle={`8 banques thématiques · ${vocabBanks.reduce((a, b) => a + b.words.length, 0)} mots · répétition espacée SM-2`} />
      <div className="mb-3"><IpaGuide /></div>
      <Tabs value={tab} onChange={setTab} items={[{ id: 'review', label: `Réviser (${due} dues)` }, { id: 'banks', label: 'Banques de mots' }]} />
      {tab === 'review' && (
        reviewThemes ? (
          <div>
            <button className="btn-ghost -ml-2 mb-2 px-2" onClick={() => setReviewThemes(null)}>← Changer de thème</button>
            <Flashcards themes={reviewThemes} newPerDay={s?.newPerDay ?? adaptation(s?.level).newPerDay} onFinish={() => setReviewThemes(null)} />
          </div>
        ) : (
          <div className="space-y-2">
            <p className="muted">Vos révisions dues de tous les thèmes passent en premier, puis des mots nouveaux du thème choisi (dans la limite quotidienne).</p>
            {vocabBanks.map((b) => (
              <button key={b.id} className="card flex w-full items-center gap-3 text-left" onClick={() => setReviewThemes([b.id])}>
                <span className="text-2xl">{b.icon}</span>
                <span className="flex-1"><span className="block font-semibold">{b.titleFr}</span><span className="muted">{stats.get(b.id)?.seen ?? 0} vus · {stats.get(b.id)?.mastered ?? 0} maîtrisés</span></span>
                <span className="text-slate-400">▶</span>
              </button>
            ))}
          </div>
        )
      )}
      {tab === 'banks' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {vocabBanks.map((b) => {
            const st = stats.get(b.id) ?? { seen: 0, mastered: 0 }
            return (
              <button key={b.id} className="card text-left" onClick={() => setBank(b)}>
                <p className="text-2xl">{b.icon}</p>
                <p className="mt-1 font-semibold">{b.titleFr}</p>
                <p className="en muted">{b.title} · {b.words.length} mots</p>
                <ProgressBar value={st.mastered} max={b.words.length} className="mt-2" />
                <p className="muted mt-1 text-xs">{st.mastered} maîtrisés · {st.seen} commencés</p>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function BankView({ bank, onBack }: { bank: VocabBank; onBack: () => void }) {
  const [q, setQ] = useState('')
  const [showFr, setShowFr] = useState(false)
  const [limit, setLimit] = useState(60)
  const known = useLiveQuery(() => db.cards.where('theme').equals(bank.id).primaryKeys(), [bank.id])
  const knownSet = new Set((known ?? []) as string[])
  const words = bank.words.filter((w) => !q || w.w.toLowerCase().includes(q.toLowerCase()) || w.fr.toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <button className="btn-ghost -ml-2 mb-2 px-2" onClick={onBack}>← Banques</button>
      <PageTitle title={`${bank.icon} ${bank.titleFr}`} subtitle={`${bank.words.length} mots · touchez 🔊 pour écouter`} />
      <div className="mb-3"><IpaGuide /></div>
      <div className="mb-3 flex gap-2">
        <input className="input" placeholder="Rechercher (anglais ou français)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-secondary shrink-0" onClick={() => setShowFr(!showFr)} aria-pressed={showFr}>🇫🇷 {showFr ? 'Masquer' : 'Afficher'}</button>
      </div>
      <ul className="space-y-2">
        {words.slice(0, limit).map((w) => (
          <li key={w.id} className="card p-3">
            <div className="flex items-start gap-2">
              <SpeakButton text={w.w} small />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{w.w} {w.ipa && <span className="ipa font-normal text-brand-700 dark:text-red-300">{w.ipa}</span>} <span className="chip">{w.pos}</span> {knownSet.has(w.id) && <span className="text-xs text-emerald-600">✓ en révision</span>}</p>
                <p className="en text-sm">{w.def}</p>
                <p className="en text-sm italic text-slate-500 dark:text-slate-400">“{w.ex}”</p>
                {showFr && <p className="text-sm text-amber-700 dark:text-amber-300">🇫🇷 {w.fr}</p>}
              </div>
              {!knownSet.has(w.id) && <button className="h-8 w-8 shrink-0 rounded-full bg-slate-100 dark:bg-slate-800" aria-label={`Ajouter ${w.w} aux révisions`} onClick={() => addWordToReview(w, toISODate())}>＋</button>}
            </div>
          </li>
        ))}
      </ul>
      {words.length > limit && <button className="btn-secondary mt-3 w-full" onClick={() => setLimit(limit + 60)}>Afficher plus ({words.length - limit} restants)</button>}
    </div>
  )
}
