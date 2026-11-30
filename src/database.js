// All the code that talks to our Supabase database lives in this file.
// Each function asks the database for something and gives back the result,
// the same way the functions in api.js work for the MBTA.
//
// Supabase calls read like SQL. For example:
//   supabase.from('stops').select('*').order('name')
// means
//   SELECT * FROM stops ORDER BY name
//
// Every call gives back a `result` with two parts:
//   result.data   the rows we asked for
//   result.error  filled in only if something went wrong
import { createClient } from '@supabase/supabase-js'

// Our database's address and key, from the .env file
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// true if both values are in the .env file, false if not
export const databaseReady = Boolean(SUPABASE_URL && SUPABASE_KEY)

// Connect to Supabase (only if the keys are there, so the app doesn't crash without them)
let supabase = null
if (databaseReady) {
  supabase = createClient(SUPABASE_URL, SUPABASE_KEY)
}

// Every station, A to Z
export async function getAllStops() {
  const result = await supabase.from('stops').select('*').order('name')
  if (result.error) {
    throw new Error(result.error.message)
  }
  return result.data
}

// The saved stops, newest first.
// stops(name) also brings in each station's name from the stops table.
export async function getSavedStops() {
  const result = await supabase
    .from('saved_stops')
    .select('id, stop_id, note, stops(name)')
    .order('created_at', { ascending: false })
  if (result.error) {
    throw new Error(result.error.message)
  }
  return result.data
}

// Add a saved stop. Like: INSERT INTO saved_stops (stop_id, note) VALUES (...)
export async function saveStop(stopId, note) {
  const result = await supabase.from('saved_stops').insert({ stop_id: stopId, note: note })
  if (result.error) {
    throw new Error(result.error.message)
  }
}

// Remove the saved stop with this id. Like: DELETE FROM saved_stops WHERE id = ...
export async function deleteSavedStop(id) {
  const result = await supabase.from('saved_stops').delete().eq('id', id)
  if (result.error) {
    throw new Error(result.error.message)
  }
}
