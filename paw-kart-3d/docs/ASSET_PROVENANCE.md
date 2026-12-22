# Asset provenance — 2026-11-03

## Kenney karts

- Creator: Kenney. Official asset page: https://kenney.nl/assets/car-kit
- Official page lists Creative Commons CC0; support confirms commercial reuse: https://kenney.nl/support
- Download source: https://github.com/Jolomolokolo/Trackenomics/tree/main/models/cars
- Original file hashes are verified and recorded below. This mirror is identified by exact blobs; no exact upstream pack version is claimed.
- Original external Textures/colormap.png (blob 5c4b1857dafd7abd1ca9836285f1bd589f75ccb0) is embedded into each GLB for self-contained loading. Geometry, UVs and native hierarchy preserved.
- Each file contains a kart, a native character, and four separate wheel nodes.

| Variant | Original Git blob |
|---|---|
| ooli | ff4483d6301501ffdfee3e04d8ee30ed02b8aedb |
| oobi | a6dc521c946ebf82d15a4766583e6f560028e6f4 |
| oodi | 49899240936edc11188cb3f48750056168fa69b8 |
| oozi | db95bdba99c5971088996b4f30c7596973e1bc1d |
| oopi | f85f11d55487f5ca654aa1562364422590310bfd |

## Three.js loader utilities

- Official source at r180: https://github.com/mrdoob/three.js/tree/r180/examples/jsm
- GLTFLoader.js: examples/jsm/loaders/GLTFLoader.js
- BufferGeometryUtils.js: examples/jsm/utils/BufferGeometryUtils.js
- MIT license copied from https://github.com/mrdoob/three.js/blob/r180/LICENSE
- Local import adaptation: bare `three` imports changed to `../three.module.js`.

## Scope

The Kenney CC0 license covers these downloaded assets, not the names or likenesses of Mario, Doraemon, or Line Puppy. This notice does not clear the entire fan game for commercial release.


## 2.12 music and sound effects

The nine tracks are original game arrangements. The written melody, chord chart, instrumentation, timing and performance controls are in `tools/render-score.py`. The instrumental masters were rendered with FluidSynth and S. Christian Collins’ GeneralUser GS 2.0.3. The bank's License 2.0 permits commercial and private musical recordings. The published game carries the mixed MP3s. [GeneralUser GS and license](https://www.schristiancollins.com/generaluser.php)

The reference bank SHA-256 is `9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe`. Run `python tools/render-score.py path/to/GeneralUser-GS.sf2` in the game directory to reproduce the arrangements. This needs NumPy, libfluidsynth 3 and ffmpeg. The pit kit is original synthesis made from damped resonances, filtered pressure noise and tuned metal sounds. It can be regenerated with NumPy, SciPy and ffmpeg using `python tools/render-foley.py`.

## 2.14 expedition courses and music

The 15 new preview images show the in-game 3D scenery generated in `dist/expeditions.js` on the routes defined in `dist/catalog.js`. The new orbit, mine and reef arrangements in `tools/render-score.py` use the same GeneralUser GS bank and rendering process described above.

## 2.15 spring courses and arrangements

All 63 takeoff positions use original procedural decks, coils and segmented hoops from `dist/art.js`. The menu and eleven theme recordings were re-rendered with the same GeneralUser GS bank. The additional scores, chord changes and instrumentation are in `tools/render-score.py`. The coil, tuned metal ring, two suspension contacts and boost exhaust are synthesized in `tools/render-foley.py`. The runtime transposes the ring sound to match the selected track.

## 2.27 scenery and driver detail

The skies, mountains, road surfaces, rails, plants, rocks, spectators, sea animals, airborne particles and the plush pile are all generated at run time by code in this repository: `dist/vista.js`, `dist/landscape.js`, `dist/roadside.js`, `dist/verdure.js`, `dist/crowd.js`, `dist/sealife.js`, `dist/air.js` and `dist/plush.js`. No external models, textures or photographs were added. The 48 course pictures and six pilot portraits were redrawn from the game with `tools/course-renders.mjs` and `tools/kart-renders.mjs --pilots`.

## 2.28 packed model copies

`dist/assets/packed/dog-rules18.mesh.gz` and `dist/assets/packed/kart-*.glb.gz` are smaller copies of the character and kart models already listed above, written by `tools/pack-models.mjs`. The originals and their licence notes are unchanged. Vertex positions and faces are bit-identical, unit normals are within 0.07 degrees, and the kart files unpack to the original bytes (`tests/packed.test.js`). `dist/assets/icon-180.png` is the paw mark that `dist/index.html` draws in the header, on the brand orange.
