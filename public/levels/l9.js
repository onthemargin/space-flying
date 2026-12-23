// Space Flying — level 9, the finale: Triton home to Earth. The armada throws
// everything it has, the planets flash past in reverse, and a mothership blocks
// the way just before Earth. Same shape as l1.js: this level's own cast (rules
// and sprites), the scripted arrivals, and the scenery. No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  // ---------------------------------------------------------------- rules

  // True once every `period` seconds; e.fire counts down (the engine starts it at 0.6).
  function ready(e, dt, period) {
    e.fire -= dt;
    if (e.fire > 0) return false;
    e.fire = period;
    return true;
  }
  function clampY(e, s, api, h) {
    e.y = Math.max(api.TOP + h / 2, Math.min(s.h - api.BOTTOM - h / 2, e.y));
  }
  // n shots spread evenly over `arc` radians around the line to the player.
  function fan(e, s, api, n, arc, speed) {
    const a = Math.atan2(s.player.y - e.y, s.player.x - e.x);
    for (let i = 0; i < n; i++) {
      const b = a + (n === 1 ? 0 : (i / (n - 1) - 0.5) * arc);
      api.fire(s, e, Math.cos(b) * speed, Math.sin(b) * speed);
    }
  }

  const BOSS = { park: 0.8, stay: 18, p2: 0.6, p3: 0.25, escorts: 4 };

  const types = {
    // elite interceptor: fast and straight with a nervous shimmy; comes in tight formations
    lancer9: { w: 20, h: 10, hp: 1, score: 150, hazard: false, move: function (e, s, dt) {
      e.x -= 165 * dt;
      e.y = e.y0 + Math.sin(e.age * 6 + e.id) * 4;
    } },
    // bomber: lumbers across and lays up to three mines behind it
    bomber9: { w: 28, h: 17, hp: 4, score: 300, hazard: false, move: function (e, s, dt, api) {
      e.x -= 58 * dt;
      e.y = e.y0 + Math.sin(e.age * 1.1) * 6;
      e.bay = (e.bay === undefined ? 1.6 : e.bay) - dt;
      e.laid = e.laid || 0;
      if (e.bay <= 0 && e.laid < 3 && e.x < s.w - 24 && e.x > s.w * 0.3) {
        e.bay = 2.3;
        if (api.spawn(s, 'mine9', e.x + 4, e.y + 14)) e.laid++;
      }
    } },
    // flanker: streaks past, loops round behind you, comes back firing, then turns for the exit
    flanker9: { w: 20, h: 14, hp: 2, score: 250, hazard: false, move: function (e, s, dt, api) {
      const R = 22, TURN = 0.75;
      if (e.leg === undefined) { e.leg = 0; e.dir = e.y0 > (s.h + api.TOP - api.BOTTOM) / 2 ? -1 : 1; }
      if (e.leg === 0) {                                   // run in
        e.x -= 150 * dt;
        if (e.x <= s.w * 0.12) { e.leg = 1; e.cx = e.x; e.cy = e.y + e.dir * R; e.a = 0; }
      } else if (e.leg === 1 || e.leg === 3) {             // half loops
        const side = e.leg === 1 ? -1 : 1, d = e.leg === 1 ? e.dir : -e.dir;
        e.a = Math.min(Math.PI, e.a + Math.PI / TURN * dt);
        e.x = e.cx + side * Math.sin(e.a) * R;
        e.y = e.cy - d * Math.cos(e.a) * R;
        if (e.a >= Math.PI) { e.leg++; e.fire = 0.5; }
      } else if (e.leg === 2) {                            // back the way it came
        e.x += 95 * dt;
        if (ready(e, dt, 1.2)) api.aim(s, e, 150);
        if (e.x >= s.w * 0.58) { e.leg = 3; e.cx = e.x; e.cy = e.y - e.dir * R; e.a = 0; }
      } else {
        e.x -= 160 * dt;                                   // and out
      }
    } },
    // shield-bearer: slow and very tough, slides in front of your guns to cover whatever follows it
    warden9: { w: 16, h: 24, hp: 9, score: 250, hazard: false, move: function (e, s, dt, api) {
      e.x -= 52 * dt;
      e.y += Math.max(-26 * dt, Math.min(26 * dt, s.player.y - e.y));
      clampY(e, s, api, 24);
    } },
    // gunship: takes up station on the right, fires fans of three, then pushes through
    gunship9: { w: 30, h: 20, hp: 6, score: 400, hazard: false, move: function (e, s, dt, api) {
      const station = s.w * 0.76 - (e.id % 3) * 24;
      if (e.held === undefined) e.held = 0;
      if (e.held === 0 && e.x > station) { e.x -= 80 * dt; return; }
      e.held += dt;
      if (e.held < 5.5) {
        e.y = e.y0 + Math.sin(e.held * 1.3) * 16;
        clampY(e, s, api, 20);
        if (ready(e, dt, 1.7)) { api.fire(s, e, -140, -38); api.fire(s, e, -145, 0); api.fire(s, e, -140, 38); }
      } else {
        e.x -= 120 * dt;
      }
    } },
    // the mothership: flies in, parks on the right bobbing, and gets nastier as it is hurt.
    // Unbeaten after BOSS.stay seconds it gives up and falls away astern, off the left edge.
    mothership9: { w: 64, h: 48, hp: 50, score: 5000, hazard: false, boss: true, move: function (e, s, dt, api) {
      const T = types.mothership9;
      // 0.8 of the way across, but never where the rocket could reach it and ram it
      const park = Math.max(s.w * BOSS.park, s.w * 0.7 + T.w / 2 + 22);
      if (e.on === undefined) { e.on = -1; e.sent = 0; e.pod = 2; e.flip = 0; e.v = 0; }
      if (e.on < 0) {                                      // flying in
        e.x -= 70 * dt;
        if (e.x <= park) { e.x = park; e.on = 0; e.fire = 0.9; }
        return;
      }
      e.on += dt;
      if (e.on >= BOSS.stay) {                             // retreat: hold fire, hold height, fall behind
        e.v = Math.min(180, e.v + 150 * dt);
        e.x -= e.v * dt;
        return;
      }
      const room = (s.h - api.TOP - api.BOTTOM - T.h) / 2 - 4;
      e.y = e.y0 + Math.sin(e.on * 0.9) * Math.min(62, room) * Math.min(1, e.on / 2);
      clampY(e, s, api, T.h);
      const hurt = e.hp / T.hp;
      if (hurt > BOSS.p2) {                                // phase 1: a pair of aimed shots
        if (ready(e, dt, 1.3)) { api.aim(s, e, 160); api.aim(s, e, 118); }
      } else if (hurt > BOSS.p3) {                         // phase 2: fans of five
        if (ready(e, dt, 1.5)) fan(e, s, api, 5, 1.1, 140);
      } else {                                             // phase 3: quick volleys, and it launches escorts
        if (ready(e, dt, 0.95)) {
          e.flip = 1 - e.flip;
          fan(e, s, api, e.flip ? 3 : 4, e.flip ? 0.5 : 1.2, 170);
        }
        e.pod -= dt;
        if (e.pod <= 0 && e.sent < BOSS.escorts) {
          e.pod = 2.4;
          if (api.spawn(s, 'lancer9', e.x - 24, e.y + (e.sent % 2 ? 30 : -30))) e.sent++;
        }
      }
    } },
    // obstacle: a drifting mine. Dropped ones sink out of the bomb bay first.
    mine9: { w: 12, h: 12, hp: 2, score: 50, hazard: true, move: function (e, s, dt, api) {
      if (e.dropped === undefined) e.dropped = e.x < s.w;
      e.x -= 44 * dt;
      if (e.dropped) e.y += 44 * Math.max(0, 1 - e.age / 1.4) * dt;
      else e.y = e.y0 + Math.sin(e.age * 1.6 + e.id) * 4;
      clampY(e, s, api, 12);
    } },
    // obstacle: the hulk of a wrecked ship, slow and very tough
    hulk9: { w: 36, h: 20, hp: 8, score: 100, hazard: true, move: function (e, s, dt, api) {
      e.x -= 36 * dt;
      e.y += e.vy * 0.5 * dt;
      clampY(e, s, api, 20);
    } },
    // obstacle: a blob of hot plasma thrown off by the Sun, weaving wide and fast
    flare9: { w: 16, h: 16, hp: 3, score: 75, hazard: true, move: function (e, s, dt, api) {
      e.x -= 105 * dt;
      e.y = e.y0 + Math.sin(e.age * 3 + e.id * 2) * 26;
      clampY(e, s, api, 16);
    } },
  };

  // ---------------------------------------------------------------- sprites
  // Character grids, one cell per pixel, facing left, lit from the top-left.

  function mirrorY(top) { return top.concat(top.slice().reverse()); }
  // Swap palette keys in rows[from..]: the shadowed underside, or a blinking light.
  function remap(rows, from, map) {
    return rows.map(function (row, y) {
      return y < from ? row : row.split('').map(function (ch) { return map[ch] || ch; }).join('');
    });
  }
  const BLINK = { O: 'Y', Y: 'O' };

  const LANCER = remap(mirrorY([
    '..HHRRr.....rrRRr...',
    '....HRRRRrrRRRRRr...',
    '......HRRRRRRRRRrO..',
    '...HHRRRCCRRRRRrrOY.',
    'HHRRRRRCPPCRRRRrrOYY',
  ]), 6, { R: 'r', H: 'R' });

  const BOMBER = [
    '..............gGGGGg........',
    '...........LLGGGGGGGGg......',
    '........LLGGGGGGGGGGGGGg....',
    '.....LLGGGGGGGGGGGGGGGGGgg..',
    '...LGGCCCGGGGGGGGGGGGGGGGgOY',
    '..LGCCWCCGGGGgGGGGGgGGGGGgOY',
    '.LGGCWCCCGGGGgGGGGGgGGGGGgg.',
    'LGGGCCCCGGGGGgGGGGGgGGGGGgOY',
    'LGGGGGGGGGGGGgGGGGGgGGGGGgOY',
    'GGGRGGGGRGGGGgGGRGGgGGGGggg.',
    'gGGGGGGGGGGGGGGGGGGGGGGGgg..',
    'gggggggggggggggggggggggg....',
    '.gDDDDDDDDDDDDDDDDDDDDg.....',
    '..gDMMMDDDMMMDDDMMMDDg......',
    '...gMRMMgDMRMMgDMRMMg.......',
    '....MMMM..MMMM..MMMM........',
    '.....MM....MM....MM.........',
  ];

  const FLANKER = remap(mirrorY([
    '..........ttTTTTt...',
    '.......tTTTTTTt.....',
    '.....HTTTTTt........',
    '...HTTTTTTt.........',
    '..HTTTEETTTtt.......',
    '.HTTTEPPETTTTttOY...',
    'HHTTTTEETTTTTTttOYY.',
  ]), 8, { T: 't', H: 'T' });

  const WARDEN = remap(mirrorY([
    '....BBb.........',
    '...BBb..........',
    '..LBBb..........',
    '..LBb...........',
    '.LBBb....ssSs...',
    '.LBBb..sSSSSSs..',
    '.LBb..sSSSSSSSs.',
    'LBBb.sSSWSSSSSsO',
    'LBBb.SSWSSEESSsO',
    'LBBbsSSSSEPPESsY',
    'LBBbsSSSSEPPESsY',
    'LBBbSSSSSSEESSsO',
  ]), 14, { S: 's', W: 'S', L: 'B' });
  // the shield shimmers
  const WARDEN_ALT = WARDEN.map(function (row, y) {
    return row.split('').map(function (ch, x) { return ch === 'B' && (x + y) % 3 === 0 ? 'L' : ch; }).join('');
  });

  const GUNSHIP = remap(mirrorY([
    '..............pPPPPPPp........',
    '...........pPPPPPPPPPPPp......',
    '....DDDDDDPPPPPPPPPPPPPPp.....',
    '....YDDDDPPHPPPPPPPPPPPPPpp...',
    '.......HPPPPPPPPpPPPPPPPPPpO..',
    '.....HPPPPCCCPPPPpPPPPPPPPpOY.',
    '...HPPPPPCCWCCPPPpPPPPPPPPpOYY',
    '..HPPPPPPCWCCCPPPpPPRPPPPPpO..',
    'DDDDDDPPPPCCCPPPPpPPPPPPPPpp..',
    'YDDDDDDPPPPPPPPPPpPPPPPPPPpOYY',
  ]), 11, { P: 'p', H: 'P', W: 'C' });

  const MINE = [
    '.....SS.....',
    '.S..sMMs..S.',
    '..SMMMMMMS..',
    '..MLMMMMMm..',
    '.sMLMRRMMms.',
    'SMMMRYYRMmmS',
    'SMMMRYYRMmmS',
    '.sMMMRRMmms.',
    '..MMMMMmmm..',
    '..SmMMmmmS..',
    '.S..smms..S.',
    '.....SS.....',
  ];

  const HULK = remap([
    '..........ssSSSSSs..................',
    '.......sSSSSSSSSSSSs......sSs.......',
    '.....sSSWSSSSSSSSSSSSs..sSSSSs......',
    '....SSWSSSSOSSSSSSSSSSssSSSSSSs.....',
    '...SSSSSSSSSSSSSssSSSSSSSSSSSSSs....',
    '..SSSSDDSSSSSSSs..sSSSSSSSOSSSSSs...',
    '.SSSSDDDDSSSSSs....sSSSSSSSSSSSSSs..',
    '.SSSSDDDDSSSSSSs..sSSSSSDDDSSSSSSSs.',
    'SSWSSSDDSSSSSSSSSSSSSSSDDDDDSSSSSSSs',
    'SSSSSSSSSSOSSSSSSSSSSSSSDDDSSSSSSSSs',
    'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSOSSSs',
    'sSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSss',
    'sSSSOSSSSSSSDDSSSSSSSSSSSSSSSSSSSss.',
    '.sSSSSSSSSSDDDDSSSSSSSOSSSSSSSSSss..',
    '.ssSSSSSSSSSDDSSSSSSSSSSSSSSSSsss...',
    '..ssSSSSSSSSSSSSSss..ssSSSSSSsss....',
    '...sssSSSSSSSSSss......sSSSSss......',
    '.....ssSSSSSSSss........ssss........',
    '......sssSSSsss.....................',
    '........sssss.......................',
  ], 11, { S: 's', s: 'd', W: 'S' });

  const FLARE = [
    '......oOOo......',
    '...o.oOOOOo.o...',
    '..oOOOOYYOOOo...',
    '.oOOYYYYYYOOOo..',
    '.OOYYYWWYYYOOo.o',
    'oOYYWWWWWYYOOOo.',
    'OOYYWWWWWWYYOOOo',
    'OOYWWWWWWWYYOOoo',
    'OOYYWWWWWWYYOOO.',
    'oOYYWWWWWYYYOOoo',
    '.OOYYYWWYYYOOOo.',
    '.oOOYYYYYYOOOo..',
    '..oOOOYYYOOOo.o.',
    '...oOOOOOOoo....',
    '.o...oOOOo......',
    '......oo........',
  ];

  // The mothership is too big to type out: it is painted from shapes, then shaded.
  function mothership(frame) {
    const w = 64, h = 48, g = [];
    for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
    const at = function (x, y) { return x >= 0 && x < w && y >= 0 && y < h ? g[y][x] : '.'; };
    const put = function (x, y, ch) { if (x >= 0 && x < w && y >= 0 && y < h) g[y][x] = ch; };
    const rect = function (x, y, rw, rh, ch) { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) put(i, j, ch); };
    const oval = function (cx, cy, rx, ry, ch, y0, y1) {
      for (let j = Math.max(0, y0 === undefined ? 0 : y0); j <= Math.min(h - 1, y1 === undefined ? h - 1 : y1); j++) {
        for (let i = 0; i < w; i++) {
          const dx = (i - cx) / rx, dy = (j - cy) / ry;
          if (dx * dx + dy * dy <= 1) put(i, j, ch);
        }
      }
    };

    // masts
    rect(41, 1, 1, 5, 'D'); put(41, 0, frame ? 'Y' : 'R');
    rect(47, 3, 1, 4, 'D'); put(47, 2, 'S');
    // keel, belly turrets and tail fin
    rect(24, 38, 24, 6, 'S'); rect(29, 44, 14, 2, 'S'); rect(33, 46, 7, 2, 'S');
    rect(11, 35, 8, 6, 'S'); rect(8, 38, 4, 2, 'D');           // forward belly gun
    rect(50, 35, 8, 6, 'S'); rect(47, 38, 4, 2, 'D');           // aft belly gun
    // the hull: a long saucer with a two-pronged prow
    oval(33.5, 27, 30.5, 13.5, 'S');
    rect(0, 21, 9, 3, 'S'); rect(0, 31, 9, 3, 'S');
    rect(2, 20, 6, 1, 'S'); rect(2, 34, 6, 1, 'S');
    // the maw between the prongs, glowing
    for (let j = 24; j <= 30; j++) {
      const depth = 11 - Math.abs(j - 27) * 2;
      for (let i = 0; i < depth; i++) put(i, j, '.');
      put(depth, j, 'R'); put(depth + 1, j, j === 27 ? 'Y' : 'R');
      if (Math.abs(j - 27) <= 1) put(depth + 2, j, frame ? 'R' : 'Y');
    }
    // shading: lit rim above, shadow below
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if (g[j][i] !== 'S') continue;
        if (at(i, j - 1) === '.' || (at(i - 1, j) === '.' && j < 27)) g[j][i] = 'W';
        else if (at(i, j + 1) === '.' || (at(i + 1, j) === '.' && j > 20)) g[j][i] = 'D';
        else if (j >= 31) g[j][i] = 's';
      }
    }
    // hull plating: seams, and a painted stripe
    for (let j = 15; j < 40; j++) {
      for (let i = 14; i < 60; i += 9) if (at(i, j) === 'S' || at(i, j) === 's') put(i, j, j < 31 ? 's' : 'D');
    }
    for (let i = 10; i < 58; i++) {
      if (at(i, 21) === 'S') put(i, 21, 'P');
      if (at(i, 22) === 'S') put(i, 22, 'p');
      if (at(i, 34) === 's') put(i, 34, 'D');
    }
    // glowing ports along the waist
    for (let i = 17, n = 0; i < 58; i += 6, n++) {
      const lit = (n + frame) % 2 ? 'Y' : 'O';
      put(i, 26, lit); put(i + 1, 26, lit); put(i, 27, lit); put(i + 1, 27, 'O');
    }
    // lower ports, smaller and red
    for (let i = 20; i < 52; i += 8) { put(i, 36, 'R'); put(i + 1, 36, 'R'); }
    // the bridge dome, on a collar
    oval(36, 15, 12, 10.5, 'C', 0, 14);
    for (let j = 4; j <= 14; j++) {
      for (let i = 20; i < 52; i++) {
        if (g[j][i] !== 'C') continue;
        const dx = (i - 36) / 12, dy = (j - 1 - 15) / 10.5;
        if (dx * dx + dy * dy > 1) g[j][i] = 'G';                 // the rim catches the light
        else if (i > 42 + (j - 9) * 0.5) g[j][i] = 'c';
      }
    }
    rect(28, 7, 2, 1, 'G'); rect(27, 8, 2, 3, 'G'); rect(30, 6, 3, 1, 'G');     // glint
    rect(34, 11, 2, 3, 'D'); rect(38, 11, 2, 3, 'D'); rect(34, 10, 6, 1, 'D');  // the commander, in silhouette
    rect(35, 12, 1, 1, 'R'); rect(38, 12, 1, 1, 'R');
    rect(23, 15, 27, 1, 'D'); rect(22, 16, 29, 1, 's');
    // engines
    for (let j = 21; j <= 33; j++) {
      if (j % 4 === 3) continue;
      const far = at(62, j) !== '.' ? 62 : 61;
      put(far, j, 'O'); put(far + 1, j, (j + frame) % 2 ? 'Y' : 'O');
    }
    return g.map(function (row) { return row.join(''); });
  }

  const sprites = {
    lancer9: {
      palette: { R: '#ff5a5a', r: '#a82038', H: '#ffc8b8', C: '#74f0ff', P: '#1b1230', O: '#ff9a2e', Y: '#fff6c8' },
      rows: LANCER, alt: remap(LANCER, 0, BLINK),
    },
    bomber9: {
      palette: { G: '#9aa84e', g: '#56642c', L: '#dce89a', D: '#2a3018', C: '#74dcff', W: '#e8fbff', O: '#ff9a2e',
        Y: '#ffd95a', M: '#4a4e68', R: '#e8405a' },
      rows: BOMBER, alt: remap(BOMBER, 0, { O: 'Y', Y: 'O', R: 'Y' }),
    },
    flanker9: {
      palette: { T: '#3fe0c0', t: '#1a8a7a', H: '#c8fff2', E: '#f6f6fb', P: '#1b1230', O: '#ff9a2e', Y: '#fff6c8' },
      rows: FLANKER, alt: remap(FLANKER, 0, BLINK),
    },
    warden9: {
      palette: { B: '#4a8cff', b: '#1b3aa0', L: '#b8e4ff', S: '#c8cee2', s: '#6a7090', W: '#f6f6fb', E: '#ffd95a',
        P: '#1b1230', O: '#ff9a2e', Y: '#fff6c8' },
      rows: WARDEN, alt: WARDEN_ALT,
    },
    gunship9: {
      palette: { P: '#a468f0', p: '#5c2e9c', H: '#e6ccff', D: '#4a4e68', C: '#74dcff', W: '#e8fbff', R: '#e8405a',
        O: '#ff9a2e', Y: '#ffd95a' },
      rows: GUNSHIP, alt: remap(GUNSHIP, 0, { O: 'Y', Y: 'O', R: 'Y' }),
    },
    mothership9: {
      palette: { S: '#9aa3c0', W: '#e4e9f8', s: '#5c6488', D: '#2e3350', C: '#58e0f0', c: '#1f8fb0', G: '#e8fbff',
        Y: '#ffd95a', O: '#ff9a2e', R: '#ff4a5a', P: '#c2409a', p: '#7a2468' },
      rows: mothership(0), alt: mothership(1),
    },
    mine9: {
      palette: { M: '#5a6078', m: '#33384c', L: '#aab0c8', S: '#c8cee2', s: '#6a7090', R: '#e8405a', Y: '#ffd95a' },
      rows: MINE, alt: remap(MINE, 0, { R: 'Y', Y: 'R' }),
    },
    hulk9: {
      palette: { S: '#9aa0b4', s: '#5e6480', d: '#3a3f55', W: '#dfe3f0', D: '#1b1230', O: '#c9783a' },
      rows: HULK,
    },
    flare9: {
      palette: { O: '#ff8a2e', o: '#c8402a', Y: '#ffd95a', W: '#fff6c8' },
      rows: FLARE, alt: FLARE.slice().reverse(),
    },
  };

  // ---------------------------------------------------------------- scenery

  const SKY = ['#16235f', '#1f3a8f', '#2c5cc4', '#4a86e0', '#79b4f2', '#a9d8fb'];
  const CLOUDS = [[0.12, 70, 34], [0.7, 48, 46], [0.86, 110, 28], [0.3, 130, 40]];
  // The planets on the way in: [name, radius, t in, t out, height, half-width in radii].
  const PASSES = [
    ['URANUS', 22, 15, 30, 0.3, 1],
    ['SATURN', 17, 30, 45, 0.64, 2.1],
    ['JUPITER', 42, 45, 60, 0.38, 1],
    ['MARS', 14, 60, 75, 0.7, 1],
  ];
  const SHIRTS = ['#e8405a', '#ffd95a', '#4a8cff', '#f6f6fb', '#ff9a2e', '#c05ae8', '#3fe0c0'];
  const SKIN = ['#f2c8a0', '#c68a5a', '#8a5a3a', '#ffe0c0'];
  const FLAGS = ['#e8405a', '#ffd95a', '#f6f6fb', '#4a8cff'];
  const SPARKS = ['#ffd95a', '#ff6ad0', '#74f0ff', '#b6ffb0'];
  // 3x5 letters for the banner, one string per row
  const TINY = {
    W: ['#.#', '#.#', '#.#', '###', '#.#'], E: ['###', '#..', '##.', '#..', '###'], L: ['#..', '#..', '#..', '#..', '###'],
    C: ['###', '#..', '#..', '#..', '###'], O: ['###', '#.#', '#.#', '#.#', '###'], M: ['#.#', '###', '###', '#.#', '#.#'],
    H: ['#.#', '#.#', '###', '#.#', '#.#'], ' ': ['...', '...', '...', '...', '...'],
  };
  const BANNER = 'WELCOME HOME';

  // Each run of lit cells is one rectangle.
  function tinyText(ctx, text, x, y) {
    for (let r = 0; r < 5; r++) {
      let row = '';
      for (const ch of text) row += TINY[ch][r] + '.';
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== '#') continue;
        let j = i;
        while (row[j + 1] === '#') j++;
        ctx.fillRect(x + i, y + r, j - i + 1, 1);
        i = j;
      }
    }
  }

  // One little person standing on the ground line, cheering in time with the clock.
  function person(ctx, x, gy, i, clock) {
    const tall = 4 + (i * 7) % 3, up = Math.floor(clock * 4 + i * 1.7) % 2, hop = (i % 4 === 0 && up) ? 1 : 0;
    const top = gy - tall - 2 - hop;
    ctx.fillStyle = SHIRTS[(i * 5 + 2) % SHIRTS.length];
    ctx.fillRect(x, top + 2, 3, tall);
    if (up) { ctx.fillRect(x - 1, top, 1, 3); ctx.fillRect(x + 3, top, 1, 3); }      // arms up
    else ctx.fillRect(x - 1, top + 3, 5, 1);                                         // arms out
    ctx.fillStyle = SKIN[(i * 3) % SKIN.length];
    ctx.fillRect(x, top, 3, 2);
  }

  // A string of flags from pole to pole, sagging in the middle.
  function bunting(ctx, x0, x1, y, step, clock) {
    ctx.fillStyle = '#5a5f7a';
    ctx.fillRect(x0, y, 2, 30); ctx.fillRect(x1 - 2, y, 2, 30);
    const n = Math.max(2, Math.floor((x1 - x0 - 6) / step));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, fx = Math.round(x0 + 3 + u * (x1 - x0 - 8)), fy = y + 1 + Math.round(Math.sin(u * Math.PI) * 5);
      const flap = Math.floor(clock * 3 + i) % 2;
      ctx.fillStyle = FLAGS[i % FLAGS.length];
      ctx.fillRect(fx, fy, 3, 2); ctx.fillRect(fx + flap, fy + 2, 1, 2);
    }
  }

  // A firework: a rising spark, then a ring of sparks that spreads, sags and fades.
  function firework(ctx, x, y, k, clock, air) {
    const u = (clock / 1.9 + k * 0.37) % 1;
    if (u < 0.25) {
      ctx.globalAlpha = air;
      ctx.fillStyle = '#fff6c8';
      ctx.fillRect(x, Math.round(y + (0.25 - u) * 160), 1, 3);
      return;
    }
    const p = (u - 0.25) / 0.75, r = 5 + p * 17;
    ctx.globalAlpha = air * Math.max(0, 1 - p * p);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + k, rr = i % 2 ? r : r * 0.6;
      ctx.fillStyle = i % 2 ? SPARKS[k % SPARKS.length] : '#fff6c8';
      ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr + p * p * 6), 2, 2);
    }
  }

  const scene = {
    // Behind the fight. env: { W, H, t, duration, clock, drawPlanet(name, r, cx, cy, flip) }.
    // The Sun is ahead now, so what falls behind is lit from the right.
    backdrop: function (ctx, env) {
      const W = env.W, H = env.H, t = env.t;
      // streaks: this is a race
      ctx.fillStyle = '#8a90c8';
      ctx.globalAlpha = 0.28;
      for (let i = 0; i < 9; i++) {
        const sp = 150 + (i * 53) % 120, len = 6 + (i * 5) % 9;
        const x = W + len - ((t * sp + i * 97) % (W + 2 * len));
        ctx.fillRect(Math.round(x), Math.round(H * (0.1 + ((i * 0.37) % 0.84))), len, 1);
      }
      ctx.globalAlpha = 1;
      const nx = 36 - t * 14;                                     // Neptune falls behind
      if (nx > -44) env.drawPlanet('NEPTUNE', 40, nx, H * 0.56, true);
      PASSES.forEach(function (p) {                               // one planet at a time slides past
        if (t <= p[2] || t >= p[3]) return;
        const half = p[1] * p[5] + 2, u = (t - p[2]) / (p[3] - p[2]);
        env.drawPlanet(p[0], p[1], W + half - u * (W + 2 * half), H * p[4], true);
      });
      const u = (t - (env.duration - 21)) / 21;                   // the Moon, and home behind it
      if (u > 0) {
        const v = Math.min(1.1, u);
        env.drawPlanet('EARTH', 58, W + 62 - v * 78, H * 0.52);
        env.drawPlanet('MOON', 9, W + 12 - v * W * 0.3, H * 0.2);
      }
    },

    // Home: the launch pad the journey began on (l1.js scene.origin), and everyone
    // who came to watch. env: { W, H, gy, cam, clock, lifted, drawPlanet }.
    // The rocket comes down the middle, so nothing new is drawn within 20px of it.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy, cam = env.cam, clock = env.clock || 0;
      const mid = Math.round(W / 2);
      const air = Math.max(0, 1 - cam / 230);
      if (air > 0) {
        ctx.globalAlpha = air;
        const band = Math.ceil(H / SKY.length);
        SKY.forEach(function (c, i) { ctx.fillStyle = c; ctx.fillRect(0, i * band, W, band); });
        ctx.fillStyle = '#eef6ff';
        CLOUDS.forEach(function (c) {
          const y = Math.round(c[1] + cam * 0.6), x = Math.round(W * c[0]);
          ctx.fillRect(x, y, c[2], 5); ctx.fillRect(x + 6, y - 4, c[2] - 14, 4);
        });
        [[0.16, 0.62, 0], [0.84, 0.7, 1], [0.31, 0.78, 2], [0.68, 0.84, 3]].forEach(function (f) {
          firework(ctx, Math.round(W * f[0]), Math.round(gy - H * f[1] * 0.75), f[2], clock, air);
        });
        ctx.globalAlpha = 1;
      }
      if (gy >= H) return;
      ctx.fillStyle = '#2f8f4a'; ctx.fillRect(0, gy, W, H - gy);
      ctx.fillStyle = '#237a3c'; ctx.fillRect(0, gy + 7, W, H - gy);
      ctx.fillStyle = '#8a90a8'; ctx.fillRect(mid - 32, gy, 64, 4);                        // pad, flush with the ground line
      ctx.fillStyle = '#5a5f7a';                                                           // tower
      const tx = mid - 30;
      ctx.fillRect(tx, gy - 54, 4, 54); ctx.fillRect(tx + 10, gy - 54, 2, 54);
      for (let i = 0; i < 6; i++) ctx.fillRect(tx, gy - 54 + i * 9, 12, 2);
      if (!env.lifted) ctx.fillRect(tx + 12, gy - 40, 8, 2);                                // arm

      // the welcome banner, on two posts, off to the right
      const bw = 53, bx = Math.round(Math.min(W - bw - 6, Math.max(mid + 44, W * 0.76 - bw / 2)));
      ctx.fillStyle = '#5a5f7a';
      ctx.fillRect(bx + 3, gy - 38, 2, 38); ctx.fillRect(bx + bw - 5, gy - 38, 2, 38);
      ctx.fillStyle = '#f6f6fb'; ctx.fillRect(bx, gy - 42, bw, 11);
      ctx.fillStyle = '#e8405a'; ctx.fillRect(bx, gy - 42, bw, 1); ctx.fillRect(bx, gy - 32, bw, 1);
      ctx.fillStyle = '#16235f';
      tinyText(ctx, BANNER, bx + 3, gy - 39);

      // bunting on both sides
      const step = Math.max(8, Math.round(W / 56));
      bunting(ctx, 4, mid - 50, gy - 30, step, clock);
      bunting(ctx, mid + 30, bx - 4 > mid + 70 ? bx - 4 : mid + 31, gy - 30, step, clock);
      bunting(ctx, Math.min(W - 12, bx + bw + 4), W - 4, gy - 30, step, clock);

      // the crowd, behind a rope either side of the pad
      const gap = Math.max(8, Math.round(W / 50));
      let n = 0;
      for (let x = 7; x <= mid - 48; x += gap) person(ctx, x, gy, n++, clock);
      for (let x = mid + 42; x <= W - 9; x += gap) person(ctx, x, gy, n++, clock);
      ctx.fillStyle = '#ffd95a';
      ctx.fillRect(0, gy - 1, mid - 40, 1); ctx.fillRect(mid + 38, gy - 1, W - mid - 38, 1);
    },
  };

  // ---------------------------------------------------------------- the script

  const def = {
    number: 9, from: 'NEPTUNE', to: 'EARTH', title: 'THE RACE HOME', fromShort: 'NEPTUNE', toShort: 'EARTH',
    go: 'RUN THE ARMADA. GET HOME!', reached: 'YOU MADE IT BACK TO EARTH',
    duration: 100, grace: 20, shot: '#ff5a3c',
    types: types,
    sprites: sprites,
    spawns: Game.script(
      // a breather, then the cast one at a time
      wave(3.5, 'lancer9', [0.5]),
      wave(5.5, 'lancer9', [0.3, 0.7], 0.4),
      wave(8.5, 'mine9', [0.25, 0.5, 0.75], 0.8),
      wave(11, 'lancer9', [0.2, 0.3, 0.4], 0.25),
      wave(13, 'hulk9', [0.65]),
      wave(14.5, 'flanker9', [0.2]),
      wave(16.5, 'lancer9', [0.8, 0.7, 0.6], 0.25),
      wave(18.5, 'bomber9', [0.15]),
      wave(20.5, 'mine9', [0.6, 0.85], 0.6),
      wave(22, 'warden9', [0.45]),
      wave(22.6, 'lancer9', [0.4, 0.5], 0.3),
      wave(24.5, 'flanker9', [0.8, 0.25], 1),
      wave(27, 'gunship9', [0.35]),
      wave(28.5, 'mine9', [0.75]),
      wave(30, 'heart', [0.6]),
      // past Saturn: the armada in earnest
      wave(31, 'lancer9', [0.15, 0.25, 0.35, 0.45], 0.25),
      wave(33, 'hulk9', [0.3]),
      wave(34, 'flare9', [0.7]),
      wave(35.5, 'bomber9', [0.2]),
      wave(37, 'lancer9', [0.85, 0.75, 0.65], 0.25),
      wave(38.5, 'warden9', [0.3]),
      wave(39.1, 'gunship9', [0.3]),
      wave(41, 'flanker9', [0.75, 0.2], 0.8),
      wave(43, 'mine9', [0.2, 0.45, 0.7], 0.7),
      wave(45.5, 'lancer9', [0.5, 0.4, 0.6], 0.3),
      wave(47.5, 'flare9', [0.3, 0.75], 0.8),
      wave(49, 'hulk9', [0.55]),
      // past Jupiter: everything at once
      wave(50.5, 'lancer9', [0.2, 0.3, 0.4, 0.5, 0.6], 0.22),
      wave(52, 'bomber9', [0.12]),
      wave(52.6, 'lancer9', [0.7, 0.8], 0.3),
      wave(53.6, 'flare9', [0.8, 0.5], 0.7),
      wave(55, 'gunship9', [0.3, 0.7], 0.8),
      wave(56.4, 'mine9', [0.15, 0.5, 0.85], 0.5),
      wave(57.5, 'lancer9', [0.35, 0.45], 0.3),
      wave(58, 'heart', [0.5]),
      wave(58.2, 'flanker9', [0.25, 0.75], 0.8),
      wave(59.8, 'warden9', [0.6]),
      wave(60.4, 'lancer9', [0.55, 0.65, 0.6], 0.25),
      wave(61.6, 'hulk9', [0.2]),
      wave(62.6, 'lancer9', [0.8, 0.7, 0.6, 0.5], 0.22),
      wave(63.8, 'mine9', [0.9, 0.1], 0.4),
      wave(64.8, 'flare9', [0.25, 0.6, 0.4], 0.75),
      wave(65.7, 'lancer9', [0.8, 0.7], 0.3),
      wave(66.6, 'bomber9', [0.18]),
      wave(67.2, 'gunship9', [0.6]),
      wave(68.2, 'flanker9', [0.8, 0.2, 0.7], 0.8),
      wave(69.7, 'flare9', [0.45]),
      wave(70.4, 'lancer9', [0.15, 0.25, 0.35, 0.45, 0.55], 0.22),
      wave(71.8, 'hulk9', [0.75]),
      wave(72.6, 'mine9', [0.3, 0.6, 0.1], 0.5),
      wave(73.8, 'warden9', [0.4]),
      wave(74.4, 'gunship9', [0.4]),
      wave(75.2, 'flare9', [0.75, 0.2], 0.8),
      wave(76, 'heart', [0.45]),
      wave(76.8, 'lancer9', [0.7, 0.8, 0.6], 0.25),
      wave(78.2, 'mine9', [0.25, 0.75], 0.5),
      wave(79, 'lancer9', [0.4, 0.6], 0.4),
      // the mothership, and whatever it can still call in
      wave(80, 'mothership9', [0.5]),
      wave(83.5, 'lancer9', [0.2, 0.8], 0.8),
      wave(85.5, 'mine9', [0.3]),
      wave(86.3, 'lancer9', [0.6]),
      wave(87.3, 'flare9', [0.75]),
      wave(89, 'lancer9', [0.3, 0.7, 0.5], 0.8),
      wave(91.5, 'mine9', [0.7, 0.2], 0.8),
      wave(93, 'flare9', [0.25]),
      wave(94.5, 'lancer9', [0.8, 0.2], 0.8),
      wave(96, 'flanker9', [0.5]),
      wave(96.8, 'lancer9', [0.4])
    ),
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
