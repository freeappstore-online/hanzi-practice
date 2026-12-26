/**
 * Each character gets harder as it is learned. Every fully right card in a row is one step; `over` steps
 * (Settings > Practice: 3, 5 or 8, or 0 for off) take it to the hardest level, where:
 * - the outline and stroke hints have faded out completely, like a cloud breaking up: fainter (`outline`,
 *   `hint`), blurred (`blur`) and warped out of shape (`warp`), so each stroke has to be guessed, and the
 *   automatic hint after wrong strokes is off;
 * - the wrong answers for meaning and pronunciation are the closest ones (`closeness`), see choices.ts.
 * A miss brings it back to the start. `blur` and `warp` are in character units (1024 across).
 */
export type HintFade={level:number;steps:number;fraction:number;outline:number;hint:number;extraMisses:number;autoHint:boolean;speed:number;blur:number;warp:number}
export const FADE_CHOICES=[0,3,5,8] as const
export type FadeOver=typeof FADE_CHOICES[number]
const round2=(n:number)=>Math.round(n*100)/100
export function hintFade(run:number|undefined,over:number):HintFade {
  const steps=over>0?over:0,level=steps?Math.min(steps,Math.max(0,Math.floor(run??0))):0,f=steps?level/steps:0
  return {level,steps,fraction:f,outline:round2(1-f),hint:round2(1-.7*f),extraMisses:Math.round(4*f),autoHint:f<1,speed:round2(2+4*f),blur:Math.round(60*f),warp:Math.round(340*f)}
}
/** From this far toward the hardest level the outline and hints are too faint and warped to read. */
export const FAINT_FROM=0.35
export const isFaint=(fade:HintFade)=>fade.steps>0&&fade.fraction>=FAINT_FROM
/** Whether a card at this level counts toward mastery: the hardest level, or any card when it never gets harder. */
export const atHardest=(fade:HintFade)=>!fade.steps||fade.fraction>=1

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
