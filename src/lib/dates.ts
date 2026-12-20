/** Utilitaires de dates en heure locale (format AAAA-MM-JJ). */
export function toISODate(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseISODate(fromIso).getTime()
  const b = parseISODate(toIso).getTime()
  return Math.round((b - a) / 86_400_000)
}

export function formatFr(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }): string {
  return parseISODate(iso).toLocaleDateString('fr-FR', opts)
}
