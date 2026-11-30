// Entry point: this is the first JavaScript file that runs.
// It finds <div id="root"> in index.html and puts our <App /> inside it.
import { createRoot } from 'react-dom/client'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import 'leaflet/dist/leaflet.css' // Leaflet's own styles, needed for the map to display correctly
import './index.css'             // our styles
import App from './App.jsx'

// The Material UI theme: the colors and font for every MUI component.
const theme = createTheme({
  palette: {
    primary: { main: '#003da5' }, // MBTA Blue: buttons, switches
    error: { main: '#da291c' },   // MBTA Red: errors, delete button, severe alerts
  },
  typography: {
    fontFamily: "'DM Sans', Helvetica, Arial, sans-serif", // loaded in index.html
    button: { textTransform: 'none' }, // MUI buttons are ALL CAPS by default; this turns that off
  },
})

// ThemeProvider gives every MUI component the theme above.
// CssBaseline resets the browser's default styles and applies the theme's font.
createRoot(document.getElementById('root')).render(
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <App />
  </ThemeProvider>
)
