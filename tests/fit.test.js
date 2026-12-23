// Run: node --test tests/fit.test.js
const test = require('node:test');
const assert = require('node:assert');
const { sceneSize } = require('../public/fit.js');

test('a desktop window keeps whole-number pixels', () => {
  assert.deepStrictEqual(sceneSize(1440, 810), { w: 480, h: 270, scale: 3 });
  assert.deepStrictEqual(sceneSize(1920, 1080), { w: 480, h: 270, scale: 4 });
});

test('an iPad in landscape gets a scene wide enough for the whole home screen', () => {
  // Safari on an 11" iPad: about 1180 x 740 visible. Rounding the scale up to 3 gave a 394-wide scene.
  const s = sceneSize(1180, 740);
  assert.ok(s.w >= 460, 'width ' + s.w);
  assert.ok(s.h >= 240 && s.h <= 320, 'height ' + s.h);
});

test('portrait screens trade pixel size for width, never less than the minimum', () => {
  for (const [w, h] of [[768, 1024], [820, 1100], [390, 760], [320, 568]]) {
    const s = sceneSize(w, h);
    assert.ok(s.w >= 460, w + 'x' + h + ' -> width ' + s.w);
    assert.ok(Math.abs(s.w / s.h - w / h) < 0.02, 'keeps the screen shape');
  }
});

test('a very wide, short window still has room for the game', () => {
  const s = sceneSize(1600, 400);
  assert.ok(s.h >= 220, 'height ' + s.h);
});
