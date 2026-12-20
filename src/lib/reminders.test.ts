import { describe, expect, it } from 'vitest'
import { buildIcs } from './reminders'

describe('calendrier .ics', () => {
  it('crée un événement récurrent lundi–samedi avec alarme', () => {
    const ics = buildIcs('19:30', '2026-11-30', '2027-06-30', 'https://example.org')
    expect(ics).toContain('DTSTART:20261130T193000')
    expect(ics).toContain('DTEND:20261130T203000')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA;UNTIL=20270630T235959')
    expect(ics).toContain('BEGIN:VALARM')
  })
})
