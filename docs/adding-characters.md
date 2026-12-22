# Adding characters and words

The character list is data: `web/src/data/characters.json`, one line per character, in study-set order.
Everything else the app needs for a character is built from that list and committed, so the app works offline.

## Steps

1. Add the characters, with pinyin and meaning taken from CC-CEDICT (check what it picks):

   ```sh
   node scripts/add-characters.mjs /path/to/cedict.json --set 12 --group "More of the world" 猫 狗
   ```

   `--set` is a set id from `LEVELS` in `web/src/characters.ts`; add a new set there first if you need one.
   `cedict.json` is the cedict-json package's data file (CC BY-SA 4.0).

2. Build the data the app reads for every character:
   - `pnpm prepare:data` copies stroke data from the pinned hanzi-writer-data.
   - `pnpm exec tsx scripts/prepare-character-tags.ts` adds HSK level, word type and topic
     (topics come from `scripts/character-topics.json`; add the new characters there).
   - `node scripts/build-parts.mjs` rebuilds the radicals/parts list.
   - `node scripts/build-dictionary.mjs <cedict.json> <texts.json>` rebuilds the bundled dictionary.
   - Add an example to `web/src/examples.json` and a recording, as `docs/audio.md` describes.

3. Run `pnpm test`. `scripts/data-integrity.test.mjs` names every character that is still missing
   stroke data, tags, parts, an example or a dictionary entry.

## Two-character words

Words live in the catalog (see `docs/words.md`). A word can use only characters that are in the list.
In Practice a word comes up once you know both of its characters, right after the later one in the
study order, and you draw it one character at a time on two boards stacked one above the other.
Words added from the dictionary with "Add to practice" come first. Settings > Practice >
"Two-character words" turns the regular words off; added words still come up.
