# stovsky.com

Personal site of Tyler Stovsky. Plain HTML, CSS and JavaScript with no build step.

- GitHub Pages publishes the top of the `code` branch as-is (`.nojekyll` turns off Jekyll; `CNAME` holds the custom domain, so keep it).
- `index.html` is the page, `crossword.js` runs the hero puzzle, `site.js` highlights the current section in the nav, `menu.js` opens the menu on phones, `404.html` handles missing pages.
- Pages link the stylesheet as `/styles.css?v=N`. When `styles.css` changes, bump `N` in every page so browsers don't keep an old copy.
- The look is flat bands of color (`.on-green`, `.on-pale`, `.on-sage` in `styles.css`), each setting its own text and button colors. Headings use Young Serif and everything else uses Figtree, both served from `fonts/`.
- `connect4/` is the article about the Connect 4 proof in Lean. `data.js` (theorems and opening book) and `strategy-6x4.txt` (every answer the bot gives on 6 by 4) are copied from the connect4-lean project, where `lake exe strategy` writes the second one. `unbeatable-connect4.pdf` is the paper, built there by `node paper/build.mjs`.
- `games/` lists the games. `games/more-or-less/` is a higher-or-lower guessing game; its facts live in `data.js`, a snapshot built from Wikidata, the World Bank and Wikipedia view counts. Like Shikaku it has an offline `sw.js`.
- `games/shikaku/` is the daily Shikaku puzzle. Its `sw.js` saves the game for offline play: pages load from the network when it answers within 2.5 seconds, and from the saved copy otherwise. Bump `VERSION` when the list of saved files changes.
- Visits are counted by [GoatCounter](https://tstov.goatcounter.com), which uses no cookies. Every page loads its script just before `</body>`. Links with `data-goatcounter-click` count clicks, and the two games call `countPlay()` on the first move. It ignores localhost.

Preview locally:

```sh
python3 -m http.server 4321
```

The previous Gatsby version of the site is in this branch's history.
