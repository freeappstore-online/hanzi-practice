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

import {pickCard, RECENT_LIMIT, waiting} from '../web/src/progression.ts'
import {recordReview} from '../web/src/review.ts'
import {CATALOG} from '../web/src/catalog.ts'

const CHARS=learningOrder(CATALOG.filter(i=>i.kind==='character'))
// Plays a learner for a set number of cards and returns the characters shown (#20 repeats).
function practise(cardsN,skill,seed){
  let x=seed;const rnd=()=>{x=(x*1103515245+12345)%2147483648;return x/2147483648}
  let reviews={},cards={},counts={},recent=[],now=Date.parse('2026-12-21T10:00:00Z');const shown=[]
  for(let n=0;n<cardsN;n++){
    const it=pickCard(CHARS,reviews,cards,counts,recent,0,now,rnd);shown.push(it.text)
    const c=cards[it.text]??{correct:0,wrong:0,lastSeen:0},ok=rnd()<Math.min(0.95,skill+0.15*c.correct)
    reviews=recordReview(reviews,{id:String(n),character:it.text,mode:'recall',mistakes:ok?0:1,hints:0,at:new Date(now).toISOString(),completed:true})
    cards[it.text]={correct:c.correct+Number(ok),wrong:c.wrong+Number(!ok),lastSeen:now}
    counts[it.text]=(counts[it.text]??0)+1
    recent=[it.text,...recent.filter(t=>t!==it.text)].slice(0,RECENT_LIMIT);now+=20_000
  }
  return shown
}
test('no character comes back within the recent window, and a session uses a wide pool',()=>{
  for(const seed of [1,2,3]){
    const shown=practise(90,0.7,seed),last={}
    shown.forEach((t,i)=>{if(t in last)assert.ok(i-last[t]>RECENT_LIMIT,`${t} came back after ${i-last[t]} cards`);last[t]=i})
    assert.ok(new Set(shown).size>=45,`only ${new Set(shown).size} different characters in 90 cards`)
  }
})
test('a character right on its last card waits for its review, a missed one comes back the same session',()=>{
  const now=Date.parse('2026-12-21T10:00:00Z'),at=new Date(now).toISOString()
  let reviews=recordReview({},{id:'a',character:'一',mode:'recall',mistakes:0,hints:0,at,completed:true})
  reviews=recordReview(reviews,{id:'b',character:'二',mode:'recall',mistakes:1,hints:0,at,completed:true})
  assert.equal(waiting(reviews,'一',now+60_000),true)
  assert.equal(waiting(reviews,'二',now+60_000),false)
  const cards={'一':{correct:1,wrong:0,lastSeen:now},'二':{correct:0,wrong:1,lastSeen:now}}
  const counts={'一':1,'二':1}
  const later=now+11*60_000
  // 二 is due again after its 10 minute relearn step; 一 is not shown until tomorrow.
  assert.equal(pickCard(CHARS,reviews,cards,counts,[],0,later,()=>0).text,'二')
  for(let i=0;i<50;i++)assert.notEqual(pickCard(CHARS,reviews,cards,counts,['二'],0,later).text,'一')
})
test('with fewer characters than the window, a recent one is shown rather than nothing',()=>{
  const few=CHARS.slice(0,3)
  for(const r of [0,0.5,0.999]){
    const shown=pickCard(few,{},{},{},few.map(c=>c.text),0,Date.parse('2026-12-21T10:00:00Z'),()=>r).text
    assert.ok(few.some(c=>c.text===shown),`${shown} is not one of ${few.map(c=>c.text)}`)
  }
})

test('characters added from the dictionary come first, in the order added, until known', () => {
  const now=Date.parse('2026-12-22T10:00:00Z')
  const last=CHARS[CHARS.length-1].text,second=CHARS[CHARS.length-2].text
  assert.equal(pickCard(CHARS,{},{},{},[],0,now,()=>0,[last,second]).text,last)
  // Shown recently: the next added one comes instead.
  assert.equal(pickCard(CHARS,{},{},{},[last],0,now,()=>0,[last,second]).text,second)
  // Known: no longer jumps the queue.
  const cards={[last]:{correct:5,wrong:0,lastSeen:now}}
  assert.notEqual(pickCard(CHARS,{},cards,{},[],0,now,()=>0,[last]).text,last)
  // A character Practice can't teach is ignored.
  assert.equal(pickCard(CHARS,{},{},{},[],0,now,()=>0,['龘',last]).text,last)
})

import {practiceOrder, unlocked} from '../web/src/progression.ts'
test('each word comes right after the later of its two characters, and only once both are known', () => {
  const order=practiceOrder(CATALOG)
  const pos=new Map(order.map((i,n)=>[i.text,n]))
  const words=order.filter(i=>i.kind==='word')
  assert.ok(words.length>100)
  for(const w of words){
    const [a,b]=[...w.text].map(c=>pos.get(c))
    assert.ok(pos.get(w.text)>Math.max(a,b),w.text)
    assert.equal(order[pos.get(w.text)-1].kind==='word'||Math.max(a,b)===pos.get(w.text)-1,true,w.text)
  }
  const word=words[0],[a,b]=[...word.text],now=Date.now()
  const seenCharsOnly=Object.fromEntries(order.filter(i=>i.kind==='character'&&pos.get(i.text)<pos.get(word.text)).map(i=>[i.text,{correct:1,wrong:0,lastSeen:1}]))
  assert.equal(unlocked(seenCharsOnly,word,0),false)
  const known={...seenCharsOnly,[a]:{correct:2,wrong:0,lastSeen:1},[b]:{correct:2,wrong:0,lastSeen:1}}
  assert.equal(unlocked(known,word,0),true)
  // Nothing locked comes up as a new card: with every earlier character known except one of the word's, the word is skipped.
  const cards=Object.fromEntries(order.filter(i=>i.kind==='character'&&pos.get(i.text)<=pos.get(word.text)).map(i=>[i.text,{correct:2,wrong:0,lastSeen:1}]))
  delete cards[a]
  for(let i=0;i<50;i++)assert.notEqual(pickCard(order,{},cards,{},[],0,now).text,word.text)
  const all={...cards,[a]:{correct:2,wrong:0,lastSeen:1}}
  assert.equal(pickCard(order,{},all,{},[],0,now,()=>0).text,word.text)
})
