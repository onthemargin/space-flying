// Space Flying — level 7: Titan to Miranda. The long cold crossing from Saturn to
// Uranus, the ice giant that rolls on its side. Hard: busy and varied, with a cast
// made of ice. No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  const LANES = 5, BLINK = 1.5;
  function laneY(s, api, i) {
    const top = api.TOP + 12, bottom = s.h - api.BOTTOM - 12;
    return top + (bottom - top) * i / (LANES - 1);
  }

  const types = {
    // snowflake drone: harmless on its own, flies in V formations with a slight shimmer
    flake7: { w: 14, h: 14, hp: 1, score: 100, hazard: false, move: function (e, s, dt) {
      e.x -= 78 * dt;
      e.y = e.y0 + Math.sin(e.age * 2.5) * 5;
    } },
    // sideways spinner: rolls up and down in a sharp vertical zigzag
    roller7: { w: 16, h: 16, hp: 2, score: 150, hazard: false, move: function (e, s, dt, api) {
      e.x -= 52 * dt;
      const p = e.age * 0.42 + 0.25, tri = 4 * Math.abs(p - Math.floor(p) - 0.5) - 1;
      e.y = clamp(e.y0 + (e.id % 2 ? 42 : -42) * tri, api.TOP + 8, s.h - api.BOTTOM - 8);
    } },
    // frost wraith: blinks from lane to lane (never onto the rocket), and spits an aimed shard
    wraith7: { w: 18, h: 20, hp: 2, score: 250, hazard: false, move: function (e, s, dt, api) {
      e.x -= 55 * dt;
      const k = Math.floor(e.age / BLINK);
      if (e.blink === undefined) {
        e.blink = 0; e.cd = 2.1;
        e.lane = clamp(Math.round((e.y0 - laneY(s, api, 0)) / (laneY(s, api, 1) - laneY(s, api, 0))), 0, LANES - 1);
      }
      if (k !== e.blink) {
        e.blink = k;
        let lane = (e.lane + 2) % LANES;
        for (let tries = 0; tries < LANES; tries++) {      // not into the rocket's lap
          if (Math.abs(laneY(s, api, lane) - s.player.y) >= 30 || Math.abs(e.x - s.player.x) >= 80) break;
          lane = (lane + 1) % LANES;
        }
        e.lane = lane;
      }
      e.y = laneY(s, api, e.lane);
      e.cd -= dt;
      if (e.cd <= 0 && e.x < s.w - 16 && e.x > s.player.x + 50) { e.cd = 3; api.aim(s, e, 125); }
    } },
    // ice cannon: flies in, holds station on the right and fires fans of three, then leaves
    cannon7: { w: 26, h: 18, hp: 5, score: 400, hazard: false, move: function (e, s, dt, api) {
      const park = s.w * 0.82;
      if (e.cd === undefined) e.cd = 0.4;
      if (e.x > park && e.age < 10) { e.x -= 60 * dt; return; }
      e.x -= (e.age < 10 ? 9 : 85) * dt;
      e.y = e.y0 + Math.sin((e.age - 2) * 0.9) * 10;
      e.cd -= dt;
      if (e.cd <= 0 && e.x > s.player.x + 60) {
        e.cd = 2.2;
        api.fire(s, e, -120, 0); api.fire(s, e, -113, -41); api.fire(s, e, -113, 41);
      }
    } },
    // obstacle: a comet with a fast head that arcs across toward the middle and back
    comet7: { w: 30, h: 10, hp: 2, score: 125, hazard: true, move: function (e, s, dt) {
      e.x -= 150 * dt;
      const dir = e.y0 < s.h / 2 ? 1 : -1;
      e.y = e.y0 + dir * 64 * Math.sin(Math.min(1, e.age / 3.8) * Math.PI);
    } },
    // obstacle: a drifting iceberg, slow and very tough — fly around it
    berg7: { w: 26, h: 30, hp: 7, score: 200, hazard: true, move: function (e, s, dt) {
      e.x -= 26 * dt;
      e.y += e.vy * 0.25 * dt;
    } },
    // obstacle: a frozen mine that bursts into a slow ring of shards when the rocket comes near
    mine7: { w: 14, h: 14, hp: 3, score: 175, hazard: true, move: function (e, s, dt, api) {
      e.x -= 40 * dt;
      e.y = e.y0 + Math.sin(e.age * 1.3 + e.id) * 6;
      if (e.cd === undefined) e.cd = 0;
      e.cd -= dt;
      if (e.cd <= 0 && e.x < s.w - 8 && Math.hypot(e.x - s.player.x, e.y - s.player.y) < 85) {
        e.cd = 3;
        for (let i = 0; i < 6; i++) {
          const a = (i + 0.5) * Math.PI / 3;
          api.fire(s, e, Math.cos(a) * 70, Math.sin(a) * 70);
        }
      }
    } },
  };

  // ---- sprites: '.' is empty, one cell is one pixel, facing left, lit from the top-left
  function rev(r) { return r.split('').reverse().join(''); }
  function mirrorX(rows) { return rows.map(function (r) { return r + rev(r); }); }           // left half -> full
  function mirrorY(rows) { return rows.concat(rows.slice().reverse()); }                      // top half -> full
  function transpose(rows) {
    return rows[0].split('').map(function (_, x) { return rows.map(function (r) { return r[x]; }).join(''); });
  }
  // darken: cells at row >= fromRow, or past the anti-diagonal when diag is set, go through map
  function shade(rows, fromRow, map, diag) {
    return rows.map(function (r, y) {
      return r.split('').map(function (ch, x) {
        const dark = diag ? x + y >= diag : y >= fromRow;
        return dark && map[ch] ? map[ch] : ch;
      }).join('');
    });
  }

  // the right-hand side of a mirrored sprite loses its highlights (the light is on the left)
  function unlight(rows, fromCol, map) {
    return rows.map(function (r) {
      return r.split('').map(function (ch, x) { return x >= fromCol && map[ch] ? map[ch] : ch; }).join('');
    });
  }

  const ICE = { H: '#ffffff', W: '#d8f6ff', C: '#8fd8f0', c: '#4a9ccc', d: '#2a5f96' };
  const DOWN = { H: 'W', W: 'C', C: 'c', c: 'd' };

  const FLAKE = mirrorY(mirrorX([
    '.....cW',
    '.W..W.W',
    '..W..WW',
    'c..W.CW',
    '.W..WCC',
    '..WCCEE',
    'WWWCCEP',
  ]));
  const FLAKE_ALT = mirrorY(mirrorX([
    '......W',
    '.c..c.W',
    '..W..WW',
    '...W.CW',
    '.c..WCC',
    '..WCCEE',
    'WWWCCEE',
  ]));

  const ROLLER_Q = [
    '.....cCC',
    '...cCCWW',
    '..cCWWCC',
    '.cCWCCCC',
    '.CWCCddd',
    'cCWCdDDD',
    'CWCCdDYY',
    'CWCCdDYP',
  ];
  const ROLLER = mirrorY(mirrorX(ROLLER_Q)), ROLLER_SPOKES = { rows: ROLLER, alt: ROLLER.map(function (r, y) {
    return r.split('').map(function (ch, x) {        // the bright band turns from upright to flat
      const band = ch === 'W' ? 'C' : ch;
      return (y === 7 || y === 8) && band === 'C' ? 'W' : band;
    }).join('');
  }) };
  ROLLER_SPOKES.rows = ROLLER.map(function (r) {
    return r.split('').map(function (ch, x) { return (x === 7 || x === 8) && ch === 'C' ? 'W' : ch; }).join('');
  });

  const WRAITH_TOP = [
    '.....wWWW',
    '...wWWWWW',
    '..wWHHWWW',
    '.wWHHWWWW',
    '.wWHWWWWW',
    'wWWWWEEWW',
    'wWWWEPPEW',
    'wWWWEPPEW',
    'wWWWWEEWW',
    'wWWWWWWWb',
    'wWWWWWWbb',
    'wWWWWWWWW',
    '.wWWWWWWW',
    '.wWWWWWWW',
  ];
  const WRAITH = mirrorX(WRAITH_TOP.concat([
    '.wWWbWWWW',
    '.wWWbWWbW',
    '..wWbbWbW',
    '..bW.bWb.',
    '...b.bW..',
    '...b..b..',
  ]));
  const WRAITH_ALT = mirrorX(WRAITH_TOP.concat([
    '.wWWWWbWW',
    '.wWbWWbWW',
    '.wWb.WbbW',
    '.wb..Wb.b',
    '..b..b..b',
    '.....b...',
  ]));

  const CANNON = [
    '..............sSSSSSs.....',
    '...........sSSWWWSSSSSs...',
    '..........sSWWCCCCSSSSSs..',
    '.........sSWCCEECCCSSSSSs.',
    '.........SSWCEPPECCSSSSSSs',
    '.........SSCCCEECCCSSSSSss',
    '.cWC....SSSSCCCCCCSSSSSsDD',
    'cWWWCCCCCCCCSSSSSSSSSRSsDD',
    'WWPPCWWWWWCCCSSSSSSSSSSsDD',
    'WCPPCCCCCCCCCSSSSYSSSSSsDD',
    'cCCCccccccccsSSSSSSSSRssDD',
    '.ccc....ssssssssssssssssDD',
    '.........sssssssssssssssD.',
    '..........DDssssssssssDD..',
    '...........DDDDsssDDDDD...',
    '..........cW..DDDDD..cW...',
    '.........cWC...cWc...WCc..',
    '.........cc....cCc....cc..',
  ];
  const CANNON_ALT = CANNON.map(function (r, y) {
    if (y === 8) return 'HHYYCWWWWWCCCSSSSSSSSSSsDD';
    if (y === 9) return 'WHYYCCCCCCCCCSSSSRSSSSSsDD';
    return r;
  });

  const COMET = shade(mirrorY([
    '.....cWWWc....cc...c.....c....',
    '...cWWWWWWCCCCccccc..cc....c..',
    '..cWHHWWWWWCCCCCCcccccc.cc..c.',
    '.cWHHHWWWWWWCCCCCCCccccccc.cc.',
    'cWHHHHWWWWWWWCCCCCCCCcccccccc.',
  ]), 6, DOWN);
  const COMET_ALT = shade(mirrorY([
    '.....cWWWc.....cc...c.....c...',
    '...cWWWWWWCCCcccccc...cc....c.',
    '..cWHHWWWWWCCCCCcccccc..cc...c',
    '.cWHHHWWWWWWCCCCCCccccccc.cc..',
    'cWHHHHWWWWWWWCCCCCCCcccccccc.c',
  ]), 6, DOWN);

  // The iceberg is cut from its outline: a bright top-left face, a mid face, a shadowed
  // right face, and a few dark cracks.
  const BERG_SPAN = [[9, 13], [8, 15], [7, 16], [6, 17], [5, 19], [4, 21], [3, 22], [3, 23], [2, 23], [1, 24],
    [1, 24], [0, 25], [0, 25], [0, 25], [1, 25], [1, 25], [0, 25], [0, 24], [1, 24], [1, 24],
    [2, 23], [2, 23], [3, 22], [3, 22], [4, 21], [5, 20], [6, 18], [7, 17], [9, 15], [10, 13]];
  const BERG = BERG_SPAN.map(function (span, y) {
    let row = '';
    for (let x = 0; x < 26; x++) {
      if (x < span[0] || x > span[1]) { row += '.'; continue; }
      const ridge = 12 - y * 0.25, shadow = 19 - y * 0.12;     // the two facet edges lean left going down
      let ch = x < ridge ? 'W' : x < shadow ? 'C' : 'c';
      if (x === span[0] && y < 17) ch = 'H';
      if (y <= 1 || (y < 12 && x - span[0] === 1 && x < ridge)) ch = 'H';
      if (y > 16 && x < ridge) ch = 'C';                        // the underside turns away from the light
      if (y > 16 && x >= ridge) ch = x < shadow ? 'c' : 'd';
      if (y > 25) ch = 'd';
      if (x === Math.round(ridge) && y > 2 && y < 26) ch = y > 16 ? 'W' : 'H';     // the ridge catches light
      if ((x === 6 + (y >> 1) && y > 7 && y < 15) || (x === 17 - (y >> 2) && y > 18 && y < 24)) ch = 'd';
      row += ch;
    }
    return row;
  });

  const MINE_Q = [
    '......S',
    '.S...sS',
    '..S.cCC',
    '...cCWC',
    '..cCWCC',
    '.sCWCCR',
    'SSCCCRY',
  ];
  const MINE = unlight(shade(mirrorY(mirrorX(MINE_Q)), 0, { C: 'c', c: 'd', W: 'C', S: 's' }, 17), 7, { W: 'C' });
  const MINE_ALT = MINE.map(function (r) { return r.replace(/Y/g, 'R').replace(/R(?=R)|(?<=R)R/g, 'r'); });

  const sprites = {
    flake7: { palette: { W: '#e8fbff', C: '#8fd8f0', c: '#4a9ccc', E: '#ffffff', P: '#1b2a5a' },
      rows: shade(FLAKE, 0, { W: 'C', C: 'c' }, 17), alt: shade(FLAKE_ALT, 0, { W: 'C', C: 'c' }, 17) },
    roller7: { palette: { W: '#eaffff', C: '#7fe0d8', c: '#2f9aa4', d: '#1f5f7a', D: '#3a3f66', Y: '#ffd95a', P: '#1b1230' },
      rows: shade(ROLLER_SPOKES.rows, 0, { W: 'C', C: 'c', c: 'd' }, 20), alt: shade(ROLLER_SPOKES.alt, 0, { W: 'C', C: 'c', c: 'd' }, 20) },
    wraith7: { palette: { H: '#ffffff', W: '#cfe6ff', w: '#8fb4ec', b: '#5a78c8', E: '#1b1e4a', P: '#7dfff0' },
      rows: unlight(shade(WRAITH, 0, { W: 'w', H: 'W', w: 'b' }, 25), 9, { H: 'W' }),
      alt: unlight(shade(WRAITH_ALT, 0, { W: 'w', H: 'W', w: 'b' }, 25), 9, { H: 'W' }) },
    cannon7: { palette: { S: '#c4cee4', s: '#7f8cb0', D: '#454a70', W: '#eaffff', C: '#7fd4f0', c: '#3a8cc0',
      E: '#b6ffb0', P: '#1b1230', R: '#e8405a', Y: '#ffd95a', H: '#ffffff' }, rows: CANNON, alt: CANNON_ALT },
    comet7: { palette: ICE, rows: COMET, alt: COMET_ALT },
    berg7: { palette: ICE, rows: BERG },
    mine7: { palette: { S: '#dff4ff', s: '#8fa8c8', C: '#7f96c4', c: '#4a5c96', d: '#2c3868', W: '#e8fbff',
      R: '#e8405a', r: '#9a2440', Y: '#ffd95a' }, rows: MINE, alt: MINE_ALT },
  };

  // ---- the script
  // A V of snowflakes, point first: 1, 3 or 5 of them around yc.
  function vee(t, yc, n) {
    let out = wave(t, 'flake7', [yc]);
    for (let i = 1; i <= (n - 1) / 2; i++) out = out.concat(wave(t + i * 0.4, 'flake7', [yc - i * 0.1, yc + i * 0.1]));
    return out;
  }

  const spawns = Game.script(
    vee(3, 0.5, 1),
    vee(5.5, 0.4, 3),
    wave(9.5, 'roller7', [0.3]),
    wave(12, 'roller7', [0.7, 0.4], 1.2),
    wave(15, 'berg7', [0.5]),
    vee(17, 0.6, 5),
    wave(21, 'wraith7', [0.5]),
    wave(23.5, 'wraith7', [0.75]), wave(24, 'roller7', [0.25]),
    wave(26.5, 'mine7', [0.3, 0.7], 1),
    wave(29.5, 'comet7', [0.2]),
    vee(31, 0.5, 3),
    wave(33.5, 'comet7', [0.85, 0.3], 1.2),
    wave(36, 'cannon7', [0.5]),
    wave(38.5, 'mine7', [0.55]), wave(39, 'wraith7', [0.2]),
    wave(40.5, 'heart', [0.6]),
    wave(41, 'roller7', [0.3, 0.7], 0.8),
    // ---- the second half: Uranus fills the sky and everything comes at once
    wave(43.5, 'berg7', [0.3]), vee(44.5, 0.68, 5),
    wave(47.5, 'cannon7', [0.75]), wave(48.5, 'wraith7', [0.3]),
    wave(50, 'comet7', [0.15, 0.85, 0.3], 0.9),
    wave(52.5, 'roller7', [0.2, 0.5, 0.8], 0.7),
    wave(55, 'mine7', [0.35, 0.65], 0.6), wave(56, 'berg7', [0.82]),
    vee(57.5, 0.4, 5),
    wave(60, 'wraith7', [0.3, 0.7], 1),
    wave(62, 'cannon7', [0.25]), wave(63, 'comet7', [0.8]),
    wave(64.5, 'heart', [0.4]),
    wave(65, 'roller7', [0.3, 0.6], 0.7), wave(66, 'mine7', [0.85]),
    vee(67.5, 0.55, 5),
    wave(70, 'cannon7', [0.3, 0.72], 1.5),
    wave(72, 'comet7', [0.2, 0.8], 0.8), wave(73, 'wraith7', [0.5]),
    wave(74.5, 'berg7', [0.35]), wave(75, 'roller7', [0.7, 0.15], 0.7),
    vee(76.5, 0.6, 5),
    wave(78.5, 'mine7', [0.5]), wave(79, 'wraith7', [0.25, 0.75], 0.8),
    wave(80, 'comet7', [0.3, 0.75], 0.7), vee(81.2, 0.5, 1)
  );

  // ---- scenery
  const MOTES = [[0.05, 0.2, 7], [0.18, 0.72, 11], [0.3, 0.38, 5], [0.42, 0.86, 9], [0.55, 0.14, 6], [0.63, 0.55, 12],
    [0.74, 0.3, 8], [0.82, 0.78, 5], [0.9, 0.46, 10], [0.97, 0.1, 7], [0.24, 0.52, 4], [0.68, 0.92, 6]];
  const CHEVRONS = [[0.04, 12], [0.2, 26], [0.33, 10], [0.56, 24], [0.7, 9], [0.86, 22]];
  // cliff steps from the screen edge inward: [width as a fraction of W, height in px]
  const SCARP = [[0.05, 78], [0.085, 60], [0.12, 41], [0.15, 25], [0.175, 12]];

  function cliff(ctx, W, gy, right) {
    for (let i = 0; i < SCARP.length; i++) {
      const w = Math.round(W * SCARP[i][0]), h = SCARP[i][1], x = right ? W - w : 0;
      const prev = i ? Math.round(W * SCARP[i - 1][0]) : 0;
      ctx.fillStyle = right ? '#8d9bb0' : '#b4c0cf'; ctx.fillRect(x, gy - h, w, h);            // the step
      ctx.fillStyle = '#eef6fb'; ctx.fillRect(x, gy - h, w, 2);                                // frosted lip
      const fx = right ? W - w : w - 3;                                                        // its sheer face
      ctx.fillStyle = right ? '#dfe9f2' : '#66728c'; ctx.fillRect(fx, gy - h + 2, 3, h - 2);
      ctx.fillStyle = right ? '#66728c' : '#8d9bb0';                                           // grooves down the wall
      const gx = right ? W - prev - Math.round((w - prev) / 2) - 1 : prev + Math.round((w - prev) / 2) - 2;
      ctx.fillRect(gx, gy - h + 5, 1, Math.max(2, h - 9));
      if (h > 30) ctx.fillRect(gx + (right ? -4 : 4), gy - h + 12, 1, Math.round(h * 0.4));
    }
  }

  const scene = {
    // Behind the fight. env: { W, H, t, duration, clock, drawPlanet(name, r, cx, cy, flip) }.
    backdrop: function (ctx, env) {
      const W = env.W, H = env.H, t = env.t;
      const sr = 2 * Math.round((30 - t * 1.3) / 2);                // Saturn shrinks away behind
      const sx = W * 0.3 - t * 20;
      if (sr >= 6 && sx > -sr * 2.2) env.drawPlanet('SATURN', sr, sx, H * 0.4, true);
      const u = Math.min(1, (t - env.duration * 0.5) / (env.duration * 0.5));
      if (u > 0) {                                                  // Uranus swells ahead, pale and cold
        const ur = 2 * Math.round((8 + u * 32) / 2);
        env.drawPlanet('URANUS', ur, W + 30 - u * (W * 0.24 + 30), H * 0.42);
      }
      ctx.globalAlpha = 0.3;                                        // far-off ice motes, drifting by
      ctx.fillStyle = '#bfe6f2';
      MOTES.forEach(function (m) {
        const span = W + 20, x = ((m[0] * span - t * m[2]) % span + span) % span - 10;
        ctx.fillRect(Math.round(x), Math.round(H * m[1]), m[2] > 8 ? 2 : 1, 1);
      });
      const c = (t % 40) / 16;                                      // now and then, a distant comet
      if (c < 1) {
        const cx = Math.round(W * (0.95 - c * 0.7)), cy = Math.round(H * (0.12 + c * 0.16));
        ctx.fillStyle = '#eaffff'; ctx.fillRect(cx, cy, 2, 2);
        ctx.fillStyle = '#8fd8f0'; ctx.fillRect(cx + 2, cy - 1, 4, 1); ctx.fillRect(cx + 6, cy - 2, 5, 1);
        ctx.fillStyle = '#4a9ccc'; ctx.fillRect(cx + 11, cy - 3, 6, 1);
      }
      ctx.globalAlpha = 1;
    },

    // Miranda: where this level lands and the next lifts off. env: { W, H, gy, cam, clock, lifted, drawPlanet }.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy;
      env.drawPlanet('URANUS', 38, W * 0.74, H * 0.3 + env.cam * 0.15);
      if (gy >= H) return;
      ctx.fillStyle = '#c3ced9'; ctx.fillRect(0, gy, W, H - gy);       // grey-white ice
      ctx.fillStyle = '#a9b6c6'; ctx.fillRect(0, gy + 30, W, H - gy);
      ctx.fillStyle = '#eef6fb'; ctx.fillRect(0, gy, W, 2);
      CHEVRONS.forEach(function (c) {                                  // grooved chevron terrain
        const x = Math.round(W * c[0]), y = gy + c[1];
        for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) {
          ctx.fillStyle = k ? '#eef6fb' : '#7f8ca6';
          ctx.fillRect(x + i * 4, y + i + k * 4, 4, 1);
          ctx.fillRect(x + 36 - i * 4, y + i + k * 4, 4, 1);
        }
      });
      ctx.fillStyle = '#8d9bb0';                                       // a few low ice hummocks
      [[0.26, 14, 3], [0.38, 8, 2], [0.62, 10, 2], [0.72, 16, 4]].forEach(function (b) {
        const x = Math.round(W * b[0]);
        ctx.fillRect(x, gy - b[2], b[1], b[2]); ctx.fillRect(x + 2, gy - b[2] - 1, b[1] - 5, 1);
      });
      cliff(ctx, W, gy, false);                                        // Miranda's giant scarps
      cliff(ctx, W, gy, true);
    },
  };

  const def = {
    number: 7, from: 'SATURN', to: 'URANUS', title: 'THE COLD ROAD TO URANUS', fromShort: 'SATURN', toShort: 'URANUS',
    go: 'CROSS THE COLD TO URANUS', reached: 'YOU REACHED URANUS',
    duration: 85, shot: '#6ff2ff',
    types: types,
    sprites: sprites,
    spawns: spawns,
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
