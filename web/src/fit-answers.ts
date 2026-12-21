import { useLayoutEffect, type RefObject } from 'react'

/**
 * Answer choices wrap only between words. Three or four choices on a phone are narrow, so a long
 * translation such as "continuation" can be wider than its button. Instead of breaking it mid-word:
 * - every choice in the row steps down to the same smaller size until its longest word fits;
 * - three choices that would get too small in one row go two on top and one full-width below, the
 *   same two rows that four choices use;
 * - only a word that is wider than its button even at the smallest size breaks, so nothing spills out.
 */
export const MIN_ANSWER_PX=12
const STEP=0.92,THREE_IN_A_ROW_MIN=0.8

/** True when a button's text, wrapped only at spaces, still sticks out of its box. */
const spills=(button:HTMLElement)=>button.scrollWidth>button.clientWidth+0.5

function shrink(buttons:HTMLElement[],base:number) {
  for(const b of buttons)b.style.fontSize=''
  let size=base
  while(buttons.some(spills)&&size>MIN_ANSWER_PX){
    size=Math.max(MIN_ANSWER_PX,size*STEP)
    for(const b of buttons)b.style.fontSize=`${size}px`
  }
  return size
}

export function fitAnswerText(group:HTMLElement) {
  const buttons=[...group.querySelectorAll<HTMLElement>('button')]
  group.style.gridTemplateColumns=''
  for(const b of buttons){b.style.fontSize='';b.style.overflowWrap='';b.style.gridColumn=''}
  if(!buttons.length)return
  const base=parseFloat(getComputedStyle(buttons[0]).fontSize)||16
  let size=shrink(buttons,base),layout='row'
  if(buttons.length===3&&(size<base*THREE_IN_A_ROW_MIN||buttons.some(spills))){
    group.style.gridTemplateColumns='repeat(2,minmax(0,1fr))'
    buttons[2].style.gridColumn='1 / -1'
    size=shrink(buttons,base);layout='two-and-one'
  }
  // Last resort for a word longer than the button at the smallest size: break it rather than overflow.
  for(const b of buttons)if(spills(b))b.style.overflowWrap='anywhere'
  group.dataset.answerScale=(size/base).toFixed(2)
  group.dataset.answerLayout=layout
}

/** Fits the choices before they paint, and again when the width, the text or the loaded fonts change. */
export function useFitAnswers(ref:RefObject<HTMLElement|null>,deps:unknown[]) {
  useLayoutEffect(()=>{
    const group=ref.current
    if(!group)return
    let frame=0,width=group.clientWidth
    const fit=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>fitAnswerText(group))}
    fitAnswerText(group)
    const resize=new ResizeObserver(()=>{if(group.clientWidth!==width){width=group.clientWidth;fit()}})
    resize.observe(group)
    const text=new MutationObserver(fit)
    text.observe(group,{characterData:true,childList:true,subtree:true})
    document.fonts?.ready.then(fit).catch(()=>{})
    return ()=>{cancelAnimationFrame(frame);resize.disconnect();text.disconnect()}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },deps)
}
