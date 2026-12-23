import { useEffect, useState } from 'react'
import { FADE_CHOICES, type FadeOver } from './hint-fade'

/**
 * What the Practice card asks, kept on this device (#12). Drawing the character is always the first step.
 * Then optional questions: meaning and pronunciation (pinyin), in the chosen order.
 * The word is spoken once per card: when the card appears, or once the meaning is shown.
 */
export type Guess='meaning'|'pinyin'
export type SoundTiming='start'|'meaning'
/** Write what you hear (sound and pinyin shown), or English to Chinese: meaning shown, write from memory, then pick the tone (#18). */
export type Direction='sound'|'english'
/** How strictly drawn strokes are checked (#22). Hanzi Writer's leniency: higher accepts looser strokes. */
export type Precision='strict'|'normal'|'relaxed'
export const PRECISION:Record<Precision,{leniency:number;hintAfter:number}>={strict:{leniency:1,hintAfter:3},normal:{leniency:1.5,hintAfter:3},relaxed:{leniency:2.2,hintAfter:2}}
export const PRECISIONS:{value:Precision;label:string}[]=[{value:'strict',label:'Strict'},{value:'normal',label:'Normal'},{value:'relaxed',label:'Relaxed'}]
export type PracticeOptions={direction:Direction;outline:boolean;meaning:boolean;pinyin:boolean;first:Guess;sound:SoundTiming;retireAfter:RetireAfter;precision:Precision;fadeOver:FadeOver;parts:PartsShown;partsSize:PartsSize;partsMeaning:boolean;clue:Clue;meaningOnPinyin:boolean;words:boolean}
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
export const PRACTICE_DEFAULTS:PracticeOptions={direction:'sound',outline:false,meaning:false,pinyin:false,first:'meaning',sound:'start',retireAfter:0,precision:'normal',fadeOver:5,parts:3,partsSize:'m',partsMeaning:true,clue:'part',meaningOnPinyin:false,words:true}

export function readPracticeOptions():PracticeOptions {
  try{
    const s=JSON.parse(localStorage.getItem(KEY)??'{}')
    return {
      direction:s.direction==='english'?'english':'sound',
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

/**
 * What a card actually does. English to Chinese (#18) shows the meaning, hides the sound and the
 * outline, and asks only the tone after writing; the other choices apply to the usual mode.
 */
export const cardOptions=(o:PracticeOptions):PracticeOptions=>o.direction==='english'?{...o,outline:false,meaning:false,pinyin:true,first:'pinyin'}:o

const TONE_MARKS=['\u0304','\u0301','\u030c','\u0300']
/** The same syllable in tones 1 to 4, plus the neutral tone when that is the answer. */
export function toneChoices(pinyin:string):string[] {
  const base=pinyin.normalize('NFD').replace(/[\u0304\u0301\u030c\u0300]/g,'').normalize('NFC')
  const lower=base.toLowerCase()
  const at=lower.includes('a')?lower.indexOf('a'):lower.includes('e')?lower.indexOf('e'):lower.includes('ou')?lower.indexOf('o'):Math.max(...['i','o','u','ü'].map(v=>lower.lastIndexOf(v)))
  const marked=TONE_MARKS.map(m=>at<0?base:(base.slice(0,at+1)+m+base.slice(at+1)).normalize('NFC'))
  return marked.includes(pinyin.normalize('NFC'))?marked:[...marked,base]
}

export const MODES:{value:Direction;label:string}[]=[{value:'sound',label:'Write what you hear'},{value:'english',label:'English to Chinese'}]

/** Settings > Practice: how many right cards in a row take a character to its hardest level. */
export const FADE_OPTIONS=FADE_CHOICES.map(n=>({value:String(n),label:n?`${n} right in a row`:'Off'}))
export const MASTERY_OPTIONS=RETIRE_CHOICES.map(n=>({value:String(n),label:n?`${n} time${n>1?'s':''}`:'Never'}))
