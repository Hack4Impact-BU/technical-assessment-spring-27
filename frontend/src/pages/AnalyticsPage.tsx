// AnalyticsPage.tsx — Chaos Score gauges + two charts built from the live data.
// Recharts turns arrays of plain objects into SVG charts, e.g. [{ name: 'Red', count: 14 }, …].
// Chart text/grid/tooltip colors come from CSS (index.css), so they follow light/dark mode.

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChaosGauge } from '../components/ChaosGauge'
import { useTransit } from '../context/transit'
import { EFFECT_WEIGHTS, chaosLevel, chaosScore } from '../lib/chaos'
import { humanize } from '../lib/format'
import { LINES, lineForRoute } from '../lib/lines'

export default function AnalyticsPage() {
  const { visibleVehicles, visibleAlerts, alerts, selectedLines } = useTransit()
  const shownLines = LINES.filter((l) => selectedLines.includes(l.id))

  // Gauges use ALL alerts: a line's chaos shouldn't change because you typed in the search box.
  const scores = shownLines.filter((l) => l.id !== 'Bus').map((line) => ({ line, score: chaosScore(alerts, line.id) }))
  const worst = [...scores].sort((a, b) => b.score - a.score)[0]

  // Chart 1: vehicles per line, each bar in its line's color.
  const perLine = shownLines.map((line) => ({
    name: line.name.replace(' Line', ''),
    color: line.color,
    count: visibleVehicles.filter((v) => lineForRoute(v.routeId) === line.id).length,
  }))

  // Chart 2: how many alerts of each type, most common first.
  const counts: Record<string, number> = {}
  for (const a of visibleAlerts) counts[a.effect] = (counts[a.effect] ?? 0) + 1
  const byEffect = Object.entries(counts)
    .map(([effect, count]) => ({ effect: humanize(effect), count }))
    .sort((a, b) => b.count - a.count)

  return (
    <>
      <h2 className="section-title">The Chaos Meter</h2>
      <p className="section-sub">
        How bad is each line right now? 0 = flawless, 100 = start walking.
        {worst && worst.score > 0 && (
          <>
            {' '}Most chaotic right now: <strong style={{ color: chaosLevel(worst.score).color }}>{worst.line.name}</strong>.
          </>
        )}
      </p>

      {scores.length === 0 ? (
        <p className="empty card">Select at least one rail line to see its Chaos Score.</p>
      ) : (
        <div className="gauge-grid">
          {scores.map(({ line, score }) => <ChaosGauge key={line.id} line={line} score={score} />)}
        </div>
      )}

      <details className="card how-it-works">
        <summary>How is the Chaos Score calculated?</summary>
        <p>
          Every active alert adds points to each route it affects: <code>effect weight × (0.5 + severity ÷ 10)</code>.
          The MBTA rates severity 0–10, so severe alerts count up to 3× more than minor ones. Each route is capped at
          100, and a line's score is the average of its routes, so lines with many branches (Green, Commuter Rail)
          aren't punished just for being big.
        </p>
        <div className="pill-list">
          {Object.entries(EFFECT_WEIGHTS).map(([effect, weight]) => (
            <span key={effect} className="weight-chip">{humanize(effect)} <b>{weight}</b></span>
          ))}
        </div>
      </details>

      <div className="chart-grid">
        <section className="card chart-card">
          <h3>Active vehicles per line</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={perLine} margin={{ top: 8, right: 8, left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" interval={0} angle={-20} textAnchor="end" height={50} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Vehicles" radius={[6, 6, 0, 0]}>
                {/* <Cell> gives each bar its own color */}
                {perLine.map((d) => <Cell key={d.name} fill={d.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="card chart-card">
          <h3>Active alerts by type</h3>
          {byEffect.length === 0 ? (
            <p className="empty">No alerts match your filters.</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={byEffect} layout="vertical" margin={{ top: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="effect" width={110} />
                <Tooltip />
                <Bar dataKey="count" name="Alerts" fill="#80276C" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>
    </>
  )
}
