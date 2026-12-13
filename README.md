# Space Flying

A pixel-art desktop game about flying a rocket through the solar system. Work in progress — so far there is a home screen.

- `public/` — the static site: `index.html`, `sprites.js` (sprite data and generators, no DOM), `home.js` (canvas scene)
- `tests/` — unit tests for the sprite code

No build step and no dependencies. Everything on screen is drawn in code; there are no image or font files.

```
npm test                                # node --test, needs Node 20+
python3 -m http.server -d public 8000   # then open localhost:8000
```
