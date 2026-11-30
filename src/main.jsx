import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    {/* Vercel serves these scripts only on its own deployments. */}
    {import.meta.env.PROD && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1' && (
      <>
        <Analytics />
        <SpeedInsights />
      </>
    )}
  </StrictMode>
)