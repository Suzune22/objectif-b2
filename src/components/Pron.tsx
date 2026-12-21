import { figure } from '../lib/figure'

/** Prononciation d'un mot : écriture « à la française » en grand, phonétique internationale en petit dessous. */
export function Pron({ ipa, size = 'md', inline = false }: { ipa?: string; size?: 'md' | 'lg'; inline?: boolean }) {
  if (!ipa) return null
  const fr = figure(ipa)
  const main = `font-semibold tracking-wide text-brand-700 dark:text-red-300 ${size === 'lg' ? 'text-xl' : ''}`
  if (inline) {
    return (
      <span className="font-normal">
        <span className={main} title="Prononciation à la française">[{fr}]</span>{' '}
        <span className="ipa text-xs text-slate-500 dark:text-slate-400">{ipa}</span>
      </span>
    )
  }
  return (
    <span className="block">
      <span className={`block ${main}`} title="Prononciation à la française">[{fr}]</span>
      <span className="ipa block text-xs text-slate-500 dark:text-slate-400">{ipa}</span>
    </span>
  )
}
