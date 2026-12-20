import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react'
import { Layout } from './components/Layout'
import Dashboard from './pages/Dashboard'
import { getSettings, applyTheme } from './lib/settings'
import { startReminderLoop } from './lib/reminders'
import { useRoute, type Route } from './lib/router'
import { inArtifact } from './lib/platform'

const PAGES: Record<Route, ComponentType | LazyExoticComponent<ComponentType>> = {
  accueil: Dashboard,
  seance: lazy(() => import('./pages/Today')),
  vocabulaire: lazy(() => import('./pages/Vocabulary')),
  ecriture: lazy(() => import('./pages/Writing')),
  entretien: lazy(() => import('./pages/Interview')),
  plan: lazy(() => import('./pages/Plan')),
  test: lazy(() => import('./pages/Placement')),
  exposes: lazy(() => import('./pages/Exposes')),
  parametres: lazy(() => import('./pages/Settings')),
}

export default function App() {
  const route = useRoute()
  useEffect(() => {
    getSettings().then((s) => applyTheme(s.theme))
    // Les notifications ne sont pas proposées dans la page publiée sur claude.ai.
    if (!inArtifact) return startReminderLoop()
  }, [])
  const Page = PAGES[route]
  return (
    <Layout route={route}>
      <Suspense fallback={<p className="muted">Chargement…</p>}>
        <Page />
      </Suspense>
    </Layout>
  )
}
