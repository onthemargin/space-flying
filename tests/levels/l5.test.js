// Run: node --test tests/levels/l5.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, W, H, DT } = require('../contract.js');
const Game = require('../../public/game.js');
const L = require('../../public/levels/l5.js');

// An empty stretch of this level's space to drop single things into.
function arena() {
  Game.register(L);
  return Game.createGame(Object.assign({}, L, { spawns: [] }), W, H, { skipLaunch: true });
}
function run(s, seconds, input, each) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    Game.step(s, input || {}, DT);
    s.player.hearts = Game.PLAYER.hearts;
    if (each) each(s);
  }
}

test('level 5 meets the level contract', () => checkLevel(L));

test('level 5 is Mars to Europa through the asteroid belt, with its own cast', () => {
  assert.strictEqual(L.number, 5);
  assert.strictEqual(L.from, 'MARS');
  assert.strictEqual(L.to, 'JUPITER');
  assert.strictEqual(L.fromShort, 'MARS');
  assert.strictEqual(L.toShort, 'JUPITER');
  assert.match(L.title, /ASTEROID BELT/);
  const names = Object.keys(L.types);
  names.forEach(k => assert.match(k, /5$/, k + ' ends in 3'));
  assert.ok(names.filter(k => !L.types[k].hazard).length >= 3);
  assert.ok(names.filter(k => L.types[k].hazard).length >= 2);
  // gentle opening: only small rocks for the first 9 seconds, then one new type at a time
  assert.ok(L.spawns.filter(sp => sp.t < 9).every(sp => sp.type === 'pebble5'));
  const firstSeen = names.map(k => L.spawns.find(sp => sp.type === k).t).sort((a, b) => a - b);
  for (let i = 1; i < firstSeen.length; i++) assert.ok(firstSeen[i] - firstSeen[i - 1] >= 2, 'new types arrive at least 2s apart');
  assert.ok(firstSeen[firstSeen.length - 1] < 45, 'the whole cast is on by the second half');
});

test('a big asteroid sheds exactly two pebbles, which fly apart, as it crosses the break line', () => {
  const s = arena();
  s.player.y = 40;                                   // out of the way
  const rock = Game.place(s, 'rock5', W + 34, 150);
  run(s, 2);
  assert.strictEqual(s.enemies.length, 1, 'still whole while it is far to the right');
  let guard = 0;
  while (s.enemies.length === 1 && guard++ < 1200) Game.step(s, {}, DT);
  assert.ok(rock.x < W * 0.7 && rock.x > W * 0.45, 'breaks mid-screen, at x=' + rock.x.toFixed(0));
  const pebbles = s.enemies.filter(e => e.type === 'pebble5');
  assert.strictEqual(pebbles.length, 2);
  run(s, 1.5);
  assert.strictEqual(s.enemies.filter(e => e.type === 'pebble5').length, 2, 'it sheds only once');
  assert.ok(s.enemies.includes(rock), 'the big one carries on');
  const ys = pebbles.map(p => p.y).sort((a, b) => a - b);
  assert.ok(ys[0] < rock.y - 10 && ys[1] > rock.y + 10, 'one goes up, one goes down');
  pebbles.forEach(p => assert.ok(p.x < rock.x, 'pebbles outrun the rock'));
});

test('a destroyed asteroid sheds nothing', () => {
  const s = arena();
  s.player.y = 150;
  Game.place(s, 'rock5', W + 34, 150);
  run(s, 4, { fire: true });
  assert.strictEqual(s.enemies.length, 0, 'five hits clear it before the break line');
  assert.strictEqual(s.score, L.types.rock5.score);
});

test('the parker stops on the right, fires aimed shots no faster than every 1.7s, then leaves', () => {
  const s = arena();
  s.player.y = 60;
  const e = Game.place(s, 'parker5', W + 31, 200);
  const shots = [];
  let parkedFor = 0, lastX = e.x;
  run(s, 16, {}, function (st) {
    if (st.enemies.includes(e) && Math.abs(e.x - lastX) < 1e-9 && e.x < W) parkedFor += DT;
    lastX = e.x;
    st.events.forEach(ev => { if (ev.type === 'enemyShot') shots.push({ t: st.flightT, vx: ev.vx, vy: ev.vy }); });
  });
  assert.ok(parkedFor > 3 && parkedFor < 8, 'parked for ' + parkedFor.toFixed(1) + 's');
  assert.ok(shots.length >= 2 && shots.length <= 4, shots.length + ' shots');
  for (let i = 1; i < shots.length; i++) assert.ok(shots[i].t - shots[i - 1].t >= 1.7);
  shots.forEach(sh => {
    assert.ok(Math.hypot(sh.vx, sh.vy) <= 115);
    assert.ok(sh.vx < 0 && sh.vy < 0, 'aimed up and left at the player');
  });
  assert.ok(!s.enemies.includes(e), 'it has flown off the left edge');
});

test('the dart lines up with the player, then dashes straight and never faster than 125 px/s', () => {
  const s = arena();
  s.player.y = 60;
  const e = Game.place(s, 'dart5', W + 30, 200);
  let top = 0, px = e.x;
  run(s, 1.2, {}, function () { top = Math.max(top, (px - e.x) / DT); px = e.x; });
  assert.ok(e.y < 170, 'it slid toward the player, y=' + e.y.toFixed(0));
  const locked = e.y;
  s.player.y = 220;                                  // dodge: it must not follow
  run(s, 2, {}, function () { top = Math.max(top, (px - e.x) / DT); px = e.x; });
  assert.strictEqual(e.y, locked, 'the dash is a straight line');
  assert.ok(top <= 125.01 && top > 100, 'top speed ' + top.toFixed(1));
});

test('ice chunks bounce between the top and bottom of the playfield', () => {
  const s = arena();
  s.player.x = 20; s.player.y = 30;
  const e = Game.place(s, 'ice5', W + 28, 60);
  let lo = Infinity, hi = -Infinity, turns = 0, dir = 0, py = e.y;
  run(s, 9, {}, function (st) {
    if (!st.enemies.includes(e)) return;
    lo = Math.min(lo, e.y); hi = Math.max(hi, e.y);
    const d = Math.sign(e.y - py); py = e.y;
    if (d && dir && d !== dir) turns++;
    if (d) dir = d;
  });
  assert.ok(lo >= Game.api.TOP + 8 - 0.01 && hi <= H - Game.api.BOTTOM - 8 + 0.01, 'stays in the field: ' + lo.toFixed(0) + '..' + hi.toFixed(0));
  assert.ok(turns >= 1, 'it bounced');
});

test('miners fire straight ahead, only once on screen, at most every 1.7s', () => {
  const s = arena();
  s.player.y = 40;
  const e = Game.place(s, 'miner5', W + 30, 180);
  const shots = [];
  run(s, 12, {}, function (st) {
    st.events.forEach(ev => { if (ev.type === 'enemyShot') shots.push({ t: st.flightT, x: ev.x, vx: ev.vx, vy: ev.vy }); });
  });
  assert.ok(shots.length >= 2);
  shots.forEach(sh => { assert.ok(sh.x < W); assert.strictEqual(sh.vy, 0); assert.ok(sh.vx < 0 && sh.vx >= -115); });
  for (let i = 1; i < shots.length; i++) assert.ok(shots[i].t - shots[i - 1].t >= 1.7);
});
