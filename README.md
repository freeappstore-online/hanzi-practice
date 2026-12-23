# Hanzi Practice

A free Chinese character stroke practice app: https://hanzi.freeappstore.online

- 480 simplified Chinese characters in twelve study sets, including Everyday words (11) and More of the world (12). These sets are not official HSK levels.
- 366 two-character words with two visible writing tiles, whole-word completion ticks, and automatic progression.
- One Practice library combines characters and words. Filter and group by content, HSK 3.0 (2026), topic, word type, tone pattern, audio, stroke count, study set, or progress. See [practice and tag sources](docs/words.md).
- Combine labels (OR within a dimension, AND across dimensions), save reusable filter selections, and play a selection or group. Active queues snapshot their membership and visit each item once.
- Review shows the number ready to repeat within the current selection; it selects only scheduled reviews. Ready to review and Needs work are progress filters. Whole words and individual characters share review scheduling; due selections start in recall mode.
- Animated stroke order, guided tracing, and recall practice using Hanzi Writer.
- Automatic advancement starts the next exercise 250 ms after completion, using preloaded character data, and stops at the end of the selected queue. The autoplay icon toggles this behavior.
- Character, pinyin, English meaning, and SVG tone curves share the same size. Tap the tone curve for a four-tone guide.
- The top bar holds Lookup, Practice and Progress; Packs and About open from Settings. Practice is the home screen.
- Practice cards say the character once when they appear (or once the meaning is shown; Settings > Practice also picks which questions follow drawing and in what order), and fit the window without scrolling, also when installed as a full-screen app. Settings > Appearance sets the answer text size and shows 2, 3 or 4 answers.
- Settings > Practice can stop showing a character once it has been right 1 to 10 times; Progress marks retired characters and brings them back.
- Progress shows per-character stats like the Language app: overall, mastered, learning and struggling, what to focus on, and every character sortable by weakest, strongest, most or least seen, or new.
- No screen scrolls the page: the top bar stays put and long content scrolls in the area below it.
- A wrong answer stays on the card in red until the right one is tapped, and only a clean card shows a green tick.
- Practice shuffles among due cards, the characters being learned and the next few new ones, and remembers the last cards shown across visits, so the order changes and cards don't repeat too soon. A missed question brings a card back sooner.
- One adaptive practice mode: writing, meaning and pronunciation are scored separately for each character. A meaning or pronunciation question you get right 3 times in a row stops being asked and comes back about 1 card in 6 to check. Writing is always asked and gets harder. Once writing is strong and the meaning is known, about half the cards show the English meaning instead of the sound, and you write the character from it.
- No screen scrolls the page or scrolls sideways. On Progress the character list is the only scroll area, and each screen opens scrolled to the top.
- Settings > Practice > Stroke checking: Strict, Normal (default, more forgiving than before) or Relaxed. It applies to Practice cards and Packs.
- Practice moves on by itself: new characters come in HSK order, at most 5 being learned at a time, and the next arrives as earlier ones are known (right as often as Settings > Practice says, or twice). Progress shows the level you are on. Packs still let you pick a level by hand.
- Updates follow the FreeAppStore practice: the Settings gear shows a dot when one is ready, and Settings > App updates activates it, never in the middle of a card.
- Tap the character, pinyin, or example word for Mandarin pronunciation. The gear at the top right opens Settings, where you can reorder or disable human recordings, Kokoro model clips, and browser Mandarin TTS. See [audio sources](docs/audio.md).
- Compact icon controls, with modes beside the pad and a visible autoplay state. Skipping during practice starts the next exercise.
- The library remembers filters, search, grouping, and sorting, and shows completed practice counts with a green check. Groups expand and load more items independently.
- Finger, stylus, and mouse input; checks shape, direction, and order.
- Hints, retries, and practice history saved silently on the device. No login needed.
- Resume the current queue, position, mode, and autoplay setting from local browser storage. Legacy character history, review data, word counts, audio preferences, saved place, and old links remain compatible.
- Character data, human recordings and Kokoro clips are precached for offline use after the first online load. Browser voices depend on the device and may need internet.
- Responsive SDK Shell, light/dark themes, and character search by glyph, pinyin, or meaning.

This is a curated study collection, not a full dictionary or calligraphy evaluator. Characters use one selected reading; connected speech and other readings may differ. Progress remains in the browser and does not sync through the optional platform account. The newest 2,000 completed character attempts are retained; per-character right/wrong counts are kept separately and seeded once from that history. Character completion and recall totals are stored separately, so trimming recent history does not remove practice ticks.

## Development

```sh
pnpm install
pnpm dev
pnpm test
pnpm test:e2e
fas check
```

Tests use Playwright Chromium (`pnpm exec playwright install chromium` if needed). `pnpm test` builds/typechecks and checks progress handling, data coverage, SDK styling, tone labels, and audio coverage/checksums. Browser tests draw actual median paths through mouse/touch input and check mistakes, hints, multi-stroke characters, persistence, storage errors, resize, navigation, and offline reload.

The [architecture and review notes](docs/architecture.md) describe shared state and migration boundaries.

The character list is `web/src/data/characters.json`; see [adding characters](docs/adding-characters.md). Run `pnpm prepare:data` after changing it to copy the selected files from the pinned `hanzi-writer-data` dependency. Commit these assets so deployment does not need a third-party data server.

## Deployment

Provisioned through `fas publish`. Commit and push directly to `main`; GitHub Actions builds and deploys to FreeAppStore R2 hosting. No branches or pull requests.

## Attribution and licensing

App code: MIT (see LICENSE). Hanzi Writer: MIT, https://github.com/chanind/hanzi-writer.

The unmodified character data is from Hanzi Writer Data 2.0.1 (https://github.com/chanind/hanzi-writer-data), derived from Make Me a Hanzi (https://github.com/skishore/makemeahanzi) and Arphic fonts. It is licensed separately under the Arphic Public License, reproduced in `web/public/licenses/ARPHICPL.txt`. The app's MIT license does not relicense this data.

Human recordings use the source Creative Commons licenses in `web/public/licenses/PRONUNCIATION.txt`. Optional model clips use [Kokoro-82M-v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh), voice zf_001, Apache-2.0. Model weights are not shipped to users.

The old hanzi-practice address remains available. To move device-local history, export practice from About at the old address and import it in About at the new address.
