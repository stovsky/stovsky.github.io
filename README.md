# stovsky.com

Personal site of Tyler Stovsky. Plain HTML, CSS and JavaScript with no build step.

- `site/` is what gets published. `index.html` is the page, `crossword.js` runs the hero puzzle, `site.js` highlights the current section in the nav.
- Pushing to `code` deploys to GitHub Pages through `.github/workflows/pages.yml`.

Preview locally:

```sh
python3 -m http.server 4321 --directory site
```

The previous Gatsby version of the site is in this branch's history.
