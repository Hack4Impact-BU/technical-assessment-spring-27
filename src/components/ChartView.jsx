// Line Analytics tab: a bar chart of how many trains are running on each line.
import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer } from 'recharts'
import { Typography } from '@mui/material'

function ChartView({ vehicles }) {
  // Count the trains on each line. Builds an object like:
  //   { Red: { line: 'Red', count: 12, color: '#DA291C' }, Green: {...}, ... }
  // counts[v.line] uses the line's name as the key, like counts['Red'].
  const counts = {}
  for (const v of vehicles) {
    if (!counts[v.line]) {
      counts[v.line] = { line: v.line, count: 0, color: v.color }
    }
    counts[v.line].count += 1
  }

  // The chart needs a list, so turn the object into one.
  const data = Object.values(counts)

  return (
    <div className="fade-in">
      <Typography variant="h6">Active vehicles per line</Typography>

      {/* ResponsiveContainer makes the chart as wide as the panel.
          On the XAxis (the line names along the bottom):
            interval={0} shows every name (otherwise the chart skips some when space is tight)
            angle={-35} tilts the names so long ones like "Commuter Rail" fit
            height={80} leaves room under the bars for the tilted names
          margin adds empty space around the chart so the tilted names aren't cut off at the edges */}
      <ResponsiveContainer width="100%" height={350}>
        <BarChart data={data} margin={{ top: 10, right: 10, bottom: 10, left: 30 }}>
          <XAxis dataKey="line" interval={0} angle={-35} textAnchor="end" height={80} />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="count" name="Vehicles">
            {/* One <Cell> per bar gives each bar its line's color */}
            {data.map((item) => (
              <Cell key={item.line} fill={item.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default ChartView
