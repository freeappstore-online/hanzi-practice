import characterMetadata from './character-tags.json'
import type { StudyItem } from './catalog'
import type { CardStats } from './card-stats'
import type { ReviewState } from './review'

/**
 * Automatic progression (#17), in the spirit of Duolingo and Anki:
 * new characters arrive in HSK order, a few at a time, and the next one
 * only comes in once the learning set has room, so harder characters
 * follow as easier ones are mastered.
 */
export const LEARNING_LIMIT=8
/** No character comes back within this many cards unless nothing else is left (#20). */
export const RECENT_LIMIT=20
/** Right this many times (after any "bring back") counts as known. Uses the retire setting, else 2. */
export const knownAt=(retireAfter:number)=>retireAfter>0?retireAfter:2

const meta=characterMetadata as Record<string,{hsk:number|null}>
/** A word's level is its hardest character's. */
export const hskOf=(text:string)=>Math.max(...[...text].map(c=>meta[c]?.hsk??99))

/** HSK level first (unlisted last), course order inside a level. Stable. */
export function learningOrder<T extends {text:string}>(items:T[]):T[] {
  return items.map((item,index)=>({item,index})).sort((a,b)=>hskOf(a.item.text)-hskOf(b.item.text)||a.index-b.index).map(x=>x.item)
}

/**
 * Characters in learning order, each two-character word right after the later of its characters:
 * a word comes in once both of its characters have been learned (see `unlocked`).
 */
export function practiceOrder<T extends {text:string;kind:'character'|'word'}>(items:T[]):T[] {
  const chars=learningOrder(items.filter(i=>i.kind==='character')),at=new Map(chars.map((c,i)=>[c.text,i]))
  const after=new Map<number,T[]>()
  for(const w of items.filter(i=>i.kind==='word')){
    const pos=[...w.text].map(c=>at.get(c))
    if(pos.some(p=>p===undefined))continue
    const last=Math.max(...(pos as number[]));after.set(last,[...(after.get(last)??[]),w])
  }
  return chars.flatMap((c,i)=>[c,...(after.get(i)??[])])
}

export const rightCount=(cards:CardStats,text:string)=>{const s=cards[text];return s?s.correct-(s.back??0):0}
export const isSeen=(cards:CardStats,counts:Record<string,number>,text:string)=>!!(counts[text]||(cards[text]&&cards[text].correct+cards[text].wrong>0))
export const isKnown=(cards:CardStats,text:string,retireAfter:number)=>rightCount(cards,text)>=knownAt(retireAfter)
/** A new word waits until each of its characters is known on its own. */
export const unlocked=(cards:CardStats,item:{text:string;kind?:string},retireAfter:number)=>item.kind!=='word'||[...item.text].every(c=>isKnown(cards,c,retireAfter))

/** Right on its last card and not due yet. */
export const waiting=(reviews:ReviewState,text:string,now:number)=>{const r=reviews[text];return !!r&&r.completed&&!r.mistakes&&!r.hints&&r.due>now}

export type Level={hsk:number;label:string;known:number;total:number}
/** The lowest HSK level that still has characters that are not known. */
export function currentLevel(items:StudyItem[],cards:CardStats,retireAfter:number):Level|null {
  const groups=new Map<number,{known:number;total:number}>()
  for(const i of items){const h=hskOf(i.text),g=groups.get(h)??{known:0,total:0};g.total++;if(isKnown(cards,i.text,retireAfter))g.known++;groups.set(h,g)}
  for(const h of [...groups.keys()].sort((a,b)=>a-b)){
    const g=groups.get(h)!
    if(g.known<g.total)return {hsk:h,label:h===99?'Unlisted':`HSK ${h===7?'7–9':h}`,...g}
  }
  return null
}

/**
 * Chooses the next new or learning character. Due reviews are handled by the caller first.
 * `skip` leaves out recent and retired characters.
 */
export function nextToLearn(ordered:StudyItem[],cards:CardStats,counts:Record<string,number>,retireAfter:number,skip:(i:StudyItem)=>boolean,random:()=>number=Math.random,reviews:ReviewState={},now=Date.now()):StudyItem|undefined {
  // A character right on its last card waits for its review (a day later) instead of
  // coming straight back, and makes room for a new one, as Anki graduates a card.
  const learning=ordered.filter(i=>isSeen(cards,counts,i.text)&&!isKnown(cards,i.text,retireAfter)&&!waiting(reviews,i.text,now))
  if(learning.length<LEARNING_LIMIT){
    // Next few unseen characters of the current HSK level, picked at random (#20).
    const fresh=ordered.filter(i=>skip(i)&&!isSeen(cards,counts,i.text)&&unlocked(cards,i,retireAfter))
    if(fresh.length){const level=hskOf(fresh[0].text);return pickFrom(fresh.filter(i=>hskOf(i.text)===level),3,random)}
  }
  const weakness=(i:StudyItem)=>{const s=cards[i.text];return s?s.correct-s.wrong:0}
  return pickFrom(learning.filter(skip).sort((a,b)=>weakness(a)-weakness(b)||(cards[a.text]?.lastSeen??0)-(cards[b.text]?.lastSeen??0)),3,random)
}

/** One of the first `top` items at random, the earlier ones more likely (weights top..1). */
export function pickFrom<T>(list:T[],top:number,random:()=>number=Math.random):T|undefined {
  const n=Math.min(top,list.length)
  if(!n)return undefined
  let r=random()*(n*(n+1)/2)
  for(let i=0;i<n;i++){r-=n-i;if(r<0)return list[i]}
  return list[n-1]
}

/** Recently shown characters, kept on the device so reopening the app does not repeat them (#20). */
const RECENT_KEY='hanzi-practice:recent:v1'
export const readRecent=():string[]=>{try{const v=JSON.parse(localStorage.getItem(RECENT_KEY)??'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,RECENT_LIMIT):[]}catch{return []}}
export const saveRecent=(recent:string[])=>{try{localStorage.setItem(RECENT_KEY,JSON.stringify(recent.slice(0,RECENT_LIMIT)))}catch{/* Optional. */}}

const retiredIn=(cards:CardStats,text:string,after:number)=>{const s=cards[text];return after>0&&!!s&&(s.clean??0)-(s.back??0)>=after}

/**
 * The next practice card (#17, #20): a due review first, the most overdue more likely,
 * then a new character in HSK order while the learning set has room, then the weakest learning one,
 * then the longest-waiting ones. Characters added from the dictionary come before all of these. Characters right often enough are left out (Settings > Practice, #13).
 */
export function pickCard(chars:StudyItem[],reviews:ReviewState,cards:CardStats,counts:Record<string,number>,recent:string[],retireAfter=0,now=Date.now(),random:()=>number=Math.random,added:string[]=[]):StudyItem {
  const skip=(i:StudyItem)=>!recent.includes(i.text)&&!retiredIn(cards,i.text,retireAfter)
  // Characters added from the dictionary or Lookup go first, in the order added, until each is known.
  for(const text of added){const i=chars.find(c=>c.text===text);if(i&&skip(i)&&!isKnown(cards,text,retireAfter))return i}
  const due=chars.filter(i=>skip(i)&&(reviews[i.text]?.due??Infinity)<=now).sort((a,b)=>reviews[a.text].due-reviews[b.text].due)
  if(due.length)return pickFrom(due,5,random)!
  const next=nextToLearn(chars,cards,counts,retireAfter,skip,random,reviews,now)
  if(next)return next
  const rest=chars.filter(skip).sort((a,b)=>(reviews[a.text]?.due??0)-(reviews[b.text]?.due??0))
  // Few characters left: allow a recent one again rather than a retired one.
  return rest[0]??(recent.length?pickCard(chars,reviews,cards,counts,[],retireAfter,now,random,added):chars[0])
}
