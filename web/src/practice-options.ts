import { useEffect, useState } from 'react'

/**
 * What the Practice card asks, kept on this device (#12). Drawing the character is always the first step.
 * Then optional questions: meaning and pronunciation (pinyin), in the chosen order.
 * The word is spoken once per card: when the card appears, or once the meaning is shown.
 */
export type Guess='meaning'|'pinyin'
export type SoundTiming='start'|'meaning'
export type PracticeOptions={outline:boolean;meaning:boolean;pinyin:boolean;first:Guess;sound:SoundTiming;retireAfter:RetireAfter}
/** Stop showing a character once it has been right this many times (#13). 0 means never. */
export type RetireAfter=0|1|2|3|5|10
export const RETIRE_CHOICES:RetireAfter[]=[0,1,2,3,5,10]
const KEY='hanzi-practice:cards-options',EVENT='hanzi-practice:cards-options'
export const PRACTICE_DEFAULTS:PracticeOptions={outline:false,meaning:false,pinyin:false,first:'meaning',sound:'start',retireAfter:0}

export function readPracticeOptions():PracticeOptions {
  try{
    const s=JSON.parse(localStorage.getItem(KEY)??'{}')
    return {
      outline:s.outline===true,meaning:s.meaning===true,pinyin:s.pinyin===true,
      first:s.first==='pinyin'?'pinyin':'meaning',
      sound:s.sound==='meaning'?'meaning':'start',
      retireAfter:RETIRE_CHOICES.includes(s.retireAfter)?s.retireAfter:0,
    }
  }catch{return PRACTICE_DEFAULTS}
}

export function usePracticeOptions():[PracticeOptions,(change:Partial<PracticeOptions>)=>void] {
  const [value,setValue]=useState(readPracticeOptions)
  useEffect(()=>{
    const sync=()=>setValue(readPracticeOptions())
    const storage=(e:StorageEvent)=>{if(e.key===KEY)sync()}
    addEventListener(EVENT,sync);addEventListener('storage',storage)
    return ()=>{removeEventListener(EVENT,sync);removeEventListener('storage',storage)}
  },[])
  return [value,change=>{
    const next={...readPracticeOptions(),...change}
    try{localStorage.setItem(KEY,JSON.stringify(next))}catch{/* Kept for this tab only. */}
    setValue(next);dispatchEvent(new Event(EVENT))
  }]
}

/** The question rounds after drawing, in the chosen order (all of them, on or off). */
export const roundOrder=(o:PracticeOptions):Guess[]=>o.first==='pinyin'?['pinyin','meaning']:['meaning','pinyin']
