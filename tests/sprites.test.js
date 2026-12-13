// Run: node --test tests/sprites.test.js
const test = require('node:test');
const assert = require('node:assert');
const SF = require('../public/sprites.js');

test('the eight planets are listed in order from the sun', () => {
  assert.deepStrictEqual(SF.PLANETS.map(p => p.name),
    ['MERCURY', 'VENUS', 'EARTH', 'MARS', 'JUPITER', 'SATURN', 'URANUS', 'NEPTUNE']);
});

test('every planet renders a filled disc of its radius', () => {
  for (const p of SF.PLANETS) {
    const s = SF.planetSprite(p);
    assert.strictEqual(s.px.length, s.w * s.h, p.name);
    assert.ok(s.px[s.cy * s.w + s.cx], p.name + ' centre is filled');
    const filled = s.px.filter(Boolean).length;
    assert.ok(filled >= 0.9 * Math.PI * p.r * p.r, p.name + ' disc is filled');
    for (const c of s.px) if (c) assert.ok(c.length === 3 && c.every(v => v >= 0 && v <= 255));
  }
});

test('planet sprites are deterministic', () => {
  const p = SF.PLANETS[2];
  assert.deepStrictEqual(SF.planetSprite(p), SF.planetSprite(p));
});

test('only Saturn has rings, and they reach beyond the disc', () => {
  for (const p of SF.PLANETS) {
    const s = SF.planetSprite(p);
    if (p.name === 'SATURN') assert.ok(s.w > 2 * p.r + 8);
    else assert.ok(s.w <= 2 * p.r + 2, p.name);
  }
});

test('a planet is lit from the left unless flipped', () => {
  const sum = (s, x) => { let t = 0; for (let y = 0; y < s.h; y++) { const c = s.px[y * s.w + x]; if (c) t += c[0] + c[1] + c[2]; } return t; };
  const p = SF.PLANETS[6];
  const normal = SF.planetSprite(p), flipped = SF.planetSprite(Object.assign({}, p, { flip: true }));
  assert.ok(sum(normal, 4) > sum(normal, normal.w - 5));
  assert.ok(sum(flipped, 4) < sum(flipped, flipped.w - 5));
});

test('planets differ in colour', () => {
  const centre = p => { const s = SF.planetSprite(p); return s.px[s.cy * s.w + s.cx].join(); };
  assert.strictEqual(new Set(SF.PLANETS.map(centre)).size, 8);
});

test('the rocket sprite is a rectangle using only palette keys', () => {
  const w = SF.ROCKET.rows[0].length;
  assert.ok(SF.ROCKET.rows.length > w, 'taller than wide');
  for (const row of SF.ROCKET.rows) {
    assert.strictEqual(row.length, w);
    for (const ch of row) assert.ok(ch === '.' || SF.ROCKET.palette[ch], 'unknown key ' + ch);
  }
});

test('the home screen has a tagline and a start button label, and no "desktop game" line', () => {
  assert.ok(SF.TEXT.tagline.length > 10);
  assert.strictEqual(SF.TEXT.start, 'START GAME');
  for (const s of Object.values(SF.TEXT)) assert.ok(!/DESKTOP/.test(s), s);
});

test('the rocket is drawn at full resolution with a shaded side', () => {
  assert.strictEqual(SF.ROCKET.rows[0].length, 22);
  assert.strictEqual(SF.ROCKET.rows.length, 44);
  const used = new Set(SF.ROCKET.rows.join(''));
  for (const k of ['W', 'L', 'R', 'D']) assert.ok(used.has(k), 'uses ' + k);
});

test('outline() wraps a sprite in a one-pixel dark edge without touching its art', () => {
  const def = { palette: { A: '#ffffff' }, rows: ['.A.', 'AAA'] };
  const o = SF.outline(def);
  assert.deepStrictEqual(o.rows, ['.KKK.', 'KKAKK', 'KAAAK', 'KKKKK']);
  assert.ok(o.palette.K && o.palette.A);
  assert.deepStrictEqual(def.rows, ['.A.', 'AAA']);
});

test('the font covers every string the page draws', () => {
  const strings = [...Object.values(SF.TEXT), 'SUN', ...SF.PLANETS.map(p => p.name)];
  for (const s of strings) for (const ch of s) {
    const g = SF.FONT[ch];
    assert.ok(g, 'missing glyph ' + ch);
    assert.strictEqual(g.length, 7);
    for (const row of g) assert.strictEqual(row.length, 5);
  }
  assert.strictEqual(SF.textWidth('SUN'), 17);
});
