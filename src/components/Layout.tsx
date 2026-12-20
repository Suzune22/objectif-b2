import { useEffect, useState, type ReactNode } from 'react'
import { Link, type Route } from '../lib/router'
import { storageMode } from '../db/db'
import { useSyncStatus } from '../lib/cloud'
import { useWeb } from '../lib/web'

const MAIN: { to: Route; label: string; icon: string }[] = [
  { to: 'accueil', label: 'Accueil', icon: '🏠' },
  { to: 'seance', label: 'Séance', icon: '⏱️' },
  { to: 'vocabulaire', label: 'Vocab', icon: '🗂️' },
  { to: 'ecriture', label: 'Écrire', icon: '✍️' },
  { to: 'exposes', label: 'Exposés', icon: '🎤' },
]
const MORE: { to: Route; label: string; icon: string }[] = [
  { to: 'entretien', label: "Simulateur d'entretien d'embauche", icon: '💼' },
  { to: 'plan', label: 'Plan de progression', icon: '🗓️' },
  { to: 'test', label: 'Test de niveau', icon: '📝' },
  { to: 'parametres', label: 'Paramètres et sauvegarde', icon: '⚙️' },
]

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  const [more, setMore] = useState(false)
  const sync = useSyncStatus()
  const w = useWeb()
  const askCode = w.checked && (w.sync || w.ai) && !w.valid && route !== 'parametres'
  useEffect(() => { setMore(false); window.scrollTo(0, 0) }, [route])
  const volatile = storageMode === 'memory' && !['synced', 'saving', 'connecting'].includes(sync.state)
  const item = 'flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium'
  const moreActive = more || MORE.some((m) => m.to === route)
  return (
    <div className="mx-auto min-h-dvh max-w-2xl pb-24">
      <header className="gutter sticky z-20 flex items-center gap-2 border-b border-slate-200 bg-white/95 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95" style={{ top: 'env(safe-area-inset-top, 0px)' }}>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white" aria-hidden="true">B2</span>
        <span className="font-semibold">Objectif B2</span>
        <span className="muted ml-auto hidden sm:inline">A2 → B2 · mines, pétrole, énergie</span>
      </header>
      {volatile && (
        <p className="gutter border-b border-amber-300 bg-amber-50 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100" role="status">
          ⚠️ Ce navigateur n'autorise pas l'enregistrement pour ce fichier : vos progrès seront perdus à la fermeture. Exportez une sauvegarde dans <Link to="parametres" className="underline">Paramètres</Link>, ou ouvrez le fichier dans Chrome sur ordinateur.
        </p>
      )}
      {askCode && (
        <p className="gutter border-b border-sky-200 bg-sky-50 py-2 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-100" role="status">
          ☁️ Saisissez votre code d'accès dans <Link to="parametres" className="font-semibold underline">Paramètres</Link> pour retrouver vos progrès sur tous vos appareils et activer la correction par IA.
        </p>
      )}
      <main className="gutter py-4">{children}</main>
      {more && (
        <div className="fixed inset-0 z-30 bg-black/40" onClick={() => setMore(false)}>
          <nav className="gutter absolute inset-x-0 mx-auto max-w-2xl rounded-t-2xl bg-white pb-4 pt-2 dark:bg-slate-900" style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }} onClick={(e) => e.stopPropagation()} aria-label="Plus de modules">
            {MORE.map((m) => (
              <Link key={m.to} to={m.to} className={`flex min-h-12 items-center gap-3 rounded-xl px-4 ${route === m.to ? 'bg-brand-50 text-brand-700 dark:bg-slate-800 dark:text-red-300' : ''}`} aria-current={route === m.to ? 'page' : undefined} onClick={() => setMore(false)}>
                <span className="text-xl" aria-hidden="true">{m.icon}</span>{m.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
      <nav className="gutter fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-950" aria-label="Navigation principale">
        <div className="mx-auto flex max-w-2xl">
          {MAIN.map((m) => (
            <Link key={m.to} to={m.to} aria-current={route === m.to ? 'page' : undefined} className={`${item} ${route === m.to && !more ? 'text-brand-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}>
              <span className="text-xl leading-none" aria-hidden="true">{m.icon}</span>{m.label}
            </Link>
          ))}
          <button className={`${item} ${moreActive ? 'text-brand-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`} onClick={() => setMore(!more)} aria-expanded={more}>
            <span className="text-xl leading-none" aria-hidden="true">☰</span>Plus
          </button>
        </div>
      </nav>
    </div>
  )
}
