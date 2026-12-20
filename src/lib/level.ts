/** Estimation du niveau CECR à partir du test de positionnement. */
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
export type Level = (typeof LEVELS)[number]
export const LEVEL_LABEL: Record<string, string> = {
  'A0': 'Débutant', A1: 'A1 – Découverte', A2: 'A2 – Survie', B1: 'B1 – Seuil', 'B1+': 'B1+', B2: 'B2 – Avancé (objectif)', C1: 'C1 – Autonome',
}
/** Correspondance indicative CECR → bande IELTS. */
export const IELTS_EQ: Record<string, string> = { A1: '2.0–3.0', A2: '3.0–4.0', B1: '4.0–5.0', 'B1+': '5.0–5.5', B2: '5.5–6.5', C1: '7.0–8.0' }

export interface AnsweredQ { level: string; skill: string; correct: boolean }

/**
 * Un niveau est validé si au moins 4 réponses sur 6 (≈ 67 %) sont justes à ce niveau
 * ET que le niveau précédent est validé. Une demi-validation (3/6) au niveau suivant donne « + ».
 */
export function estimateLevel(answers: AnsweredQ[]): { level: string; score: number; byLevel: Record<string, number>; bySkill: Record<string, number> } {
  const byLevel: Record<string, number> = {}
  const bySkill: Record<string, number> = {}
  const count = (key: string, map: Record<string, number>, ok: boolean, totals: Record<string, number>) => {
    map[key] = (map[key] ?? 0) + (ok ? 1 : 0)
    totals[key] = (totals[key] ?? 0) + 1
  }
  const lvlTot: Record<string, number> = {}
  const skTot: Record<string, number> = {}
  for (const a of answers) { count(a.level, byLevel, a.correct, lvlTot); count(a.skill, bySkill, a.correct, skTot) }
  const ratio = (m: Record<string, number>, t: Record<string, number>) => Object.fromEntries(Object.keys(t).map((k) => [k, (m[k] ?? 0) / t[k]]))
  const lr = ratio(byLevel, lvlTot)
  let level = 'A0'
  for (const l of LEVELS) {
    if ((lr[l] ?? 0) >= 0.66) level = l
    else break
  }
  const idx = LEVELS.indexOf(level as Level)
  const next = LEVELS[idx + 1]
  if (level === 'B1' && next && (lr[next] ?? 0) >= 0.5) level = 'B1+'
  const score = answers.length ? answers.filter((a) => a.correct).length / answers.length : 0
  return { level, score, byLevel: lr, bySkill: ratio(bySkill, skTot) }
}

/** Rang numérique d'un niveau (pour les courbes). */
export function levelRank(level: string): number {
  return ({ A0: 0, A1: 1, A2: 2, B1: 3, 'B1+': 3.5, B2: 4, C1: 5 } as Record<string, number>)[level] ?? 0
}
