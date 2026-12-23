// Run: node --test tests/scores.test.js
const test = require('node:test');
const assert = require('node:assert');
const Scores = require('../public/scores.js');

const store = (init) => { const m = Object.assign({}, init); return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };

test('a fresh table is the built-in one: full, sorted, three-letter names', () => {
  const list = Scores.load(store());
  assert.strictEqual(list.length, Scores.MAX);
  list.forEach((e, i) => {
    assert.match(e.name, /^[A-Z]{3}$/);
    if (i) assert.ok(e.score <= list[i - 1].score);
  });
});

test('a score qualifies only if it beats the last place', () => {
  const list = Scores.load(store());
  const low = list[list.length - 1].score;
  assert.strictEqual(Scores.qualifies(list, low + 25), true);
  assert.strictEqual(Scores.qualifies(list, low), false);
  assert.strictEqual(Scores.qualifies(list, 0), false);
});

test('adding a score keeps the table sorted and capped, and reports the rank', () => {
  const list = Scores.load(store());
  const r = Scores.add(list, 'ZED', list[0].score + 100, 3);
  assert.strictEqual(r.rank, 0);
  assert.strictEqual(r.list.length, Scores.MAX);
  assert.deepStrictEqual(r.list[0], { name: 'ZED', score: list[0].score + 100, level: 3 });
  assert.strictEqual(list.length, Scores.MAX, 'the input is not modified');
  const tie = Scores.add(r.list, 'TIE', r.list[0].score, 1);
  assert.strictEqual(tie.rank, 1, 'a tie ranks below the earlier score');
});

test('scores survive a save and load, and bad stored data falls back to the built-in table', () => {
  const st = store();
  const r = Scores.add(Scores.load(st), 'ABC', 99975, 7);
  Scores.save(st, r.list);
  assert.deepStrictEqual(Scores.load(st), r.list);
  for (const bad of ['nope', '{}', '[{"name":"<b>","score":5}]', '[{"name":"ABCD","score":1}]', '[{"name":"ABC","score":"9"}]']) {
    assert.deepStrictEqual(Scores.load(store({ 'sf.scores': bad })), Scores.load(store()), bad);
  }
  const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.strictEqual(Scores.load(throwing).length, Scores.MAX);
  assert.doesNotThrow(() => Scores.save(throwing, r.list));
});

test('initials: up and down cycle a letter, right moves on, Enter on the last letter finishes', () => {
  const e = Scores.entry();
  assert.strictEqual(Scores.entryName(e), 'AAA');
  Scores.entryKey(e, 'ArrowUp');
  assert.strictEqual(Scores.entryName(e), 'BAA');
  Scores.entryKey(e, 'ArrowDown'); Scores.entryKey(e, 'ArrowDown');
  assert.strictEqual(Scores.entryName(e), 'ZAA', 'wraps around');
  Scores.entryKey(e, 'ArrowRight');
  Scores.entryKey(e, 'ArrowUp');
  assert.strictEqual(Scores.entryName(e), 'ZBA');
  Scores.entryKey(e, 'Enter');
  assert.strictEqual(e.pos, 2);
  assert.strictEqual(e.done, false);
  Scores.entryKey(e, 'ArrowLeft');
  assert.strictEqual(e.pos, 1);
  Scores.entryKey(e, 'Space'); Scores.entryKey(e, 'Space');
  assert.strictEqual(e.done, true);
  Scores.entryKey(e, 'ArrowUp');
  assert.strictEqual(Scores.entryName(e), 'ZBA', 'no changes once confirmed');
});

test('initials can simply be typed', () => {
  const e = Scores.entry();
  for (const k of ['KeyS', 'KeyK', 'Backspace', 'KeyA', 'KeyM']) Scores.entryKey(e, k);
  assert.strictEqual(Scores.entryName(e), 'SAM');
  assert.strictEqual(e.done, false, 'still needs Enter');
  Scores.entryKey(e, 'Enter');
  assert.strictEqual(e.done, true);
});
