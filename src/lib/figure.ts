/**
 * Prononciation « à la française » calculée à partir de la phonétique (API britannique).
 * Exemple : /ˌendʒɪˈnɪə/ → « èn-dji-NIEU » : syllabes séparées par des tirets,
 * syllabe accentuée en MAJUSCULES, sons anglais écrits avec l'orthographe française.
 */

// Du plus long au plus court, pour reconnaître « tʃ », « eɪ », « iː »… avant les symboles simples.
const PHONEMES = ['tʃ', 'dʒ', 'eɪ', 'aɪ', 'ɔɪ', 'aʊ', 'əʊ', 'ɪə', 'eə', 'ʊə', 'iː', 'ɑː', 'ɔː', 'uː', 'ɜː',
  'i', 'ɪ', 'e', 'æ', 'ʌ', 'ɒ', 'ʊ', 'ə', 'u', 'a', 'o',
  'p', 'b', 't', 'd', 'k', 'ɡ', 'g', 'f', 'v', 'θ', 'ð', 's', 'z', 'ʃ', 'ʒ', 'h', 'm', 'n', 'ŋ', 'l', 'r', 'w', 'j', 'x']

const VOWEL: Record<string, string> = {
  'iː': 'i', i: 'i', 'ɪ': 'i', e: 'è', 'æ': 'a', 'ʌ': 'a', 'ɑː': 'â', 'ɒ': 'o', 'ɔː': 'ô', 'ʊ': 'ou', 'uː': 'oû', u: 'ou',
  'ɜː': 'eu', 'ə': 'e', a: 'a', o: 'o',
  'eɪ': 'éï', 'aɪ': 'aï', 'ɔɪ': 'oï', 'aʊ': 'aou', 'əʊ': 'ô', 'ɪə': 'ieu', 'eə': 'èeu', 'ʊə': 'oueu',
}
const CONS: Record<string, string> = {
  p: 'p', b: 'b', t: 't', d: 'd', k: 'k', 'ɡ': 'g', g: 'g', f: 'f', v: 'v', 'θ': 'th', 'ð': 'dh', s: 's', z: 'z',
  'ʃ': 'ch', 'ʒ': 'j', h: 'h', m: 'm', n: 'n', 'ŋ': 'ng', l: 'l', r: 'r', w: 'ou', j: 'y', 'tʃ': 'tch', 'dʒ': 'dj', x: 'kh',
}
const isVowel = (p: string) => p in VOWEL

/** Débuts de syllabe possibles en anglais (deux consonnes). */
const ONSETS = new Set(['pr', 'br', 'tr', 'dr', 'kr', 'ɡr', 'fr', 'θr', 'ʃr', 'pl', 'bl', 'kl', 'ɡl', 'fl', 'sl', 'sp', 'st', 'sk', 'sm', 'sn', 'sw', 'tw', 'kw',
  'pj', 'bj', 'tj', 'dj', 'kj', 'fj', 'vj', 'mj', 'nj', 'lj', 'hj', 'sj'])

function tokenize(word: string): { ph: string; mark: '' | 'ˈ' | 'ˌ' }[] {
  const out: { ph: string; mark: '' | 'ˈ' | 'ˌ' }[] = []
  let mark: '' | 'ˈ' | 'ˌ' = ''
  let i = 0
  while (i < word.length) {
    const c = word[i]
    if (c === 'ˈ' || c === 'ˌ') { mark = c; i++; continue }
    if (c === 'ː' || c === '.' || c === '-') { i++; continue }
    const p = PHONEMES.find((x) => word.startsWith(x, i))
    if (!p) { i++; continue }
    out.push({ ph: p, mark })
    mark = ''
    i += p.length
  }
  return out
}

/** Découpe un mot en syllabes (marques d'accent = débuts de syllabe imposés). */
function syllables(word: string): { phs: string[]; stress: '' | 'ˈ' | 'ˌ' }[] {
  const t = tokenize(word)
  const vows = t.map((x, i) => (isVowel(x.ph) ? i : -1)).filter((i) => i >= 0)
  if (!vows.length) return [{ phs: t.map((x) => x.ph), stress: '' }]
  const starts = [0]
  for (let k = 1; k < vows.length; k++) {
    const a = vows[k - 1], b = vows[k]
    const marked = t.slice(a + 1, b + 1).findIndex((x) => x.mark)
    let s: number
    if (marked >= 0) s = a + 1 + marked
    else {
      const n = b - a - 1
      if (n === 0) s = b
      else if (n >= 2 && ONSETS.has(t[b - 2].ph + t[b - 1].ph)) s = b - 2
      else s = b - 1
    }
    starts.push(s)
  }
  return starts.map((s, k) => {
    const end = k + 1 < starts.length ? starts[k + 1] : t.length
    const part = t.slice(s, end)
    return { phs: part.map((x) => x.ph), stress: part.find((x) => x.mark)?.mark ?? (k === 0 ? t[0].mark : '') }
  })
}

function renderSyllable(phs: string[], last: boolean): string {
  let out = ''
  phs.forEach((p, i) => {
    const next = phs[i + 1]
    if (isVowel(p)) {
      let v = VOWEL[p]
      // « e » muet en fin de mot : écrit « eu » pour qu'il se prononce.
      if (p === 'ə' && last && i === phs.length - 1) v = 'eu'
      // Voyelle + n/m dans la même syllabe : on double la consonne pour éviter un son nasal français (« ann », « inn »).
      if ((next === 'n' || next === 'm') && /(^|[^o])[aeiou]$|eu$/.test(v)) v += next
      out += v
    } else {
      let c = CONS[p] ?? p
      const nv = next ? (VOWEL[next] ?? '') : ''
      if (p === 'ɡ' || p === 'g') { if (/^[eèéiy]/.test(nv)) c = 'gu' }
      if (p === 's' && out && /[aeiouâôèéïû]$/.test(out) && nv) c = 'ss'
      out += c
    }
  })
  return out
}

/** « /ˌendʒɪˈnɪə/ » → « èn-dji-NIEU » ; plusieurs mots séparés par des espaces. */
export function figure(ipa: string): string {
  return ipa.replace(/^\/|\/$/g, '').trim().split(/\s+/).map((word) => {
    const syl = syllables(word)
    const many = syl.length > 1
    return syl.map((s, k) => {
      const txt = renderSyllable(s.phs, k === syl.length - 1)
      return many && s.stress === 'ˈ' ? txt.toUpperCase() : txt
    }).join('-')
  }).join(' ')
}
