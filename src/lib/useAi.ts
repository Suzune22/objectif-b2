import { inArtifact, useCaps } from './platform'
import { useSettings } from './settings'

/**
 * Mode IA disponible :
 * - 'claude' : page publiée sur claude.ai, IA du compte (pas de clé) ;
 * - 'key'    : fichier HTML / site web avec une clé API saisie dans les Paramètres ;
 * - null     : pas d'IA (le reste de l'application fonctionne).
 */
export function useAi(): { mode: 'claude' | 'key' | null; loading: boolean } {
  const s = useSettings()
  const caps = useCaps()
  if (inArtifact) return { mode: caps.sample ? 'claude' : null, loading: caps.sample === undefined && !caps.ready }
  return { mode: s?.apiKey ? 'key' : null, loading: !s }
}
