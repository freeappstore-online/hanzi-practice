import { useEffect, useState } from 'react'
import { FADE_CHOICES, type FadeOver } from './hint-fade'

/**
 * What the Practice card asks, kept on this device (#12). Drawing the character is always the first step.
 * Then the meaning and pronunciation (pinyin) questions, in the chosen order, each only while it still
 * needs work for that character (skills.ts). There is one adaptive mode: once writing is strong, some
 * cards show the meaning instead of the sound (what used to be the English to Chinese mode).
 * The word is spoken once per card: when the card appears, or once the meaning is shown.
 */
export type Guess='meaning'|'pinyin'
export type SoundTiming='start'|'meaning'
/** How strictly drawn strokes are checked (#22). Hanzi Writer's leniency: higher accepts looser strokes. */
export type Precision='strict'|'normal'|'relaxed'
export const PRECISION:Record<Precision,{leniency:number;hintAfter:number}>={strict:{leniency:1,hintAfter:3},normal:{leniency:1.5,hintAfter:3},relaxed:{leniency:2.2,hintAfter:2}}
export const PRECISIONS:{value:Precision;label:string}[]=[{value:'strict',label:'Strict'},{value:'normal',label:'Normal'},{value:'relaxed',label:'Relaxed'}]
export type PracticeOptions={outline:boolean;meaning:boolean;pinyin:boolean;first:Guess;sound:SoundTiming;retireAfter:RetireAfter;precision:Precision;fadeOver:FadeOver;parts:PartsShown;partsSize:PartsSize;partsMeaning:boolean;clue:Clue;faintCue:boolean;meaningOnPinyin:boolean;words:boolean}
/** A character is mastered, and stops coming up, after this many right cards at its hardest level (#13). 0 means never. */
export type RetireAfter=0|1|2|3|5|10
export const RETIRE_CHOICES:RetireAfter[]=[0,1,2,3,5,10]
/** How many parts (radicals and components) of the character show under the board while drawing. */
export type PartsShown=0|1|2|3|4|5
export const PARTS_CHOICES:PartsShown[]=[0,1,2,3,4,5]
/** How big the parts under the board are, and whether each shows its English meaning. */
export type PartsSize='s'|'m'|'l'|'xl'
/**
 * Once the parts have faded out and the meaning is not shown, one clue stays while drawing, so a
 * character that sounds like others can still be told apart: one part picked at random each time,
 * the meaning (then the meaning question is skipped for that card), either at random, or none.
 */
export type Clue='part'|'meaning'|'either'|'off'
export const CLUE_CHOICES:{value:Clue;label:string}[]=[{value:'part',label:'A part'},{value:'meaning',label:'Meaning'},{value:'either',label:'Either'},{value:'off',label:'None'}]
export const PARTS_SIZES:{value:PartsSize;label:string}[]=[{value:'s',label:'Small'},{value:'m',label:'Medium'},{value:'l',label:'Large'},{value:'xl',label:'Extra large'}]
const KEY='hanzi-practice:cards-options',EVENT='hanzi-practice:cards-options'
export const PRACTICE_DEFAULTS:PracticeOptions={outline:false,meaning:true,pinyin:true,first:'meaning',sound:'start',retireAfter:0,precision:'normal',fadeOver:5,parts:3,partsSize:'m',partsMeaning:true,clue:'part',faintCue:true,meaningOnPinyin:false,words:true}

export function readPracticeOptions():PracticeOptions {
  try{
    // Nothing saved yet: both questions are on, since each one stops being asked once it is known.
    // Saved settings keep what was chosen.
    const raw=localStorage.getItem(KEY)
    if(raw===null)return PRACTICE_DEFAULTS
    const s=JSON.parse(raw)
    return {
      outline:s.outline===true,meaning:s.meaning===true,pinyin:s.pinyin===true,
      first:s.first==='pinyin'?'pinyin':'meaning',
      sound:s.sound==='meaning'?'meaning':'start',
      retireAfter:RETIRE_CHOICES.includes(s.retireAfter)?s.retireAfter:0,
      precision:s.precision==='strict'||s.precision==='relaxed'?s.precision:'normal',
      // Before, a single switch: off stays off, on becomes 5 steps.
      parts:PARTS_CHOICES.includes(s.parts)?s.parts:3,
      partsSize:PARTS_SIZES.some(z=>z.value===s.partsSize)?s.partsSize:'m',
      partsMeaning:s.partsMeaning!==false,
      clue:CLUE_CHOICES.some(c=>c.value===s.clue)?s.clue:'part',
      faintCue:s.faintCue!==false,
      meaningOnPinyin:s.meaningOnPinyin===true,
      words:s.words!==false,
      fadeOver:FADE_CHOICES.includes(s.fadeOver)?s.fadeOver:s.fadeHints===false?0:5,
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

/** Settings > Practice: how many right cards in a row take a character to its hardest level. */
export const FADE_OPTIONS=FADE_CHOICES.map(n=>({value:String(n),label:n?`${n} right in a row`:'Off'}))
export const MASTERY_OPTIONS=RETIRE_CHOICES.map(n=>({value:String(n),label:n?`${n} time${n>1?'s':''}`:'Never'}))
