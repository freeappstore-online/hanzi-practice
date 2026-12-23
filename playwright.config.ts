import { defineConfig } from '@playwright/test'
const baseURL=process.env.APP_URL || 'http://127.0.0.1:4173'
export default defineConfig({
  testDir: './tests', fullyParallel: true, workers: 3, timeout: 30000,
  use: {baseURL, viewport:{width:1280,height:900}, trace:'retain-on-failure',
    // Most tests draw and go straight on: they start with saved settings that ask no questions.
    // A fresh install asks both (practice-options.ts); tests of that remove this first.
    storageState:{cookies:[],origins:[{origin:new URL(baseURL).origin,localStorage:[{name:'hanzi-practice:cards-options',value:'{}'}]}]}},
  webServer: process.env.APP_URL ? undefined : {command:'pnpm --filter @hanzi-practice/web preview --host 127.0.0.1 --port 4173', url:'http://127.0.0.1:4173', reuseExistingServer:true},
})
