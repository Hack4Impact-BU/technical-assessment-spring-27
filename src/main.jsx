import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import 'leaflet/dist/leaflet.css'
import './styles/global.css'
import App from './App'
import LiveMap from './views/LiveMap'
import Alerts from './views/Alerts'
import Analytics from './views/Analytics'
import { TransitProvider } from './context/TransitContext'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <TransitProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<App />}>
            <Route index element={<LiveMap />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="*" element={<LiveMap />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </TransitProvider>
  </React.StrictMode>,
)
