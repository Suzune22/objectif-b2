import { describe, expect, it } from 'vitest'
import { sm2, NEW_CARD, isMastered } from './srs'

const today = '2026-12-01'
describe('SM-2', () => {
  it('suit la séquence 1 → 6 → interval×EF pour des bonnes réponses', () => {
    let s = { ...NEW_CARD, due: today }
    s = sm2(s, 4, today)
    expect(s.interval).toBe(1)
    expect(s.due).toBe('2026-12-02')
    s = sm2(s, 4, today)
    expect(s.interval).toBe(6)
    s = sm2(s, 4, today)
    expect(s.interval).toBe(15) // 6 × 2.5
    expect(s.ef).toBe(2.5)
  })
  it('réinitialise après un oubli et baisse EF', () => {
    let s = { ...NEW_CARD, due: today }
    s = sm2(s, 5, today)
    s = sm2(s, 5, today)
    s = sm2(s, 1, today)
    expect(s.reps).toBe(0)
    expect(s.interval).toBe(1)
    expect(s.lapses).toBe(1)
    expect(s.ef).toBeLessThan(2.7)
  })
  it('EF ne descend jamais sous 1.3', () => {
    let s = { ...NEW_CARD, due: today }
    for (let i = 0; i < 20; i++) s = sm2(s, 0, today)
    expect(s.ef).toBe(1.3)
  })
  it('maîtrise à partir de 21 jours', () => {
    expect(isMastered({ interval: 21 })).toBe(true)
    expect(isMastered({ interval: 20 })).toBe(false)
  })
})
