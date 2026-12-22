/**
 * Hints fade as a character is learned: each time it is drawn right in a row, the outline and the
 * stroke hints get fainter and foggier, like a cloud breaking up: blurred (`blur`) and warped out of
 * shape (`warp`), so the stroke has to be guessed. They flash more briefly, and the automatic hint
 * waits for more wrong tries. A miss brings them back to full strength. Level 0 is the usual sharp look.
 * `blur` and `warp` are in character units (the character is 1024 units across).
 */
export type HintFade={level:number;outline:number;hint:number;extraMisses:number;speed:number;blur:number;warp:number}
export const FADE_STEPS:HintFade[]=[
  {level:0,outline:1,hint:1,extraMisses:0,speed:2,blur:0,warp:0},
  {level:1,outline:.7,hint:.8,extraMisses:1,speed:3,blur:10,warp:60},
  {level:2,outline:.5,hint:.6,extraMisses:2,speed:4,blur:24,warp:140},
  {level:3,outline:.35,hint:.45,extraMisses:3,speed:5,blur:40,warp:240},
  {level:4,outline:.25,hint:.35,extraMisses:4,speed:6,blur:60,warp:340},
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

const SVG='http://www.w3.org/2000/svg'
let fogId=0
/**
 * Puts the fog on a Hanzi Writer board: the outline layer and the hint layer (first and third layer of
 * its character group) get an SVG filter that warps the shape with noise and then blurs it. The strokes
 * the learner draws (the middle layer) stay sharp. Safe to call again after the board is redrawn.
 * Returns the filter's id, or null when there is nothing to fog.
 */
export function applyFog(board:Element,fade:HintFade,seed=Math.floor(Math.random()*1000)):string|null {
  const svg=board.querySelector('svg'),group=svg?[...svg.children].find(c=>c.tagName.toLowerCase()==='g'):null
  if(!svg||!group)return null
  svg.querySelector('defs[data-fog]')?.remove()
  const layers=[...group.children].filter(c=>c.tagName.toLowerCase()==='g')
  if(!fade.blur&&!fade.warp){for(const l of layers)l.removeAttribute('filter');return null}
  const id=`hint-fog-${++fogId}`,defs=document.createElementNS(SVG,'defs'),filter=document.createElementNS(SVG,'filter')
  defs.setAttribute('data-fog','')
  const set=(el:Element,attrs:Record<string,string|number>)=>{for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el}
  set(filter,{id,x:'-30%',y:'-30%',width:'160%',height:'160%',filterUnits:'objectBoundingBox',primitiveUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'})
  // Wispy noise pushes each stroke out of shape, then the blur softens what is left.
  filter.append(
    set(document.createElementNS(SVG,'feTurbulence'),{type:'fractalNoise',baseFrequency:.006,numOctaves:3,seed,result:'noise'}),
    set(document.createElementNS(SVG,'feDisplacementMap'),{in:'SourceGraphic',in2:'noise',scale:fade.warp,xChannelSelector:'R',yChannelSelector:'G',result:'warped'}),
    set(document.createElementNS(SVG,'feGaussianBlur'),{in:'warped',stdDeviation:fade.blur}),
  )
  defs.append(filter);svg.prepend(defs)
  for(const i of [0,2])layers[i]?.setAttribute('filter',`url(#${id})`)
  return id
}

/** Takes the fog off the hint layer, so the right-answer flash at the end is clear. */
export function clearHintFog(board:Element) {
  const group=[...(board.querySelector('svg')?.children??[])].find(c=>c.tagName.toLowerCase()==='g')
  const layers=group?[...group.children].filter(c=>c.tagName.toLowerCase()==='g'):[]
  layers[2]?.removeAttribute('filter')
}
