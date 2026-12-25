# Adding characters and words

The character list is data: `web/src/data/characters.json`, one line per character, in study-set order.
Everything else the app needs for a character is built from that list and committed, so the app works offline.

## Steps

1. Add the characters, with pinyin and meaning taken from CC-CEDICT (check what it picks):

   ```sh
   node scripts/add-characters.mjs /path/to/cedict.json --set 12 --group "More of the world" 猫 狗
   ```

   `--set` is a set id from `LEVELS` in `web/src/characters.ts`. Sets after the first 12 are named from
   their group ("HSK 3, part 2"), so a new set id needs no code change.
   `cedict.json` is the cedict-json package's data file (CC BY-SA 4.0).

   To add whole HSK levels at once (this is how the library grew from 480 to 1,924 characters: every
   character used in HSK 3.0 levels 1–6, plus 唐), use the pinned HSK vocabulary from `docs/words.md`:

   ```sh
   node scripts/add-hsk-characters.mjs /tmp/hanzi-hsk-complete.json /path/to/cedict.json --up-to 6 --extra 唐
   ```

   The library also holds every one of the 3,500 level-one (everyday) characters of the Table of General
   Standard Chinese Characters (通用规范汉字表, 2013). The list comes from the npm package togscc 1.3.1
   (MIT, sha256 of the tarball 8507c668c0e3f643c3a03a8b85bb79313a3a49e428de80e933a41f7d7555f8db); its
   `data/characters.txt` has one character per line in the table's order, and the first 3,500 lines are level one:

   ```sh
   node scripts/add-hsk-characters.mjs /tmp/hanzi-hsk-complete.json /path/to/cedict.json --up-to 6 --extra 唐 \
     --common /path/to/togscc/package/data/characters.txt --take 3500
   ```

   Characters on that list but outside HSK 1–6 go into "Everyday characters" sets in the table's own order
   (by stroke count, so simpler ones come first). Names and characters used only inside one word take
   their meaning from CC-CEDICT ("as in 柠檬, lemon"); the hand-checked ones are in `OVERRIDES`.

   It orders new characters by the lowest HSK level they appear at, then by how common they are, puts
   40 in each new set, takes the reading a character has in most of its words, and gives each one an
   example word (a two-character HSK word, which also becomes a practice word). `READINGS` and the
   overrides at the top of the script fix the few readings the vote gets wrong.

2. Build the data the app reads for every character:
   - `pnpm prepare:data` copies stroke data from the pinned hanzi-writer-data.
   - `pnpm exec tsx scripts/prepare-character-tags.ts <complete.json>` adds HSK level (the lowest
     level at which the character appears, on its own or in a word), word type and topic
     (topics come from `scripts/character-topics.json`; add the new characters there).
   - `texts.json` is `{chars, words}`, the list's characters and the practice words:
     `pnpm exec tsx -e 'import {CHARACTERS} from "./web/src/characters.ts"; import {WORDS} from "./web/src/words.ts"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/texts.json",JSON.stringify({chars:CHARACTERS.map(c=>c.hanzi),words:WORDS.map(w=>w.word)}))'`
   - `node scripts/build-parts.mjs <cjk-decomp.txt.js> <radicalListWithMeaning.js> <texts.json> <cedict.json>` rebuilds the radicals/parts list.
   - `node scripts/build-dictionary.mjs <cedict.json> <texts.json>` rebuilds the bundled dictionary.
   - `python3 scripts/prepare-word-tags.py <complete.json>` tags the example words.
   - Add an example to `web/src/examples.json` (add-hsk-characters does this). A human recording is
     optional: a character without one uses the next audio source in Settings (Kokoro, then the
     phone's voice). `docs/audio.md` describes how to import recordings.

3. Run `pnpm test`. `scripts/data-integrity.test.mjs` names every character that is still missing
   stroke data, tags, parts, an example or a dictionary entry.

## Two-character words

Words live in the catalog (see `docs/words.md`). A word can use only characters that are in the list.
In Practice a word comes up once you know both of its characters, right after the later one in the
study order, and you draw it one character at a time on two boards stacked one above the other.
Words added from the dictionary with "Add to practice" come first. Settings > Practice >
"Two-character words" turns the regular words off; added words still come up.
