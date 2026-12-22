import test from 'node:test'
import assert from 'node:assert/strict'
import { partsOf, partsToShow } from '../web/src/parts.ts'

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
