// Builds web/public/dictionary.json from CC-CEDICT (CC BY-SA 4.0, https://www.mdbg.net/chinese/dictionary?page=cc-cedict),
// as packaged by the npm package cedict-json. Usage: node scripts/build-dictionary.mjs <cedict.json> <texts.json>
// texts.json is {chars:[...], words:[...]}: the app's characters and words.
// For each one: every reading with all its senses, the traditional form, and for a character a few
// common words that use it (the app's own words first, then two-character words made of the app's characters).
import { readFileSync, writeFileSync } from 'node:fs'

const [cedictPath, textsPath] = process.argv.slice(2)
const cedict = JSON.parse(readFileSync(cedictPath, 'utf8'))
const { chars, words } = JSON.parse(readFileSync(textsPath, 'utf8'))
const charSet = new Set(chars), wordSet = new Set(words)

const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' }
function mark(syllable) {
  const m = /^([a-zü:]+?)([1-5])$/i.exec(syllable)
  if (!m) return syllable.replace(/u:/g, 'ü')
  let [, s, t] = m; s = s.replace(/u:/gi, 'ü').replace(/v/g, 'ü')
  const tone = Number(t); if (tone === 5) return s
  const lower = s.toLowerCase()
  const at = lower.includes('a') ? lower.indexOf('a') : lower.includes('e') ? lower.indexOf('e') : lower.includes('ou') ? lower.indexOf('o')
    : Math.max(...['i', 'o', 'u', 'ü'].map(v => lower.lastIndexOf(v)))
  if (at < 0) return s
  const base = lower[at], marked = MARKS[base][tone - 1]
  return s.slice(0, at) + (s[at] === base ? marked : marked.toUpperCase()) + s.slice(at + 1)
}
const pinyin = p => p.split(' ').map(mark).join(' ')
// Cross-references like 見|见[jian4] read better with marks and one form.
const tidy = d => d.replace(/([^\s|,;()]+)\|([^\s[,;()]+)\[([^\]]+)\]/g, (_, _t, s, p) => `${s} (${pinyin(p)})`).replace(/\[([a-zü:1-5 ]+)\]/gi, (_, p) => `(${pinyin(p)})`)

const bySimplified = new Map()
for (const e of cedict) {
  const list = bySimplified.get(e.simplified) ?? []
  list.push(e); bySimplified.set(e.simplified, list)
}
const senses = text => (bySimplified.get(text) ?? []).map(e => ({ p: pinyin(e.pinyin), t: e.traditional !== e.simplified ? e.traditional : undefined, d: e.english.map(tidy) }))
  // Common readings first: lower-case pinyin (not names), more senses.
  .sort((a, b) => (/^[A-Z]/.test(a.p) - /^[A-Z]/.test(b.p)) || b.d.length - a.d.length)

const out = {}
for (const text of [...chars, ...words]) {
  const entry = { s: senses(text) }
  if ([...text].length === 1) {
    const own = words.filter(w => w.includes(text))
    const more = [...bySimplified.keys()].filter(k => [...k].length === 2 && k.includes(text) && !wordSet.has(k) && [...k].every(c => charSet.has(c))
      && bySimplified.get(k).some(e => !/^[A-Z]/.test(e.pinyin) && !e.english.every(d => /^(variant|old variant|surname|see )/.test(d))))
    entry.w = [...own, ...more].slice(0, 8).map(w => { const e = bySimplified.get(w)?.find(x => !/^[A-Z]/.test(x.pinyin)) ?? bySimplified.get(w)?.[0]; return e ? [w, pinyin(e.pinyin), tidy(e.english.slice(0, 2).join('; '))] : null }).filter(Boolean)
  }
  out[text] = entry
}
writeFileSync('web/public/dictionary.json', JSON.stringify(out))
const missing = Object.entries(out).filter(([, v]) => !v.s.length).map(([k]) => k)
console.log(`${Object.keys(out).length} entries, ${missing.length} without senses: ${missing.join(' ')}`)
