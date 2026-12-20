import { describe, it, expect } from 'vitest'
import { exposes } from './content'
import { coverage } from '../pages/Exposes'

describe('exposés', () => {
  it('8 exposés complets, sans Japon', () => {
    expect(exposes).toHaveLength(8)
    for (const e of exposes) {
      expect(e.lines.length).toBeGreaterThanOrEqual(6)
      expect(JSON.stringify(e)).not.toMatch(/japan|japon|mext/i)
    }
  })
  it('mesure la part des idées clés reprises', () => {
    expect(coverage('The crusher breaks the rock', 'the crusher breaks big rock')).toBe(1)
    expect(coverage('The crusher breaks the rock', 'hello')).toBe(0)
  })
})
