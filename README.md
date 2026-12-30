# Rift binder v2: read this first

A personal Riftbound card scanner, collection, market and deck app, used mostly on an iPhone. Plain HTML, CSS and JavaScript. No framework and no build step.

## Files
| File | What it does |
|---|---|
| `index.html` | Page layout and all styling |
| `app.js` | Binder, sorting, Market, Decks, Vault, saving, card photos, CSV |
| `scan.js` | Card recognition: reads the card text on the device and matches it to the card list |
| `cards.sample.json`, `sets.sample.json`, `prices.sample.json` | Short samples that show the data format |

The real app loads `cards.json`, `sets.json` and `prices.json`, plus text recognition files (`ocr*.js`, `eng.txt`). They are left out here because of their size. Keep loading them by those names, and never load the `.sample` files.

## Data format
- Card: `id`, `n` name, `t` type, `r` rarity, `d` domains, `c` cost, `m` might, `k` tags, `v` version (such as Alt art), `w` words used for matching.
- Price: `[normal, foil, TCGplayer product id]` in USD. `fx.aud` converts to AUD. `day` and `week` hold older prices for comparison.

## Rules for changes
1. Return each changed file in full, under the same file name, with nothing shortened or replaced by "rest of the code here".
2. Keep it as separate plain files. No React, Tailwind, build tools or outside libraries.
3. The page can't load anything from other websites: no outside scripts, fonts, images or API calls.
4. Keep scanning on the device. Do not add AI scanning.
5. Keep every `id` and `data-` attribute that `app.js` or `scan.js` uses, or update both sides together.
6. Keep the `window.claude` code. It saves the collection when the app runs inside Claude, and the app uses the browser's own storage without it.
7. Keep the format of saved cards, decks, players and settings, so existing collections still open.
8. It must work at 390px wide with no sideways scrolling.

Unofficial, and not affiliated with or endorsed by Riot Games or TCGplayer.
