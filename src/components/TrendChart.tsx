import { useState } from 'react'
import type { TrendPoint } from '../logic/stats'
import { fmtDate } from '../logic/util'

/** One section's score trend: a single line, 0–100%, hover/tap a point for details. */
export function TrendChart({ points, color, name, totalTests }: { points: TrendPoint[]; color: string; name: string; totalTests: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 320
  const H = 130
  const pad = { l: 34, r: 12, t: 12, b: 22 }
  const iw = W - pad.l - pad.r
  const ih = H - pad.t - pad.b
  const n = Math.max(totalTests, 2)
  const x = (i: number) => pad.l + (i / (n - 1)) * iw
  const y = (p: number) => pad.t + ih - (p / 100) * ih
  const last = points[points.length - 1]
  const h = hover !== null ? points[hover] : null

  return (
    <figure className="trend">
      <figcaption>
        <strong>{name}</strong>
        <span className="muted">{last ? `latest ${last.pct}%` : 'no results yet'}</span>
      </figcaption>
      <div className="trend-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name} scores: ${points.map((p) => `${p.test.title} ${p.pct}%`).join(', ') || 'none yet'}`}>
          {[0, 50, 100].map((g) => (
            <g key={g}>
              <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} className="grid" />
              <text x={pad.l - 6} y={y(g) + 4} textAnchor="end" className="axis">{g}%</text>
            </g>
          ))}
          <text x={pad.l} y={H - 4} className="axis">test 1</text>
          <text x={W - pad.r} y={H - 4} textAnchor="end" className="axis">test {totalTests}</text>
          {points.length > 1 && (
            <polyline fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" points={points.map((p, i) => `${x(i)},${y(p.pct)}`).join(' ')} />
          )}
          {points.map((p, i) => (
            <g key={p.attempt.id} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)}>
              <circle cx={x(i)} cy={y(p.pct)} r={14} fill="transparent" />
              <circle cx={x(i)} cy={y(p.pct)} r={hover === i ? 6 : 4.5} fill={color} stroke="var(--surface)" strokeWidth={2} />
            </g>
          ))}
          {last && hover === null && (
            <text x={x(points.length - 1)} y={y(last.pct) - 10} textAnchor="middle" className="value-label">{last.pct}%</text>
          )}
        </svg>
        {h && (
          <div className="tooltip" style={{ left: `${(x(hover!) / W) * 100}%`, top: `${(y(h.pct) / H) * 100}%` }}>
            <strong>{h.test.title}</strong>
            <span>{h.pct}% • {fmtDate(h.attempt.finishedAt!)}</span>
          </div>
        )}
      </div>
    </figure>
  )
}
