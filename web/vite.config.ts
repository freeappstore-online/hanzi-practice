import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { pwaOptions } from '@freeappstore/sdk/pwa-config'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // FreeAppStore update practice (#19): the new worker waits until the user activates it
    // from Settings (startPwa in main.tsx), so an update never lands mid-card.
    VitePWA(pwaOptions({
      workbox: {
        // Audio and data files too, so practice keeps working offline (#7).
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2,wasm,json,txt,mp3}'],
      },
    })),
  ],
  server: { host: true },
})
