import data from './parts.json'

/**
 * The main parts of each character (radicals and components), shown under the board while drawing.
 * Built by scripts/build-parts.mjs from Gavin Grover's CJK Decompositions, with short meanings.
 */
const {parts,meanings}=data as {parts:Record<string,string[]>;meanings:Record<string,string>}
export type Part={part:string;meaning:string}
export const partsOf=(text:string):Part[]=>[...new Set([...text].flatMap(c=>parts[c]??[]))].map(part=>({part,meaning:meanings[part]??''}))
/** Parts are hints too: as a character gets harder fewer show, and none at the hardest level. */
export const partsToShow=(setting:number,fraction:number)=>Math.max(0,Math.round(setting*(1-fraction)))

/**
 * What shows while drawing: the main parts while there are any to show; once they have faded out,
 * the one clue Settings asks for. `seed` is picked once per attempt, so the clue can change each time.
 * A character with no parts of its own (一, 人) gets its meaning instead.
 */
export function drawClue(parts:Part[],shown:number,clue:'part'|'meaning'|'either'|'off',seed:number,outline=false):{parts:Part[];meaning:boolean} {
  // A character with no parts (一, 人) has nothing to show here, so without the outline it takes the clue at every level.
  if(shown>0&&(parts.length||outline))return {parts:parts.slice(0,shown),meaning:false}
  if(clue==='off')return {parts:[],meaning:false}
  const n=Math.abs(Math.floor(seed))
  const kind=clue==='either'?(n%2?'meaning':'part'):clue
  if(kind==='part'&&parts.length)return {parts:[parts[n%parts.length]],meaning:false}
  return {parts:[],meaning:true}
}
