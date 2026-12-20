import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// #7: the brand fonts ship with the app, so the first offline open never waits on Google Fonts.
import '@fontsource-variable/manrope'
import '@fontsource-variable/fraunces/opsz.css'
import './index.css'
import App from './App.tsx'
import { startPwa } from '@freeappstore/sdk/pwa'
import { practiceBusy } from './busy'

// Updates wait for an explicit Activate in Settings, and never while a card is half done (#19).
startPwa({ enabled: import.meta.env.PROD, isBusy: practiceBusy })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
