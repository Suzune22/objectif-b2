import { useState } from 'react'
import { useInstall, promptInstall } from '../lib/install'
import { onWeb } from '../lib/web'

const HIDE_KEY = 'b2:installHidden'

/** Carte « Installer l'application » (site web uniquement, masquée une fois installée). */
export function InstallCard({ dismissible = false }: { dismissible?: boolean }) {
  const i = useInstall()
  const [hidden, setHidden] = useState(() => { try { return dismissible && localStorage.getItem(HIDE_KEY) === '1' } catch { return false } })
  const [msg, setMsg] = useState('')
  if (!onWeb || hidden) return null
  if (i.installed) return dismissible ? null : <p className="text-sm">✓ L'application est installée sur cet appareil.</p>
  const hide = () => { setHidden(true); try { localStorage.setItem(HIDE_KEY, '1') } catch { /* ignoré */ } }
  return (
    <section className="card space-y-2 border-brand-200 dark:border-slate-700" aria-label="Installer l'application">
      <div className="flex items-start gap-3">
        <span className="text-3xl" aria-hidden="true">📲</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Installer Objectif B2 sur cet appareil</h2>
          <p className="muted">Une icône sur l'écran d'accueil, l'appli en plein écran, et elle marche même sans Internet.</p>
        </div>
      </div>
      {i.inApp ? (
        <p className="text-sm">Vous êtes dans le navigateur de WhatsApp ou Facebook : touchez <b>⋮</b> ou <b>…</b> puis <b>« Ouvrir dans Chrome »</b> (ou Safari sur iPhone) pour pouvoir installer l'appli.</p>
      ) : i.canPrompt ? (
        <button className="btn-primary w-full" onClick={async () => setMsg(await promptInstall() ? 'Installation lancée ✓' : '')}>📲 Installer l'application</button>
      ) : i.ios ? (
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Dans <b>Safari</b>, touchez le bouton <b>Partager</b> (carré avec une flèche vers le haut).</li>
          <li>Choisissez <b>« Sur l'écran d'accueil »</b>, puis <b>Ajouter</b>.</li>
        </ol>
      ) : (
        <p className="text-sm">Dans le menu du navigateur (<b>⋮</b> en haut à droite), choisissez <b>« Installer l'application »</b> ou <b>« Ajouter à l'écran d'accueil »</b>.</p>
      )}
      {msg && <p className="text-sm">{msg}</p>}
      {dismissible && <button className="btn-ghost text-xs" onClick={hide}>Plus tard</button>}
    </section>
  )
}
