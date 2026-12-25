// Grows the collection with every character used in HSK 3.0 (2026) vocabulary up to a level, plus any extra
// characters named, in new study sets of 40 ordered by HSK level and then by how common each character is.
// Readings, meanings and example words come from the pinned complete-hsk-vocabulary file (MIT, see docs/words.md);
// a character with no entry of its own takes the reading it has in its most common low-level word, and its
// meaning from CC-CEDICT (cedict-json, CC BY-SA 4.0). Both files are read as data, never run.
// Usage: node scripts/add-hsk-characters.mjs <complete.json> <cedict.json> --up-to 6 [--extra 唐]
// Writes web/src/data/characters.json, web/src/examples.json (one example word for each new character) and
// scripts/character-topics.json / scripts/word-topics.json entries. Then follow docs/adding-characters.md.
import { readFileSync, writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const flag = name => { const i = args.indexOf(name); if (i < 0) return undefined; const [v] = args.splice(i, 2).slice(1); return v }
const upTo = Number(flag('--up-to') ?? 6), extra = [...(flag('--extra') ?? '')]
// --common <characters.txt> --take 3500: also every character in the first part of a list, one per line, such as
// the 3,500 level-one characters of the Table of General Standard Chinese Characters (togscc, MIT; docs/adding-characters.md).
const commonPath = flag('--common'), take = Number(flag('--take') ?? 3500)
const [hskPath, cedictPath] = args
if (!hskPath || !cedictPath) { console.error('Usage: node scripts/add-hsk-characters.mjs <complete.json> <cedict.json> --up-to 6 [--extra 唐] [--common characters.txt --take 3500]'); process.exit(1) }

const LIST = 'web/src/data/characters.json', EXAMPLES = 'web/src/examples.json'
const CHAR_TOPICS = 'scripts/character-topics.json', WORD_TOPICS = 'scripts/word-topics.json'
const list = JSON.parse(readFileSync(LIST, 'utf8')), examples = JSON.parse(readFileSync(EXAMPLES, 'utf8'))
const charTopics = JSON.parse(readFileSync(CHAR_TOPICS, 'utf8')), wordTopics = JSON.parse(readFileSync(WORD_TOPICS, 'utf8'))
const hsk = JSON.parse(readFileSync(hskPath, 'utf8')), cedict = JSON.parse(readFileSync(cedictPath, 'utf8'))
const have = new Set(list.map(c => c.hanzi))
const han = c => /^[\u4e00-\u9fff]$/u.test(c)
const levelOf = e => Math.min(...e.level.filter(l => l.startsWith('newest-')).map(l => Number(l.split('-')[1])))
// Each entry keeps its everyday forms (not a surname or name reading) so a reading can be matched to its meanings.
const everyday = f => !/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(f.transcriptions.pinyin) && !/^surname /i.test(f.meanings[0] ?? '')
const toEntry = e => ({ text: e.simplified, level: levelOf(e), frequency: e.frequency ?? 1e9,
  forms: e.forms.filter(everyday).map(f => ({ pinyin: f.transcriptions.pinyin.toLowerCase(), meanings: f.meanings })) })
const index = list => { const m = new Map(); for (const e of list) for (const c of new Set(e.text)) if (han(c)) (m.get(c) ?? m.set(c, []).get(c)).push(e)
  for (const words of m.values()) words.sort((a, b) => (Number.isFinite(a.level) ? a.level : 9) - (Number.isFinite(b.level) ? b.level : 9) || a.frequency - b.frequency); return m }
const all = hsk.map(toEntry).filter(e => e.forms.length)
// byChar: words in the HSK 3.0 (2026) levels, which decide which characters come in and when.
// allByChar: every word in the file, older HSK lists too, which helps choose readings and examples.
const byChar = index(all.filter(e => Number.isFinite(e.level))), allByChar = index(all)
const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' }
function mark(syllable) {
  const m = /^([a-zü:]+?)([1-5])$/i.exec(syllable)
  if (!m) return syllable.replace(/u:/g, 'ü')
  let [, s, t] = m; s = s.replace(/u:/gi, 'ü').replace(/v/g, 'ü').toLowerCase()
  const tone = Number(t); if (tone === 5) return s
  const at = s.includes('a') ? s.indexOf('a') : s.includes('e') ? s.indexOf('e') : s.includes('ou') ? s.indexOf('o') : Math.max(...['i', 'o', 'u', 'ü'].map(v => s.lastIndexOf(v)))
  return at < 0 ? s : s.slice(0, at) + MARKS[s[at]][tone - 1] + s.slice(at + 1)
}
const plain = p => p.normalize('NFD').replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f]/g, '')
const tone = p => { const m = /[\u0304\u0301\u030c\u0300]/.exec(p.normalize('NFD')); return m ? '\u0304\u0301\u030c\u0300'.indexOf(m[0]) + 1 : 5 }
const sameReading = (a, b) => plain(a) === plain(b) && tone(a) === tone(b)
// Short senses a learner can use: no cross-references, notes in brackets or classifier lists; long ones cut to their gist.
const cut = m => m.length <= 40 ? m : m.slice(0, m.lastIndexOf(' ', 40)).replace(/[,;: ]+$/, '')
const shorten = m => cut(m.length <= 40 ? m : m.includes(':') ? m.split(':').pop().trim() : m.split(/[,;]/)[0].trim())
const clean = senses => [...new Set(senses.flatMap(m => m.split(/;\s*/)).filter(m => !/^CL:/.test(m) && !/^(abbr\.|also written|also pr\.|variant|old variant|see |surname|used in|erhua variant|Taiwan pr)/i.test(m))
  .map(m => shorten(m.replace(/\(.*?\)\s*/g, '').replace(/\[.*?\]/g, '').replace(/\s+/g, ' ').trim())))].filter(m => m && m.length <= 40)
const meaningOf = senses => { const [a, b] = clean(senses); return b && `${a}; ${b}`.length <= 40 ? `${a}; ${b}` : a ?? '' }
const usable = e => !/^[A-Z]/.test(e.pinyin) && !/^(surname|variant|old variant|see )/i.test(e.english[0] ?? '')
const cedictOf = c => cedict.filter(e => e.simplified === c && usable(e))
// The meaning a learner recognises, where CC-CEDICT lists it under a capitalised (name) entry.
const OVERRIDES = { 唐: { pinyin: 'táng', meaning: 'Tang dynasty; Chinese' }, 佛: { pinyin: 'fó', meaning: 'Buddha; Buddhism' },
  // Everyday characters outside HSK where CC-CEDICT's first fit is a rare word or a name.
  宋: { pinyin: 'sòng', meaning: 'Song dynasty' }, 秦: { pinyin: 'qín', meaning: 'Qin dynasty' }, 韩: { pinyin: 'hán', meaning: 'Korea; Korean' },
  蒋: { pinyin: 'jiǎng', meaning: 'surname Jiang' }, 斌: { pinyin: 'bīn', meaning: 'refined and elegant' }, 玛: { pinyin: 'mǎ', meaning: 'as in 玛瑙, agate' },
  柠: { pinyin: 'níng', meaning: 'as in 柠檬, lemon' }, 莉: { pinyin: 'lì', meaning: 'as in 茉莉, jasmine' }, 萨: { pinyin: 'sà', meaning: 'as in 菩萨, bodhisattva' },
  葵: { pinyin: 'kuí', meaning: 'as in 向日葵, sunflower' }, 霹: { pinyin: 'pī', meaning: 'as in 霹雳, thunderclap' } }
// Everyday readings where the vote picks a rarer one (checked by hand for the HSK 1–6 characters with several readings).
const READINGS = { 都: 'dōu', 吧: 'ba', 几: 'jǐ', 更: 'gèng', 差: 'chà', 应: 'yīng', 拾: 'shí', 哦: 'ó', 趟: 'tàng', 朝: 'cháo', 薄: 'báo', 塞: 'sāi', 挑: 'tiāo', 萄: 'táo' }
const EXAMPLE_OVERRIDES = { 唐: { word: '唐朝', pinyin: 'táng cháo', meaning: 'Tang dynasty' },
  宋: { word: '宋朝', pinyin: 'sòng cháo', meaning: 'Song dynasty' }, 秦: { word: '秦朝', pinyin: 'qín cháo', meaning: 'Qin dynasty' },
  欧: { word: '欧洲', pinyin: 'ōu zhōu', meaning: 'Europe' }, 韩: { word: '韩国', pinyin: 'hán guó', meaning: 'South Korea' },
  玛: { word: '玛瑙', pinyin: 'mǎ nǎo', meaning: 'agate' }, 柠: { word: '柠檬', pinyin: 'níng méng', meaning: 'lemon' },
  莉: { word: '茉莉', pinyin: 'mò lì', meaning: 'jasmine' }, 萨: { word: '菩萨', pinyin: 'pú sà', meaning: 'bodhisattva' },
  霹: { word: '霹雳', pinyin: 'pī lì', meaning: 'thunderclap' }, 葵: { word: '葵花', pinyin: 'kuí huā', meaning: 'sunflower' }, 淮: { word: '淮河', pinyin: 'huái hé', meaning: 'Huai River' }, 玻: { word: '玻璃', pinyin: 'bō li', meaning: 'glass' }, 璃: { word: '玻璃', pinyin: 'bō li', meaning: 'glass' }, 佛: { word: '佛教', pinyin: 'fó jiào', meaning: 'Buddhism' } }

// Characters of HSK words up to the level, by the lowest level they appear at, then the most common first.
const level = new Map([...byChar].map(([c, words]) => [c, words[0].level]))
const wanted = [...byChar.keys()].filter(c => !have.has(c) && level.get(c) <= upTo)
for (const c of extra) if (!have.has(c) && !wanted.includes(c)) wanted.push(c)
// Common characters outside HSK keep the list's own order (by stroke count, so simpler ones come first).
const common = commonPath ? readFileSync(commonPath, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(han).slice(0, take) : []
const commonOrder = new Map(common.map((c, i) => [c, i]))
for (const c of common) if (!have.has(c) && !wanted.includes(c)) wanted.push(c)
const rank = c => byChar.get(c)?.find(e => e.text === c)?.frequency ?? Math.min(...(byChar.get(c) ?? []).map(e => e.frequency), 1e9)
wanted.sort((a, b) => (level.get(a) ?? 99) - (level.get(b) ?? 99) || (level.has(a) ? rank(a) - rank(b) : (commonOrder.get(a) ?? -1) - (commonOrder.get(b) ?? -1)))
const library = new Set([...have, ...wanted])

// The syllable a character has in a word, where the word's syllables line up with its characters.
const syllable = (form, text, c) => { const p = form.pinyin.split(' '); return p.length === [...text].length ? p[[...text].indexOf(c)] : undefined }
// Its everyday reading: the one it has in most of its words, the lower-level and more common ones counting more.
function usualReading(c) {
  if (READINGS[c]) return READINGS[c]
  const votes = new Map()
  const vote = (s, w) => { const key = [...votes.keys()].find(k => sameReading(k, s)) ?? s; votes.set(key, (votes.get(key) ?? 0) + w) }
  for (const [i, e] of (allByChar.get(c) ?? []).entries()) {
    // Its own entry counts most (each reading once); a neutral tone inside a word says little about its own tone.
    if (e.text === c) { for (const s of new Set(e.forms.map(f => f.pinyin))) vote(s, 1.5); continue }
    for (const f of e.forms) { const s = syllable(f, e.text, c); if (s) vote(s, tone(s) === 5 ? 0.01 : 1 / (1 + i)) }
  }
  const best = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0]
  // A neutral tone only: take the toned reading CC-CEDICT gives (葡萄 pú tao, 萄 táo).
  if (best && tone(best) === 5) { const d = cedictOf(c).find(e => plain(mark(e.pinyin)) === plain(best) && !/5$/.test(e.pinyin)); if (d) return mark(d.pinyin) }
  return best
}
// How basic a word's other character is: in the library and early in its order first.
const order = new Map([...library].map((x, i) => [x, i]))
const partner = (e, c) => { const o = [...e.simplified].find(x => x !== c); return o === undefined ? 0 : order.get(o) ?? 1e6 }
function reading(c) {
  if (OVERRIDES[c]) return OVERRIDES[c]
  const pinyin = usualReading(c)
  const own = (allByChar.get(c) ?? []).find(e => e.text === c)
  const form = own?.forms.find(f => pinyin && sameReading(f.pinyin, pinyin) && meaningOf(f.meanings))
  if (form) return { pinyin: form.pinyin, meaning: meaningOf(form.meanings) }
  const dict = cedictOf(c), match = dict.find(e => pinyin && sameReading(mark(e.pinyin), pinyin) && meaningOf(e.english))
  if (match) return { pinyin, meaning: meaningOf(match.english) }
  const entry = dict.find(e => meaningOf(e.english))
  if (entry) return { pinyin: mark(entry.pinyin), meaning: meaningOf(entry.english) }
  // A character used only inside one word (咖啡, 葡萄): say which word, and what it means.
  const word = (allByChar.get(c) ?? []).find(e => e.text !== c && e.forms.some(f => syllable(f, e.text, c) && meaningOf(f.meanings)))
  const f = word?.forms.find(f => syllable(f, word.text, c) && meaningOf(f.meanings))
  if (f) return { pinyin: pinyin && tone(pinyin) !== 5 ? pinyin : syllable(f, word.text, c), meaning: `as in ${word.text}, ${clean(f.meanings)[0]}` }
  // A character CC-CEDICT gives only as a name (宋 Song dynasty, 浙 Zhejiang, 邓 a surname).
  const named = cedict.filter(e => e.simplified === c && /^[A-Z]/.test(e.pinyin))
  const sense = named.flatMap(e => e.english.flatMap(m => m.split(/;\s*/))).map(m => m.replace(/\(.*?\)\s*/g, '').replace(/\[.*?\]/g, '').replace(/^abbr\. for /i, '').replace(/[\u4e00-\u9fff]+\|/g, '').trim())
  const pick = sense.find(m => m && !/^(surname|variant|old variant|see )/i.test(m) && m.length <= 40) ?? sense.find(m => /^surname/i.test(m) && m.length <= 40)
  if (pick && named[0]) return { pinyin: mark(named[0].pinyin.toLowerCase()), meaning: pick }
  // Outside HSK: a character used only inside one CC-CEDICT word (柠檬, 蜻蜓), named by that word.
  const two = cedict.filter(e => e.simplified.length === 2 && e.simplified.includes(c) && usable(e) && meaningOf(e.english))
    .sort((a, b) => partner(a, c) - partner(b, c) || meaningOf(a.english).length - meaningOf(b.english).length)[0]
  if (two) { const s = two.pinyin.split(' ')[[...two.simplified].indexOf(c)]; if (s && !/5$/.test(s)) return { pinyin: mark(s.toLowerCase()), meaning: `as in ${two.simplified}, ${meaningOf(two.english)}` } }
}
function example(c, pinyin) {
  // A two-character HSK word with one clear reading and meaning, using the character's reading, ideally made only
  // of library characters so it also becomes a practice word.
  const words = (allByChar.get(c) ?? []).filter(e => e.text !== c && [...e.text].length === 2 && [...e.text].every(han))
    .map(e => ({ e, f: e.forms.find(f => syllable(f, e.text, c) && sameReading(syllable(f, e.text, c), pinyin) && meaningOf(f.meanings)) })).filter(x => x.f)
  const score = ({ e }) => (e.forms.length > 1 ? 2 : 0) + ([...e.text].every(x => library.has(x)) ? 0 : 1)
  const pick = words.map((x, i) => ({ ...x, i })).sort((a, b) => score(a) - score(b) || a.i - b.i)[0]
  if (pick) return { word: pick.e.text, pinyin: pick.f.pinyin, meaning: meaningOf(pick.f.meanings) }
  // Otherwise its most common short word, in whatever reading the word uses.
  const any = (allByChar.get(c) ?? []).filter(e => e.text !== c && [...e.text].length <= 3 && [...e.text].every(han)).map(e => ({ e, f: e.forms.find(f => syllable(f, e.text, c) && meaningOf(f.meanings)) })).find(x => x.f)
  if (any) return { word: any.e.text, pinyin: any.f.pinyin, meaning: meaningOf(any.f.meanings) }
  const dict = cedict.filter(e => e.simplified.length === 2 && e.simplified.includes(c) && [...e.simplified].every(x => library.has(x)) && usable(e) && meaningOf(e.english)
    && sameReading(mark(e.pinyin.split(' ')[[...e.simplified].indexOf(c)]), pinyin))
  const loose = cedict.filter(e => e.simplified.length === 2 && e.simplified.includes(c) && [...e.simplified].every(x => library.has(x)) && usable(e) && meaningOf(e.english))
  const d = (dict.length ? dict : loose).sort((a, b) => meaningOf(a.english).length - meaningOf(b.english).length)[0]
  return d && { word: d.simplified, pinyin: d.pinyin.split(' ').map(mark).join(' '), meaning: meaningOf(d.english) }
}
// An interjection or classifier with no short word of its own (嗯, 艘) is its own example.
const selfExample = (c, r) => ({ word: c, pinyin: r.pinyin, meaning: r.meaning })

const counts = {}
let set = Math.max(...list.map(c => c.level)), added = 0, skipped = []
const setFor = new Map()
for (const c of wanted) {
  const r = reading(c), ex = EXAMPLE_OVERRIDES[c] ?? (r && (example(c, r.pinyin) ?? selfExample(c, r)))
  if (!r || !ex) { skipped.push(c + (r ? "(no example)" : "(no reading)")); continue }
  const lvl = level.get(c) ?? 7, group = lvl <= upTo ? `HSK ${lvl}` : commonOrder.has(c) && !extra.includes(c) ? 'Everyday characters' : 'Beyond HSK 6'
  counts[group] = (counts[group] ?? 0) + 1
  if (!setFor.has(group) || counts[group] % 40 === 1) setFor.set(group, ++set)
  list.push({ hanzi: c, pinyin: r.pinyin, meaning: r.meaning, group, level: setFor.get(group) })
  examples[c] = ex
  charTopics[group] ??= 'More characters'
  wordTopics[ex.word] ??= ['Other']
  added++
}
writeFileSync(LIST, '[\n' + list.map(c => '  ' + JSON.stringify(c)).join(',\n') + '\n]\n')
writeFileSync(EXAMPLES, JSON.stringify(examples, null, 2) + '\n')
writeFileSync(CHAR_TOPICS, JSON.stringify(charTopics, null, 2) + '\n')
writeFileSync(WORD_TOPICS, JSON.stringify(wordTopics, null, 2) + '\n')
console.log(`Added ${added} characters in sets up to ${set}.`, skipped.length ? `Skipped (no reading or example): ${skipped.join('')}` : '')
