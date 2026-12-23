import words from './word-audio.json'
import type { WordExample } from './examples'

import recorded from './recorded-characters.json'
// Characters with a human recording (web/public/audio/v2/manifest.json). Others use the next audio source in Settings.
export const RECORDED = new Set<string>(recorded)
export const audioPath = (hanzi: string) => RECORDED.has(hanzi) ? `/audio/v2/${hanzi.codePointAt(0)!.toString(16)}.mp3` : undefined
const recordings: Record<string, {pinyin: string; file: string}> = words
export function exampleAudioPath(example: WordExample | undefined) {
  if (!example) return undefined
  const recording = recordings[example.word]
  return recording?.pinyin === example.pinyin ? `/audio/v2/${recording.file}` : undefined
}
