# The Mending Shelf

Entry for Tripothon S1.5 (Puzzle & Strategy).

Timeline: the concept and a written design plan were made on 2026-12-24, before submissions opened. The code, the story text and the stand-in models were made from 2027-01-01.

- `src/story.js`: all text (English, Vietnamese) and the puzzle data
- `src/models.js`: stand-in 3D models made in code, and the loader that swaps in Tripo GLBs from `assets/models/<part id>.glb`. No Tripo models are in the game yet.
- `tripo-prompts.md`: the prompt for each piece.
- `npm i && npm run build` writes one self-contained file, `dist/index.html`
- `npm test` checks every combination. `node test/play.mjs phone vi` plays the whole game, and `node test/arrows.mjs phone 1` plays level 1 doing only what the arrows say.

Third party: three.js (MIT), Fraunces and Be Vietnam Pro fonts (OFL). Design, code and text were written with Claude.
