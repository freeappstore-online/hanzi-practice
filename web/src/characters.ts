import list from './data/characters.json'
export type Character = { hanzi: string; pinyin: string; meaning: string; group: string; level: number }
export const LEVELS = [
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
export const GROUPS = [...new Set(CHARACTERS.map(c => c.group))]
export const charactersForLevel = (level: number) => CHARACTERS.filter(c => c.level === level)
