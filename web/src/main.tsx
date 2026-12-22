import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startPwa } from '@freeappstore/sdk/pwa'
import { practiceBusy } from './busy'
import { trackAppHeight } from './app-height'

trackAppHeight()

// Updates wait for an explicit Activate in Settings, and never while a card is half done (#19).
startPwa({ enabled: import.meta.env.PROD, isBusy: practiceBusy })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
