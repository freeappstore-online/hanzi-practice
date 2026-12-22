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
