import assert from 'node:assert/strict'
import {test} from 'node:test'
import {pickFrom, learningOrder, knownAt} from '../web/src/progression.ts'

test('pickFrom favours earlier items but can return any of the first few',()=>{
  const seen=new Set()
  for(let i=0;i<200;i++)seen.add(pickFrom(['a','b','c','d'],3))
  assert.deepEqual([...seen].sort(),['a','b','c'])
  assert.equal(pickFrom(['a','b','c'],3,()=>0),'a')
  assert.equal(pickFrom(['a','b','c'],3,()=>0.999),'c')
  assert.equal(pickFrom([],3),undefined)
})
test('learningOrder puts HSK 1 before higher levels and unlisted last',()=>{
  const order=learningOrder([{text:'愛'},{text:'一'},{text:'二'}]).map(i=>i.text)
  assert.deepEqual(order.slice(0,2),['一','二'])
})
test('known means right as often as the retire setting, else twice',()=>{
  assert.equal(knownAt(0),2);assert.equal(knownAt(5),5)
})
