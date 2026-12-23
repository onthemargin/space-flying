# Space Flying

A pixel-art side-scrolling shooter for players aged 8 and up: blast off from Earth, visit every planet of the solar system, and fly home again. Nine levels, each a little harder than the last, each with its own aliens and obstacles:

1. Earth to Mercury
2. Mercury to Venus
3. Venus to the Moon
4. The Moon to Mars
5. Mars to Jupiter, through the asteroid belt
6. Jupiter to Saturn, past the rings
7. Saturn to Uranus
8. Uranus to Neptune
9. Neptune back to Earth

Arrow keys move, the space bar shoots, Esc pauses, M mutes the sound. On a touch screen an on-screen pad, a Fire button and a pause button appear at the first touch. It is tuned to be forgiving: five hearts that refill on every level, heart pickups along the way, only the middle of the rocket can be hit, enemy shots are slow, and running out of hearts lets you try the same level again. A score that makes the top eight is entered with three initials, arcade style, and kept in the browser.

- `public/` — the static site
  - `sprites.js` — sprite data, planet generator, pixel font (no DOM)
  - `game.js` — the engine: movement, collisions, phases, the level registry (no DOM, deterministic)
  - `levels/lN.js` — one file per level: its aliens and obstacles (rules and sprites), scripted arrivals, scenery
  - `scores.js` — the top-score table and initials entry (no DOM)
  - `audio.js` — sound effects and a tune per level, synthesised with Web Audio (no audio files); `touch.js` — the on-screen pad
  - `fit.js`, `gfx.js` — scene sizing and canvas helpers
  - `index.html` + `home.js` — home screen; `play.html` + `play.js` — the game
- `tests/` — unit tests; `tests/contract.js` is the contract every level must meet (difficulty band, determinism, sprite and scenery rules)

No build step and no dependencies. Everything on screen is drawn in code; there are no image, font or audio files.

```
npm test                                # node --test, needs Node 20+
python3 -m http.server -d public 8000   # then open localhost:8000
```

Licensed under the MIT license; see `LICENSE`.

Practice: `play.html?level=4` starts at level 4, and `play.html?level=4&at=60` joins it 60 seconds into the flight.
