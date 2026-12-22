import assert from 'node:assert/strict'
import {test} from 'node:test'
import {summarize, dayStreaks} from '../web/src/stats-summary.ts'
import {CATALOG} from '../web/src/catalog.ts'

const chars=CATALOG.filter(i=>i.kind==='character'),words=CATALOG.filter(i=>i.kind==='word')
const empty={counts:{},reviews:{},recalled:new Set()}
const now=Date.parse('2026-12-22T12:00:00Z')

test('mastered, in progress and ahead add up to every character',()=>{
  const cards={'一':{correct:5,wrong:0,lastSeen:now,clean:3,run:5},'二':{correct:1,wrong:2,lastSeen:now,run:0}}
  const s=summarize({chars,words,cards,stats:empty,progress:[],retireAfter:3,fadeOver:5,now})
  assert.equal(s.mastered,1);assert.equal(s.learning,1);assert.equal(s.ahead,chars.length-2)
  assert.equal(s.mastered+s.learning+s.ahead,s.total)
  assert.equal(s.accuracy,Math.round(6/8*100));assert.equal(s.hardest,1);assert.equal(s.struggling,1)
  assert.deepEqual(s.focus,['二'])
  const hsk=s.groups.hsk.reduce((n,g)=>n+g.total,0),sets=s.groups.set.reduce((n,g)=>n+g.total,0)
  assert.equal(hsk,chars.length);assert.equal(sets,chars.length)
  assert.equal(s.groups.hsk.find(g=>g.mastered)?.label,'HSK 1')
})

test('mastery turned off means nothing counts as mastered',()=>{
  const s=summarize({chars,words,cards:{'一':{correct:9,wrong:0,lastSeen:now,clean:9}},stats:empty,progress:[],retireAfter:0,fadeOver:0,now})
  assert.equal(s.mastered,0);assert.equal(s.learning,1);assert.deepEqual(s.levels,[1])
})

test('a streak counts days in a row up to today or yesterday',()=>{
  const day=n=>new Date(now-n*86400000).toLocaleDateString('en-CA')
  assert.deepEqual(dayStreaks(new Set([day(0),day(1),day(2),day(5),day(6)]),now),{current:3,best:3})
  assert.deepEqual(dayStreaks(new Set([day(1),day(2)]),now),{current:2,best:2})
  assert.deepEqual(dayStreaks(new Set([day(3)]),now),{current:0,best:1})
})

test('practice counts come from the drawing history',()=>{
  const at=new Date(now).toISOString(),old=new Date(now-10*86400000).toISOString()
  const progress=[{character:'一',mode:'guided',mistakes:0,hints:0,at},{character:'二',mode:'guided',mistakes:1,hints:0,at},{character:'三',mode:'recall',mistakes:0,hints:0,at:old}]
  const s=summarize({chars,words,cards:{},stats:empty,progress,retireAfter:3,fadeOver:5,now})
  assert.equal(s.today.drawings,2);assert.equal(s.week.cards,2);assert.equal(s.drawings,3);assert.equal(s.cleanDrawings,2);assert.equal(s.practiceDays,2)
  assert.equal(s.bestDay.count,2)
})
