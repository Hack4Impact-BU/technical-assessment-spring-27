// AnalyticsPage.tsx — Chaos Score gauges + three charts built from the live data.
// Recharts turns arrays of plain objects into SVG charts, e.g. [{ name: 'Red Line', count: 14 }, …].

import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChaosGauge } from '../components/ChaosGauge'
import { useTheme } from '../context/theme'
import { useTransit } from '../context/transit'
import { EFFECT_WEIGHTS, chaosScore } from '../lib/chaos'
import { humanize } from '../lib/format'
import { LINES, lineForRoute } from '../lib/lines'

// SVG chart parts can't read our CSS variables reliably, so we pick colors in JS per theme.
const CHART_COLORS = {
  light: { text: '#4B5260', grid: '#E4E6EA', tooltipBg: '#FFFFFF', border: '#D5D9E0', cursor: 'rgba(0,0,0,0.05)' },
  dark: { text: '#A9B1BD', grid: '#2B313B', tooltipBg: '#1A1E25', border: '#363D49', cursor: 'rgba(255,255,255,0.06)' },
}

const STATUS_COLORS = { Stopped: '#00843D', Arriving: '#ED8B00', Moving: '#003DA5' }

export function AnalyticsPage() {
  const { visibleVehicles, visibleAlerts, alerts, selectedLines } = useTransit()
  const { theme } = useTheme()
  const c = CHART_COLORS[theme]

  const shownLines = useMemo(() => LINES.filter((l) => selectedLines.includes(l.id)), [selectedLines])

  // Chart 1 + 3 data: vehicles per line, split by status. One pass over the vehicles.
  const perLine = useMemo(() => {
    return shownLines.map((line) => {
      const onLine = visibleVehicles.filter((v) => lineForRoute(v.routeId) === line.id)
      return {
        name: line.name.replace(' Line', ''), // shorter axis labels
        color: line.color,
        count: onLine.length,
        Stopped: onLine.filter((v) => v.currentStatus === 'STOPPED_AT').length,
        Arriving: onLine.filter((v) => v.currentStatus === 'INCOMING_AT').length,
        Moving: onLine.filter((v) => v.currentStatus === 'IN_TRANSIT_TO').length,
      }
    })
  }, [shownLines, visibleVehicles])

  // Chart 2 data: how many alerts of each effect type (most common first).
  const byEffect = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of visibleAlerts) counts.set(a.effect, (counts.get(a.effect) ?? 0) + 1)
    return [...counts.entries()].map(([effect, count]) => ({ effect: humanize(effect), count })).sort((a, b) => b.count - a.count)
  }, [visibleAlerts])

  // Gauges use ALL alerts (not the search-filtered ones): a line's chaos shouldn't change because you typed in the search box.
  const gaugeLines = shownLines.filter((l) => l.id !== 'Bus')

  const tooltipStyle = { background: c.tooltipBg, border: `1px solid ${c.border}`, borderRadius: 10, color: c.text }
  const axisTick = { fill: c.text, fontSize: 12 }

  return (
    <div className="analytics-page">
      <section>
        <h2 className="section-title">The Chaos Meter</h2>
        <p className="section-sub">How bad is each line right now? 0 = flawless, 100 = start walking.</p>
        {gaugeLines.length === 0 ? (
          <p className="empty card">Select at least one rail line to see its Chaos Score.</p>
        ) : (
          <div className="gauge-grid">
            {gaugeLines.map((line) => (
              <ChaosGauge key={line.id} line={line} score={chaosScore(alerts, line.id)} />
            ))}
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
          <div className="weights">
            {Object.entries(EFFECT_WEIGHTS).map(([effect, weight]) => (
              <span key={effect} className="weight-chip">
                {humanize(effect)} <strong>{weight}</strong>
              </span>
            ))}
          </div>
        </details>
      </section>

      <section className="chart-grid">
        <div className="card chart-card">
          <h3>Active vehicles per line</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={perLine} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
              <XAxis dataKey="name" tick={axisTick} interval={0} angle={-20} textAnchor="end" height={50} />
              <YAxis allowDecimals={false} tick={axisTick} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: c.cursor }} />
              <Bar dataKey="count" name="Vehicles" radius={[6, 6, 0, 0]} animationDuration={600}>
                {/* <Cell> lets each bar have its own color: its line's color */}
                {perLine.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card chart-card">
          <h3>Active alerts by type</h3>
          {byEffect.length === 0 ? (
            <p className="empty">No alerts match your filters.</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={byEffect} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={c.grid} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={axisTick} />
                <YAxis type="category" dataKey="effect" tick={axisTick} width={110} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: c.cursor }} />
                <Bar dataKey="count" name="Alerts" fill="#80276C" radius={[0, 6, 6, 0]} animationDuration={600} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card chart-card chart-wide">
          <h3>What are the vehicles doing right now?</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={perLine} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
              <XAxis dataKey="name" tick={axisTick} interval={0} angle={-20} textAnchor="end" height={50} />
              <YAxis allowDecimals={false} tick={axisTick} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: c.cursor }} />
              <Legend wrapperStyle={{ color: c.text, fontSize: 13 }} />
              {/* Same stackId = bars stack on top of each other */}
              <Bar dataKey="Stopped" stackId="s" fill={STATUS_COLORS.Stopped} />
              <Bar dataKey="Arriving" stackId="s" fill={STATUS_COLORS.Arriving} />
              <Bar dataKey="Moving" stackId="s" fill={STATUS_COLORS.Moving} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  )
}
