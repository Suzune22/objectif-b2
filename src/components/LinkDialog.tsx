import { useState } from 'react'
import { useWeb, linkDevice, cancelLink } from '../lib/web'
import { startWebSync } from '../lib/cloud'

/** Confirmation quand on ouvre un lien « ajouter un appareil ». */
export function LinkDialog() {
  const w = useWeb()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  if (!w.pendingLink) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center" role="dialog" aria-modal="true" aria-labelledby="link-title">
      <div className="card w-full max-w-md space-y-3">
        <h2 id="link-title" className="h2">📱 Relier cet appareil</h2>
        <p className="text-sm">Cet appareil va retrouver la progression de votre autre appareil, puis les deux resteront synchronisés automatiquement.</p>
        <p className="muted">Ce qui a déjà été fait sur cet appareil-ci sera remplacé.</p>
        {msg && <p className="text-sm text-red-600">{msg}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" disabled={busy} onClick={async () => {
            setBusy(true); setMsg('')
            try { await linkDevice(w.pendingLink); await startWebSync() } catch (e) {
              const c = (e as { code?: string }).code
              setMsg(c === 'bad_token' ? 'Ce lien ne correspond à aucune sauvegarde. Générez-en un nouveau sur l’autre appareil.' : c === 'offline' ? 'Pas de connexion Internet : réessayez une fois connecté.' : 'Liaison impossible pour le moment. Réessayez.')
            } finally { setBusy(false) }
          }}>{busy ? '⏳ Liaison…' : 'Relier'}</button>
          <button className="btn-secondary" disabled={busy} onClick={async () => { await cancelLink(); await startWebSync() }}>Annuler</button>
        </div>
      </div>
    </div>
  )
}
