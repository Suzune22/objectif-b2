import { useMemo, useState } from 'react'
import type { Mcq } from '../lib/content'

/** Mélange déterministe (même ordre pour une même question) afin de ne pas toujours placer la bonne réponse au même endroit. */
export function shuffleIdx(n: number, seed: string): number[] {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const idx = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    const j = Math.abs(h) % (i + 1)
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  return idx
}

const KEEP_ORDER = (o: string[]) => o.length === 3 && o[0] === 'True' && o[1] === 'False'

export function Quiz({ questions, onComplete, seed = '' }: { questions: Mcq[]; onComplete?: (score: number, correct: number) => void; seed?: string }) {
  const orders = useMemo(() => questions.map((q, i) => (KEEP_ORDER(q.options) ? q.options.map((_, k) => k) : shuffleIdx(q.options.length, seed + i + q.q))), [questions, seed])
  const [chosen, setChosen] = useState<(number | null)[]>(() => questions.map(() => null))
  const [reported, setReported] = useState(false)
  const answered = chosen.filter((c) => c !== null).length
  const correct = chosen.filter((c, i) => c === questions[i].answer).length

  const choose = (qi: number, opt: number) => {
    if (chosen[qi] !== null) return
    const next = [...chosen]
    next[qi] = opt
    setChosen(next)
    if (next.every((c) => c !== null) && !reported) {
      setReported(true)
      const ok = next.filter((c, i) => c === questions[i].answer).length
      onComplete?.(ok / questions.length, ok)
    }
  }

  return (
    <div className="space-y-4">
      {questions.map((q, qi) => (
        <fieldset key={qi} className="space-y-2">
          {q.passage && <p className="en rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">{q.passage}</p>}
          <legend className="en mb-2 font-medium">{qi + 1}. {q.q}</legend>
          <div className="grid gap-2">
            {orders[qi].map((oi) => {
              const isChosen = chosen[qi] === oi
              const done = chosen[qi] !== null
              const isAnswer = oi === q.answer
              const color = !done ? 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 ring-slate-200 dark:ring-slate-700'
                : isAnswer ? 'bg-emerald-50 ring-emerald-500 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100'
                : isChosen ? 'bg-red-50 ring-red-500 text-red-900 dark:bg-red-950 dark:text-red-100'
                : 'bg-white opacity-60 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700'
              return (
                <button key={oi} type="button" disabled={done} onClick={() => choose(qi, oi)} className={`min-h-11 rounded-xl px-3 py-2 text-left text-sm ring-1 transition ${color}`}>
                  {done && isAnswer ? '✓ ' : done && isChosen ? '✗ ' : ''}{q.options[oi]}
                </button>
              )
            })}
          </div>
          {chosen[qi] !== null && q.fr && <p className="rounded-xl bg-sky-50 p-2 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-100">💡 {q.fr}</p>}
        </fieldset>
      ))}
      {answered === questions.length && (
        <p className="rounded-xl bg-slate-100 p-3 text-center font-semibold dark:bg-slate-800">
          Score : {correct} / {questions.length} {correct === questions.length ? '🎉' : correct / questions.length >= 0.6 ? '👍' : '💪'}
        </p>
      )}
    </div>
  )
}
