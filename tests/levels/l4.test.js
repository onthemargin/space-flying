// Run: node --test tests/levels/l4.test.js
const test = require('node:test');
const assert = require('node:assert');
const { checkLevel, fakeCtx, env, W, H, DT } = require('../contract.js');
const Game = require('../../public/game.js');
const L = require('../../public/levels/l4.js');

// A bare flight with nothing scripted, to watch one thing at a time.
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

test('level 4 meets the level contract', () => checkLevel(L));

test('level 4 is the Moon to Mars with its own cast', () => {
  assert.strictEqual(L.number, 4);
  assert.strictEqual(L.from, 'THE MOON');
  assert.strictEqual(L.to, 'MARS');
  assert.strictEqual(L.fromShort, 'MOON');
  assert.strictEqual(L.toShort, 'MARS');
  assert.strictEqual(L.title, 'MOON TO MARS');
  const names = Object.keys(L.types);
  assert.ok(names.every(k => /4$/.test(k)), 'every type name ends in 2');
  assert.ok(L.spawns[0].t >= 3 && L.spawns[0].type === 'weaver4', 'opens gently with one weaver');
  // one new thing at a time: each type's first arrival is at least 2s after the previous newcomer
  const first = names.map(k => L.spawns.find(sp => sp.type === k).t).sort((a, b) => a - b);
  for (let i = 1; i < first.length; i++) assert.ok(first[i] - first[i - 1] >= 2, 'newcomers are spaced out');
});

test('the gunner is the only shooter and only arrives in the second half', () => {
  const firstGunner = L.spawns.find(sp => sp.type === 'gunner4');
  assert.ok(firstGunner.t >= L.duration / 2, 'gunner first appears at ' + firstGunner.t);
  for (const k of Object.keys(L.types).filter(k => k !== 'gunner4')) {
    const s = arena();
    Game.spawn(s, k, 0.5);
    let shots = 0;
    run(s, 12, s => { shots += s.events.filter(e => e.type === 'enemyShot').length; });
    assert.strictEqual(shots, 0, k + ' never fires');
  }
});

test('gunner4 parks on the right, fires aimed slow shots at most every 2s, then leaves', () => {
  const s = arena();
  const g = Game.spawn(s, 'gunner4', 0.2);
  const times = [];
  let parkedX = null;
  run(s, 5, s => {
    s.events.forEach(e => {
      if (e.type !== 'enemyShot') return;
      times.push(s.flightT);
      assert.ok(Math.hypot(e.vx, e.vy) <= 100.5, 'slow shot');
      assert.ok(e.vx < 0 && e.vy > 0, 'aimed at the player, down and to the left');
      assert.ok(e.x < W, 'only fires once on screen');
    });
  });
  parkedX = g.x;
  assert.ok(parkedX > W * 0.7 && parkedX < W, 'parked near the right edge at ' + parkedX);
  run(s, 3, s => s.events.forEach(e => { if (e.type === 'enemyShot') times.push(s.flightT); }));
  assert.ok(times.length >= 2, 'fired more than once');
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 2, 'refire gap');
  run(s, 8);
  assert.ok(!s.enemies.includes(g), 'it eventually flies off the left edge');
});

test('diver4 lunges toward the player height, weaver4 ignores the player', () => {
  for (const [k, homes] of [['diver4', true], ['weaver4', false]]) {
    const ys = [40, 220].map(py => {
      const s = arena();
      s.player.y = py;
      const e = Game.spawn(s, k, 0.5);
      run(s, 1.1);
      return e.y;
    });
    if (homes) assert.ok(ys[1] - ys[0] > 30, k + ' follows the player: ' + ys);
    else assert.strictEqual(ys[0], ys[1], k + ' flies its own path');
  }
});

test('boulder4 cracks into two pebbles that fly apart; pebbles stay in the playfield', () => {
  const s = arena();
  const b = Game.spawn(s, 'boulder4', 0.5);
  run(s, 2);
  assert.ok(s.enemies.includes(b) && s.enemies.length === 1, 'whole while it is far away');
  run(s, 5);
  assert.ok(!s.enemies.includes(b), 'the boulder is gone');
  const bits = s.enemies.filter(e => e.type === 'pebble4');
  assert.strictEqual(bits.length, 2, 'two pebbles');
  assert.ok(Math.abs(bits[0].y - bits[1].y) > 20, 'they separate');
  run(s, 12, s => s.enemies.forEach(e => {
    assert.ok(e.y >= Game.api.TOP && e.y <= H - Game.api.BOTTOM, 'pebble inside the playfield');
  }));
  assert.strictEqual(s.enemies.length, 0, 'and they leave by the left edge');
});

test('scenery: the Moon behind at the start, Mars ahead and bigger at the end, sky fades on the climb', () => {
  const seen = t => {
    const calls = [];
    L.scene.backdrop(fakeCtx(), env({ t: t, duration: L.duration, drawPlanet: (name, r, x) => calls.push({ name, r, x }) }));
    return calls;
  };
  assert.ok(seen(0).some(c => c.name === 'MOON' && c.x < W / 2), 'Moon at the left at the start');
  assert.ok(!seen(0).some(c => c.name === 'MARS'), 'no Mars yet');
  const mid = seen(L.duration - 12).find(c => c.name === 'MARS'), end = seen(L.duration).find(c => c.name === 'MARS');
  assert.ok(mid && end && end.r > mid.r, 'Mars grows');
  assert.ok(!seen(L.duration).some(c => c.name === 'MOON'), 'the Moon is long gone');
  const landed = fakeCtx(), high = fakeCtx();
  L.scene.ground(landed, env({ gy: H - 46, cam: 0 }));
  L.scene.ground(high, env({ gy: H - 46 + 600, cam: 600 }));
  assert.ok(landed.counts.fillRect > 30, 'a detailed landing site');
  assert.ok(high.counts.fillRect <= 4, 'nothing but space once the camera has climbed away');
  assert.strictEqual(landed.globalAlpha, 1, 'alpha is reset');
});
