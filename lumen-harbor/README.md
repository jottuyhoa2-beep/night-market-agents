# Lumen Harbor

A 3D light-beam puzzle made for the OpenGame Game Jam #1 (Puzzle & casual track).

On the night of the lantern festival the fishing fleet is lost at sea. You keep the lighthouse:
place mirrors to bend the beam, send it through coloured lantern glass, split it with crystal
prisms and dive it through twin whirlpools until every sail glows in its own colour.

- 32 nights in 4 chapters (Calm Bay, Lantern Glass, Prism Reef, Whirlpool Night)
- Endless tides (generated puzzles that get harder with your streak) and a nightly tide
- Hints, undo, three-star scoring against the keeper's best (fewest pieces)
- All art is procedural Three.js geometry and shaders; all music and sound are WebAudio synthesis

## Controls
Left click: place or turn a piece · Right click: remove · 1 / 2: mirror or prism ·
Z undo · R reset · H hint · Q / E turn the camera · wheel zoom · M sound · Esc menu

## Build
```
npm install
npm run build     # outputs dist/
npm test          # checks every level is solvable at its par
npm run levels    # regenerates the level pack with the solver (slow)
```

## How the levels are made
`src/core/beam.js` traces the light. `src/core/solver.js` is a depth-first search over piece
placements on lit cells and finds the fewest pieces that light every boat. `src/core/generate.js`
builds random harbours, places a hidden solution, puts boats where the light lands, and keeps a
level only if every piece matters and the solver confirms its par. The shipped pack keeps the
candidates with the fewest solutions.

Fonts: Cormorant Garamond and Alegreya Sans (SIL Open Font License) via Fontsource.
