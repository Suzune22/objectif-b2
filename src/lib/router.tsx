/**
 * Routeur minimal par ancre (#seance, #vocabulaire…).
 * Des noms simples, sans « / », pour que les liens fonctionnent aussi dans la page publiée sur claude.ai.
 */
import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react'

export const ROUTES = ['accueil', 'seance', 'vocabulaire', 'ecriture', 'entretien', 'plan', 'test', 'exposes', 'parametres'] as const
export type Route = (typeof ROUTES)[number]

function read(): Route {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, '')) as Route
  return ROUTES.includes(h) ? h : 'accueil'
}
function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, read, () => 'accueil')
}

export function navigate(to: string) {
  location.hash = to.replace(/^[#/]+/, '') || 'accueil'
}

/** Lien interne : `to` accepte « seance » ou « /seance ». */
export function Link({ to, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const name = to.replace(/^[#/]+/, '') || 'accueil'
  return <a href={`#${name}`} {...rest} />
}
