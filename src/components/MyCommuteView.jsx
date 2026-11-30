// My Commute tab: save your stops to the database, and see the next trains at each one.
// The database requests themselves are in database.js.
import { useState, useEffect } from 'react'
import { Typography, TextField, Autocomplete, Button, Alert } from '@mui/material'
import { databaseReady, getAllStops, getSavedStops, saveStop, deleteSavedStop } from '../database.js'
import CommuteStop from './CommuteStop.jsx'

function MyCommuteView() {
  const [allStops, setAllStops] = useState([])         // every station, for the search box
  const [savedStops, setSavedStops] = useState([])     // the stops the user saved
  const [selectedStop, setSelectedStop] = useState(null) // the station picked in the search box (null = none yet)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  async function loadAllStops() {
    try {
      setAllStops(await getAllStops())
    } catch (err) {
      setError(err.message)
    }
  }

  async function loadSavedStops() {
    try {
      setSavedStops(await getSavedStops())
    } catch (err) {
      setError(err.message)
    }
  }

  // Load both lists when this tab opens.
  useEffect(() => {
    if (databaseReady) {
      loadAllStops()
      loadSavedStops()
    }
  }, [])

  // Runs when the form is submitted.
  async function addStop(e) {
    e.preventDefault() // stops the browser from reloading the page
    if (selectedStop === null) {
      return // nothing picked yet
    }
    try {
      await saveStop(selectedStop.id, note.trim())
      // Clear the form, then reload the list so the new stop shows up
      setSelectedStop(null)
      setNote('')
      loadSavedStops()
    } catch (err) {
      setError(err.message)
    }
  }

  async function removeStop(id) {
    try {
      await deleteSavedStop(id)
      loadSavedStops() // reload the list so the deleted stop disappears
    } catch (err) {
      setError(err.message)
    }
  }

  // If the .env keys aren't set up, show a message instead of the form.
  if (!databaseReady) {
    return <Alert severity="info">The database isn't set up yet. Add your Supabase keys to a .env file.</Alert>
  }

  return (
    <div className="fade-in">
      <Typography variant="h6">My Commute</Typography>

      <form onSubmit={addStop} className="form">
        {/* A search box: type a station name and a short list of matches appears under it.
            You can only pick a real station from the list.
              options          the list to search through (every station)
              getOptionLabel   what to show for each station (its name)
              onChange         runs when a station is picked; `stop` is that station (or null if cleared)
              renderInput      draws the text box. {...params} passes along the settings
                               Autocomplete needs to make the box work.
              slotProps        gives the list of matches our fade-in class, so it fades in when it opens */}
        <Autocomplete
          options={allStops}
          getOptionLabel={(stop) => stop.name}
          value={selectedStop}
          onChange={(event, stop) => setSelectedStop(stop)}
          renderInput={(params) => <TextField {...params} label="Search for a stop" size="small" />}
          slotProps={{ paper: { className: 'fade-in' } }}
        />
        <TextField label="Note (optional)" size="small" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button type="submit" variant="contained">
          Save stop
        </Button>
      </form>

      {error && <Alert severity="error">{error}</Alert>}
      {savedStops.length === 0 && <p>No saved stops yet.</p>}

      {savedStops.map((saved) => (
        <CommuteStop
          key={saved.id}
          stopId={saved.stop_id}
          name={saved.stops.name}
          note={saved.note}
          onDelete={() => removeStop(saved.id)}
        />
      ))}
    </div>
  )
}

export default MyCommuteView
