# stovsky.com

Personal site of Tyler Stovsky. Plain HTML, CSS and JavaScript with no build step.

- GitHub Pages publishes the top of the `code` branch as-is (`.nojekyll` turns off Jekyll; `CNAME` holds the custom domain, so keep it).
- `index.html` is the page, `crossword.js` runs the hero puzzle, `site.js` highlights the current section in the nav, `404.html` handles missing pages.
- Pages link the stylesheet as `/styles.css?v=N`. When `styles.css` changes, bump `N` in every page so browsers don't keep an old copy.
- `games/` lists the games. `games/more-or-less/` is a higher-or-lower guessing game; its facts live in `data.js`, a snapshot built from Wikidata, the World Bank and Wikipedia view counts. Like Shikaku it has an offline `sw.js`: **bump its `VERSION` whenever a game file changes.**
- `games/shikaku/` is the daily Shikaku puzzle. Its `sw.js` saves the game for offline play and serves it from that copy first, so **bump `VERSION` in `games/shikaku/sw.js` whenever any game file changes**, or returning players keep the old version.

Preview locally:

```sh
python3 -m http.server 4321
```

The previous Gatsby version of the site is in this branch's history.
