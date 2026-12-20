import { describe, expect, it } from 'vitest'
import { voiceScore } from './speech'

const v = (name: string, lang: string) => ({ name, lang, default: false, localService: true, voiceURI: name }) as SpeechSynthesisVoice
const best = (list: SpeechSynthesisVoice[]) => [...list].sort((a, b) => voiceScore(b) - voiceScore(a))[0].name

describe('choix de la voix la plus naturelle', () => {
  it('iPhone : préfère une voix humaine aux voix gadget', () => {
    expect(best([v('Albert', 'en-US'), v('Bubbles', 'en-US'), v('Daniel', 'en-GB'), v('Fred', 'en-US')])).toBe('Daniel')
  })
  it('Windows / Edge : préfère les voix « Natural »', () => {
    expect(best([v('Microsoft David - English (United States)', 'en-US'), v('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB')])).toMatch(/Sonia/)
  })
  it('Chrome : préfère la voix Google à la voix Microsoft de base', () => {
    expect(best([v('Microsoft Zira - English (United States)', 'en-US'), v('Google UK English Female', 'en-GB')])).toBe('Google UK English Female')
  })
  it('Android : gère « en_GB »', () => {
    expect(best([v('English United States', 'en_US'), v('English United Kingdom', 'en_GB')])).toBe('English United Kingdom')
  })
})
