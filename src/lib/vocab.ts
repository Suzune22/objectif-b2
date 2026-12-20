/** File de cartes du jour : révisions dues d'abord, puis nouveaux mots des thèmes de la semaine. */
import { db, type Card } from '../db/db'
import { bankById, wordById, type Word } from './content'
import { NEW_CARD, sm2 } from './srs'

export interface QueueItem { word: Word; card?: Card }

export async function buildQueue(today: string, themes: string[], newPerDay: number, maxReviews = 80): Promise<QueueItem[]> {
  const due = await db.cards.where('due').belowOrEqual(today).limit(maxReviews).toArray()
  const reviews = due.map((card) => ({ word: wordById.get(card.id)!, card })).filter((x) => x.word)
  const introducedToday = await db.cards.where('added').equals(today).count()
  const remaining = Math.max(0, newPerDay - introducedToday)
  const fresh: QueueItem[] = []
  if (remaining > 0) {
    const known = new Set((await db.cards.toCollection().primaryKeys()) as string[])
    outer: for (const t of themes) {
      for (const w of bankById.get(t)?.words ?? []) {
        if (fresh.length >= remaining) break outer
        if (!known.has(w.id)) fresh.push({ word: w })
      }
    }
  }
  return [...reviews, ...fresh]
}

export async function gradeCard(word: Word, quality: number, today: string, existing?: Card): Promise<Card> {
  const theme = word.id.split(':')[0]
  const base = existing ?? { id: word.id, theme, added: today, ...NEW_CARD, due: today }
  const next = sm2(base, quality, today)
  const card: Card = { ...base, ...next, lastReview: today }
  await db.cards.put(card)
  return card
}

/** Ajoute manuellement un mot à réviser (depuis la banque ou un texte). */
export async function addWordToReview(word: Word, today: string) {
  if (await db.cards.get(word.id)) return false
  await db.cards.put({ id: word.id, theme: word.id.split(':')[0], added: today, ...NEW_CARD, due: today })
  return true
}
