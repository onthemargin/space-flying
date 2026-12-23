// Run: node --test tests/levels.test.js — the journey as a whole.
const test = require('node:test');
const assert = require('node:assert');
const Game = require('../public/game.js');
const defs = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => require('../public/levels/l' + n + '.js'));
defs.forEach(Game.register);

test('nine levels, registered in order', () => {
  assert.deepStrictEqual(Game.LEVELS.map(L => L.number), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('each level starts where the last one ended, and the last one comes home to Earth', () => {
  assert.strictEqual(defs[0].from, 'EARTH');
  for (let i = 1; i < defs.length; i++) assert.strictEqual(defs[i].from.replace(/^THE /, ''), defs[i - 1].to.replace(/^THE /, ''), 'level ' + (i + 1));
  assert.strictEqual(defs[8].to, 'EARTH');
  // out past every planet, sun-side first, then the Moon and the outer planets in order
  assert.deepStrictEqual(defs.map(L => L.to.replace(/^THE /, '')),
    ['MERCURY', 'VENUS', 'MOON', 'MARS', 'JUPITER', 'SATURN', 'URANUS', 'NEPTUNE', 'EARTH']);
});

test('every level has its own aliens and obstacles', () => {
  const seen = new Map();
  for (const L of defs) for (const k of Object.keys(L.types)) {
    assert.ok(!seen.has(k), k + ' is in level ' + seen.get(k) + ' and level ' + L.number);
    seen.set(k, L.number);
  }
  assert.throws(() => Game.register(Object.assign({}, defs[1], { number: 3 })), /already/);
});

test('it gets progressively harder: more arrivals per second, more firepower, tougher targets', () => {
  const density = defs.map(L => L.spawns.filter(s => s.type !== 'heart').length / L.duration);
  const toughness = defs.map(L => L.spawns.reduce((a, s) => a + (s.type === 'heart' ? 0 : L.types[s.type].hp), 0) / L.duration);
  for (let i = 1; i < defs.length; i++) {
    assert.ok(density[i] > density[i - 1] * 1.02, 'density level ' + (i + 1) + ': ' + density.map(d => d.toFixed(2)));
    assert.ok(toughness[i] > toughness[i - 1], 'toughness level ' + (i + 1) + ': ' + toughness.map(d => d.toFixed(2)));
  }
});
