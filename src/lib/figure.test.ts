import { describe, expect, it } from 'vitest'
import { figure } from './figure'

describe('prononciation à la française', () => {
  it.each([
    ['/ˌendʒɪˈnɪə/', 'èn-dji-NIEU'],
    ['/ˈdrɪlɪŋ rɪɡ/', 'DRI-ling rig'],
    ['/ˈtʌnəl/', 'TA-nel'],
    ['/ɪˌlekˈtrɪsɪti/', 'i-lèk-TRI-si-ti'],
    ['/ˈwɔːtə/', 'OUÔ-teu'],
    ['/maɪn/', 'maïn'],
    ['/ɡəʊld/', 'gôld'],
    ['/θɪŋk/', 'thingk'],
    ['/dʒiˈɒlədʒəst/', 'dji-O-le-djest'],
    ['/rɪˈnjuːəbəl ˈenədʒi/', 'ri-NYOÛ-e-bel È-ne-dji'],
    ['/ˈsedɪmənt/', 'SÈ-di-mennt'],
    ['/ˈhaɪdrəʊdʒən/', 'HAÏ-drô-djenn'],
    ['/ˈpaʊə/', 'PAOU-eu'],
    ['/ˈɡæləri/', 'GA-le-ri'],
    ['/ˈʌndəˌɡraʊnd/', 'ANN-de-graound'],
  ])('%s → %s', (ipa, fr) => expect(figure(ipa)).toBe(fr))
})
