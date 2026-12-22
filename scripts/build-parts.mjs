// Builds web/src/parts.json: the main components of each app character, for the Practice card.
// Source: Gavin Grover's CJK Decompositions (cjk-decomp.txt), as shipped in the npm package hanzi
// (lib/data/cjk-decomp.txt.js), and its radical meanings (lib/data/radicalListWithMeaning.js).
// Both files are read as text, never run.
// Meanings of parts that are characters themselves come from CC-CEDICT (cedict-json, CC BY-SA 4.0).
// Usage: node scripts/build-parts.mjs <cjk-decomp.txt.js> <radicalListWithMeaning.js> <texts.json> <cedict.json>
import { readFileSync, writeFileSync } from 'node:fs'
const [decompPath, meaningPath, textsPath, cedictPath] = process.argv.slice(2)
const map = new Map()
for (const line of readFileSync(decompPath, 'utf8').split('\n')) {
  const m = /^([^:`]+):[^(]*\(([^)]*)\)/.exec(line.trim()); if (!m) continue
  map.set(m[1], m[2] ? m[2].split(',') : [])
}
const { chars } = JSON.parse(readFileSync(textsPath, 'utf8'))
const stroke = c => /^[\u31c0-\u31ef]$/u.test(c)
// Numbered entries are shapes with no character of their own: use what they are made of.
const glyphs = (c, depth = 0) => (map.get(c) ?? []).flatMap(x => /^\d+$/.test(x) ? (depth < 3 ? glyphs(x, depth + 1) : []) : [x])
const radicals = {}
for (const m of readFileSync(meaningPath, 'utf8').matchAll(/"([^"]+)":"([^"]*)"/g)) radicals[m[1]] ??= m[2]
const cedict = new Map()
for (const e of JSON.parse(readFileSync(cedictPath, 'utf8'))) if (!cedict.has(e.simplified) && !/^[A-Z]/.test(e.pinyin) && !/^(surname|variant|old variant)/.test(e.english[0])) cedict.set(e.simplified, e.english[0])
const short = m => m ? (m.replace(/\(.*?\)\s*/g, '').split(/[;,]/)[0].trim() || m.replace(/[()]/g, '').split(/[;,]/)[0].trim()) : ''
const meaningOf = x => { const m = short(radicals[x] ?? cedict.get(x)); return m && !/used in|kwukyel|variant|component/i.test(m) && m.length <= 24 ? m : '' }
// A part worth showing has a meaning a learner can use, and is a common character (not a rare one beyond U+FFFF).
const useful = x => !stroke(x) && x.codePointAt(0) <= 0xffff && !!meaningOf(x)
const parts = {}, meanings = {}
for (const c of chars) {
  const first = glyphs(c).filter(x => x !== c && useful(x))
  // The parts of each part come after, so the first two or three are the main ones.
  const second = glyphs(c).flatMap(x => glyphs(x)).filter(y => y !== c && useful(y))
  parts[c] = [...new Set([...first, ...second])].slice(0, 5)
  for (const x of parts[c]) meanings[x] = meaningOf(x)
}
writeFileSync('web/src/parts.json', JSON.stringify({ parts, meanings }))
for (const s of '好 妈 你 想 字 明 国 们 是 爱 一 人 水 谢 喝'.split(' ')) console.log(s, parts[s]?.join(' '))
console.log(Object.values(parts).filter(v => v.length).length, 'of', chars.length, 'have parts')
