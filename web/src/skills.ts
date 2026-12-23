import { useEffect, useState } from 'react'
import { CARD_STATS_KEY, readCardStats } from './card-stats'

/**
 * One adaptive practice mode: writing, meaning and pronunciation are scored separately for each
 * character (or word), and each card asks only what still needs work.
 * - `run` is how many right in a row; a miss sets it to 0. `right` and `wrong` are totals.
 * - Writing's run sets how faint the hints are (hint-fade.ts). Writing is always asked: it is the
 *   point of the app, and it gets harder instead of going away.
 * - Meaning and pronunciation are known after KNOWN right in a row. A known one is skipped, but comes
 *   back now and then (REVIEW) so it is not forgotten; a miss then makes it unknown again.
 * - Once writing is halfway to its hardest level and the meaning is known, some cards show the
 *   meaning instead of the sound, and you write the character from the meaning (English to Chinese).
 */
export type Skill='write'|'meaning'|'pinyin'
export type SkillScore={run:number;right:number;wrong:number}
export type SkillScores=Record<Skill,SkillScore>
export type AllSkills=Record<string,SkillScores>
export const SKILLS_KEY='hanzi-practice:skills:v1'
export const KNOWN=3
export const REVIEW=1/6
const EVENT='hanzi-practice:skills'
const EMPTY:SkillScore={run:0,right:0,wrong:0}
const count=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0
const score=(v:unknown):SkillScore=>{const s=(v&&typeof v==='object'?v:{}) as Partial<SkillScore>;return {run:count(s.run),right:count(s.right),wrong:count(s.wrong)}}

export function parseSkills(raw:string|null):AllSkills {
  if(!raw)return {}
  const data=JSON.parse(raw)
  if(!data||typeof data!=='object'||Array.isArray(data))return {}
  return Object.fromEntries(Object.entries(data).flatMap(([key,v])=>v&&typeof v==='object'?[[key,{write:score((v as AllSkills[string]).write),meaning:score((v as AllSkills[string]).meaning),pinyin:score((v as AllSkills[string]).pinyin)}]]:[]))
}

/** Progress from before the three were scored apart: a card's right-in-a-row count was right for all three. */
function seed():AllSkills {
  const out:AllSkills={}
  for(const [text,s] of Object.entries(readCardStats())){
    const one={run:s.run??0,right:s.correct,wrong:s.wrong}
    out[text]={write:{...one},meaning:{...one},pinyin:{...one}}
  }
  return out
}

export function readSkills():AllSkills {
  try{
    const raw=localStorage.getItem(SKILLS_KEY)
    if(raw!==null)return parseSkills(raw)
    const seeded=seed()
    try{localStorage.setItem(SKILLS_KEY,JSON.stringify(seeded))}catch{/* Seed again next time. */}
    return seeded
  }catch{return {}}
}
export const skillsOf=(all:AllSkills,text:string):SkillScores=>all[text]??{write:{...EMPTY},meaning:{...EMPTY},pinyin:{...EMPTY}}
export const isKnown=(s:SkillScore)=>s.run>=KNOWN

export function recordSkill(text:string,skill:Skill,ok:boolean) {
  const all=readSkills(),s=skillsOf(all,text),cur=s[skill]
  all[text]={...s,[skill]:{run:ok?cur.run+1:0,right:cur.right+Number(ok),wrong:cur.wrong+Number(!ok)}}
  try{localStorage.setItem(SKILLS_KEY,JSON.stringify(all))}catch{/* Kept for this tab via the event. */}
  dispatchEvent(new Event(EVENT))
  return all
}

export function useSkills():AllSkills {
  const [value,setValue]=useState(readSkills)
  useEffect(()=>{
    const sync=()=>setValue(readSkills())
    const storage=(e:StorageEvent)=>{if(e.key===SKILLS_KEY||e.key===CARD_STATS_KEY||e.key===null)sync()}
    addEventListener(EVENT,sync);addEventListener('storage',storage)
    return ()=>{removeEventListener(EVENT,sync);removeEventListener('storage',storage)}
  },[])
  return value
}

/** What one card does: show the sound (and pinyin) or the meaning while drawing, then which questions follow. */
export type CardPlan={prompt:'sound'|'meaning';ask:{meaning:boolean;pinyin:boolean}}
/**
 * `allow` is Settings > Practice: whether meaning and pronunciation are ever asked.
 * `fadeOver` is how many right in a row take writing to its hardest level (0 means fading is off).
 */
export function planCard(s:SkillScores,allow:{meaning:boolean;pinyin:boolean},fadeOver:number,random:()=>number=Math.random):CardPlan {
  const due=(skill:'meaning'|'pinyin')=>allow[skill]&&(!isKnown(s[skill])||random()<REVIEW)
  let ask={meaning:due('meaning'),pinyin:due('pinyin')}
  const halfway=Math.max(KNOWN,Math.ceil((fadeOver||KNOWN*2)/2))
  const fromMeaning=(isKnown(s.meaning)||!allow.meaning)&&s.write.run>=halfway&&random()<.5
  if(fromMeaning)ask={...ask,meaning:false}
  return {prompt:fromMeaning?'meaning':'sound',ask}
}
