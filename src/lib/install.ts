/**
 * Installation du site comme une application (PWA) : bouton « Installer » sur Chrome / Edge / Android,
 * instructions pas à pas sur iPhone (Safari n'a pas de bouton automatique).
 */
import { useSyncExternalStore } from 'react'

interface PromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
export interface InstallState { installed: boolean; canPrompt: boolean; ios: boolean; inApp: boolean }

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const standalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)

let deferred: PromptEvent | null = null
let state: InstallState = {
  installed: standalone(),
  canPrompt: false,
  ios: /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1),
  inApp: /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/i.test(ua),
}
const listeners = new Set<() => void>()
function set(p: Partial<InstallState>) { state = { ...state, ...p }; listeners.forEach((l) => l()) }
export function useInstall(): InstallState {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => state, () => state)
}

/** À appeler au démarrage : l'événement du navigateur arrive très tôt. */
export function initInstall() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as PromptEvent; set({ canPrompt: true }) })
  window.addEventListener('appinstalled', () => { deferred = null; set({ installed: true, canPrompt: false }) })
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', () => set({ installed: standalone() }))
}

/** Ouvre la fenêtre d'installation du navigateur ; renvoie vrai si la personne accepte. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  set({ canPrompt: false, installed: outcome === 'accepted' || state.installed })
  return outcome === 'accepted'
}
