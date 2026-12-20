import { SpeakButton } from './ui'

/** Symboles de la phonétique anglaise (API), expliqués pour un francophone, avec un exemple à écouter. */
const GROUPS: { title: string; rows: [string, string, string][] }[] = [
  {
    title: 'Voyelles',
    rows: [
      ['iː', 'sheep', '« i » long'],
      ['ɪ', 'ship', '« i » court et relâché, presque « é »'],
      ['e', 'bed', '« è » court'],
      ['æ', 'cat', 'entre « a » et « è », bouche bien ouverte'],
      ['ʌ', 'cup', '« a » bref et sourd'],
      ['ɑː', 'car', '« a » long, au fond de la bouche'],
      ['ɒ', 'hot', '« o » ouvert et court'],
      ['ɔː', 'law', '« o » long'],
      ['ʊ', 'book', '« ou » court'],
      ['uː', 'food', '« ou » long'],
      ['ɜː', 'bird', '« eu » long'],
      ['ə', 'about', '« e » muet, très bref (le son le plus fréquent)'],
    ],
  },
  {
    title: 'Diphtongues (deux voyelles enchaînées)',
    rows: [
      ['eɪ', 'day', '« é-i »'],
      ['aɪ', 'my', '« aï »'],
      ['ɔɪ', 'boy', '« oï »'],
      ['aʊ', 'now', '« a-ou »'],
      ['əʊ', 'go', '« eu-ou »'],
      ['ɪə', 'near', '« i-e »'],
      ['eə', 'hair', '« è-e »'],
      ['ʊə', 'pure', '« ou-e »'],
    ],
  },
  {
    title: 'Consonnes difficiles',
    rows: [
      ['θ', 'think', 'langue entre les dents, souffler (pas « s »)'],
      ['ð', 'this', 'langue entre les dents, en vibrant (pas « z »)'],
      ['h', 'house', 'souffle bien audible : le « h » se prononce !'],
      ['ŋ', 'sing', '« ng » au fond de la gorge, sans « g » final'],
      ['r', 'red', 'langue recourbée, sans toucher le palais (pas de « r » roulé)'],
      ['w', 'water', '« ou » rapide'],
      ['j', 'yes', 'comme le « y » de « yaourt »'],
      ['ʃ', 'ship', '« ch »'],
      ['ʒ', 'measure', '« j »'],
      ['tʃ', 'church', '« tch »'],
      ['dʒ', 'job', '« dj »'],
    ],
  },
]

export function IpaGuide() {
  return (
    <details className="card" id="phonetique">
      <summary className="cursor-pointer font-semibold">🔤 Comment lire la phonétique</summary>
      <div className="mt-3 space-y-4 text-sm">
        <p>La phonétique entre barres obliques, par exemple <span className="ipa">/ˈdrɪlɪŋ/</span>, indique la prononciation britannique, lettre-son par lettre-son.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><span className="ipa font-semibold">ˈ</span> : la syllabe qui suit est <b>accentuée</b> (plus forte). C'est souvent ce qui rend un mot compréhensible : <span className="ipa">/ɪnˈdʒɪnɪə/</span> engineer.</li>
          <li><span className="ipa font-semibold">ˌ</span> : accent secondaire, plus faible.</li>
          <li><span className="ipa font-semibold">ː</span> : la voyelle est <b>longue</b> : <span className="ipa">/ʃiːp/</span> sheep ≠ <span className="ipa">/ʃɪp/</span> ship.</li>
        </ul>
        {GROUPS.map((g) => (
          <div key={g.title}>
            <h3 className="mb-1 font-semibold">{g.title}</h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {g.rows.map(([sym, ex, fr]) => (
                <li key={sym} className="flex items-center gap-3 py-1.5">
                  <span className="ipa w-10 shrink-0 text-center text-lg font-semibold">{sym}</span>
                  <span className="min-w-0 flex-1"><b className="en">{ex}</b> · {fr}</span>
                  <SpeakButton text={ex} small />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  )
}
