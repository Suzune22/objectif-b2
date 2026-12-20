import { inArtifact, useCaps } from './platform'
import { useSettings } from './settings'
import { useWeb } from './web'

/**
 * Mode IA disponible :
 * - 'claude' : page publiée sur claude.ai, IA du compte (pas de clé) ;
 * - 'key'    : fichier HTML / site web avec une clé API saisie dans les Paramètres ;
 * - 'server' : site web, IA du serveur de l'application (code d'accès saisi une fois par appareil) ;
 * - null     : pas d'IA (le reste de l'application fonctionne).
 */
export function useAi(): { mode: 'claude' | 'key' | 'server' | null; loading: boolean } {
  const s = useSettings()
  const caps = useCaps()
  const w = useWeb()
  if (inArtifact) return { mode: caps.sample ? 'claude' : null, loading: caps.sample === undefined && !caps.ready }
  return { mode: s?.apiKey ? 'key' : w.ai && w.valid ? 'server' : null, loading: !s || !w.checked }
}
