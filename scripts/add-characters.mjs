// Adds characters to the collection (web/src/data/characters.json), taking each one's most common reading and
// first senses from CC-CEDICT (cedict-json, CC BY-SA 4.0). Check the pinyin and meaning it picks before committing.
// Usage: node scripts/add-characters.mjs <cedict.json> --set <number> --group <name> 猫 狗 ...
// Then follow docs/adding-characters.md: stroke data, tags, parts, dictionary and audio are built from the list.
import { readFileSync, writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const flag = name => { const i = args.indexOf(name); if (i < 0) return undefined; const [v] = args.splice(i, 2).slice(1); return v }
const set = Number(flag('--set')), group = flag('--group')
const [cedictPath, ...texts] = args
if (!cedictPath || !Number.isInteger(set) || !group || !texts.length) {
  console.error('Usage: node scripts/add-characters.mjs <cedict.json> --set <number> --group <name> <characters...>')
  process.exit(1)
}
const LIST = 'web/src/data/characters.json'
const list = JSON.parse(readFileSync(LIST, 'utf8'))
const have = new Set(list.map(c => c.hanzi))
const cedict = JSON.parse(readFileSync(cedictPath, 'utf8'))

const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' }
function mark(syllable) {
  const m = /^([a-zü:]+?)([1-5])$/i.exec(syllable)
  if (!m) return syllable.replace(/u:/g, 'ü')
  let [, s, t] = m; s = s.replace(/u:/gi, 'ü').replace(/v/g, 'ü').toLowerCase()
  const tone = Number(t); if (tone === 5) return s
  const at = s.includes('a') ? s.indexOf('a') : s.includes('e') ? s.indexOf('e') : s.includes('ou') ? s.indexOf('o') : Math.max(...['i', 'o', 'u', 'ü'].map(v => s.lastIndexOf(v)))
  return at < 0 ? s : s.slice(0, at) + MARKS[s[at]][tone - 1] + s.slice(at + 1)
}
// The first entry that is not a surname, a name or a variant is usually the everyday reading.
const usable = e => !/^[A-Z]/.test(e.pinyin) && !/^(surname|variant|old variant|see )/i.test(e.english[0] ?? '')
const added = []
for (const hanzi of [...new Set(texts.join('').replace(/\s/g, ''))]) {
  if (have.has(hanzi)) { console.log(`${hanzi}: already in the collection`); continue }
  const entry = cedict.find(e => e.simplified === hanzi && usable(e))
  if (!entry) { console.log(`${hanzi}: no CC-CEDICT entry, skipped`); continue }
  const meaning = entry.english.filter(m => !/^CL:/.test(m) && !/^(abbr\.|also written|variant)/i.test(m)).slice(0, 2).map(m => m.replace(/\(.*?\)\s*/g, '').trim()).filter(Boolean).join('; ')
  const item = { hanzi, pinyin: mark(entry.pinyin), meaning, group, level: set }
  list.push(item); have.add(hanzi); added.push(item)
  console.log(`${hanzi}: ${item.pinyin} · ${item.meaning}`)
}
writeFileSync(LIST, '[\n' + list.map(c => '  ' + JSON.stringify(c)).join(',\n') + '\n]\n')
console.log(`Added ${added.length}. Next: docs/adding-characters.md`)
