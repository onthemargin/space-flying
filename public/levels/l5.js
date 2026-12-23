// Space Flying — level 5: Mars to Europa, through the asteroid belt. Rocks that
// shed smaller rocks, tumbling ice, and the belt's pirates: miners with drills,
// gun platforms that park and take aim, and darts that line up and lunge.
// No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  const BREAK_LINE = 0.6;      // big rocks shed their pebbles on crossing this fraction of the width
  const PARK_AT = 0.82, PARK_TIME = 5;

  const types = {
    // alien: belt miner. Slow weave, a straight bolt from its drill every 2.6 s.
    miner5: { w: 20, h: 14, hp: 2, score: 150, hazard: false, move: function (e, s, dt, api) {
      e.x -= 44 * dt;
      e.y = e.y0 + Math.sin(e.age * 1.8 + e.id) * 16;
      if (e.cool === undefined) e.cool = 1.2;
      if (e.x > s.w - 12) return;                       // holds fire until it is on screen
      e.cool -= dt;
      if (e.cool <= 0 && e.x > s.player.x + 30) { e.cool = 2.6; api.fire(s, e, -105, 0); }
    } },
    // alien: gun platform. Flies in, parks on the right, aims three shots, then leaves.
    parker5: { w: 22, h: 16, hp: 4, score: 300, hazard: false, move: function (e, s, dt, api) {
      const stop = Math.round(s.w * PARK_AT);
      if (e.parked === undefined) { e.parked = 0; e.cool = 0.6; }
      if (e.parked <= 0 && e.x > stop) {                // arriving
        e.x = Math.max(stop, e.x - 80 * dt);
        if (e.x > stop) return;
        e.parked = 1e-6; e.bob = 0;
        return;
      }
      if (e.parked < PARK_TIME) {                       // parked: bob and shoot
        e.parked += dt; e.bob += dt;
        e.y = e.y0 + Math.sin(e.bob * 2) * 6;
        e.cool -= dt;
        if (e.cool <= 0) { e.cool = 2.1; api.aim(s, e, 105); }
        return;
      }
      e.x -= 90 * dt;                                   // leaving
    } },
    // alien: dart. Slides level with you for 0.9 s, then lunges in a straight line.
    dart5: { w: 20, h: 8, hp: 1, score: 200, hazard: false, move: function (e, s, dt) {
      if (e.age <= 0.9) {
        e.x -= 50 * dt;
        e.y += Math.max(-70 * dt, Math.min(70 * dt, s.player.y - e.y));
      } else {
        e.x -= 125 * dt;
      }
    } },
    // obstacle: big asteroid. Slow and tough; sheds two pebbles mid-screen unless destroyed first.
    rock5: { w: 28, h: 24, hp: 5, score: 250, hazard: true, move: function (e, s, dt, api) {
      e.x -= 40 * dt;
      e.y = e.y0 + Math.sin(e.age * 0.8 + e.id) * 4;
      if (!e.shed && e.x < s.w * BREAK_LINE) {
        e.shed = true;
        api.spawn(s, 'pebble5', e.x - 8, e.y - 6);
        api.spawn(s, 'pebble5', e.x - 8, e.y + 6);
      }
    } },
    // obstacle: small rock. Quick; odd ones curve down and even ones up, then level out.
    pebble5: { w: 12, h: 10, hp: 1, score: 50, hazard: true, move: function (e, s, dt, api) {
      e.x -= 72 * dt;
      const y = e.y0 + (e.id % 2 ? 1 : -1) * 24 * (1 - Math.exp(-e.age * 1.6));
      e.y = Math.max(api.TOP + 5, Math.min(s.h - api.BOTTOM - 5, y));
    } },
    // obstacle: ice chunk. Drifts on a diagonal and bounces off the top and bottom.
    ice5: { w: 16, h: 16, hp: 3, score: 100, hazard: true, move: function (e, s, dt, api) {
      if (e.dy === undefined) e.dy = (e.id % 2 ? 1 : -1) * 34;
      e.x -= 55 * dt;
      e.y += e.dy * dt;
      const lo = api.TOP + 8, hi = s.h - api.BOTTOM - 8;
      if (e.y < lo) { e.y = lo; e.dy = Math.abs(e.dy); }
      if (e.y > hi) { e.y = hi; e.dy = -Math.abs(e.dy); }
    } },
  };

  // ---- sprites: face left, lit from the top-left ---------------------------------
  function swap(rows, map) {
    return rows.map(function (r) { return r.replace(/./g, function (c) { return map[c] || c; }); });
  }

  const MINER = [
    '.......yYYYYYy......',
    '......yYWWYYYYy.....',
    '.....YYYYYYYYYYy....',
    '......GGGGGGGGg.....',
    '.....HGEEGGGGGg.....',
    '.....GGPEGGGGgg.....',
    '...dSSSSSSSSSSSs.O..',
    '.dDdSWWSSSSSSSSsOYO.',
    'DdDdSSSSRSSRSSSsYYYO',
    '.dDdSSSSSSSSSSSsOYO.',
    '...dsssssssssssD.O..',
    '....sD..sDDs..sD....',
    '...DD...DDDD...DD...',
    '...D.....DD.....D...',
  ];
  const PARKER = [
    '........cCCCCCc.......',
    '.......cCWWCCCCc......',
    '......cCWAAAACCCc.....',
    '......cCAEPAEPACc.....',
    '......cCAAAAAAAcc.....',
    '....HHHMMMMMMMMMMMm...',
    '..HHMMMMMMMMMMMMMMMMm.',
    '.HMMMRMMMMYMMMMRMMMMmm',
    'MMMMMMMMMMMMMMMMMMMmmm',
    '.mmmmmmmmmmmmmmmmmmmm.',
    '...mmmDDDDDDmmmmmm....',
    'WSSSSSSSDDDDDd........',
    'sssssssSDDDDDd........',
    '.......dDDDDDd........',
    '........dDDDd.........',
    '.........ddd..........',
  ];
  const DART = [
    '...........rRRRr....',
    '.......HRRRRRRRRr...',
    '...HHRRRRRRRRRRRrO..',
    'WHRRRRWCCRRRRRRRrOYY',
    'rrRRRRRccRRRRRRrrOYY',
    '...rrRRRRRRRRRrrrO..',
    '.......rrrrRRRrrr...',
    '...........rrrrr....',
  ];
  const ICE = [
    '......WWi.......',
    '.....WWIIi......',
    '....WWIIIii.....',
    '...WWIWIIIii....',
    '..WWIWIIIIiib...',
    '.WWIWIIIIIIiib..',
    'WWIIIIIIWIIiiib.',
    'WIIIIIIWIIIiiibb',
    'IIIIIIWIIIiiiibb',
    'iIIIIIIIIiiiibbb',
    '.iIIIIIIiiiibbb.',
    '..iIIIIiiibibb..',
    '...iIIiiiibbb...',
    '....iiiiibbb....',
    '.....iibbb......',
    '......bbb.......',
  ];
  const PEBBLE = [
    '...LRRRr....',
    '.LLRRRRRr...',
    'LRRRRrRRRr..',
    'LRRdRRRRRrr.',
    'RRRRRRRRRRrd',
    'RRRRRRdRRrrd',
    '.rRRRRRRrrdd',
    '.rrRRRrrrdd.',
    '..rrrrrddd..',
    '....dddd....',
  ];
  const ROCK = [
    '.........LLLRRRRr...........',
    '......LLLRRRRRRRRRrr........',
    '....LLRRRRRRRRRRRRRRrr......',
    '...LLRRRRRRRRrrRRRRRRRr.....',
    '..LLRRRRRRRRrddRRRRRRRrr....',
    '.LLRRRRRRRRRrdLRRRRRRRRrr...',
    '.LRRRRRRRRRRRLLRRRRRRRRRrr..',
    'LLRRRrrrRRRRRRRRRRRRRRRRRrr.',
    'LRRRrdddrRRRRRRRRRRRRRRRRrrd',
    'LRRRrdddLRRRRRRRRRRrrRRRRrrd',
    'LRRRRrLLLRRRRRRRRRrddRRRrrrd',
    'LRRRRRLLRRRRRRRRRRrdLRRRrrrd',
    'RRRRRRRRRRRRRRRRRRRLLRRrrrdd',
    'RRRRRRRRRRRRRRRRRRRRRRRrrrdd',
    '.RRRRRRRRRrrrRRRRRRRRRrrrrdd',
    '.rRRRRRRRrdddrRRRRRRRrrrrdd.',
    '.rRRRRRRRrddLLRRRRRRrrrrddd.',
    '..rRRRRRRRLLLRRRRRRrrrrddd..',
    '..rrRRRRRRRRRRRRRRrrrrrddd..',
    '...rrRRRRRRRRRRRrrrrrrddd...',
    '....rrrRRRRRRRrrrrrrdddd....',
    '......rrrrrrrrrrrrddddd.....',
    '........rrrrrrddddd.........',
    '...........ddddd............',
  ];

  const sprites = {
    miner5: {
      palette: { Y: '#ffd23e', y: '#c48a1c', W: '#fff6c8', G: '#6adf7a', g: '#2c9450', H: '#b8ffb4', E: '#f6f6fb', P: '#1b1230',
        S: '#b9a58c', s: '#7a654e', D: '#4c4a5e', d: '#9aa0b8', R: '#e8405a', O: '#ff9a2e' },
      rows: MINER,
      alt: swap(MINER, { D: 'd', d: 'D', O: 'Y', R: 'W' }).map(function (r, i) { return i < 3 ? MINER[i] : r; }),
    },
    parker5: {
      palette: { C: '#74dcff', c: '#2f8fc4', W: '#f0fbff', A: '#ffb04a', E: '#f6f6fb', P: '#1b1230',
        M: '#a45ae0', m: '#5c2a94', H: '#dcb0ff', R: '#e8405a', Y: '#ffe26a', S: '#c8cee2', s: '#8a90a8', D: '#5a5f7a', d: '#34364a' },
      rows: PARKER,
      alt: PARKER.map(function (r, i) { return i === 7 ? r.replace(/[RY]/g, function (c) { return c === 'R' ? 'Y' : 'R'; }) : r; }),
    },
    dart5: {
      palette: { R: '#f0503c', r: '#96242c', H: '#ffb08a', W: '#fff0e0', C: '#74dcff', c: '#2f8fc4', O: '#ff9a2e', Y: '#fff6c8' },
      rows: DART,
      alt: DART.map(function (r) { return r.replace(/OYY$/, 'OO.').replace(/O\.\.$/, '...'); }),
    },
    rock5: { palette: { R: '#9a8672', r: '#6a5848', L: '#cdbca2', d: '#3e3430' }, rows: ROCK },
    pebble5: { palette: { R: '#a8907a', r: '#70594a', L: '#d8c4a8', d: '#40342e' }, rows: PEBBLE },
    ice5: { palette: { W: '#ffffff', I: '#bfe6ff', i: '#7ab4e6', b: '#3f6cb0' }, rows: ICE },
  };

  // ---- scenery ------------------------------------------------------------------
  // far-off belt rocks: [x fraction, y fraction, size, parallax speed px/s, shade]
  const BELT = [
    [0.05, 0.14, 3, 9, 0], [0.19, 0.72, 5, 14, 1], [0.31, 0.33, 2, 7, 0], [0.44, 0.88, 4, 12, 1],
    [0.52, 0.2, 6, 17, 2], [0.63, 0.55, 3, 9, 0], [0.71, 0.8, 2, 7, 0], [0.8, 0.28, 4, 12, 1],
    [0.9, 0.62, 5, 14, 1], [0.98, 0.1, 2, 7, 0], [0.12, 0.46, 2, 6, 0], [0.37, 0.64, 7, 20, 2],
    [0.58, 0.93, 3, 9, 0], [0.76, 0.42, 2, 6, 0], [0.86, 0.9, 6, 17, 2], [0.26, 0.08, 4, 12, 1],
  ];
  const BELT_COL = [['#2a2630', '#1c1a22'], ['#3a3438', '#26222a'], ['#4a423e', '#2e2a2c']];

  // rust-brown cracks across the ice: [x fraction, depth below the ground line, length, slope]
  const LINEAE = [[0.02, 8, 70, 1], [0.2, 22, 90, -1], [0.38, 12, 60, 1], [0.55, 30, 110, -1], [0.72, 9, 80, 1], [0.88, 24, 70, -1], [0.1, 36, 120, 1], [0.62, 18, 50, 1]];
  // pressure ridges standing on the plain: [x fraction, width, height] — none near the middle
  const RIDGES = [[0.04, 30, 7], [0.17, 22, 11], [0.29, 34, 6], [0.66, 26, 9], [0.79, 36, 12], [0.93, 24, 7]];

  const scene = {
    // Behind the fight. env: { W, H, t, duration, clock, drawPlanet(name, r, cx, cy, flip) }.
    backdrop: function (ctx, env) {
      const W = env.W, H = env.H, t = env.t;
      const u = (t - (env.duration - 28)) / 28;               // Jupiter rises ahead, with Europa beside it
      if (u > 0) {
        const k = Math.min(1.15, u), r = Math.round(Math.min(110, H * 0.42));
        const jx = W + r + 10 - k * (r * 1.25 + 10);
        env.drawPlanet('JUPITER', r, jx, H * 0.52);
        env.drawPlanet('MOON', 5, jx - r - 26 + k * 8, H * 0.3);
      }
      const mx = 30 - t * 13;                                 // Mars falls behind
      if (mx > -60) env.drawPlanet('MARS', 44, mx, H * 0.62, true);
      const span = W + 40;                                    // the belt drifts by, three depths
      const thick = Math.max(0, Math.min(1, t / 6, (env.duration - t) / 10 + 0.35));
      ctx.globalAlpha = 0.9 * thick;
      BELT.forEach(function (b) {
        const sz = b[2], col = BELT_COL[b[4]];
        let x = (b[0] * span - t * b[3]) % span;
        if (x < 0) x += span;
        x = Math.round(x - 20);
        const y = Math.round(22 + b[1] * (H - 40));
        ctx.fillStyle = col[1]; ctx.fillRect(x + 1, y + 1, sz, sz);
        ctx.fillStyle = col[0]; ctx.fillRect(x, y, sz, sz - 1); ctx.fillRect(x + 1, y - 1, Math.max(1, sz - 2), 1);
      });
      ctx.globalAlpha = 1;
    },

    // Europa: where the level ends and the next lifts off. env: { W, H, gy, cam, clock, lifted, drawPlanet }.
    // The rocket stands on the ground line at the middle of the screen.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy, cam = env.cam;
      const r = Math.round(Math.min(64, W * 0.15));
      env.drawPlanet('JUPITER', r, W * 0.79, H * 0.3 + cam * 0.15);          // Jupiter fills the black sky
      env.drawPlanet('MOON', 4, W * 0.2, H * 0.22 + cam * 0.1);              // Io, far off
      if (gy >= H) return;
      ctx.fillStyle = '#dcecfa'; ctx.fillRect(0, gy, W, H - gy);             // the ice plain
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, gy, W, 2);
      ctx.fillStyle = '#c2d8ee'; ctx.fillRect(0, gy + 14, W, H - gy);
      ctx.fillStyle = '#a9c4e2'; ctx.fillRect(0, gy + 30, W, H - gy);
      ctx.fillStyle = '#c2d8ee';                                             // dithered seams between the bands
      for (let x = 0; x < W; x += 16) { ctx.fillRect(x, gy + 12, 8, 2); }
      ctx.fillStyle = '#a9c4e2';
      for (let x = 8; x < W; x += 16) { ctx.fillRect(x, gy + 28, 8, 2); }
      LINEAE.forEach(function (l) {                                          // lineae: stepped rust cracks
        let x = Math.round(W * l[0]), y = gy + l[1];
        for (let n = 0; n < l[2]; n += 10) {
          ctx.fillStyle = '#9a5234'; ctx.fillRect(x + n, y, 11, 1);
          ctx.fillStyle = '#c88a62'; ctx.fillRect(x + n + 2, y + 1, 7, 1);
          if ((n / 10) % 2) y += l[3];
        }
      });
      RIDGES.forEach(function (g) {                                          // ice ridges, lit from the left
        const x = Math.round(W * g[0]), w = g[1], h = g[2];
        for (let i = 0; i < h; i++) {
          const inset = Math.round((i / h) * (w / 2 - 2));
          ctx.fillStyle = '#eaf6ff'; ctx.fillRect(x + inset, gy - 1 - i, w - inset * 2, 1);
          ctx.fillStyle = '#8fb2d8'; ctx.fillRect(x + w - inset - Math.ceil((w - inset * 2) / 3), gy - 1 - i, Math.ceil((w - inset * 2) / 3), 1);
        }
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x + Math.round(w / 2) - 2, gy - h - 1, 3, 1);
        ctx.fillStyle = '#9a5234'; ctx.fillRect(x + 3, gy, w - 6, 1);          // rusty seam at its foot
      });
      ctx.fillStyle = '#ffffff';                                             // glints
      for (let i = 0; i < 9; i++) ctx.fillRect(Math.round(W * (0.06 + i * 0.11)), gy + 5 + (i * 7) % 34, 2, 1);
    },
  };

  const def = {
    number: 5, from: 'MARS', to: 'JUPITER', title: 'THROUGH THE ASTEROID BELT', fromShort: 'MARS', toShort: 'JUPITER',
    go: 'THREAD THE BELT TO JUPITER', reached: 'YOU REACHED JUPITER',
    duration: 75, shot: '#ffb03a',
    types: types,
    sprites: sprites,
    spawns: Game.script(
      // the edge of the belt: loose pebbles
      wave(3, 'pebble5', [0.5]),
      wave(5.5, 'pebble5', [0.3, 0.7], 1.2),
      // miners
      wave(9.5, 'miner5', [0.4]),
      wave(12.5, 'miner5', [0.65, 0.3], 1.4),
      // the first big rock: break it early or dodge what it sheds
      wave(16, 'rock5', [0.5]),
      wave(18, 'pebble5', [0.8]),
      wave(19.5, 'ice5', [0.2]),
      wave(21.5, 'miner5', [0.7]),
      wave(22.5, 'pebble5', [0.4]),
      wave(24.5, 'rock5', [0.3]),
      wave(27, 'dart5', [0.6]),
      wave(29, 'ice5', [0.75, 0.25], 1.2),
      wave(32, 'dart5', [0.3, 0.7], 1.3),
      wave(34.5, 'miner5', [0.5, 0.2], 1),
      wave(36.5, 'heart', [0.5]),
      // deep in the belt: gun platforms park among the rocks
      wave(38.5, 'parker5', [0.35]),
      wave(41, 'pebble5', [0.6, 0.8, 0.2], 0.7),
      wave(43.5, 'rock5', [0.65]),
      wave(45, 'dart5', [0.25]),
      wave(47, 'parker5', [0.7]),
      wave(48, 'miner5', [0.3, 0.5], 1),
      wave(50.5, 'ice5', [0.4, 0.8], 1),
      wave(52.5, 'dart5', [0.5, 0.2, 0.75], 0.9),
      wave(55, 'rock5', [0.3, 0.7], 1.5),
      wave(56.5, 'pebble5', [0.5]),
      wave(58, 'heart', [0.45]),
      wave(58.5, 'parker5', [0.2, 0.8], 1.2),
      wave(60, 'ice5', [0.5]),
      wave(61, 'miner5', [0.5, 0.3, 0.7], 0.8),
      wave(63.5, 'pebble5', [0.2, 0.5, 0.8], 0.6),
      wave(65.5, 'dart5', [0.4, 0.65], 0.8),
      wave(67, 'ice5', [0.3, 0.7], 0.8),
      wave(68.5, 'rock5', [0.5]),
      wave(69.3, 'parker5', [0.25]),
      wave(70.2, 'dart5', [0.6, 0.35], 0.8),
      wave(71.5, 'miner5', [0.5])
    ),
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
