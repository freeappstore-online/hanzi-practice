/**
 * Hints fade as a character is learned: each time it is drawn right in a row, the outline and the
 * stroke hints get fainter, flash more briefly, and the automatic hint waits for more wrong tries.
 * A miss brings it back to full strength. Level 0 is the usual look.
 */
export type HintFade={level:number;outline:number;hint:number;extraMisses:number;speed:number}
export const FADE_STEPS:HintFade[]=[
  {level:0,outline:1,hint:1,extraMisses:0,speed:2},
  {level:1,outline:.6,hint:.7,extraMisses:1,speed:3},
  {level:2,outline:.35,hint:.45,extraMisses:2,speed:4},
  {level:3,outline:.2,hint:.3,extraMisses:3,speed:5},
  {level:4,outline:.1,hint:.2,extraMisses:4,speed:6},
]
export const MAX_FADE=FADE_STEPS.length-1
export const hintFade=(run:number|undefined,on=true):HintFade=>FADE_STEPS[on?Math.min(MAX_FADE,Math.max(0,Math.floor(run??0))):0]

/** A #rgb or #rrggbb colour at the given opacity, as Hanzi Writer reads it. Other colours are left as they are. */
export function faded(color:string,alpha:number):string {
  const c=color.trim()
  if(alpha>=1||!/^#([0-9a-f]{3}){1,2}$/i.test(c))return c
  const h=c.length===4?c.slice(1).split('').map(x=>x+x).join(''):c.slice(1)
  const [r,g,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))
  return `rgba(${r},${g},${b},${Math.round(alpha*100)/100})`
}
