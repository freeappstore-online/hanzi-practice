// Writing, meaning and pronunciation are scored apart, and each card asks only what still needs work.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planCard,KNOWN} from '../web/src/skills.ts'

const s=(w,m,p)=>({write:{run:w,right:w,wrong:0},meaning:{run:m,right:m,wrong:0},pinyin:{run:p,right:p,wrong:0}})
const all={meaning:true,pinyin:true}
const never=()=>.99,always=()=>0

test('a new character asks both questions after drawing what it hears',()=>{
  assert.deepEqual(planCard(s(0,0,0),all,5,never),{prompt:'sound',ask:{meaning:true,pinyin:true}})
})
test('a known meaning stops being asked while the pronunciation is still asked',()=>{
  assert.deepEqual(planCard(s(0,KNOWN,0),all,5,never),{prompt:'sound',ask:{meaning:false,pinyin:true}})
  assert.deepEqual(planCard(s(0,KNOWN,KNOWN),all,5,never),{prompt:'sound',ask:{meaning:false,pinyin:false}})
})
test('a known one comes back now and then to check',()=>{
  const p=planCard(s(0,KNOWN,KNOWN),all,5,()=>.1)
  assert.deepEqual(p.ask,{meaning:true,pinyin:true})
})
test('once writing is strong and the meaning known, some cards are written from the meaning',()=>{
  assert.deepEqual(planCard(s(KNOWN,KNOWN,0),all,5,always),{prompt:'meaning',ask:{meaning:false,pinyin:true}})
  assert.equal(planCard(s(1,KNOWN,0),all,5,always).prompt,'sound')
  assert.equal(planCard(s(KNOWN,0,0),all,5,always).prompt,'sound')
})
test('questions turned off in Settings are never asked',()=>{
  assert.deepEqual(planCard(s(0,0,0),{meaning:false,pinyin:false},5,always).ask,{meaning:false,pinyin:false})
})
