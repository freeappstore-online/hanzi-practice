import test from 'node:test'
import assert from 'node:assert/strict'
import { appHeight } from '../web/src/app-height.ts'

test('an installed app on an upright iPhone uses the screen height when the window is shorter', () => {
  assert.equal(appHeight({ innerWidth: 393, innerHeight: 793, screen: { width: 393, height: 852 } }, true), 852)
})
test('a browser tab, a sideways phone or a window already full height keeps the window height', () => {
  assert.equal(appHeight({ innerWidth: 393, innerHeight: 700, screen: { width: 393, height: 852 } }, false), null)
  assert.equal(appHeight({ innerWidth: 852, innerHeight: 393, screen: { width: 393, height: 852 } }, true), null)
  assert.equal(appHeight({ innerWidth: 393, innerHeight: 852, screen: { width: 393, height: 852 } }, true), null)
  assert.equal(appHeight({ innerWidth: 390, innerHeight: 844, screen: { width: 1280, height: 720 } }, true), null)
})
