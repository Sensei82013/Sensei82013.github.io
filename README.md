# Sensei82013.github.io

Tobi Spitz's engineering portfolio and photography archive. GitHub Pages serves
the static files directly from the root of `main`; no build or dependencies are
required.

To preview locally, run `python3 -m http.server 8080` in the repository and open
<http://localhost:8080/>.

- `projects/`: individual project pages, linked from the home page and the Projects menu. `projects/index.html` only redirects to the home page.
- `photography/`: collection index and photo galleries, with images hosted locally.
- `about/`: bio and contact links.
- `style.css` and `assets/`: shared styles, fonts, and optimized images.
- `home.css`: the homepage's Google Sites-inspired layout.
- `projects/*/project.css`: styling for individual project pages.
- `tools/sync_project_pages.py`: rebuilds the Chess, Musical Flyback, Reflow Oven and PET Bottle Recycler pages from their repos' READMEs (see AGENTS.md).

The résumé is intentionally not linked in the current site. Restore the prior
navigation link from this repository's history if it is ready to share again.
