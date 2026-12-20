import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { initStorage } from './db/db'
import { initCapabilities, inArtifact } from './lib/platform'
import { startCloudSync } from './lib/cloud'
import { initWeb } from './lib/web'
import { initInstall } from './lib/install'

initCapabilities()
initInstall()
// Service worker seulement pour la version site web (PWA) ; la version HTML n'en a pas besoin.
if (!inArtifact && location.protocol.startsWith('http')) registerSW({ immediate: true })

initStorage().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  initWeb().then(startCloudSync)
})
