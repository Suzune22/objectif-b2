import { describe, expect, it } from 'vitest'
import { chunkTables, assembleTables, hashString } from './cloud'
import { TABLES } from '../db/db'

describe('découpage pour la sauvegarde dans le compte', () => {
  const big = Array.from({ length: 2500 }, (_, i) => ({ id: `general:w${i}`, theme: 'general', ef: 2.5, interval: i % 40, reps: 3, due: '2027-01-01', lapses: 0, added: '2026-12-01' }))
  const tables = Object.fromEntries(TABLES.map((t) => [t, t === 'cards' ? big : [{ id: 1, key: t, value: 'x' }]]))
  it('reste sous la limite de taille par document et se réassemble à l’identique', () => {
    const { docs, counts } = chunkTables(tables, 50_000)
    expect(counts.cards).toBeGreaterThan(1)
    for (const d of Object.values(docs)) expect(JSON.stringify(d).length).toBeLessThan(52_000)
    const back = assembleTables(Object.entries(docs).map(([id, data]) => ({ id, data })), counts)
    expect(JSON.stringify(back)).toBe(JSON.stringify(tables))
  })
  it('refuse un ensemble incomplet', () => {
    const { docs, counts } = chunkTables(tables, 50_000)
    const partial = Object.entries(docs).filter(([id]) => id !== 'chunk-cards-1').map(([id, data]) => ({ id, data }))
    expect(assembleTables(partial, counts)).toBeNull()
  })
  it('empreinte stable et sensible au contenu', () => {
    expect(hashString('abc')).toBe(hashString('abc'))
    expect(hashString('abc')).not.toBe(hashString('abd'))
  })
})
