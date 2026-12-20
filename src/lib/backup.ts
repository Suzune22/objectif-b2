/** Export / import de toutes les données en JSON. */
import { db, TABLES } from '../db/db'
import { inArtifact, getCap } from './platform'

export const BACKUP_FORMAT = 'mext-english-backup'

export async function exportData(includeApiKey = false) {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  if (!includeApiKey) data.settings = (data.settings as { key: string }[]).filter((s) => s.key !== 'apiKey')
  return { format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), data }
}

export async function importData(json: unknown, mode: 'replace' | 'merge' = 'replace') {
  const b = json as { format?: string; data?: Record<string, unknown[]> }
  if (!b || b.format !== BACKUP_FORMAT || typeof b.data !== 'object') throw new Error("Ce fichier n'est pas une sauvegarde Objectif B2 valide.")
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = b.data![t]
      if (!Array.isArray(rows)) continue
      if (mode === 'replace') await db.table(t).clear()
      await db.table(t).bulkPut(rows)
    }
  })
  const counts = Object.fromEntries(TABLES.map((t) => [t, Array.isArray(b.data![t]) ? b.data![t].length : 0]))
  return counts
}

/**
 * Propose un fichier à enregistrer. Sur claude.ai, passe par la capacité « downloads »
 * (le lecteur confirme) ; ailleurs, lien de téléchargement classique.
 * Renvoie un message à afficher.
 */
export async function saveFile(filename: string, content: string, mime: string): Promise<string> {
  if (inArtifact) {
    const dl = await getCap('downloads')
    if (!dl) return "Le téléchargement n'est pas disponible dans cette vue."
    try {
      await dl.save({ filename, data: content })
      return 'Fichier enregistré ✓'
    } catch (e) {
      const code = (e as { code?: string })?.code
      return code === 'declined' ? 'Enregistrement annulé.' : code === 'rejected_extension' ? "Ce type de fichier n'est pas accepté ici." : "Impossible d'enregistrer le fichier ici."
    }
  }
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'Fichier exporté ✓'
}

export function downloadJson(obj: unknown, filename: string) {
  return saveFile(filename, JSON.stringify(obj, null, 1), 'application/json')
}
