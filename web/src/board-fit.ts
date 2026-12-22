import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'

/** A phone on its side (the `short` variant in index.css): the boards sit beside the answers, side by side. */
export const SHORT='(orientation: landscape) and (max-height: 540px)'

/**
 * Fit the practice screen in the window (browser tab or installed full-screen app): measure what is
 * left under the top bar, minus page padding and the safe area, and give the board whatever remains.
 * Returns the board's side in pixels and a counter that changes when the window does.
 * `boardRef` holds `count` boards stacked with `gap` pixels between them (a two-character word in portrait);
 * each gets the same side, so the stack fills the room. On a phone on its side the boards sit in a row on the left
 * and take the full height, up to 60% of the width, leaving the rest for the answers.
 * `spacerRef` is the empty space that keeps the button row at the bottom; it is not counted as used.
 */
export function useBoardFit(rootRef:RefObject<HTMLElement|null>,boardRef:RefObject<HTMLElement|null>,{count=1,gap=0,max=440,min=96,spacerRef}:{count?:number;gap?:number;max?:number;min?:number;spacerRef?:RefObject<HTMLElement|null>}={}) {
  const [boardSize,setBoardSize]=useState(320),[viewport,setViewport]=useState(0)
  useEffect(()=>{
    const bump=()=>setViewport(v=>v+1)
    addEventListener('resize',bump);visualViewport?.addEventListener('resize',bump);void document.fonts?.ready.then(bump)
    return ()=>{removeEventListener('resize',bump);visualViewport?.removeEventListener('resize',bump)}
  },[])
  useLayoutEffect(()=>{
    const root=rootRef.current,board=boardRef.current
    if(!root||!board)return
    const px=(el:Element|null,prop:'paddingBottom')=>el?parseFloat(getComputedStyle(el)[prop])||0:0
    const height=visualViewport?.height??innerHeight
    // The content area ends above the installed app's status bar, so measure to its bottom edge.
    const main=document.getElementById('main'),bottom=main?Math.min(height,main.getBoundingClientRect().bottom):height
    const room=bottom-(root.getBoundingClientRect().top+scrollY+(main?.scrollTop??0))-px(root.parentElement,'paddingBottom')
    const card=board.parentElement,cs=card?getComputedStyle(card):null
    const inset=cs?parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight)+parseFloat(cs.borderLeftWidth)+parseFloat(cs.borderRightWidth):0
    const width=root.clientWidth-inset
    const row=matchMedia(SHORT).matches
    const spacer=spacerRef?.current,slack=spacer&&spacer.offsetParent?spacer.offsetHeight+(parseFloat(getComputedStyle(root).rowGap)||0):0
    const used=root.offsetHeight-slack
    const next=Math.max(min,Math.floor(row
      ?Math.min(max,room,(width*0.6-gap*(count-1))/count)
      :Math.min(max,width,(board.offsetHeight+room-used-gap*(count-1))/count)))
    if(Math.abs(next-boardSize)>1)setBoardSize(next)
  })
  return {boardSize,viewport}
}
