import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import DiamondRanks from './fantasy_rankings.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <DiamondRanks />
  </StrictMode>
)