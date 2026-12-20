/** Calcul de la semaine, de la phase et des paramètres adaptés au niveau. */
import { plan, type PlanWeek } from './content'
import { diffDays, addDays } from './dates'

export interface Adaptation { grammarShift: number; newPerDay: number; ttsRate: number; contentBoost: number; noteFr: string }

/** Le plan s'adapte au niveau mesuré par le test. */
export function adaptation(level: string | null | undefined): Adaptation {
  switch (level) {
    case 'A0':
    case 'A1':
      return { grammarShift: 0, newPerDay: 12, ttsRate: 0.85, contentBoost: 0, noteFr: 'Rythme renforcé sur les bases : 12 mots nouveaux par jour, lecture audio un peu ralentie.' }
    case 'B1':
    case 'B1+':
      return { grammarShift: 4, newPerDay: 25, ttsRate: 1, contentBoost: 1, noteFr: 'Les bases A2 sont acquises : la grammaire avance de 4 semaines et les textes sont plus difficiles.' }
    case 'B2':
    case 'C1':
      return { grammarShift: 8, newPerDay: 30, ttsRate: 1, contentBoost: 2, noteFr: 'Niveau déjà avancé : priorité au format IELTS, au vocabulaire spécialisé au projet technique et aux exposés.' }
    default:
      return { grammarShift: 0, newPerDay: 20, ttsRate: 0.95, contentBoost: 0, noteFr: 'Plan standard A2 → B2 : 20 mots nouveaux par jour.' }
  }
}

export interface WeekInfo {
  index: number // 0..30
  week: PlanWeek
  phase: number
  started: boolean
  finished: boolean
  weekStart: string
  daysSinceStart: number
}

export function weekInfo(today: string, startDate: string): WeekInfo {
  const d = diffDays(startDate, today)
  const raw = Math.floor(d / 7)
  const index = Math.max(0, Math.min(plan.weeks.length - 1, raw))
  const week = plan.weeks[index]
  return {
    index,
    week,
    phase: week.phase,
    started: d >= 0,
    finished: raw >= plan.weeks.length,
    weekStart: addDays(startDate, index * 7),
    daysSinceStart: Math.max(0, d),
  }
}

export function grammarIdFor(weekIndex: number, level?: string | null): string {
  const i = Math.min(plan.weeks.length - 1, weekIndex + adaptation(level).grammarShift)
  return plan.weeks[i].grammar
}

export function contentPhase(phase: number, level?: string | null): number {
  if (phase >= 4) return 4
  return Math.min(4, phase + adaptation(level).contentBoost)
}

/** Thèmes de vocabulaire de la semaine ; « review » = tous les thèmes. */
export function vocabThemesFor(week: PlanWeek): string[] {
  return week.vocab.includes('review') ? ['academic', 'hydro', 'environment', 'geology', 'mining', 'petroleum', 'energy', 'general'] : week.vocab
}
