import { SpeakButton } from './ui'

/** Prononciation à la française : chaque graphie, le symbole API correspondant et un exemple à écouter. */
const GROUPS: { title: string; rows: [string, string, string, string][] }[] = [
  {
    title: 'Voyelles',
    rows: [
      ['i', 'iː / ɪ', 'sheep · ship', '« i » ; long dans sheep, court et relâché dans ship'],
      ['è', 'e', 'bed', '« è » court'],
      ['a', 'æ / ʌ', 'cat · cup', '« a » ; très ouvert dans cat, bref et sourd dans cup'],
      ['â', 'ɑː', 'car', '« a » long, au fond de la bouche'],
      ['o', 'ɒ', 'hot', '« o » ouvert et court'],
      ['ô', 'ɔː', 'law', '« o » long'],
      ['ou / oû', 'ʊ / uː', 'book · food', '« ou » court / « ou » long'],
      ['eu', 'ɜː', 'bird', '« eu » long'],
      ['e', 'ə', 'about', '« e » muet très bref (écrit « eu » en fin de mot)'],
    ],
  },
  {
    title: 'Diphtongues (deux voyelles enchaînées)',
    rows: [
      ['éï', 'eɪ', 'day', '« é » qui glisse vers « i »'],
      ['aï', 'aɪ', 'my', '« aï » comme dans « aïe »'],
      ['oï', 'ɔɪ', 'boy', '« oï »'],
      ['aou', 'aʊ', 'now', '« a » qui glisse vers « ou »'],
      ['ô', 'əʊ', 'go', '« eu-ou » rapide, proche de « ô »'],
      ['ieu', 'ɪə', 'near', '« i » puis « e » bref'],
      ['èeu', 'eə', 'hair', '« è » puis « e » bref'],
    ],
  },
  {
    title: 'Consonnes',
    rows: [
      ['th', 'θ', 'think', 'langue entre les dents, souffler (pas « s »)'],
      ['dh', 'ð', 'this', 'langue entre les dents, en vibrant (pas « z »)'],
      ['h', 'h', 'house', 'souffle bien audible : le « h » se prononce !'],
      ['ng', 'ŋ', 'sing', '« ng » au fond de la gorge, sans « g » final'],
      ['r', 'r', 'red', 'langue recourbée, sans toucher le palais (pas de « r » roulé)'],
      ['ou', 'w', 'water', '« ou » très rapide, comme dans « oui »'],
      ['y', 'j', 'yes', 'comme dans « yaourt »'],
      ['ch', 'ʃ', 'ship', '« ch »'],
      ['j', 'ʒ', 'measure', '« j »'],
      ['tch / dj', 'tʃ / dʒ', 'church · job', '« tch » / « dj »'],
      ['g / gu', 'ɡ', 'gas · get', 'toujours « g » dur'],
      ['s / ss', 's', 'sun', 'toujours « s » dur, jamais « z »'],
    ],
  },
]

export function IpaGuide() {
  return (
    <details className="card" id="phonetique">
      <summary className="cursor-pointer font-semibold">🔤 Comment lire la prononciation</summary>
      <div className="mt-3 space-y-4 text-sm">
        <p>Sous chaque mot, la prononciation est écrite <b>avec les lettres françaises</b>, entre crochets, par exemple <b className="text-brand-700 dark:text-red-300">[DRI-ling]</b> pour <i>drilling</i>. Lisez-la comme du français.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Tirets</b> : séparent les syllabes.</li>
          <li><b>MAJUSCULES</b> : la syllabe <b>accentuée</b>, à dire plus fort. C'est souvent ce qui rend un mot compréhensible : engineer <b>[èn-dji-NIEU]</b>.</li>
          <li><b>nn / mm</b> (doublés) : le son n'est pas nasal. <b>[inn]</b> se dit « i-n » et non « in » comme dans « vin ».</li>
          <li>Accent circonflexe (<b>â, ô, oû</b>) : voyelle <b>longue</b>.</li>
          <li>Toutes les lettres se prononcent, y compris le <b>h</b> et les consonnes finales : [gôld] = « gôld ».</li>
        </ul>
        <p className="muted">En petit dessous : la phonétique internationale (API), plus précise, pour ceux qui la connaissent.</p>
        {GROUPS.map((g) => (
          <div key={g.title}>
            <h3 className="mb-1 font-semibold">{g.title}</h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {g.rows.map(([sym, ipa, ex, fr]) => (
                <li key={sym + ipa} className="flex items-center gap-3 py-1.5">
                  <span className="w-16 shrink-0 text-center">
                    <span className="block text-lg font-semibold text-brand-700 dark:text-red-300">{sym}</span>
                    <span className="ipa block text-xs text-slate-500 dark:text-slate-400">{ipa}</span>
                  </span>
                  <span className="min-w-0 flex-1"><b className="en">{ex}</b> · {fr}</span>
                  <SpeakButton text={ex.replace(' · ', ', ')} small />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  )
}
