/**
 * Répétition espacée : algorithme SM-2 (SuperMemo 2, P. Wozniak).
 * quality : 0 (oubli total) → 5 (réponse parfaite).
 */
import { addDays } from './dates'

export interface SrsState {
  ef: number // facteur de facilité (≥ 1.3)
  interval: number // en jours
  reps: number // répétitions réussies consécutives
  due: string // AAAA-MM-JJ
  lapses: number
}

export const NEW_CARD: Omit<SrsState, 'due'> = { ef: 2.5, interval: 0, reps: 0, lapses: 0 }

export function sm2(state: SrsState, quality: number, today: string): SrsState {
  const q = Math.max(0, Math.min(5, Math.round(quality)))
  let { ef, interval, reps, lapses } = state
  if (q < 3) {
    reps = 0
    interval = 1
    lapses += 1
  } else {
    reps += 1
    if (reps === 1) interval = 1
    else if (reps === 2) interval = 6
    else interval = Math.round(interval * ef)
  }
  ef = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
  if (ef < 1.3) ef = 1.3
  ef = Math.round(ef * 100) / 100
  return { ef, interval, reps, lapses, due: addDays(today, interval) }
}

/** Un mot est « maîtrisé » quand son intervalle atteint 21 jours. */
export const MASTERED_INTERVAL = 21
export const isMastered = (s: Pick<SrsState, 'interval'>) => s.interval >= MASTERED_INTERVAL

/** Boutons proposés à l'utilisateur → qualité SM-2. */
export const GRADES = [
  { label: 'À revoir', quality: 1, color: 'bg-red-600' },
  { label: 'Difficile', quality: 3, color: 'bg-amber-600' },
  { label: 'Bien', quality: 4, color: 'bg-emerald-600' },
  { label: 'Facile', quality: 5, color: 'bg-sky-600' },
] as const
