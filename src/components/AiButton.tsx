import { useAi } from '../lib/useAi'
import { inArtifact } from '../lib/platform'
import { Link } from '../lib/router'
import { useWeb } from '../lib/web'

/** Bouton d'analyse IA qui s'adapte : IA du compte Claude, clé API, ou lien vers les Paramètres. */
export function AiButton({ label, busyLabel, busy, disabled, onClick, className = 'btn-secondary' }: { label: string; busyLabel: string; busy: boolean; disabled?: boolean; onClick: () => void; className?: string }) {
  const ai = useAi()
  const w = useWeb()
  if (ai.mode) return <button className={className} disabled={disabled || busy} onClick={onClick}>{busy ? `⏳ ${busyLabel}` : `🤖 ${label}`}</button>
  if (ai.loading) return <button className={className} disabled>⏳ Préparation de l'IA…</button>
  if (inArtifact) return <p className="muted self-center text-center text-xs">L'IA n'est pas disponible dans cette vue. Le reste fonctionne normalement.</p>
  return <Link to="parametres" className={className}>{w.ai ? "🔑 Activer l'IA (code d'accès)" : "🔑 Activer l'IA (clé API)"}</Link>
}
