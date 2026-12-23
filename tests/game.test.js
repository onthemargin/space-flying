// Run: node --test tests/game.test.js
const test = require('node:test');
const assert = require('node:assert');
const SF = require('../public/sprites.js');
const Game = require('../public/game.js');
const L1 = Game.register(require('../public/levels/l1.js'));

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

test('a type can fire through the api: shots fly at the player, are speed-capped, and hurt', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  const e = Game.spawn(s, 'satellite', 0.5);
  e.x = s.player.x + 200; e.y = s.player.y;
  Game.api.aim(s, e, 9999);
  const shot = s.enemyShots[0];
  assert.ok(shot.vx < 0);
  assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy) - Game.ENEMY_SHOT.max) < 0.01);
  const ev = s.events.find(x => x.type === 'enemyShot');
  assert.strictEqual(ev.src, e.id);
  e.hp = 0;
  run(s, NONE, 1.5);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts - 1);
});

test('a type can add more things through the api, up to a cap', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  for (let i = 0; i < Game.MAX_ENEMIES + 10; i++) Game.api.spawn(s, 'junk', 300, 100);
  Game.step(s, NONE, DT);
  assert.strictEqual(s.enemies.length, Game.MAX_ENEMIES);
});

test('a heart pickup mends one heart, cannot be shot, and never hurts', () => {
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  s.player.hearts = 1;
  const e = Game.spawn(s, 'heart', 0.5);
  e.x = s.player.x + 60; e.y = s.player.y;
  run(s, { fire: true }, 0.4);
  assert.strictEqual(s.enemies.length, 1, 'shots pass through it');
  run(s, NONE, 2);
  assert.strictEqual(s.player.hearts, 2);
  assert.strictEqual(s.enemies.length, 0);
  const full = Game.spawn(s, 'heart', 0.5);
  full.x = s.player.x; full.y = s.player.y; s.player.hearts = Game.PLAYER.hearts;
  Game.step(s, NONE, DT);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts, 'never more than full');
});

test('score carries into the next level', () => {
  const s = Game.createGame(EMPTY, W, H, { score: 1250 });
  assert.strictEqual(s.score, 1250);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts);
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

test('an unattended run of level 1 always ends', () => {
  // a full unattended run must terminate in gameover or complete, never hang
  const s = flight(L1);
  run(s, { fire: true }, L1.duration + Game.CLEAR_GRACE + Game.LANDING_TIME + 2);
  assert.ok(s.phase === 'complete' || s.phase === 'gameover', s.phase);
});

test('the font covers every game string', () => {
  for (const str of [...Object.values(Game.STRINGS).flat().filter(v => typeof v === 'string'), 'SCORE 0123456789', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ']) {
    for (const ch of str) assert.ok(SF.FONT[ch], 'missing glyph "' + ch + '" in ' + str);
  }
});

test('ramming a boss hurts the rocket but does not destroy the boss', () => {
  Game.register({ number: 8, types: { testBoss: { w: 60, h: 40, hp: 30, score: 1000, hazard: false, boss: true, move() {} } } });
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  const e = Game.spawn(s, 'testBoss', 0.5);
  e.x = s.player.x; e.y = s.player.y;
  Game.step(s, NONE, DT);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts - 1);
  assert.strictEqual(s.enemies.length, 1);
  assert.strictEqual(s.enemies[0].hp, 30);
});

// ---- tuned for players aged 8 to 10 -----------------------------------------
test('forgiving for young players: five hearts, a long safe spell after a hit', () => {
  assert.strictEqual(Game.PLAYER.hearts, 5);
  assert.ok(Game.PLAYER.invuln >= 2);
});

test('a graze does not count: only the middle of the rocket can be hit', () => {
  assert.ok(Game.PLAYER.hitW <= Game.PLAYER.w * 0.7 && Game.PLAYER.hitH <= Game.PLAYER.h * 0.7);
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  const e = Game.spawn(s, 'junk', 0.5);                 // overlaps the sprite's nose, not its middle
  e.vy = 0; e.x = s.player.x + Game.PLAYER.w / 2 + 3; e.y = s.player.y;
  Game.step(s, NONE, 0.001);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts);
  e.x = s.player.x + 4;
  Game.step(s, NONE, 0.001);
  assert.strictEqual(s.player.hearts, Game.PLAYER.hearts - 1);
});

test('enemy shots fly slower than the level asks for, so they can be dodged', () => {
  assert.ok(Game.ENEMY_SHOT.pace <= 0.75);
  const s = flight({ number: 9, title: 'T', duration: 60, spawns: [] });
  const e = Game.spawn(s, 'satellite', 0.05);
  e.x = 400;
  Game.api.fire(s, e, -100, 0);
  const x0 = s.enemyShots[0].x;
  e.hp = 0;
  run(s, NONE, 1);
  assert.ok(Math.abs((x0 - s.enemyShots[0].x) - 100 * Game.ENEMY_SHOT.pace) < 1);
});

test('every landing gets its own cheer: nine short high-five messages', () => {
  const c = Game.STRINGS.cheers;
  assert.strictEqual(c.length, 9);
  assert.strictEqual(new Set(c).size, 9);
  for (const str of c) assert.ok(str.length <= 22 && /!$/.test(str), str);
  assert.ok(c.some(str => /HIGH FIVE/.test(str)));
});
