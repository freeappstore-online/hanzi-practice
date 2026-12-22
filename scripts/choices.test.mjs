import test from 'node:test'
import assert from 'node:assert/strict'
import { makeChoices, soundsAlike, splitSyllable } from '../web/src/choices.ts'

const pool = [
  { text: '妈', pinyin: 'mā', meaning: 'mother', strokes: 6, topic: 'Family' },
  { text: '马', pinyin: 'mǎ', meaning: 'horse', strokes: 3, topic: 'Animals' },
  { text: '骂', pinyin: 'mà', meaning: 'scold', strokes: 9, topic: 'Actions' },
  { text: '吗', pinyin: 'ma', meaning: 'question word', strokes: 6, topic: 'Grammar' },
  { text: '买', pinyin: 'mǎi', meaning: 'buy', strokes: 6, topic: 'Shopping' },
  { text: '是', pinyin: 'shì', meaning: 'to be', strokes: 9, topic: 'Grammar' },
  { text: '四', pinyin: 'sì', meaning: 'four', strokes: 5, topic: 'Numbers' },
  { text: '十', pinyin: 'shí', meaning: 'ten', strokes: 2, topic: 'Numbers' },
  { text: '水', pinyin: 'shuǐ', meaning: 'water', strokes: 4, topic: 'Nature' },
  { text: '大', pinyin: 'dà', meaning: 'big', strokes: 3, topic: 'Describing' },
  { text: '鱼', pinyin: 'yú', meaning: 'fish', strokes: 8, topic: 'Animals' },
  { text: '人', pinyin: 'rén', meaning: 'person', strokes: 2, topic: 'People' },
  { text: '冷', pinyin: 'lěng', meaning: 'cold', strokes: 7, topic: 'Describing' },
  { text: '能', pinyin: 'néng', meaning: 'can', strokes: 10, topic: 'Grammar' },
]
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647

test('syllables split into initial and final, and close sounds score higher than far ones', () => {
  assert.deepEqual(splitSyllable('zhāng'), ['zh', 'ang'])
  assert.deepEqual(splitSyllable('ài'), ['', 'ai'])
  assert.ok(soundsAlike('mā', 'mǎ') > soundsAlike('shì', 'sì'))
  assert.ok(soundsAlike('shì', 'sì') > soundsAlike('shì', 'dà'))
  assert.ok(soundsAlike('néng', 'lěng') > soundsAlike('néng', 'yú'))
})

test('at the start the wrong answers are random; at the hardest level they are all near misses', () => {
  const mother = pool[0]
  const near = new Set(['mǎ', 'mà', 'ma'])
  for (let s = 1; s < 30; s++) {
    const hard = makeChoices(mother, pool, 'pinyin', 4, 1, seeded(s))
    assert.equal(hard.length, 4); assert.ok(hard.includes('mā'))
    assert.ok(hard.filter(v => v !== 'mā').every(v => near.has(v)), hard.join())
  }
  let farSeen = false
  for (let s = 1; s < 30; s++) if (makeChoices(mother, pool, 'pinyin', 4, 0, seeded(s)).some(v => !near.has(v) && v !== 'mā')) farSeen = true
  assert.ok(farSeen)
})

test('meaning choices get closer: same sound, same topic, similar strokes', () => {
  const four = pool[6]
  for (let s = 1; s < 20; s++) {
    const hard = makeChoices(four, pool, 'meaning', 3, 1, seeded(s))
    assert.equal(new Set(hard).size, 3); assert.ok(hard.includes('four'))
    // 是 (shì) sounds alike and 十 (shí) is a number: the closest two.
    assert.deepEqual(hard.filter(v => v !== 'four').sort(), ['tenx', 'to be'].map(v => v === 'tenx' ? 'ten' : v).sort())
  }
})
