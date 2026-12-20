import characterMetadata from './character-tags.json'
import type { StudyItem } from './catalog'
import type { CardStats } from './card-stats'

/**
 * Automatic progression (#17), in the spirit of Duolingo and Anki:
 * new characters arrive in HSK order, a few at a time, and the next one
 * only comes in once the learning set has room, so harder characters
 * follow as easier ones are mastered.
 */
export const LEARNING_LIMIT=5
/** Right this many times (after any "bring back") counts as known. Uses the retire setting, else 2. */
export const knownAt=(retireAfter:number)=>retireAfter>0?retireAfter:2

const meta=characterMetadata as Record<string,{hsk:number|null}>
export const hskOf=(text:string)=>meta[text]?.hsk??99

/** HSK level first (unlisted last), course order inside a level. Stable. */
export function learningOrder<T extends {text:string}>(items:T[]):T[] {
  return items.map((item,index)=>({item,index})).sort((a,b)=>hskOf(a.item.text)-hskOf(b.item.text)||a.index-b.index).map(x=>x.item)
}

export const rightCount=(cards:CardStats,text:string)=>{const s=cards[text];return s?s.correct-(s.back??0):0}
export const isSeen=(cards:CardStats,counts:Record<string,number>,text:string)=>!!(counts[text]||(cards[text]&&cards[text].correct+cards[text].wrong>0))
export const isKnown=(cards:CardStats,text:string,retireAfter:number)=>rightCount(cards,text)>=knownAt(retireAfter)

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
export function nextToLearn(ordered:StudyItem[],cards:CardStats,counts:Record<string,number>,retireAfter:number,skip:(i:StudyItem)=>boolean,random:()=>number=Math.random):StudyItem|undefined {
  const learning=ordered.filter(i=>isSeen(cards,counts,i.text)&&!isKnown(cards,i.text,retireAfter))
  if(learning.length<LEARNING_LIMIT){
    // Next few unseen characters of the current HSK level, picked at random (#20).
    const fresh=ordered.filter(i=>skip(i)&&!isSeen(cards,counts,i.text))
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
export const readRecent=():string[]=>{try{const v=JSON.parse(localStorage.getItem(RECENT_KEY)??'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,8):[]}catch{return []}}
export const saveRecent=(recent:string[])=>{try{localStorage.setItem(RECENT_KEY,JSON.stringify(recent.slice(0,8)))}catch{/* Optional. */}}
