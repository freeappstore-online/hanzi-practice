import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The installed iPhone app reaches the bottom edge: html and body are 100vh there, never the screen's pixel height.
test('installed app sizes html and body to 100vh, and #root stays pinned to the window', () => {
  const css = readFileSync(new URL('../web/src/index.css', import.meta.url), 'utf8')
  const block = css.match(/@media \(display-mode: standalone\), \(display-mode: fullscreen\) \{([\s\S]*?)\n\}/)
  assert.ok(block, 'standalone media block')
  assert.match(block[1], /html, body \{ height: 100vh; \}/)
  assert.match(css, /#root \{ position: fixed; inset: 0;/)
  assert.doesNotMatch(css, /--app-height|screen\.height/)
})
