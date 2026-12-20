import { useEffect, useState } from 'react'
import { buildQueue, gradeCard, type QueueItem } from '../lib/vocab'
import { GRADES } from '../lib/srs'
import { toISODate } from '../lib/dates'
import { SpeakButton, ProgressBar, useTts } from './ui'
import { speak } from '../lib/speech'

/** Session de cartes mémoire (répétition espacée SM-2). */
export function Flashcards({ themes, newPerDay, onFinish }: { themes: string[]; newPerDay: number; onFinish?: (reviewed: number) => void }) {
  const today = toISODate()
  const [queue, setQueue] = useState<QueueItem[] | null>(null)
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [showFr, setShowFr] = useState(false)
  const [reviewed, setReviewed] = useState(0)
  const [again, setAgain] = useState<QueueItem[]>([])
  const { rate, voiceURI } = useTts()

  useEffect(() => { buildQueue(today, themes, newPerDay).then(setQueue) }, [today, themes.join(','), newPerDay]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!queue) return <p className="muted">Chargement des cartes…</p>
  const all = [...queue, ...again]
  if (i >= all.length) {
    return (
      <div className="card text-center">
        <p className="text-3xl">✅</p>
        <p className="mt-2 font-semibold">{all.length ? `Bravo ! ${reviewed} carte(s) travaillée(s).` : 'Aucune carte à réviser pour le moment.'}</p>
        <p className="muted mt-1">Les mots difficiles reviendront demain, les mots faciles dans plusieurs jours.</p>
        {onFinish && <button className="btn-primary mt-4" onClick={() => onFinish(reviewed)}>Terminer le vocabulaire</button>}
      </div>
    )
  }
  const item = all[i]
  const w = item.word
  const flip = () => { if (!flipped) { setFlipped(true); speak(w.w, { rate, voiceURI }) } }
  const grade = async (q: number) => {
    const card = await gradeCard(w, q, today, item.card)
    if (q < 3) setAgain((a) => [...a, { word: w, card }]) // on revoit la carte à la fin de la séance
    setReviewed((r) => r + 1)
    setFlipped(false)
    setShowFr(false)
    setI(i + 1)
  }
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="muted">{i + 1} / {all.length} {item.card ? '· révision' : '· nouveau mot'}</span>
        <span className="chip">{w.id.split(':')[0]}</span>
      </div>
      <ProgressBar value={i} max={all.length} className="mb-3" />
      <div className="card flex min-h-64 cursor-pointer flex-col items-center justify-center text-center" onClick={flip}>
        <p className="text-2xl font-bold">{w.w}</p>
        {w.ipa && <p className="ipa text-lg text-brand-700 dark:text-red-300">{w.ipa}</p>}
        <p className="muted">{w.pos}</p>
        <div className="mt-2"><SpeakButton text={w.w} small /></div>
        {!flipped ? (
          <p className="muted mt-6">Essayez de vous rappeler le sens, puis touchez la carte.</p>
        ) : (
          <div className="mt-4 w-full space-y-2 text-left">
            <p className="en">{w.def}</p>
            <p className="en flex items-start gap-2 italic text-slate-600 dark:text-slate-300"><span>“{w.ex}”</span> <SpeakButton text={w.ex} small /></p>
            {showFr ? <p className="rounded-lg bg-amber-50 p-2 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">🇫🇷 {w.fr}</p>
              : <button className="btn-ghost -ml-2 px-2" onClick={(e) => { e.stopPropagation(); setShowFr(true) }}>🇫🇷 Traduction</button>}
          </div>
        )}
      </div>
      {!flipped && <button className="btn-primary mt-3 w-full" onClick={flip}>Voir la réponse</button>}
      {flipped && (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {GRADES.map((g) => (
            <button key={g.label} className={`btn ${g.color} px-1 text-xs text-white`} onClick={() => grade(g.quality)}>{g.label}</button>
          ))}
        </div>
      )}
    </div>
  )
}
