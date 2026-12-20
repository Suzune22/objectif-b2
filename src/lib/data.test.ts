import 'fake-indexeddb/auto'
import { describe, expect, it, beforeEach } from 'vitest'
import { db } from '../db/db'
import { exportData, importData } from './backup'
import { computeStreak, computeStats, logTime } from './stats'
import { buildQueue, gradeCard } from './vocab'
import { buildSession } from './session'
import { wordById } from './content'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

describe('série de jours', () => {
  it('compte les jours consécutifs et ignore le dimanche vide', () => {
    // 2026-12-05 = samedi, 2026-12-06 = dimanche, 2026-12-07 = lundi
    const m = new Map([['2026-12-04', 60], ['2026-12-05', 60], ['2026-12-07', 30]])
    expect(computeStreak(m, '2026-12-07')).toBe(3)
  })
  it("ne casse pas la série si aujourd'hui n'est pas encore fait", () => {
    const m = new Map([['2026-12-03', 60], ['2026-12-04', 60]])
    expect(computeStreak(m, '2026-12-05')).toBe(2)
  })
  it('casse la série après un jour manqué', () => {
    const m = new Map([['2026-12-01', 60], ['2026-12-03', 60]])
    expect(computeStreak(m, '2026-12-03')).toBe(1)
  })
})

describe('vocabulaire et séance', () => {
  it('propose des nouveaux mots puis des révisions dues', async () => {
    const q = await buildQueue('2026-12-01', ['general'], 5)
    expect(q).toHaveLength(5)
    await gradeCard(q[0].word, 4, '2026-12-01')
    const next = await buildQueue('2026-12-02', ['general'], 5)
    expect(next[0].card?.id).toBe(q[0].word.id) // révision due en premier
  })
  it('génère une séance complète pour chaque jour du plan', () => {
    for (let d = 0; d < 217; d += 3) {
      const date = new Date(2026, 10, 30 + d)
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      const s = buildSession(iso, '2026-11-30', 'A2')
      expect(s.listening && s.reading && s.grammar && s.expression).toBeTruthy()
      expect(s.grammarExercises.length).toBe(4)
    }
  })
})

describe('sauvegarde JSON', () => {
  it('exporte puis réimporte les données sans la clé API', async () => {
    await db.settings.put({ key: 'apiKey', value: 'sk-secret' })
    await db.settings.put({ key: 'deadline', value: '2027-05-30' })
    await gradeCard(wordById.get('general:ability')!, 5, '2026-12-01')
    await logTime('vocab', 15, undefined, '2026-12-01')
    const backup = await exportData()
    expect(JSON.stringify(backup)).not.toContain('sk-secret')
    await Promise.all(db.tables.map((t) => t.clear()))
    const counts = await importData(JSON.parse(JSON.stringify(backup)))
    expect(counts.cards).toBe(1)
    expect((await db.settings.get('deadline'))?.value).toBe('2027-05-30')
    const stats = await computeStats('2026-12-01')
    expect(stats.totalMinutes).toBe(15)
  })
  it('refuse un fichier invalide', async () => {
    await expect(importData({ foo: 1 })).rejects.toThrow()
  })
})

describe('limite de nouveaux mots', () => {
  it("ne propose plus de nouveaux mots une fois la limite du jour atteinte", async () => {
    const q = await buildQueue('2026-12-01', ['general'], 3)
    for (const item of q) await gradeCard(item.word, 1, '2026-12-01')
    const again = await buildQueue('2026-12-01', ['general'], 3)
    expect(again.filter((x) => !x.card)).toHaveLength(0)
  })
})
