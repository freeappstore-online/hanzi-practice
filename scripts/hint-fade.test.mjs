import test from 'node:test'
import assert from 'node:assert/strict'
import { atHardest, faded, hintFade } from '../web/src/hint-fade.ts'
import { parseCardStats } from '../web/src/card-stats.ts'

test('each right card in a row is one step, and the chosen number of steps reaches the hardest level', () => {
  assert.equal(hintFade(undefined, 5).level, 0)
  assert.equal(hintFade(0, 5).hint, 1)
  assert.equal(hintFade(0, 5).blur, 0)
  assert.equal(hintFade(0, 5).warp, 0)
  for (const over of [3, 5, 8]) {
    for (let i = 1; i <= over; i++) {
      const a = hintFade(i - 1, over), b = hintFade(i, over)
      assert.ok(b.hint < a.hint && b.outline < a.outline && b.blur > a.blur && b.warp > a.warp && b.fraction > a.fraction)
    }
    const last = hintFade(over, over)
    assert.equal(last.fraction, 1); assert.equal(last.outline, 0); assert.equal(last.autoHint, false); assert.ok(atHardest(last))
    assert.ok(!atHardest(hintFade(over - 1, over)))
    assert.equal(hintFade(50, over).level, over)
  }
  // Off: always clear, and every right card counts toward mastery.
  assert.equal(hintFade(3, 0).level, 0); assert.equal(hintFade(3, 0).blur, 0); assert.ok(atHardest(hintFade(3, 0)))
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
  assert.equal(hintFade(stats['二'].run, 5).level, 0)
  // Before mastery needed the hardest level, every right card counted, so nothing mastered comes back.
  assert.equal(stats['一'].clean, 3)
})

test('options from before: fading off stays off, on becomes 5 steps', () => {
  const store = new Map(); globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  return import('../web/src/practice-options.ts').then(({ readPracticeOptions }) => {
    store.set('hanzi-practice:cards-options', JSON.stringify({ fadeHints: false })); assert.equal(readPracticeOptions().fadeOver, 0)
    store.set('hanzi-practice:cards-options', JSON.stringify({ fadeHints: true })); assert.equal(readPracticeOptions().fadeOver, 5)
    store.set('hanzi-practice:cards-options', JSON.stringify({ fadeOver: 3 })); assert.equal(readPracticeOptions().fadeOver, 3)
    // Parts text size and meanings: medium with meanings unless chosen otherwise.
    assert.equal(readPracticeOptions().partsSize, 'm'); assert.equal(readPracticeOptions().partsMeaning, true)
    store.set('hanzi-practice:cards-options', JSON.stringify({ partsSize: 'xl', partsMeaning: false }))
    assert.equal(readPracticeOptions().partsSize, 'xl'); assert.equal(readPracticeOptions().partsMeaning, false)
    store.set('hanzi-practice:cards-options', JSON.stringify({ partsSize: 'huge' })); assert.equal(readPracticeOptions().partsSize, 'm')
  })
})
