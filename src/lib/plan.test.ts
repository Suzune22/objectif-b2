import { describe, expect, it } from 'vitest'
import { weekInfo, grammarIdFor, adaptation, contentPhase } from './plan'
import { estimateLevel } from './level'

describe('plan', () => {
  const start = '2026-11-30'
  it('semaine 1 au démarrage, phase 1', () => {
    const w = weekInfo('2026-11-30', start)
    expect(w.index).toBe(0)
    expect(w.phase).toBe(1)
    expect(w.started).toBe(true)
  })
  it('février = phase 2, avril = phase 3, mi-mai = phase 4', () => {
    expect(weekInfo('2027-02-03', start).phase).toBe(2)
    expect(weekInfo('2027-04-07', start).phase).toBe(3)
    expect(weekInfo('2027-05-20', start).phase).toBe(4)
  })
  it('avant le début : semaine 0 non commencée', () => {
    const w = weekInfo('2026-11-21', start)
    expect(w.started).toBe(false)
    expect(w.index).toBe(0)
  })
  it('après juin : plan terminé, dernière semaine', () => {
    const w = weekInfo('2027-08-01', start)
    expect(w.finished).toBe(true)
    expect(w.index).toBe(30)
  })
  it('adapte la grammaire au niveau', () => {
    expect(grammarIdFor(0, 'A2')).toBe('g01')
    expect(grammarIdFor(0, 'B1')).toBe('g05')
    expect(adaptation('A1').newPerDay).toBeLessThan(adaptation('B2').newPerDay)
    expect(contentPhase(1, 'B2')).toBe(3)
  })
})

describe('estimation du niveau', () => {
  const mk = (pattern: Record<string, number>) =>
    Object.entries(pattern).flatMap(([level, ok]) => Array.from({ length: 6 }, (_, i) => ({ level, skill: 'grammar', correct: i < ok })))
  it('A2 si A1 et A2 validés seulement', () => {
    expect(estimateLevel(mk({ A1: 6, A2: 5, B1: 2, B2: 1, C1: 0 })).level).toBe('A2')
  })
  it('B1+ si B1 validé et B2 à moitié', () => {
    expect(estimateLevel(mk({ A1: 6, A2: 6, B1: 4, B2: 3, C1: 1 })).level).toBe('B1+')
  })
  it('un niveau supérieur ne compte pas si le précédent échoue', () => {
    expect(estimateLevel(mk({ A1: 6, A2: 2, B1: 6, B2: 6, C1: 6 })).level).toBe('A1')
  })
})
