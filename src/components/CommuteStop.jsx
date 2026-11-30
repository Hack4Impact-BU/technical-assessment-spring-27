// One saved stop on the My Commute tab, with the next trains arriving there.
import { useState, useEffect } from 'react'
import { Card, CardContent, Typography, Button } from '@mui/material'
import { fetchArrivals } from '../api.js'

// Props from MyCommuteView: the station's id and name, the note,
// and a function to call when Delete is clicked.
function CommuteStop({ stopId, name, note, onDelete }) {
  const [arrivals, setArrivals] = useState([])
  const [error, setError] = useState('')

  async function loadArrivals() {
    try {
      setArrivals(await fetchArrivals(stopId))
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  // Load the arrivals now, then again every 30 seconds so the times stay live.
  // [stopId] at the end means: run this again if stopId ever changes.
  useEffect(() => {
    loadArrivals()
    const timer = setInterval(loadArrivals, 30000)
    return () => clearInterval(timer) // stops the timer when this stop is removed
  }, [stopId])

  return (
    <Card variant="outlined" className="stop-card">
      <CardContent>
        <Typography variant="h6">
          {name} {note && '(' + note + ')'}
        </Typography>

        {error && <p>Error: {error}</p>}
        {!error && arrivals.length === 0 && <p>No upcoming trains.</p>}

        <ul>
          {arrivals.map((a) => (
            <li key={a.id}>
              {a.routeName} to {a.destination}: <strong>{a.minutes === 0 ? 'Now' : a.minutes + ' min'}</strong>
            </li>
          ))}
        </ul>

        <Button color="error" size="small" onClick={onDelete}>
          Delete
        </Button>
      </CardContent>
    </Card>
  )
}

export default CommuteStop
