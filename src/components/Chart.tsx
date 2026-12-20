import type { Chart as ChartData } from '../lib/content'

const COLORS = ['#b91c1c', '#0369a1', '#15803d', '#a16207']

/** Petit graphique SVG (barres ou lignes) sans dépendance, lisible en mode clair et sombre. */
export function Chart({ data, height = 220 }: { data: ChartData; height?: number }) {
  const W = 360, H = height, pl = 36, pr = 8, pt = 10, pb = 44
  const all = data.series.flatMap((s) => s.values)
  const max = Math.max(...all) * 1.1 || 1
  const iw = W - pl - pr, ih = H - pt - pb
  const y = (v: number) => pt + ih - (v / max) * ih
  const n = data.labels.length
  const ticks = 4
  const every = n > 8 ? Math.ceil(n / 6) : 1 // évite le chevauchement des étiquettes sur petit écran
  const showLabel = (i: number) => (n - 1 - i) % every === 0
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-slate-500 dark:text-slate-400" role="img" aria-label={`Graphique : ${data.series.map((s) => s.name).join(', ')}`}>
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = (max / ticks) * i
          return (
            <g key={i}>
              <line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke="currentColor" strokeOpacity=".2" />
              <text x={pl - 4} y={y(v) + 3} fontSize="9" textAnchor="end" fill="currentColor">{Math.round(v * 10) / 10}</text>
            </g>
          )
        })}
        {data.type === 'bar'
          ? data.labels.map((lab, i) => {
              const gw = iw / n, bw = (gw * 0.75) / data.series.length
              return (
                <g key={lab}>
                  {data.series.map((s, si) => (
                    <rect key={s.name} x={pl + i * gw + gw * 0.125 + si * bw} y={y(s.values[i])} width={bw - 1} height={pt + ih - y(s.values[i])} fill={COLORS[si]} rx="2">
                      <title>{`${s.name} – ${lab} : ${s.values[i]} ${data.unit}`}</title>
                    </rect>
                  ))}
                  {showLabel(i) && <text x={pl + i * gw + gw / 2} y={H - pb + 12} fontSize="9" textAnchor="middle" fill="currentColor">{lab.length > 11 ? lab.slice(0, 10) + '…' : lab}</text>}
                </g>
              )
            })
          : (
            <>
              {data.series.map((s, si) => (
                <g key={s.name}>
                  <polyline fill="none" stroke={COLORS[si]} strokeWidth="2.5" points={s.values.map((v, i) => `${pl + (i * iw) / (n - 1)},${y(v)}`).join(' ')} />
                  {s.values.map((v, i) => <circle key={i} cx={pl + (i * iw) / (n - 1)} cy={y(v)} r="3" fill={COLORS[si]}><title>{`${s.name} – ${data.labels[i]} : ${v} ${data.unit}`}</title></circle>)}
                </g>
              ))}
              {data.labels.map((lab, i) => showLabel(i) && <text key={lab} x={pl + (i * iw) / (n - 1)} y={H - pb + 12} fontSize="9" textAnchor="middle" fill="currentColor">{lab}</text>)}
            </>
          )}
        <text x={pl} y={H - 6} fontSize="9" fill="currentColor">Unité : {data.unit}</text>
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-3 text-xs">
        {data.series.map((s, i) => <span key={s.name} className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: COLORS[i] }} />{s.name}</span>)}
      </figcaption>
    </figure>
  )
}
