// Space Flying — the top-score table, arcade style: three-letter names.
// No DOM; storage is passed in, so this runs under node for tests.
(function (root) {
  'use strict';
  const KEY = 'sf.scores', MAX = 8;
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // The table a new cabinet ships with.
  const DEFAULTS = [
    ['ACE', 20000, 7], ['NEP', 15000, 6], ['SOL', 11000, 5], ['ORB', 8000, 4],
    ['JET', 5500, 3], ['ION', 3500, 2], ['SKY', 2000, 1], ['PIP', 1000, 1],
  ].map(function (d) { return { name: d[0], score: d[1], level: d[2] }; });

  function valid(e) {
    return e && typeof e.name === 'string' && /^[A-Z]{3}$/.test(e.name) &&
      Number.isInteger(e.score) && e.score >= 0 && Number.isInteger(e.level) && e.level >= 1 && e.level <= 9;
  }
  function copy(e) { return { name: e.name, score: e.score, level: e.level }; }

  function load(storage) {
    try {
      const list = JSON.parse(storage.getItem(KEY));
      if (Array.isArray(list) && list.length && list.length <= MAX && list.every(valid)) return list.map(copy);
    } catch (err) { /* missing, blocked or mangled: use the built-in table */ }
    return DEFAULTS.map(copy);
  }
  function save(storage, list) {
    try { storage.setItem(KEY, JSON.stringify(list)); } catch (err) { /* storage unavailable */ }
  }

  function qualifies(list, score) {
    return score > 0 && (list.length < MAX || score > list[list.length - 1].score);
  }
  // -> { list, rank }: a new table with the score placed below any equal ones.
  function add(list, name, score, level) {
    let rank = 0;
    while (rank < list.length && list[rank].score >= score) rank++;
    const out = list.map(copy);
    out.splice(rank, 0, { name: name, score: score, level: level });
    return { list: out.slice(0, MAX), rank: rank };
  }

  // ---- entering initials: three letters, arrows or typing -------------------
  function entry() { return { letters: [0, 0, 0], pos: 0, done: false }; }
  function entryName(e) { return e.letters.map(function (i) { return A[i]; }).join(''); }
  function entryKey(e, code) {
    if (e.done) return e;
    if (code === 'ArrowUp') e.letters[e.pos] = (e.letters[e.pos] + 1) % 26;
    else if (code === 'ArrowDown') e.letters[e.pos] = (e.letters[e.pos] + 25) % 26;
    else if (code === 'ArrowLeft' || code === 'Backspace') e.pos = Math.max(0, e.pos - 1);
    else if (code === 'ArrowRight') e.pos = Math.min(2, e.pos + 1);
    else if (code === 'Enter' || code === 'Space') { if (e.pos === 2) e.done = true; else e.pos++; }
    else if (/^Key[A-Z]$/.test(code)) { e.letters[e.pos] = A.indexOf(code[3]); e.pos = Math.min(2, e.pos + 1); }
    return e;
  }

  const api = { KEY: KEY, MAX: MAX, load: load, save: save, qualifies: qualifies, add: add,
    entry: entry, entryName: entryName, entryKey: entryKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SFScores = api;
})(typeof window !== 'undefined' ? window : globalThis);
