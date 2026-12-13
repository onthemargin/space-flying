# Space Flying

A pixel-art side-scrolling shooter: blast off from Earth, fight aliens and fly a rocket across the solar system to Neptune. Work in progress — level 1 (Earth to the Moon) is playable.

- `public/` — the static site
  - `sprites.js` — sprite data, planet generator, pixel font (no DOM)
  - `game.js` — the rules: levels, movement, collisions, phases (no DOM, deterministic)
  - `gfx.js` — canvas helpers
  - `index.html` + `home.js` — home screen; `play.html` + `play.js` — the game
- `tests/` — unit tests for the sprites and the game rules

No build step and no dependencies. Everything on screen is drawn in code; there are no image or font files.

```
npm test                                # node --test, needs Node 20+
python3 -m http.server -d public 8000   # then open localhost:8000
```
