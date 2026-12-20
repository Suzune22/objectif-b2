/** Statistiques du tableau de bord. */
import { db } from '../db/db'
import { addDays, toISODate, parseISODate } from './dates'
import { MASTERED_INTERVAL } from './srs'

/** Série : jours consécutifs avec au moins 10 minutes d'étude (le dimanche ne casse pas la série). */
export function computeStreak(minutesByDay: Map<string, number>, today: string, threshold = 10): number {
  let streak = 0
  let d = today
  if ((minutesByDay.get(d) ?? 0) < threshold) d = addDays(d, -1) // la journée n'est pas finie
  for (let i = 0; i < 400; i++) {
    const m = minutesByDay.get(d) ?? 0
    if (m >= threshold) streak++
    else if (parseISODate(d).getDay() !== 0) break
    d = addDays(d, -1)
  }
  return streak
}

export interface Stats {
  streak: number
  totalMinutes: number
  todayMinutes: number
  mastered: number
  learning: number
  weekly: { week: string; minutes: number; mastered: number }[]
  minutesByDay: Map<string, number>
}

export async function computeStats(today = toISODate()): Promise<Stats> {
  const logs = await db.timelog.toArray()
  const minutesByDay = new Map<string, number>()
  for (const l of logs) minutesByDay.set(l.date, (minutesByDay.get(l.date) ?? 0) + l.minutes)
  const cards = await db.cards.toArray()
  const mastered = cards.filter((c) => c.interval >= MASTERED_INTERVAL).length
  // Série hebdomadaire des 12 dernières semaines (minutes et mots maîtrisés cumulés approximés par date d'ajout).
  const weekly: Stats['weekly'] = []
  for (let i = 11; i >= 0; i--) {
    const end = addDays(today, -7 * i)
    const start = addDays(end, -6)
    let minutes = 0
    for (const [d, m] of minutesByDay) if (d >= start && d <= end) minutes += m
    const masteredBy = cards.filter((c) => c.interval >= MASTERED_INTERVAL && (c.lastReview ?? c.added) <= end).length
    weekly.push({ week: start, minutes, mastered: masteredBy })
  }
  return {
    streak: computeStreak(minutesByDay, today),
    totalMinutes: [...minutesByDay.values()].reduce((a, b) => a + b, 0),
    todayMinutes: minutesByDay.get(today) ?? 0,
    mastered,
    learning: cards.length - mastered,
    weekly,
    minutesByDay,
  }
}

export async function logTime(kind: Parameters<typeof db.timelog.add>[0]['kind'], minutes: number, score?: number, date = toISODate()) {
  if (minutes <= 0) return
  await db.timelog.add({ date, kind, minutes: Math.round(minutes), score })
}
