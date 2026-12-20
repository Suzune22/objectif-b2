import { useState } from 'react'
import { lookupWord, type Word } from '../lib/content'
import { addWordToReview } from '../lib/vocab'
import { toISODate } from '../lib/dates'
import { SpeakButton } from './ui'

/** Texte anglais dont chaque mot peut être touché pour voir sa définition (s'il est dans les banques). */
export function TappableText({ text }: { text: string }) {
  const [word, setWord] = useState<Word | null>(null)
  const [msg, setMsg] = useState('')
  const parts = text.split(/(\s+)/)
  return (
    <div>
      <p className="en text-[1.02rem]">
        {parts.map((p, i) => {
          if (/^\s+$/.test(p)) return p
          const w = lookupWord(p)
          return w ? (
            <button key={i} type="button" onClick={() => { setWord(w); setMsg('') }} className="rounded decoration-dotted decoration-slate-400 underline-offset-4 hover:bg-amber-100 dark:hover:bg-amber-900/40 [text-decoration-line:underline]">
              {p}
            </button>
          ) : <span key={i}>{p}</span>
        })}
      </p>
      <p className="muted mt-2 text-xs">Touchez un mot souligné pour voir sa définition.</p>
      {word && (
        <div
          className="fixed z-30 mx-auto max-w-lg rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"
          style={{ left: 'calc(12px + env(safe-area-inset-left, 0px))', right: 'calc(12px + env(safe-area-inset-right, 0px))', bottom: 'calc(5rem + env(safe-area-inset-bottom, 0px))' }}
          role="dialog"
          aria-label={`Définition de ${word.w}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-lg font-bold">{word.w} <span className="chip">{word.pos}</span></p>
              {word.ipa && <p className="ipa text-brand-700 dark:text-red-300">{word.ipa}</p>}
              <p className="text-sm text-amber-700 dark:text-amber-300">🇫🇷 {word.fr}</p>
            </div>
            <div className="flex gap-1">
              <SpeakButton text={word.w} small />
              <button className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800" onClick={() => setWord(null)} aria-label="Fermer">✕</button>
            </div>
          </div>
          <p className="en mt-2 text-sm">{word.def}</p>
          <p className="en mt-1 text-sm italic text-slate-500 dark:text-slate-400">“{word.ex}”</p>
          <button className="btn-secondary mt-3 w-full" onClick={async () => setMsg((await addWordToReview(word, toISODate())) ? 'Ajouté à vos révisions ✓' : 'Déjà dans vos révisions')}>➕ Ajouter à mes cartes</button>
          {msg && <p className="muted mt-1 text-center">{msg}</p>}
        </div>
      )}
    </div>
  )
}
