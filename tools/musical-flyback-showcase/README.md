# Musical Flyback showcase assets

How `projects/musical-flyback/showcase/tower.glb` and the blue board renders were made (2026-12-28). Nothing here runs on the site; rerun it only when the board or tower CAD changes.

Needs KiCad 9 with `kicad-packages3d`, Python with `cadquery-ocp numpy pillow trimesh scipy networkx`, and Node for `@gltf-transform/cli`. The scripts expect the Musical-Flyback repo at `~/repos/Musical-Flyback` and a scratch folder `~/repos/mf-build` holding a copy of `Musical Flyback RevB.2/` as `board/` (never edit the repo's own board).

1. In the copy, add `(color "#02259CE6")` to both solder mask layers of the stackup and `(color "White")` to both silkscreen layers; save as `blue.kicad_pcb`.
2. Renders: `kicad-cli pcb render --quality high --background transparent -w 1600 -h 1600 --perspective --side top --zoom 0.9 -o out/blue-top.png blue.kicad_pcb` (also `--side bottom`, `--rotate "'-50,0,35'"`, `--rotate "'-72,0,-20'"`), saved as `showcase/img/pcb-*.webp`.
3. Board STEP: `kicad-cli pcb export step --subst-models --include-tracks --include-pads --include-zones --include-silkscreen --include-soldermask --user-origin 150x100mm -o out/board.step blue.kicad_pcb`.
4. `python build.py` reads that STEP and `mechanical/tower/step/assembly-tower.step`, names each part group and material, and writes `out/tower-raw.glb`. kicad-cli's STEP carries no colours, so `libcol.py` takes them face by face from each part's library model. The assembly STEP loses a few placements (fan, spiders, ballast caps, arc rods, board height), which `build.py` puts back from `tower_cad.py`.
5. `npx @gltf-transform/cli weld out/tower-raw.glb out/t1.glb && npx @gltf-transform/cli meshopt out/t1.glb tower.glb --level high`.
6. The step stills (`showcase/img/step-N.webp`) are screenshots of the page opened with `?still` at 1200 × 900.

`showcase/vendor/` is three.js 0.170.0 (MIT), with its imports pointed at the local files.
