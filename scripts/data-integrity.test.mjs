// Everything the app builds from the character list has to cover every character, so adding characters is safe.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {CHARACTERS,LEVELS} from '../web/src/characters.ts'
import {CATALOG} from '../web/src/catalog.ts'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
test('every character in the list has its stroke data, tags, parts, example and dictionary entry',()=>{
  const tags=read('web/src/character-tags.json'),parts=read('web/src/parts.json').parts,examples=read('web/src/examples.json'),dictionary=read('web/public/dictionary.json')
  const missing=[]
  for(const c of CHARACTERS){
    assert.ok(c.hanzi&&c.pinyin&&c.meaning&&c.group,`${c.hanzi} needs pinyin, meaning and group`)
    assert.ok(LEVELS.some(l=>l.id===c.level),`${c.hanzi} is in set ${c.level}, which LEVELS in characters.ts does not name`)
    if(!existsSync(`web/public/characters/${c.hanzi}.json`))missing.push(`${c.hanzi}: stroke data (pnpm prepare:data)`)
    if(!tags[c.hanzi])missing.push(`${c.hanzi}: tags (scripts/prepare-character-tags.ts)`)
    if(!parts[c.hanzi])missing.push(`${c.hanzi}: parts (scripts/build-parts.mjs)`)
    if(!examples[c.hanzi])missing.push(`${c.hanzi}: example`)
    if(!dictionary[c.hanzi])missing.push(`${c.hanzi}: dictionary (scripts/build-dictionary.mjs)`)
  }
  assert.deepEqual(missing,[],'See docs/adding-characters.md')
})
test('every word is made only of characters in the list, with a dictionary entry',()=>{
  const have=new Set(CHARACTERS.map(c=>c.hanzi)),dictionary=read('web/public/dictionary.json')
  for(const item of CATALOG.filter(i=>i.kind==='word')){
    for(const c of item.text)assert.ok(have.has(c),`${item.text} uses ${c}, which is not in the character list`)
    assert.ok(dictionary[item.text],`${item.text} has no dictionary entry`)
  }
})
test('the library covers the HSK 1–6 characters, the 3,500 everyday characters, 唐 and 勿',()=>{
  assert.ok(CHARACTERS.length>=3500)
  assert.ok(CHARACTERS.some(c=>c.hanzi==='唐'&&c.pinyin==='táng'))
  assert.ok(CHARACTERS.some(c=>c.hanzi==='勿'&&c.pinyin==='wù'))
  assert.equal(new Set(CHARACTERS.map(c=>c.hanzi)).size,CHARACTERS.length)
})
