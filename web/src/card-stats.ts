import { useEffect, useState } from 'react'
import { STORAGE_KEY, parseProgress } from './progress'

/**
 * Right/wrong counts per character, as the Language app keeps per word (#14).
 * A card is right when it was drawn with no wrong strokes and no hints and every question was answered right first time.
 * A practice session counts the same way from its attempt. Past attempt history seeds the counts once.
 */
/** `back` is the right count when a retired character was brought back; it retires again after N more right cards.
 * `run` is how many times in a row it was drawn with no wrong strokes or hints; a miss sets it back to 0. */
export type CardStat={correct:number;wrong:number;lastSeen:number;back?:number;run?:number}
export type CardStats=Record<string,CardStat>
export const CARD_STATS_KEY='hanzi-practice:card-stats:v1'
const EVENT='hanzi-practice:card-stats'
const count=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0

export function parseCardStats(raw:string|null):CardStats {
  if(!raw)return {}
  const data=JSON.parse(raw)
  if(!data||typeof data!=='object'||Array.isArray(data))return {}
  return Object.fromEntries(Object.entries(data).flatMap(([key,value])=>{
    if(!value||typeof value!=='object')return []
    const v=value as Partial<CardStat>
    return [[key,{correct:count(v.correct),wrong:count(v.wrong),lastSeen:count(v.lastSeen),...(v.back?{back:count(v.back)}:{}),...(v.run?{run:count(v.run)}:{})}]]
  }))
}

function seed():CardStats {
  let history:ReturnType<typeof parseProgress>=[]
  try{history=parseProgress(localStorage.getItem(STORAGE_KEY))}catch{return {}}
  const stats:CardStats={}
  for(const a of history){
    const s=stats[a.character]??{correct:0,wrong:0,lastSeen:0}
    const ok=!a.mistakes&&!a.hints
    stats[a.character]={correct:s.correct+Number(ok),wrong:s.wrong+Number(!ok),lastSeen:Math.max(s.lastSeen,Date.parse(a.at)||0),run:ok?(s.run??0)+1:0}
  }
  return stats
}

export function readCardStats():CardStats {
  try{
    const raw=localStorage.getItem(CARD_STATS_KEY)
    if(raw!==null)return parseCardStats(raw)
    const seeded=seed()
    try{localStorage.setItem(CARD_STATS_KEY,JSON.stringify(seeded))}catch{/* Seed again next time. */}
    return seeded
  }catch{return {}}
}

/** `drewClean` is whether the drawing itself had no wrong strokes or hints; it defaults to `ok`. */
export function recordCardResult(character:string,ok:boolean,at=Date.now(),drewClean=ok) {
  const stats=readCardStats(),s=stats[character]??{correct:0,wrong:0,lastSeen:0}
  stats[character]={...s,correct:s.correct+Number(ok),wrong:s.wrong+Number(!ok),lastSeen:Math.max(s.lastSeen,at),run:drewClean?(s.run??0)+1:0}
  try{localStorage.setItem(CARD_STATS_KEY,JSON.stringify(stats))}catch{/* Counts stay for this tab via the event. */}
  dispatchEvent(new Event(EVENT))
  return stats
}

/** Bring retired characters back; their counts stay, and each needs N more right cards to retire again. */
export function unretire(characters:string[]) {
  const stats=readCardStats()
  for(const c of characters)if(stats[c])stats[c]={...stats[c],back:stats[c].correct}
  try{localStorage.setItem(CARD_STATS_KEY,JSON.stringify(stats))}catch{/* Kept for this tab. */}
  dispatchEvent(new Event(EVENT))
}

export function useCardStats():CardStats {
  const [value,setValue]=useState(readCardStats)
  useEffect(()=>{
    const sync=()=>setValue(readCardStats())
    const storage=(e:StorageEvent)=>{if(e.key===CARD_STATS_KEY||e.key===null)sync()}
    addEventListener(EVENT,sync);addEventListener('storage',storage)
    return ()=>{removeEventListener(EVENT,sync);removeEventListener('storage',storage)}
  },[])
  return value
}

/** Retired from the practice cards: right at least `after` times. 0 means never. */
export const isRetired=(stats:CardStats,character:string,after:number)=>{
  const s=stats[character]
  return after>0&&!!s&&s.correct-(s.back??0)>=after
}
