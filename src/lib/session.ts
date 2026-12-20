/** Construit la séance du jour (60 min) selon la semaine, la phase et le niveau. */
import { listening, reading, writing, grammarById, type TextItem, type DailyPrompt, type GrammarTopic } from './content'
import { weekInfo, grammarIdFor, contentPhase, vocabThemesFor, adaptation, type WeekInfo } from './plan'
import { diffDays } from './dates'

export interface DailySession {
  date: string
  info: WeekInfo
  vocabThemes: string[]
  newPerDay: number
  listening: TextItem
  reading: TextItem
  grammar: GrammarTopic
  grammarExercises: GrammarTopic['exercises']
  expression: DailyPrompt
  isRestDay: boolean
}

function pick<T>(items: T[], n: number): T {
  return items[((n % items.length) + items.length) % items.length]
}

export function buildSession(date: string, startDate: string, level: string | null, newPerDayOverride?: number | null): DailySession {
  const info = weekInfo(date, startDate)
  const cPhase = contentPhase(info.phase, level)
  const day = Math.max(0, diffDays(startDate, date))
  const listen = listening.filter((x) => x.phase === cPhase)
  const read = reading.filter((x) => x.phase === cPhase)
  const prompts = writing.daily.filter((x) => x.phase === info.phase)
  const grammar = grammarById.get(grammarIdFor(info.index, level))!
  // 6 jours sur 7 : chaque jour de la semaine propose 4 exercices différents de la leçon (rotation).
  const dow = day % 7
  const ex = grammar.exercises
  const grammarExercises = Array.from({ length: Math.min(4, ex.length) }, (_, i) => ex[(dow * 2 + i) % ex.length])
  return {
    date,
    info,
    vocabThemes: vocabThemesFor(info.week),
    newPerDay: newPerDayOverride ?? adaptation(level).newPerDay,
    listening: pick(listen, day),
    reading: pick(read, day + 3),
    grammar,
    grammarExercises,
    expression: pick(prompts, day),
    isRestDay: new Date(date + 'T12:00:00').getDay() === 0,
  }
}
