/**
 * Rappels quotidiens.
 * Une PWA sans serveur ne peut pas envoyer de notification push quand elle est fermée.
 * On combine donc : (1) une notification locale quand l'application ou son onglet est ouvert,
 * (2) un fichier calendrier .ics avec alarme quotidienne, fiable même hors ligne sur Android.
 */
import { getSettings, setSetting, getDayProgress } from './settings'
import { toISODate } from './dates'

export const notificationsSupported = typeof window !== 'undefined' && 'Notification' in window

export async function requestPermission(): Promise<NotificationPermission> {
  if (!notificationsSupported) return 'denied'
  return Notification.requestPermission()
}

async function show(title: string, body: string) {
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) await reg.showNotification(title, { body, icon: './icon-192.png', badge: './icon-192.png', tag: 'daily-reminder' })
  else new Notification(title, { body, icon: './icon-192.png' })
}

/** À appeler régulièrement : envoie le rappel une seule fois par jour, après l'heure choisie, si la séance n'est pas faite. */
export async function checkReminder(now = new Date()) {
  if (!notificationsSupported || Notification.permission !== 'granted') return
  const s = await getSettings()
  if (!s.reminderOn) return
  const today = toISODate(now)
  if (s.lastReminder === today || now.getDay() === 0) return
  const [h, m] = s.reminderTime.split(':').map(Number)
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return
  const p = await getDayProgress(today)
  const done = ['vocab', 'listening', 'reading', 'expression'].filter((k) => p[k as keyof typeof p]).length
  if (done === 4) return
  await setSetting('lastReminder', today)
  await show('Objectif B2 – séance du jour', done ? `Encore ${4 - done} bloc(s) pour terminer votre heure d'anglais.` : "C'est l'heure de votre séance d'anglais (60 min). Let's go!")
}

export function startReminderLoop() {
  const tick = () => { checkReminder().catch(() => {}) }
  tick()
  const id = setInterval(tick, 60_000)
  document.addEventListener('visibilitychange', tick)
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
}

/** Fichier iCalendar : événement quotidien (lun.–sam.) de 60 min avec alarme. */
export function buildIcs(time: string, startDate: string, untilDate: string, appUrl: string): string {
  const [h, m] = time.split(':')
  const d = startDate.replace(/-/g, '')
  const until = untilDate.replace(/-/g, '')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const endH = String((Number(h) + 1) % 24).padStart(2, '0')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Objectif B2//FR', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:objectif-b2-daily-${d}@local`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${d}T${h}${m}00`,
    `DTEND:${d}T${endH}${m}00`,
    `RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA;UNTIL=${until}T235959`,
    "SUMMARY:Séance d'anglais pro (60 min)",
    `DESCRIPTION:Vocabulaire 15 min · Écoute 15 min · Lecture et grammaire 15 min · Expression 15 min. ${appUrl}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', "DESCRIPTION:C'est l'heure de votre séance d'anglais", 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
}
