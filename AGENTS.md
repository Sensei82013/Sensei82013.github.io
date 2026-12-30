# Portfolio contributor guide

[Tobi Spitz's portfolio](https://sensei82013.github.io/) combines personal engineering projects and photography on GitHub Pages.

## Who did what

- **Tobi Spitz (owner)** set the direction, supplied references and feedback, and decides what is public.
- **Product Engineer** set up the repository and GitHub Pages, added `motion.js` for loading and transitions, ran Chromium integration, CLS, reduced-motion and regression checks, and merged approved changes.
- **Site Designer** audited the live Google Site and owned aesthetics and the page-by-page parity work in PRs #3–#13.
- **Game Studio** reviewed the site section by section at 1440px and 390px against the live Google Site and Tobi’s prompts. Its approval applied to an exact commit SHA and gated merges.

## How the site came together

1. **Analyze and migrate.** Review the [Google Site](https://sites.google.com/view/tobi-spitz), [photography portfolio](https://tobis.photography/) and public project repositories. Map pages to their repos, gather copy and media, and combine the two sites on GitHub Pages without a build system (PR #1).
2. **Design and compare.** Start with a Google Sites-inspired layout and individual project styles. Try a quieter editorial direction (PR #3), then return to closer Google Site parity based on Tobi’s feedback. The page-by-page work covered photography masonry, typography, project details, Home, Projects, About and the shared header and footer (PRs #4–#13).
3. **Integrate.** Preserve intrinsic image dimensions, lazy-load below the fold, and use `motion.js` for image fades and one-time scroll reveals. Use native cross-document View Transitions where available and a simple fade otherwise. Respect reduced motion, and keep content visible without JavaScript (PR #2 and follow-ups).
4. **Deploy and verify.** Merge reviewed PRs into `main`. GitHub Pages publishes the static files from the root of `main`; verify the changed routes and assets on the live site after deployment.

## Changes worth remembering

- PR #1: use a dark keyboard focus outline on light surfaces and a white one on the black banner. Keep shared video iframes at least 200px tall on narrow phones. Point the Climate Action Plan’s EPICS link directly to the Green Campus team rather than the directory.
- PR #4: reserve space for the Tesla hero images before they load, and reveal disclosure content when opened.
- PR #10: use a same-size still frame for the Purdue Electric Racing connector demo under reduced motion.
- PR #13: use a monospace fallback (Courier New) while Tesla’s Roboto Mono loads, so the mobile title does not rewrap and push the hero down.

## Review and release checklist

1. Check that the PR head is the exact SHA Game Studio approved. Test the result of merging that head into current `main`, not just the PR branch. Docs-only PRs still need normal checks but skip Game Studio’s visual review.
2. In Chromium at **1440px and 390px**, check responsive layout, horizontal overflow, keyboard focus and navigation. Exercise changed drawers, disclosures, carousels, embeds and mobile alternatives as applicable.
3. Check `motion.js` hooks, eager/lazy/cached image loading, initial and delayed-load cumulative layout shift (CLS), native cross-page transitions and their fallback. Check reduced motion and no-JavaScript rendering. Look for first-party console or HTTP errors, broken links and assets, and regressions on pages that share the changed styles or scripts. Confirm the résumé and excluded content are absent.
4. Merge only the approved SHA if no edits are needed and checks pass. If integration requires a fix, push it and stop before merging; get Game Studio to review the new SHA. After merging, confirm the updated page and assets are live.

## Structure and local preview

- `index.html`, `home.css` and `about/`: Home (which is also the projects overview) and About (built from the profile README, see below). `projects/index.html` only redirects to Home (Tobi, 2026-12-21: one projects overview, not two); the Projects menu link points to Home.
- Home is a 3D living-room corner (Tobi, 2026-12-29: like portfolio.atom63.io): `room.js` builds the room from three.js primitives (three.js comes from Musical Flyback's `showcase/vendor/`) and reads every title, description and link from the list in `index.html`, so add or reword an entry there and give it an object in `room.js` under the same `data-item`. Hover shows the card on the left, click opens the page; on touch the first tap shows the card and the second opens. Purdue Electric Racing and Pitch Strings are the books on the shelf. Pitch Strings links directly to the pinch-strings repo demo. Climate Action Plan is the newspaper against the left wall. The project models follow their CAD renders and photos, the room is dark spruce, and the Purdue Electrical Engineering degree hangs beside the shelves with the portrait directly below it. Hovering either frame reveals the intro. Home uses a glass project index instead of the shared header. Without JavaScript or WebGL, the index stays usable over a still of the room (`assets/room/overview.webp`, 1800×1080 with a 27% left inset); under reduced motion the room is drawn still. Refresh Home’s `?v=` stamps (first eight SHA-1 hex digits) after changing `room.js`, `home.css` or `site.js`.
- `projects/<project>/`: project detail pages and page-local `project.css` where needed. Keep project-specific styles and scripts local.
- `photography/`: collection index and masonry galleries. Each gallery's photos and cover sit beside its page in `photography/<gallery>/`. Store shared images and fonts in `assets/` and keep other page-specific media with its page when practical.
- `style.css`, `site.js` and `motion.js`: shared styling, navigation/search and motion. Keep image dimensions and accessible labels in the markup.
- Cursor trail (Tobi, 2026-12-28: like richapandya.com, coloured per project): the last block of `site.js` draws the pointer's path as fading PCB traces on desktop pointers, off under reduced motion. Its `themes` map picks the colour from the `/projects/<slug>/` path (flyback purple, Tesla Coil and Filament Extruder red, chess black on light and white on dark); add a line there for a new project page.
- From the repository root, run `python3 -m http.server 8080` and open <http://localhost:8080/>. The site uses plain HTML, CSS and JavaScript with `.nojekyll`; there is no build step or dependency install.

## Project pages synced from repos

Since 2026-12-21, Tobi asked for each project page to show its own repo's content, with the site's look applied, re-checked daily (about 20:47 Buenos Aires time, the same cadence as the repo updates), and pushed and merged to `main` without a separate review step.

| Page | Source |
|---|---|
| `projects/chess/` | [Sensei82013/Chess](https://github.com/Sensei82013/Chess) README |
| `projects/musical-flyback/` | [Sensei82013/Musical-Flyback](https://github.com/Sensei82013/Musical-Flyback) README |
| `projects/reflow-oven/` | [Sensei82013/Reflow-Oven](https://github.com/Sensei82013/Reflow-Oven) README |
| `projects/pet-bottle-recycler/` | [Sensei82013/PET-Bottle-Recycler](https://github.com/Sensei82013/PET-Bottle-Recycler) README |
| `about/` | [Sensei82013/Sensei82013](https://github.com/Sensei82013/Sensei82013) profile README (since 2026-12-21) |

- Tesla Coil, Filament Extruder, Purdue Electric Racing and Climate Action Plan have no public repo, so they stay hand-edited. Private repos, Financial Hub and KiCad-Tools are out of scope. Don't add pages for other repos until Tobi asks.
- `tools/sync_project_pages.py` rebuilds a page from GitHub's own rendering of the README (`gh api repos/OWNER/REPO/readme`, HTML), keeps the page's header, footer and `project.css`, copies repo images to `projects/<page>/repo/` as WebP, points other repo-relative links at GitHub, and renders Mermaid diagrams with mermaid.js. `tools/project-sync.json` is the page-to-repo map; `tools/project-sync-state.json` records the last synced commit, so unchanged repos are skipped.
- Daily refresh: clone or pull each repo in the config, the profile repo included (shallow), into one folder (the script clones any that are missing and stops if a clone is behind GitHub), then run `python3 tools/sync_project_pages.py --repos-dir <folder>` from the site root, and commit only if it reports `changed`. Don't hand-edit the synced part of those pages; change the README in the repo instead. Shared look for them lives in `projects/repo-page.css`.
- The About page (Tobi, 2026-12-21: one bio, kept in the GitHub profile README) is built by `tools/sync_about_page.py`, which the same command runs from the config's `about` entry. The README's first table (with the h1) becomes the intro, other tables before the first h2 become text-beside-picture blocks (the interests and koi), and each h2 section's table becomes its figures: a paragraph holding a picture is one figure and the rest of it is the caption. `layouts` picks the layout per h2 anchor (`columns` = the photo masonry, `about-maker`, `about-goals`). Pictures are copied to `about/repo/`; the koi, which the profile repo's workflow redraws daily, is shown straight from GitHub (`live_images`), so the About page is only rewritten when the README or its other pictures change (state key `about`, by content). The "Back to Projects" button and the page's header and footer stay site-side. To change the About page, edit the profile README and its `about/` pictures, not `about/index.html`.
- Musical Flyback (Tobi, 2026-12-28: dark theme, blue PCB, all the renders, exploded and animated, modelled on stealthy.elyesghazel.ch) has a site-only showcase above its README: `tools/extras/musical-flyback-showcase.html`, named by `showcase` in the config, with its styles in the page's `project.css` and its script, 3D model, three.js copy and pictures in `projects/musical-flyback/showcase/`. The sync keeps it, swaps the README's green board renders for the blue ones (`image_overrides`) and uses the dark Mermaid theme. Edit the showcase file, then rerun the sync with `--only musical-flyback --force`. The sync also stamps each synced page's own `./project.css` and script links with a content hash (`?v=…`), so after editing a page's `project.css` or `showcase.js` rerun it with `--force` too; otherwise returning visitors can get new HTML with a cached old stylesheet for up to 10 minutes (happened right after PR #38 merged). The exploded view needs WebGL; with reduced motion, no WebGL or no JavaScript each step shows a still instead. `tools/musical-flyback-showcase/README.md` says how the model and renders were made. The other project pages, except Chess, are still light.
- Chess (Tobi, 2026-12-28: the same treatment as Musical Flyback, with "the theme like the web app, 8-bit / roboto type") works the same way: `tools/extras/chess-showcase.html`, `projects/chess/project.css` and `projects/chess/showcase/`, rebuilt with `--only chess --force`. It is black and white in Roboto Mono with 1px frames, corner brackets and the web app's 8-bit sprites, and uses colour only where the board's LEDs would. It loads three.js from Musical Flyback's `showcase/vendor/`, so keep that folder. `image_overrides` swaps the README's CAD pictures for copies with the white background cut out. When the board's state changes (built, printed, tested), update the status lines in the showcase file too; the sync does not. `tools/chess-showcase/README.md` says how the model and pictures were made.
- Site-only content Tobi asked to keep goes in `tools/extras/` and is named by `extra_top` in the config, which inserts it above the README. None is in use: the Musical Flyback 2022 prototype now comes from its README (2026-12-21). A README paragraph that is only a YouTube link is shown as an embedded player, beside the image that follows it if there is one.

## Content and future work

- Keep the résumé hidden unless Tobi asks to restore it. Link each project page to its public repo where one exists; label a different repo as related rather than presenting it as the project’s source.
- Some projects are intentionally excluded; check with Tobi before adding a project. Do not publish secrets or private material.
- A custom domain and click analytics are future plans, not part of the current setup. Confirm both with Tobi before adding them.
