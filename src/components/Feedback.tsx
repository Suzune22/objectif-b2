import type { WritingFeedback, InterviewFeedback } from '../lib/ai'
import { SpeakButton } from './ui'

function Corrections({ items }: { items: { original: string; correction: string; explanationFr: string }[] }) {
  if (!items.length) return null
  return (
    <div>
      <h3 className="mb-2 font-semibold">Corrections</h3>
      <ul className="space-y-2">
        {items.map((e, i) => (
          <li key={i} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
            <p><span className="text-red-600 line-through dark:text-red-400">{e.original}</span> → <span className="font-semibold text-emerald-700 dark:text-emerald-400">{e.correction}</span></p>
            <p className="muted mt-1">{e.explanationFr}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function WritingFeedbackView({ fb }: { fb: WritingFeedback }) {
  return (
    <div className="card space-y-4">
      <div className="flex items-center gap-4">
        <div className="rounded-2xl bg-brand-600 px-4 py-2 text-center text-white">
          <p className="text-xs">IELTS estimé</p>
          <p className="text-2xl font-bold">{fb.band.toFixed(1)}</p>
        </div>
        <div><p className="chip">CECR : {fb.cefr}</p><p className="mt-1 text-sm">{fb.summaryFr}</p></div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {fb.criteria.map((c) => (
          <div key={c.name} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
            <p className="font-semibold">{c.name} <span className="chip ml-1">{c.band}</span></p>
            <p className="muted mt-1">{c.commentFr}</p>
          </div>
        ))}
      </div>
      <Corrections items={fb.errors} />
      <div>
        <h3 className="mb-2 flex items-center gap-2 font-semibold">Version améliorée <SpeakButton text={fb.improvedVersion} small /></h3>
        <p className="en whitespace-pre-wrap rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">{fb.improvedVersion}</p>
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Conseils</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">{fb.tipsFr.map((t, i) => <li key={i}>{t}</li>)}</ul>
      </div>
    </div>
  )
}

export function InterviewFeedbackView({ fb }: { fb: InterviewFeedback }) {
  return (
    <div className="card space-y-4">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-brand-600 px-4 py-2 text-center text-white"><p className="text-xs">Note</p><p className="text-2xl font-bold">{fb.score}/10</p></div>
        <p className="text-sm">{fb.contentFr}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800"><p className="font-semibold">Grammaire et vocabulaire</p><p className="muted mt-1">{fb.grammarFr}</p></div>
        <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800"><p className="font-semibold">Fluidité</p><p className="muted mt-1">{fb.fluencyFr}</p></div>
      </div>
      <Corrections items={fb.corrections} />
      <div>
        <h3 className="mb-2 flex items-center gap-2 font-semibold">Réponse modèle <SpeakButton text={fb.improvedAnswer} small /></h3>
        <p className="en rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">{fb.improvedAnswer}</p>
      </div>
      <p className="rounded-xl bg-sky-50 p-3 text-sm dark:bg-sky-950/40"><span className="font-semibold">Question de relance possible :</span> <span className="en">{fb.followUpQuestion}</span></p>
    </div>
  )
}
