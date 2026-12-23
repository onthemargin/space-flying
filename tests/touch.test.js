// Run: node --test tests/touch.test.js
const test = require('node:test');
const assert = require('node:assert');
const SF = require('../public/sprites.js');
const Game = require('../public/game.js');
const { padDirs } = require('../public/touch.js');

const R = 70;   // pad radius in CSS pixels

test('a thumb resting near the middle of the pad moves nothing', () => {
  assert.deepStrictEqual(padDirs(0, 0, R), { left: false, right: false, up: false, down: false });
  assert.deepStrictEqual(padDirs(8, -9, R), { left: false, right: false, up: false, down: false });
});

test('pushing toward an edge moves that way', () => {
  assert.deepStrictEqual(padDirs(50, 0, R), { left: false, right: true, up: false, down: false });
  assert.deepStrictEqual(padDirs(-50, 4, R), { left: true, right: false, up: false, down: false });
  assert.deepStrictEqual(padDirs(3, -50, R), { left: false, right: false, up: true, down: false });
  assert.deepStrictEqual(padDirs(0, 50, R), { left: false, right: false, up: false, down: true });
});

test('pushing toward a corner moves diagonally', () => {
  assert.deepStrictEqual(padDirs(40, -40, R), { left: false, right: true, up: true, down: false });
  assert.deepStrictEqual(padDirs(-35, 45, R), { left: true, right: false, up: false, down: true });
});

test('a thumb that slides off the pad keeps steering', () => {
  assert.deepStrictEqual(padDirs(200, 10, R), { left: false, right: true, up: false, down: false });
});

test('never left and right, or up and down, at once', () => {
  for (let a = 0; a < 6.3; a += 0.1) {
    const d = padDirs(Math.cos(a) * 60, Math.sin(a) * 60, R);
    assert.ok(!(d.left && d.right) && !(d.up && d.down));
    assert.ok(d.left || d.right || d.up || d.down, 'outside the dead zone something is pressed');
  }
});

test('every keyboard prompt has a touch wording the font can draw', () => {
  const T = Game.STRINGS.touch;
  for (const k of ['press', 'controls', 'next', 'home', 'retry', 'go', 'resume', 'initialsHow']) {
    assert.strictEqual(typeof Game.STRINGS[k], 'string', k);
    assert.strictEqual(typeof T[k], 'string', 'touch.' + k);
    assert.ok(!/PRESS|SPACE|ENTER|ESC|ARROW|KEY/.test(T[k]), 'no keyboard words in "' + T[k] + '"');
    for (const ch of T[k]) assert.ok(SF.FONT[ch], 'missing glyph "' + ch + '"');
  }
  assert.ok(!/KEY|SPACE BAR/.test(SF.TEXT.touchControls));
  for (const ch of SF.TEXT.touchControls) assert.ok(SF.FONT[ch]);
});
