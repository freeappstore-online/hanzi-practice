/**
 * Answer choices for the meaning and pronunciation questions. How close the wrong answers are follows
 * how far a character has got (`closeness`, 0 to 1, from hint-fade.ts): at 0 they are random; as it
 * rises, more of them are the nearest ones, so at the hardest level every wrong answer is a near miss.
 * - Pronunciation: the same syllable in another tone, then sounds that are easy to mix up
 *   (zh/z, ch/c, sh/s, n/l, j/q/x, b/p, d/t, g/k, -n/-ng, ...), then the same initial or final.
 * - Meaning: characters that sound the same or alike, then ones from the same topic with a similar
 *   number of strokes, so they look and feel alike.
 */
export type ChoiceItem={text:string;pinyin:string;meaning:string;strokes:number;topic?:string}

const plain=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ü/g,'v').trim()
const INITIALS=['zh','ch','sh','b','p','m','f','d','t','n','l','g','k','h','j','q','x','r','z','c','s','y','w']
/** Splits a toneless syllable into initial and final ("zhang" → ["zh","ang"]). */
export function splitSyllable(syllable:string):[string,string] {
  const s=plain(syllable),i=INITIALS.find(x=>s.startsWith(x))??''
  return [i,s.slice(i.length)]
}
const NEAR_INITIALS=[['zh','z','j'],['ch','c','q'],['sh','s','x'],['n','l'],['b','p'],['d','t'],['g','k'],['f','h'],['r','l'],['j','q','x']]
const NEAR_FINALS=[['in','ing'],['en','eng'],['an','ang'],['ian','iang'],['uan','uang'],['un','ong'],['ou','uo'],['ie','ei'],['u','v'],['an','en'],['ang','eng']]
const near=(groups:string[][],a:string,b:string)=>a!==b&&groups.some(g=>g.includes(a)&&g.includes(b))

/** How alike two pinyin readings sound: 0 (not at all) to 6 (same syllable, other tone). Multi-syllable readings compare syllable by syllable. */
export function soundsAlike(a:string,b:string):number {
  const xs=plain(a).split(/\s+/),ys=plain(b).split(/\s+/)
  if(xs.length!==ys.length)return 0
  let total=0
  for(let k=0;k<xs.length;k++){
    if(xs[k]===ys[k]){total+=6;continue}
    const [ia,fa]=splitSyllable(xs[k]),[ib,fb]=splitSyllable(ys[k])
    total+=ia===ib&&near(NEAR_FINALS,fa,fb)?4:fa===fb&&near(NEAR_INITIALS,ia,ib)?4:fa===fb?2.5:ia===ib?1.5:near(NEAR_INITIALS,ia,ib)&&near(NEAR_FINALS,fa,fb)?1.5:0
  }
  return total/xs.length
}

function looksAlike(a:ChoiceItem,b:ChoiceItem):number {
  const strokes=Math.max(0,3-Math.abs(a.strokes-b.strokes))
  return soundsAlike(a.pinyin,b.pinyin)*.6+(a.topic&&a.topic===b.topic?2:0)+strokes*.5
}

const shuffle=<T,>(list:T[],random:()=>number)=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/** The right answer and count-1 wrong ones, shuffled. */
export function makeChoices(item:ChoiceItem,pool:ChoiceItem[],field:'meaning'|'pinyin',count:number,closeness:number,random:()=>number=Math.random):string[] {
  const right=item[field]
  // One entry per answer text, scored by its closest character.
  const best=new Map<string,number>()
  for(const other of pool){
    const value=other[field]
    if(value===right||plain(value)===plain(right)&&field==='meaning')continue
    const score=field==='pinyin'?soundsAlike(right,value)+(plain(value)===plain(right)?2:0):looksAlike(item,other)
    best.set(value,Math.max(best.get(value)??-1,score+random()*.3))
  }
  const ranked=[...best.entries()].sort((a,b)=>b[1]-a[1]).map(([v])=>v)
  const wanted=Math.max(0,count-1),closeCount=Math.round(Math.min(1,Math.max(0,closeness))*wanted)
  // The near misses are the top of the list (ties already broken at random), the rest at random from everything else.
  const close=ranked.slice(0,closeCount)
  const rest=shuffle(ranked.filter(v=>!close.includes(v)),random).slice(0,wanted-close.length)
  return shuffle([right,...close,...rest],random)
}
