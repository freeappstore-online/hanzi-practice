import test from 'node:test'
import assert from 'node:assert/strict'
import { FADE_STEPS, MAX_FADE, faded, hintFade } from '../web/src/hint-fade.ts'
import { parseCardStats } from '../web/src/card-stats.ts'

test('hints get fainter with each right drawing in a row, up to the last step', () => {
  assert.equal(hintFade(undefined).level, 0)
  assert.equal(hintFade(0).hint, 1)
  assert.equal(hintFade(0).blur, 0)
  assert.equal(hintFade(0).warp, 0)
  for (let i = 1; i < FADE_STEPS.length; i++) {
    assert.ok(FADE_STEPS[i].hint < FADE_STEPS[i - 1].hint)
    assert.ok(FADE_STEPS[i].outline < FADE_STEPS[i - 1].outline)
    assert.ok(FADE_STEPS[i].extraMisses > FADE_STEPS[i - 1].extraMisses)
    assert.ok(FADE_STEPS[i].blur > FADE_STEPS[i - 1].blur)
    assert.ok(FADE_STEPS[i].warp > FADE_STEPS[i - 1].warp)
  }
  assert.equal(hintFade(50).level, MAX_FADE)
  assert.equal(hintFade(3, false).level, 0)
})

test('colours fade to rgba that Hanzi Writer reads, and full strength stays as it was', () => {
  assert.equal(faded('#2f8f57', 1), '#2f8f57')
  assert.equal(faded(' #2f8f57 ', .45), 'rgba(47,143,87,0.45)')
  assert.equal(faded('#abc', .5), 'rgba(170,187,204,0.5)')
  assert.equal(faded('oklch(50% .1 200)', .5), 'oklch(50% .1 200)')
})

test('the right-in-a-row count is kept and an old record without one reads as 0', () => {
  const stats = parseCardStats(JSON.stringify({ 一: { correct: 3, wrong: 1, lastSeen: 1, run: 2 }, 二: { correct: 1, wrong: 0, lastSeen: 1 } }))
  assert.equal(stats['一'].run, 2)
  assert.equal(hintFade(stats['二'].run).level, 0)
})
