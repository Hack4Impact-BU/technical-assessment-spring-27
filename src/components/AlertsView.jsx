// Service Alerts tab: a search box, a "Serious only" switch, and the list of alerts.
import { useState } from 'react'
import { Typography, TextField, Chip, Switch, FormControlLabel } from '@mui/material'

function AlertsView({ alerts }) {
  const [search, setSearch] = useState('')
  const [seriousOnly, setSeriousOnly] = useState(false)

  // Decide which alerts to show. For each alert `a`:
  //   1. If "Serious only" is on, hide anything below 7 out of 10.
  //   2. Keep it if its lines or message contain the search text.
  //      toLowerCase() on both sides makes the search ignore capital letters.
  const query = search.toLowerCase()
  const shownAlerts = alerts.filter((a) => {
    if (seriousOnly && a.severity < 7) {
      return false
    }
    return a.lines.toLowerCase().includes(query) || a.header.toLowerCase().includes(query)
  })

  return (
    <div className="fade-in">
      <Typography variant="h6">Service Alerts</Typography>
      <TextField
        label="Search by line or stop"
        size="small"
        fullWidth
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <FormControlLabel
        control={<Switch checked={seriousOnly} onChange={(e) => setSeriousOnly(e.target.checked)} />}
        label="Serious only (7+)"
      />
      <p>{shownAlerts.length} alerts</p>

      {shownAlerts.map((a) => (
        <div key={a.id} className="alert-item">
          {/* Severity is out of 10. Severe alerts (7 or more) are red. {' '} adds a space. */}
          <Chip size="small" label={a.severity + '/10'} color={a.severity >= 7 ? 'error' : 'default'} />{' '}
          <strong className="capitalize">{a.effect}</strong> ({a.lines})
          <p>{a.header}</p>
        </div>
      ))}
    </div>
  )
}

export default AlertsView
