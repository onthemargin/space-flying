// Run: node --test tests/game.test.js
const test = require('node:test');
const assert = require('node:assert');
const SF = require('../public/sprites.js');
const Game = require('../public/game.js');

const W = 480, H = 270, DT = 1 / 60;
const NONE = {};
const EMPTY = { number: 9, title: 'TEST', duration: 2, spawns: [] };
const flight = (level) => Game.createGame(level || EMPTY, W, H, { skipLaunch: true });
const run = (s, input, seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) Game.step(s, input, DT); };

test('the rocket waits on the pad until fire is pressed, then launches into flight', () => {
  const s = Game.createGame(EMPTY, W, H);
  run(s, NONE, 3);
  assert.strictEqual(s.phase, 'launch');
  assert.strictEqual(s.ignited, false);
  Game.step(s, { fire: true }, DT);
  assert.strictEqual(s.ignited, true);
  run(s, NONE, Game.LAUNCH_TIME + 0.1);
  assert.strictEqual(s.phase, 'flight');
});

test('the player moves with input and stays on screen', () => {
  const s = flight();
  const x0 = s.player.x, y0 = s.player.y;
  run(s, { right: true, down: true }, 0.2);
  assert.ok(s.player.x > x0 && s.player.y > y0);
  run(s, { left: true, up: true }, 10);
  assert.ok(s.player.x >= 0 && s.player.y >= 0);
  run(s, { right: true, down: true }, 10);
  assert.ok(s.player.x <= W && s.player.y <= H);
});

test('holding fire shoots at a steady rate, not every frame', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  let fired = 0;
  for (let i = 0; i < 60; i++) { Game.step(s, { fire: true }, DT); fired += s.events.filter(e => e.type === 'shot').length; }
  assert.ok(fired >= 4 && fired <= 6, 'fired ' + fired);
});

test('a shot destroys a drifter and scores', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  const e = Game.spawn(s, 'drifter', 0.5);
  e.x = s.player.x + 80; e.y = e.y0 = s.player.y;
  run(s, { fire: true }, 0.6);
  assert.strictEqual(s.enemies.length, 0);
  assert.strictEqual(s.score, Game.TYPES.drifter.score);
});

test('tougher targets take several hits', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  const e = Game.spawn(s, 'satellite', 0.5);
  e.x = s.player.x + 60; e.y = s.player.y;
  Game.step(s, { fire: true }, DT);
  run(s, NONE, 0.2);
  assert.strictEqual(s.enemies.length, 1);
  assert.strictEqual(s.enemies[0].hp, Game.TYPES.satellite.hp - 1);
});

test('a collision costs one heart, then the rocket is briefly invulnerable', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  for (let i = 0; i < 2; i++) { const e = Game.spawn(s, 'junk', 0.5); e.x = s.player.x; e.y = s.player.y; e.vy = 0; }
  Game.step(s, NONE, DT);
  Game.step(s, NONE, DT);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts - 1);
  assert.ok(s.player.invuln > 0);
});

test('losing every heart ends the game', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  for (let h = 0; h < Game.PLAYER.hearts; h++) {
    const e = Game.spawn(s, 'junk', 0.5); e.x = s.player.x; e.y = s.player.y; e.vy = 0;
    run(s, NONE, Game.PLAYER.invuln + 0.2);
  }
  assert.strictEqual(s.player.hearts, 0);
  assert.strictEqual(s.phase, 'gameover');
});

test('a shooter stops, fires toward the player, and its shots hurt', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  Game.spawn(s, 'shooter', 0.5);
  let sawShot = null;
  for (let i = 0; i < 600 && s.player.hearts === Game.PLAYER.hearts; i++) {
    Game.step(s, NONE, DT);
    if (!sawShot && s.enemyShots.length) sawShot = Object.assign({}, s.enemyShots[0]);
  }
  assert.ok(sawShot && sawShot.vx < 0);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts - 1);
});

test('enemies appear at their scripted times and leave off the left edge harmlessly', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [{ t: 1, type: 'junk', y: 0.05 }] });
  run(s, NONE, 0.9);
  assert.strictEqual(s.enemies.length, 0);
  run(s, NONE, 0.2);
  assert.strictEqual(s.enemies.length, 1);
  run(s, { down: true }, 12);
  assert.strictEqual(s.enemies.length, 0);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts);
});

test('surviving the flight leads to the landing, then level complete', () => {
  const s = flight();
  run(s, NONE, EMPTY.duration + 0.1);
  assert.strictEqual(s.phase, 'landing');
  run(s, NONE, Game.LANDING_TIME + 0.1);
  assert.strictEqual(s.phase, 'complete');
  assert.strictEqual(Game.progress(s), 1);
});

test('level 1 is Earth to the Moon: a scripted, gentle tutorial', () => {
  const L = Game.LEVELS[0];
  assert.strictEqual(L.number, 1);
  assert.strictEqual(L.from, 'EARTH');
  assert.match(L.to, /MOON/);
  assert.ok(L.spawns.length >= 30);
  L.spawns.forEach((sp, i) => {
    assert.ok(Game.TYPES[sp.type], sp.type);
    assert.ok(sp.y >= 0 && sp.y <= 1);
    assert.ok(sp.t < L.duration);
    if (i) assert.ok(sp.t >= L.spawns[i - 1].t, 'sorted by time');
  });
  const types = new Set(L.spawns.map(sp => sp.type));
  for (const t of ['drifter', 'swooper', 'shooter', 'junk', 'satellite']) assert.ok(types.has(t), t);
  assert.strictEqual(L.spawns[0].type, 'drifter');
  assert.ok(L.spawns.find(sp => sp.type === 'shooter').t > L.duration / 2, 'shooters only in the second half');
});

test('an unattended run of level 1 always ends', () => {
  // a full unattended run must terminate in gameover or complete, never hang
  const s = flight(Game.LEVELS[0]);
  run(s, { fire: true }, Game.LEVELS[0].duration + Game.CLEAR_GRACE + Game.LANDING_TIME + 2);
  assert.ok(s.phase === 'complete' || s.phase === 'gameover', s.phase);
});

test('every game sprite is a rectangle that fits its hitbox, and the font covers game text', () => {
  for (const type of Object.keys(Game.TYPES)) {
    const def = SF.ALIENS[type];
    assert.ok(def, 'sprite for ' + type);
    const w = def.rows[0].length;
    for (const row of def.rows) {
      assert.strictEqual(row.length, w);
      for (const ch of row) assert.ok(ch === '.' || def.palette[ch], type + ' key ' + ch);
    }
    // full-resolution art: one sprite cell is one scene pixel, and the hitbox is the sprite
    assert.strictEqual(Game.TYPES[type].w, w);
    assert.strictEqual(Game.TYPES[type].h, def.rows.length);
    if (def.alt) {                                  // second animation frame, same size and palette
      assert.strictEqual(def.alt.length, def.rows.length);
      for (const row of def.alt) {
        assert.strictEqual(row.length, w);
        for (const ch of row) assert.ok(ch === '.' || def.palette[ch], type + ' alt key ' + ch);
      }
    }
  }
  for (const str of [...Object.values(Game.STRINGS), Game.LEVELS[0].title, 'SCORE 0123456789']) {
    for (const ch of str) assert.ok(SF.FONT[ch], 'missing glyph "' + ch + '" in ' + str);
  }
});
