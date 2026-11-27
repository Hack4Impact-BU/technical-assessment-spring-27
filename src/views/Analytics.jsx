import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS, LINES, lineForRoute } from '../constants/lines'
import { chaosScore, isActive, useTransit } from '../context/TransitContext'

const prettify = (s) => s?.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

const axisProps = {
  stroke: 'var(--muted)',
  tick: { fill: 'var(--text-2)', fontSize: 12 },
  tickLine: false,
  axisLine: { stroke: 'var(--grid)' },
}

function ChartTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  return (
    <div className="chart-tip">
      <span className="chart-tip-swatch" style={{ background: p.payload.color ?? 'var(--accent)' }} />
      <span>{p.payload.name ?? label}</span>
      <strong>
        {p.value} {unit}
      </strong>
    </div>
  )
}

function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  )
}

export default function Analytics() {
  const { filteredVehicles, filteredAlerts, selectedLines, alertLines } = useTransit()
  const lines = useMemo(() => LINES.filter((l) => selectedLines.has(l.id)), [selectedLines])

  const vehiclesPerLine = useMemo(
    () =>
      lines.map((l) => ({
        name: l.label,
        color: CHART_COLORS[l.id],
        value: filteredVehicles.filter((v) => lineForRoute(v.routeId)?.id === l.id).length,
      })),
    [lines, filteredVehicles],
  )

  const chaosPerLine = useMemo(
    () =>
      lines
        .map((l) => ({
          name: l.label,
          color: CHART_COLORS[l.id],
          value: chaosScore(filteredAlerts.filter((a) => alertLines(a).has(l.id)), 80),
        }))
        .sort((a, b) => b.value - a.value),
    [lines, filteredAlerts, alertLines],
  )

  const alertsByEffect = useMemo(() => {
    const counts = {}
    for (const a of filteredAlerts.filter(isActive)) counts[a.effect] = (counts[a.effect] ?? 0) + 1
    return Object.entries(counts)
      .map(([effect, value]) => ({ name: prettify(effect), value }))
      .sort((a, b) => b.value - a.value)
  }, [filteredAlerts])

  const active = filteredAlerts.filter(isActive)
  const stopped = filteredVehicles.filter((v) => v.status === 'STOPPED_AT').length
  const pctMoving = filteredVehicles.length ? Math.round(100 * (1 - stopped / filteredVehicles.length)) : 0
  const worst = chaosPerLine[0]

  return (
    <section className="panel-view">
      <div className="panel-head">
        <div>
          <h2>Line Analytics</h2>
          <p className="muted">How the T is holding up, line by line. Updates live with your filters.</p>
        </div>
      </div>

      <div className="stats">
        <Stat label="Vehicles in service" value={filteredVehicles.length} sub={`${lines.length} lines selected`} />
        <Stat label="Moving right now" value={`${pctMoving}%`} sub={`${stopped} stopped at a platform`} />
        <Stat label="Active alerts" value={active.length} sub={`${active.filter((a) => a.severity >= 7).length} severe`} />
        <Stat label="Most chaotic line" value={worst && worst.value > 0 ? worst.name : '–'} sub={worst ? `Chaos ${worst.value}/100` : ''} />
      </div>

      <div className="charts">
        <figure className="card">
          <figcaption>
            <h3>Active vehicles per line</h3>
            <p className="muted">Trains and buses currently reporting GPS</p>
          </figcaption>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vehiclesPerLine} margin={{ top: 16, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="name" {...axisProps} />
                <YAxis allowDecimals={false} {...axisProps} axisLine={false} />
                <Tooltip content={<ChartTooltip unit="vehicles" />} cursor={{ fill: 'var(--hover)' }} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={44} label={{ position: 'top', fill: 'var(--text-2)', fontSize: 12 }}>
                  {vehiclesPerLine.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </figure>

        <figure className="card">
          <figcaption>
            <h3>Chaos score by line</h3>
            <p className="muted">0 = smooth, 100 = meltdown. Based on alert count and severity</p>
          </figcaption>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chaosPerLine} layout="vertical" margin={{ top: 4, right: 32, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke="var(--grid)" />
                <XAxis type="number" domain={[0, 100]} {...axisProps} />
                <YAxis type="category" dataKey="name" width={72} {...axisProps} />
                <Tooltip content={<ChartTooltip unit="/ 100" />} cursor={{ fill: 'var(--hover)' }} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={22} label={{ position: 'right', fill: 'var(--text-2)', fontSize: 12 }}>
                  {chaosPerLine.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </figure>

        <figure className="card wide">
          <figcaption>
            <h3>Active alerts by type</h3>
            <p className="muted">What kind of trouble the T is in</p>
          </figcaption>
          {alertsByEffect.length === 0 ? (
            <div className="empty">No active alerts for these lines.</div>
          ) : (
            <div className="chart-box" style={{ height: Math.max(160, alertsByEffect.length * 36 + 40) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={alertsByEffect} layout="vertical" margin={{ top: 4, right: 32, left: 8, bottom: 0 }}>
                  <CartesianGrid horizontal={false} stroke="var(--grid)" />
                  <XAxis type="number" allowDecimals={false} {...axisProps} />
                  <YAxis type="category" dataKey="name" width={130} {...axisProps} />
                  <Tooltip content={<ChartTooltip unit="alerts" />} cursor={{ fill: 'var(--hover)' }} />
                  <Bar dataKey="value" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={22} label={{ position: 'right', fill: 'var(--text-2)', fontSize: 12 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </figure>
      </div>
    </section>
  )
}
