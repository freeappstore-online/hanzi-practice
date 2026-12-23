import test from 'node:test'
import assert from 'node:assert/strict'
import { drawClue, partsOf, partsToShow } from '../web/src/parts.ts'

test('characters list their main parts with meanings, and fewer show as a character gets harder', () => {
  const good = partsOf('好')
  assert.deepEqual(good.slice(0, 2).map(p => p.part), ['女', '子'])
  assert.equal(good[0].meaning, 'woman')
  assert.ok(partsOf('想').some(p => p.part === '心'))
  assert.equal(partsToShow(3, 0), 3)
  assert.equal(partsToShow(3, .6), 1)
  assert.equal(partsToShow(5, 1), 0)
  assert.equal(partsToShow(0, 0), 0)
})

test('once the parts fade out, one clue stays: a part picked by the seed, or the meaning', () => {
  const parts = partsOf('唐')
  assert.ok(parts.length >= 2)
  assert.deepEqual(drawClue(parts, 2, 'part', 0), {parts: parts.slice(0, 2), meaning: false})
  assert.deepEqual(drawClue(parts, 0, 'part', 0), {parts: [parts[0]], meaning: false})
  assert.deepEqual(drawClue(parts, 0, 'part', 1), {parts: [parts[1 % parts.length]], meaning: false})
  assert.deepEqual(drawClue(parts, 0, 'meaning', 0), {parts: [], meaning: true})
  assert.deepEqual(drawClue(parts, 0, 'either', 1), {parts: [], meaning: true})
  assert.deepEqual(drawClue(parts, 0, 'either', 2).parts.length, 1)
  assert.deepEqual(drawClue(parts, 0, 'off', 0), {parts: [], meaning: false})
  // A character with no parts of its own gets its meaning.
  assert.deepEqual(drawClue(partsOf('一'), 0, 'part', 0), {parts: [], meaning: true})
  // Even before the hints fade, a character with no parts shows its meaning rather than nothing.
  assert.deepEqual(drawClue(partsOf('一'), 3, 'part', 0), {parts: [], meaning: true})
  // With the outline on, the outline is the cue.
  assert.deepEqual(drawClue(partsOf('一'), 3, 'part', 0, true), {parts: [], meaning: false})
})
