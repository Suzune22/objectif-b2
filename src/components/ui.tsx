import { useEffect, useRef, useState, type ReactNode } from 'react'
import { speak, stopSpeaking, canSpeak } from '../lib/speech'
import { useCaps } from '../lib/platform'
import { useSettings } from '../lib/settings'
import { adaptation } from '../lib/plan'

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h1 className="h1">{title}</h1>
        {subtitle && <p className="muted mt-0.5">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

export function ProgressBar({ value, max = 1, className = '' }: { value: number; max?: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100))
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 ${className}`}>
      <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Vitesse de lecture effective : réglage manuel ou vitesse adaptée au niveau. */
export function useTts() {
  const s = useSettings()
  const rate = s?.ttsRate ?? adaptation(s?.level).ttsRate
  return { rate, voiceURI: s?.ttsVoice ?? '' }
}

export function SpeakButton({ text, label, small }: { text: string; label?: string; small?: boolean }) {
  const { rate, voiceURI } = useTts()
  useCaps() // se réaffiche quand la voix Claude devient disponible
  if (!canSpeak()) return null
  return (
    <button
      type="button"
      aria-label={`Écouter : ${text.slice(0, 40)}`}
      className={small ? 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-base hover:bg-slate-200 dark:bg-slate-800' : 'btn-secondary'}
      onClick={(e) => { e.stopPropagation(); speak(text, { rate, voiceURI }) }}
    >
      🔊{label && <span>{label}</span>}
    </button>
  )
}

export function TranslationToggle({ fr, label = 'Traduction' }: { fr: string; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" className="btn-ghost -ml-2 px-2 text-sm" onClick={() => setOpen(!open)} aria-expanded={open}>
        🇫🇷 {open ? `Masquer la ${label.toLowerCase()}` : `Voir la ${label.toLowerCase()}`}
      </button>
      {open && <p className="mt-1 rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">{fr}</p>}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-900" role="tablist">
      {items.map((it) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={value === it.id}
          onClick={() => onChange(it.id)}
          className={`min-h-10 flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition ${value === it.id ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-800 dark:text-red-300' : 'text-slate-600 dark:text-slate-400'}`}
        >
          {it.label}
        </button>
      ))}
    </div>
  )
}

/** Coupe la synthèse vocale quand le composant disparaît (changement de page). */
export function useStopSpeechOnUnmount() {
  useEffect(() => () => stopSpeaking(), [])
}

/** Chronomètre d'activité : renvoie les minutes écoulées depuis l'ouverture du bloc (1 à 30). */
export function useElapsedMinutes() {
  const start = useRef(Date.now())
  return () => Math.max(1, Math.min(30, Math.round((Date.now() - start.current) / 60000)))
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="card text-center text-sm text-slate-500 dark:text-slate-400">{children}</div>
}

/** Action irréversible confirmée dans la page (les boîtes confirm() ne s'affichent pas partout). */
export function ConfirmButton({ label, confirmLabel, onConfirm, className = 'btn-secondary w-full', hint }: { label: string; confirmLabel: string; onConfirm: () => void | Promise<void>; className?: string; hint?: string }) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button className={className} onClick={() => setAsking(true)}>{label}</button>
  return (
    <div className="space-y-2 rounded-xl bg-red-50 p-3 dark:bg-red-950/40" role="alertdialog" aria-label={confirmLabel}>
      {hint && <p className="text-sm text-red-900 dark:text-red-100">{hint}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn bg-red-600 text-white" onClick={async () => { setAsking(false); await onConfirm() }}>{confirmLabel}</button>
        <button className="btn-secondary" onClick={() => setAsking(false)}>Annuler</button>
      </div>
    </div>
  )
}
