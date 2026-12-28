# Chess showcase assets

How `projects/chess/showcase/chess.glb`, the board textures and the pictures were made (2026-12-28, from Chess commit `6fb6b49`). Nothing here runs on the site; rerun it only when the boards, base or pawn change.

Needs KiCad 9 with `kicad-packages3d`, Python with `cadquery-ocp numpy pillow trimesh scipy networkx rtree shapely mapbox_earcut cairosvg pypdfium2 playwright`, and Node for `@gltf-transform/cli`. The scripts expect the Chess repo at `~/repos/chess-src` and run from a scratch folder with `svg/` and `out/` in it.

1. Layer plots, for each tile and each of `F.Silkscreen F.Cu F.Mask B.Silkscreen B.Cu B.Mask Edge.Cuts`: `kicad-cli pcb export svg --mode-single --page-size-mode 2 --exclude-drawing-sheet --black-and-white --drill-shape-opt 2 -l $layer -o svg/$tile-$layer.svg "Tile $tile.kicad_pcb"`.
2. `python tex.py` packs them into `out/tXX-top.webp` and `out/tXX-bot.webp`: red is silkscreen, green copper, blue solder mask openings. Both sides are drawn as seen from the top. `showcase.js` colours them, so one picture gives the whole board and each layer.
3. Pawn drive board: `kicad-cli pcb export step --subst-models --no-dnp --user-origin 0x0mm -o out/drive.step "Piece Drive.kicad_pcb"` (the pawn's own STEP loses its placements).
4. `python build.py` reads the base, link PCB, link guide, tile and pawn STEP files and writes `out/chess-raw.glb`. The controller tile keeps its full part models; the other three tiles' parts are plain boxes. The O-rings are stand-ins drawn from the sizes in the base's README.
5. `npx @gltf-transform/cli@4 weld out/chess-raw.glb out/c1.glb && npx @gltf-transform/cli@4 meshopt out/c1.glb out/chess.glb --level high`. Copy `chess.glb` and the eight textures to `showcase/`.
6. `python images.py` copies the repo's renders and the first schematic sheets to `showcase/img/`; `python app_shots.py` takes the web app pictures from `webapp/dist/chessboard.html`.
7. The step stills (`showcase/img/step-N.webp`) are screenshots of the page opened with `?still` at 1200 × 900.

The exploded view's order and timing are the `STATES` list in `showcase.js`. The controller tile's layers and parts ride on `tA1`, so moving or turning the tile takes them with it. KiCad's ESP32 and reader chip models have solids that share faces, which flicker; `LIFT` in `showcase.js` moves one of each pair out by up to 0.1 mm.

The page shares the three.js copy in `projects/musical-flyback/showcase/vendor/`. The 8-bit pieces, icons and colours come from the Chess repo's `webapp/src/js/pixel.js` and `webapp/src/app.css`.
