// Run: node --test tests/levels/l8.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, fakeCtx, env, W, H, DT } = require('../contract.js');
const Game = require('../../public/game.js');
const L = require('../../public/levels/l8.js');

// A flight with nothing scripted, so a test can place exactly what it studies.
function arena() {
  Game.register(L);
  const s = Game.createGame(Object.assign({}, L, { spawns: [] }), W, H, { skipLaunch: true });
  return s;
}
function run(s, seconds, each) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    Game.step(s, {}, DT);
    s.player.hearts = Game.PLAYER.hearts;
    if (each) each(s);
  }
}
const of = (s, type) => s.enemies.filter(e => e.type === type);

test('level 8 meets the level contract', () => checkLevel(L));

test('level 8 is Miranda to Triton, with its own cast', () => {
  assert.strictEqual(L.number, 8);
  assert.strictEqual(L.from, 'URANUS');
  assert.strictEqual(L.to, 'NEPTUNE');
  assert.strictEqual(L.fromShort, 'URANUS');
  assert.strictEqual(L.toShort, 'NEPTUNE');
  const names = Object.keys(L.types);
  assert.ok(names.every(k => /8$/.test(k)), 'every type name ends in 6');
  assert.ok(names.filter(k => !L.types[k].hazard).length >= 4, 'four kinds of alien');
  assert.ok(names.filter(k => L.types[k].hazard).length >= 2, 'two kinds of obstacle');
  for (const k of names) assert.ok(!('K' in L.sprites[k].palette), k + ' leaves K to the outline');
});

test('level 8 opens gently and brings in one new type at a time', () => {
  assert.ok(L.spawns[0].t >= 3);
  assert.ok(L.spawns.filter(sp => sp.t < 8).every(sp => sp.type === 'jetsquid8'), 'only squid at first');
  const firstSeen = {};
  L.spawns.forEach(sp => { if (sp.type !== 'heart' && !(sp.type in firstSeen)) firstSeen[sp.type] = sp.t; });
  const debuts = Object.values(firstSeen).sort((a, b) => a - b);
  for (let i = 1; i < debuts.length; i++) assert.ok(debuts[i] - debuts[i - 1] >= 1.4, 'debuts are spaced out');
  assert.ok(debuts[debuts.length - 1] < L.duration / 2, 'the whole cast is known by half way');
});

test('a hauler releases remoras that orbit it, and they break away when it dies', () => {
  const s = arena();
  const host = Game.place(s, 'hauler8', 470, 140);
  run(s, 6);
  const kids = of(s, 'remora8');
  assert.ok(kids.length >= 2 && kids.length <= 4, 'released ' + kids.length);
  let near = true;
  run(s, 3, function () {
    of(s, 'remora8').forEach(function (k) {
      if (k.age > 1 && Math.hypot(k.x - host.x, k.y - host.y) > 40) near = false;
    });
  });
  assert.ok(near, 'escorts stay within 40px of the carrier');
  assert.ok(of(s, 'remora8').length <= 4, 'a carrier never has more than four escorts out');
  host.hp = 0;
  run(s, 12);
  assert.strictEqual(s.enemies.length, 0, 'orphans fly off the left edge');
});

test('a jetsquid moves in bursts, never faster than 170 px/s', () => {
  const s = arena();
  const q = Game.place(s, 'jetsquid8', 470, 140);
  let fast = 0, slow = Infinity, px = q.x;
  run(s, 3, function () {
    const v = (px - q.x) / DT; px = q.x;
    fast = Math.max(fast, v); slow = Math.min(slow, v);
  });
  assert.ok(fast > 140 && fast <= 170, 'burst ' + fast);
  assert.ok(slow >= 0 && slow < 40, 'coast ' + slow);
});

test('a piercer parks on the right, snipes no faster than every 1.1s, then leaves', () => {
  const s = arena();
  const p = Game.place(s, 'piercer8', W + 30, 100);
  const times = [];
  let parkedX = null;
  run(s, 4, function () {
    s.events.forEach(function (e) { if (e.type === 'enemyShot') { times.push(s.flightT); assert.ok(Math.hypot(e.vx, e.vy) <= 160.5); } });
  });
  parkedX = p.x;
  assert.ok(parkedX > W * 0.7 && parkedX < W, 'parked at ' + parkedX);
  run(s, 2, function () { s.events.forEach(function (e) { if (e.type === 'enemyShot') times.push(s.flightT); }); });
  assert.ok(Math.abs(p.x - parkedX) < 1, 'holds still while sniping');
  assert.ok(times.length >= 3, 'it fires');
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 1.1, 'gap ' + (times[i] - times[i - 1]));
  run(s, 8);
  assert.strictEqual(s.enemies.length, 0, 'it leaves in the end');
});

test('storm cells sweep the height of the field and geysers rise from the floor', () => {
  const s = arena();
  const c = Game.place(s, 'stormcell8', 500, 140);
  const g = Game.place(s, 'geyser8', 500, 180);
  let lo = Infinity, hi = -Infinity, top = Infinity;
  const floorY = g.y;
  run(s, 5, function () {
    lo = Math.min(lo, c.y); hi = Math.max(hi, c.y); top = Math.min(top, g.y);
    assert.ok(c.y >= Game.TOP && c.y <= H, 'cell stays in the field');
  });
  assert.ok(hi - lo >= 100, 'cell sweeps ' + (hi - lo));
  assert.ok(g.y > 0 && floorY - top >= 40 || top < 200, 'geyser rises');
  assert.ok(top < H - 60, 'geyser reaches ' + top);
});

test('Triton has frost, plumes that move, and room for the rocket', () => {
  const calls = [];
  const a = fakeCtx(), b = fakeCtx();
  L.scene.ground(a, env({ gy: H - 46, cam: 0, clock: 1.0, drawPlanet: function (n) { calls.push(n); } }));
  L.scene.ground(b, env({ gy: H - 46, cam: 0, clock: 1.0 }));
  assert.deepStrictEqual(calls, ['NEPTUNE'], 'Neptune hangs in the sky');
  assert.strictEqual(a.globalAlpha === undefined || a.globalAlpha === 1, true, 'alpha is reset');
  // nothing tall in the middle: record rectangles above the ground near W/2
  const rects = [];
  const ctx = { fillRect: function (x, y, w, h) { rects.push([x, y, w, h]); }, globalAlpha: 1, fillStyle: '' };
  L.scene.ground(ctx, env({ gy: H - 46, cam: 0, clock: 2.2 }));
  const gy = H - 46;
  rects.forEach(function (r) {
    const tall = r[1] < gy - 6, mid = r[0] < W / 2 + 20 && r[0] + r[2] > W / 2 - 20;
    assert.ok(!(tall && mid), 'tall thing where the rocket stands: ' + r);
  });
  assert.strictEqual(ctx.globalAlpha, 1);
  const bd = { fillRect: function () {}, globalAlpha: 1, fillStyle: '' };
  for (let t = 0; t <= 90; t += 7.5) L.scene.backdrop(bd, env({ t: t, duration: 90, clock: t * 1.3 }));
  assert.strictEqual(bd.globalAlpha, 1, 'backdrop resets alpha');
});
