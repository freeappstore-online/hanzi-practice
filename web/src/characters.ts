import list from './data/characters.json'
export type Character = { hanzi: string; pinyin: string; meaning: string; group: string; level: number }
const NAMED = [
  {id: 1, name: 'Foundations'}, {id: 2, name: 'Daily essentials'},
  {id: 3, name: 'Around you'}, {id: 4, name: 'Explore further'},
  {id: 5, name: 'Express yourself'},
  {id: 6, name: 'People and living things'}, {id: 7, name: 'Out and about'},
  {id: 8, name: 'Actions and feelings'}, {id: 9, name: 'Time, study and work'},
  {id: 10, name: 'Ideas and connections'},
  {id: 11, name: 'Everyday words'}, {id: 12, name: 'More of the world'},
]
// The collection is data: web/src/data/characters.json, one line per character in study-set order.
// To add characters see docs/adding-characters.md (scripts/add-characters.mjs fills them in from CC-CEDICT).
export const CHARACTERS: Character[] = list
// Sets after the named ones take their group's name, with a part number when a group spans several sets.
const later = [...new Set(CHARACTERS.map(c => c.level))].filter(id => !NAMED.some(l => l.id === id)).sort((a, b) => a - b)
const groupOf = (id: number) => CHARACTERS.find(c => c.level === id)!.group
export const LEVELS = [...NAMED, ...later.map(id => {
  const same = later.filter(other => groupOf(other) === groupOf(id))
  return {id, name: same.length > 1 ? `${groupOf(id)}, part ${same.indexOf(id) + 1}` : groupOf(id)}
})]
export const GROUPS = [...new Set(CHARACTERS.map(c => c.group))]
export const charactersForLevel = (level: number) => CHARACTERS.filter(c => c.level === level)
