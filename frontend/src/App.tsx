// App.tsx — the root component. Everything the user sees starts here.
// For M0 it's a simple placeholder that proves two things work:
//   1. React is rendering (you see the page)
//   2. Our environment variable (the MBTA API key) is being read

// import.meta.env is how Vite exposes environment variables to the browser.
// Only variables starting with "VITE_" are exposed (a safety feature so
// server-only secrets don't accidentally leak into the frontend bundle).
const apiKeyLoaded = Boolean(import.meta.env.VITE_MBTA_API_KEY)

function App() {
  return (
    <main className="placeholder">
      <h1>Chaos Meter</h1>
      <p>Live Boston transit, brought to you by the MBTA V3 API.</p>
      <p className="status">
        MBTA API key: {apiKeyLoaded ? 'loaded ✅' : 'missing ❌ (add it to .env.local)'}
      </p>
    </main>
  )
}

export default App
