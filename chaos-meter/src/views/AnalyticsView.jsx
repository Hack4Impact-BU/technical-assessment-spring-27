import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { LINES } from '../lines'
import { countTrainsByLine, getChaosLabel, getChaosScore } from '../analytics'

function AnalyticsView({ vehicles, alerts }) {
  const trainsByLine = countTrainsByLine(vehicles)

  return (
    <section className="view">
      <h2>Line Analytics</h2>

      <h3>Chaos Meter</h3>
      <div className="chaos-grid">
        {LINES.map((line) => {
          const score = getChaosScore(alerts, line.id)
          return (
            <div key={line.id} className="chaos-card" style={{ '--line-color': line.color }}>
              <span className="chaos-line">{line.name}</span>
              <span className="chaos-score">{score}</span>
              <div className="chaos-bar">
                <div className="chaos-fill" style={{ width: `${score}%` }} />
              </div>
              <span className="chaos-label">{getChaosLabel(score)}</span>
            </div>
          )
        })}
      </div>

      <h3>Trains running right now</h3>
      <div className="chart-box">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={trainsByLine}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="trains" name="Trains" radius={[6, 6, 0, 0]}>
              {trainsByLine.map((line) => (
                <Cell key={line.id} fill={line.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

export default AnalyticsView