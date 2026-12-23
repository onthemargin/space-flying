// Space Flying — level 8: Miranda to Triton. The last and hardest outbound leg:
// through Neptune's storms with a deep-sea cast, down to the nitrogen frost of
// Triton. Its own aliens and obstacles, the scripted arrivals, and the scenery.
// No DOM and no randomness.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Game = node ? require('../game.js') : root.SFGame;
  const wave = Game.wave;

  // ---- sprites: facing left, lit from the top-left ------------------------------
  function mirrorY(rows) { return rows.concat(rows.slice().reverse()); }
  // swap palette keys in rows [from, to): shadows, glows, second frames
  function swap(rows, map, from, to) {
    return rows.map(function (r, i) {
      if (i < (from || 0) || i >= (to === undefined ? rows.length : to)) return r;
      return r.replace(/./g, function (ch) { return map[ch] || ch; });
    });
  }
  const UNDER = { P: 'p', H: 'P', T: 't' };            // the squid's unlit underside

  const sprites = {
    // squid: pointed mantle, big eye, arms trailing
    jetsquid8: {
      palette: { P: '#b45ae8', p: '#6a2a9a', H: '#e6b0ff', E: '#f6f6fb', D: '#1b1230', T: '#ff8ac8', t: '#b84a8a' },
      rows: swap(mirrorY([
        '....HHPP................',
        '..HHPPPPPPPP......TT..TT',
        '.HPPPPPPPPPPPPp.TTTTTTT.',
        'HPPPPPPPPPPEEPPpTT..TTTT',
        'HPPPPPPPPPEDDEPPpTTTTT..',
        'HPPPPPPPPPEDDEPPpTTTTTTT',
      ]), UNDER, 7),
      alt: swap(mirrorY([                               // arms squeezed together: the jet
        '....HHPP................',
        '..HHPPPPPPPP............',
        '.HPPPPPPPPPPPPp...TTTT..',
        'HPPPPPPPPPPEEPPpTTTTTTTT',
        'HPPPPPPPPPEDDEPPpTTTTTTT',
        'HPPPPPPPPPEDDEPPpTTTTTTT',
      ]), UNDER, 7),
    },
    // anglerfish: a glowing lure on a stalk, and far too many teeth
    lantern8: {
      palette: { B: '#2f58a8', b: '#182a66', H: '#6a9ae6', Y: '#fff6a0', O: '#ffb030', W: '#f6f6fb', D: '#1b1230',
        F: '#3ad0c0', f: '#1a8a8a', s: '#8aa0d0' },
      rows: [
        '.......sss..................',
        '.....ss...ss................',
        '.YY.s.......sHHHHH..........',
        'YOOYs.....HHBBBBBBBB........',
        'YOOY....HHBBBBBBBBBBBB....F.',
        '.YY....HBBBBBBBBBBBBBBB..FF.',
        '......HBBWWBBBBBBBBBBBBB.FFf',
        '.....HBBWDDWBBBBBBBBBBBBFFFf',
        '....HBBBWDDWBBBBBBBBBBBBBFFf',
        '...WBBBBBWWBBBBBBBBBBBBBBFff',
        '..WDWDWBBBBBBBBBBBBBBBBbbFff',
        '.DDDDDDWDBBBBBBBBBBBBBbbFFff',
        '..DDDDDDDDWBBBBBBBBBBbbbFFff',
        '.WDWDWDDDDBBBBBBBBBBbbb.FFff',
        '..WBWBWBBBBBBBBBBbbbbb...Fff',
        '...bBBBBBBBBBBbbbbbbb....Fff',
        '.....bbBBBBBbbbbbbb.......ff',
        '.......bbbbbbbbbb...........',
      ],
    },
    // storm-rider: a little cyclone with an eye
    gyre8: {
      palette: { C: '#74dcff', c: '#2f8fc4', W: '#e8fbff', d: '#1a4a7a', E: '#f6f6fb', D: '#1b1230' },
      rows: [
        '....WWCCCC......',
        '..WWCCCCCCCC....',
        '.WCCccccccCCC...',
        'WCCcc....ccCCc..',
        'WCcc.WEEC.ccCc..',
        'CCc.WEDDEC.cCcc.',
        'CCc.CEDDEC.cCcdd',
        'CCc..CEECc.cCcd.',
        'CCcc..CCc.ccccd.',
        '.CCcc....ccccd..',
        '.cCCcccccccdd...',
        '..ccCCCcccdd..dd',
        '....cccccdddddd.',
        '.......ddddd....',
      ],
    },
    // carrier: a slow whale of a ship with three glowing escort bays
    hauler8: {
      palette: { S: '#5a6a9a', s: '#343e6a', H: '#9ab0e0', G: '#5ee6c8', g: '#1f8a7a', L: '#d0fff2', E: '#f6f6fb',
        D: '#1b1230', R: '#e8405a' },
      rows: [
        '..............HHHHHHHHHHH.............',
        '..........HHHSSSSSSSSSSSSSSS..........',
        '.......HHHSSSSSSSSSSSSSSSSSSSSS.....ss',
        '.....HHSSSSSSSSSSSSSSSSSSSSSSSSS...Sss',
        '...HHSSSSSSSSSSSSSSSSSSSSSSSSSSSS.SSss',
        '..HSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSss',
        '.HSSSEESSSSSSSSSSSSSSSSSSSSSSSSSSSSss.',
        'HSSSEDDESSSSSRRSSSSSSRRSSSSSSRRSSSSs..',
        'HSSSEDDESSSSSSSSSSSSSSSSSSSSSSSSSSSs..',
        'HSSSSEESSSSSSSSSSSSSSSSSSSSSSSSSSSss..',
        'HSSSSSSSSSDDDDDSSSDDDDDSSSDDDDDSSSSSs.',
        'SSSSSSSSSDGGGGGDSDGGGGGDSDGGGGGDSSSSss',
        'sSSSSSSSSDGgggGDSDGgggGDSDGgggGDSSsSss',
        '.sDDDDSSSDGgggGDsDGgggGDsDGgggGDss.sss',
        '..sSSSSSSsDDDDDsssDDDDDsssDDDDDss...ss',
        '...ssSSSSSssssssssssssssssssssss......',
        '.....sssSSSSSSsssssssssssssss.........',
        '........ssssssssssssssssss............',
      ],
    },
    // escort: a small dart of a fish
    remora8: {
      palette: { M: '#ff8a5a', m: '#b84a2a', H: '#ffd0a0', E: '#f6f6fb', D: '#1b1230' },
      rows: [
        '...HHMM.....',
        '.HHMMMMMM..m',
        'HMEDMMMMMMmm',
        'HMEDMMMMMMMm',
        'MMMMMMMMmmMm',
        '.mMMMMmmm.mm',
        '...mmmm....m',
      ],
      alt: [
        '...HHMM.....',
        '.HHMMMMMM...',
        'HMEDMMMMMMm.',
        'HMEDMMMMMMMm',
        'MMMMMMMMmmMm',
        '.mMMMMmmm.m.',
        '...mmmm.....',
      ],
    },
    // sniper: a needle-nosed gunship, all barrel
    piercer8: {
      palette: { S: '#c8cee2', s: '#8a90a8', D: '#4a4e68', R: '#e8405a', r: '#9a1f3f', Y: '#ffd95a', C: '#74dcff',
        W: '#f6f6fb' },
      rows: [
        '..................RR......',
        '................RRRRr.....',
        '..............SSSSSSSSr...',
        '..........SSSSSCCSSSSSSs.R',
        '.....SSSSSSSSSCWCCSSSSSSsR',
        'YSSSSSSSSSSSSSCCCCSSSSSSRR',
        'YssssssssSSSSSSSSSSSSSssRR',
        '.....ssssssssssssssssssssr',
        '..........sDDsssssssssDs.r',
        '..............ssssssssD...',
        '................rrrrr.....',
        '..................rr......',
      ],
    },
    // shielded tank: bronze armour and a cannon behind a curved energy shield
    bulwark8: {
      palette: { A: '#d49a2a', a: '#8a5a1a', H: '#ffe08a', D: '#4a2e10', C: '#74dcff', c: '#2f8fc4', W: '#e8fbff',
        E: '#f6f6fb', P: '#1b1230', R: '#e8405a' },
      rows: [
        '....CC.........HHHHHH.........',
        '...WC.......HHHAAAAAAAA.......',
        '..WC.......HAAAAAAAAAAAAA.....',
        '..WC.....HHAAAAAAAAAAAAAAa....',
        '.WC.....HAAAAAAAAAAAAAAAAAa...',
        '.WC....HAAAAEEEAAAAAAAAAAAaa..',
        '.WC....HAAAEPPEEAAAAAAAAAAAa..',
        'WC.....HAAAEPPEEAAAAAAAAAAAaa.',
        'WC....DDDDAAEEEAAAAAAAARRAAaa.',
        'WC.DDDDDDDDDAAAAAAAAAAARRAAaaa',
        'WC.DDDDDDDDDAAAAAAAAAAAAAAAaaa',
        'WC....DDDDAAAAAAAAAAAAAAAAaaaa',
        'Wc.....aAAAAAAAAAAAAAAAAAAaaa.',
        '.Wc....aaAAAAAAAAAAAAAAAAaaaa.',
        '.Wc.....aaaAAAAAAAAAAAAaaaaa..',
        '.Wc....DDDDDDDDDDDDDDDDDDDDD..',
        '..Wc..DaDDaDDaDDaDDaDDaDDaDDD.',
        '..Wc..DDDDDDDDDDDDDDDDDDDDDDD.',
        '...Wc..DDD.DDD.DDD.DDD.DDD.D..',
        '....cc........................',
      ],
    },
    // obstacle: a thundercloud trailing lightning
    stormcell8: {
      palette: { N: '#52639a', n: '#2c3768', L: '#8ea6dc', Y: '#fff6a0', y: '#ffc030', W: '#ffffff' },
      rows: [
        '......LLLL................',
        '....LLNNNNLL....LLLL......',
        '...LNNNNNNNNL.LLNNNNL.....',
        '..LNNNNNNNNNNLNNNNNNNNL...',
        '.LNNNNNNNNNNNNNNNNNNNNNn..',
        'LNNNNNNNNNNNNNNNNNNNNNNNn.',
        'LNNNNNNNNNNNNNNNNNNNNNNNnn',
        'NNNNNNNNNNNNNNNNNNNNNNNnnn',
        'nNNNNNNNNNNNNNNNNNNNNnnnnn',
        '.nnNNNNNNNnnnNNNNNnnnnnnn.',
        '..nnnnnnnnnYYnnnnnnnnnn...',
        '....nnn...YYy....nnn......',
        '.........YYy..............',
        '........YYYYYy....Y.......',
        '..Y........YYy...Yy.......',
        '.Yy.......YYy...YYYy......',
        '.YYy.....YYy......Yy......',
        '..Yy....YYy......Yy.......',
        '.Yy.....Yy................',
        '........y.................',
      ],
    },
    // obstacle: an ice spike riding a dark nitrogen jet
    geyser8: {
      palette: { I: '#c8f0ff', i: '#74b8e0', W: '#ffffff', D: '#6a5878', d: '#40324e', p: '#f0c8d0' },
      rows: [
        '......W.......',
        '.....WIi......',
        '.....WIi......',
        '....WIIIi.....',
        '....WIIIi.....',
        '...WIIIIIi....',
        '...WIIIIIi....',
        '..WIIWIIIIi...',
        '..WIIWIIIIi...',
        '.WIIIWIIIIIi..',
        '.WIIIIIIIIIi..',
        'WIIIIIIIIIIIi.',
        'WIIIIIIIIIIIii',
        'pIIIIIIIIIIiii',
        '.ppIIIIIIiiii.',
        '..DpppiiiiiD..',
        '.DDDDDDddddd..',
        '..DDDDDDdddd..',
        '..DDDDDddddd..',
        '...DDDDdddd...',
        '...DDDDddd....',
        '....DDDddd.d..',
        '..D.DDDdd.....',
        '....DDddd.....',
        '.....Ddd...d..',
        '.D...Ddd......',
        '.....Dd.......',
        '......d.......',
      ],
    },
    // obstacle: it rains dark diamonds on Neptune
    diamond8: {
      palette: { V: '#8a78d0', B: '#5a4a96', G: '#3c3a66', g: '#22203e', W: '#eee6ff' },
      rows: [
        '.....WV.....',
        '....WVVB....',
        '...WVVBBG...',
        '..WVVVBBGG..',
        '.WVVVBBBGGG.',
        'WVVVVBBBGGGg',
        'VVVVBBBBGGGg',
        'BBBBGGGGGggg',
        '.BBBGGGGggg.',
        '..BBGGGggg..',
        '...BGGggg...',
        '....GGgg....',
        '.....Gg.....',
      ],
    },
  };
  // second frames made from the first
  sprites.lantern8.alt = swap(sprites.lantern8.rows, { Y: 'W', O: 'Y' }, 0, 6);          // the lure pulses
  sprites.hauler8.alt = swap(sprites.hauler8.rows, { G: 'L', g: 'G' });                  // the bays glow
  sprites.piercer8.alt = swap(sprites.piercer8.rows, { Y: 'W', C: 'W' }, 3, 7);          // sight and muzzle glint
  sprites.bulwark8.alt = sprites.bulwark8.rows.map(function (r) {                        // the shield shimmers
    return r.slice(0, 6).replace(/[WCc]/g, function (ch) { return ch === 'W' ? 'C' : 'W'; }) + r.slice(6);
  });
  sprites.stormcell8.alt = swap(sprites.stormcell8.rows, { Y: 'W', y: 'Y' }, 10);        // the bolts flash
  sprites.gyre8.alt = sprites.gyre8.rows.slice(0, 11).concat(['..ccCCCcccdd....', '....cccccddd.dd.', '.......ddddddd..']);
  sprites.diamond8.alt = swap(sprites.diamond8.rows, { B: 'W' }, 3, 5);                  // a facet catches the light
  sprites.geyser8.alt = swap(sprites.geyser8.rows, { D: 'd', d: 'D' }, 15);              // the jet churns

  // ---- rules ---------------------------------------------------------------------
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function toward(e, y, speed, dt) { e.y += clamp(y - e.y, -speed * dt, speed * dt); }
  // true once every `gap` seconds, starting `first` seconds after arrival
  function ready(e, dt, first, gap) {
    if (e.cd === undefined) e.cd = first;
    e.cd -= dt;
    if (e.cd > 0) return false;
    e.cd = gap;
    return true;
  }
  function ahead(e, s) { return e.x < s.w - 6 && e.x > s.player.x + 36; }   // on screen, and not behind the rocket
  function hostOf(e, s) {
    for (let i = 0; i < s.enemies.length; i++) {
      const h = s.enemies[i];
      if (h.id === e.host && h.hp > 0 && h.type === 'hauler8') return h;
    }
    return null;
  }
  const ESCORTS = 4, SNIPE = 160;

  const rules = {
    // squid: jets forward in bursts, drifting toward your height while it coasts
    jetsquid8: { hp: 2, score: 150, hazard: false, move: function (e, s, dt) {
      const ph = (e.age + (e.id % 4) * 0.35) % 1.5;
      e.x -= (ph < 0.4 ? 165 : Math.max(22, 165 * Math.exp(-(ph - 0.4) * 5))) * dt;
      if (ph >= 0.4) toward(e, s.player.y, 28, dt);
    } },
    // anglerfish: slow bob, lobs an aimed shot from its lure
    lantern8: { hp: 3, score: 250, hazard: false, move: function (e, s, dt, api) {
      e.x -= 46 * dt;
      e.y = e.y0 + Math.sin(e.age * 1.5 + e.id) * 10;
      if (ready(e, dt, 1.2 + (e.id % 3) * 0.5, 2.6) && ahead(e, s)) api.aim(s, e, 120);
    } },
    // storm-rider: spirals along, clockwise or anticlockwise
    gyre8: { hp: 2, score: 200, hazard: false, move: function (e, s, dt, api) {
      if (e.bx === undefined) {
        e.bx = e.x;
        e.y0 = clamp(e.y0, api.TOP + 38, s.h - api.BOTTOM - 38);
      }
      e.bx -= 60 * dt;
      const a = e.age * 2.6 * (e.id % 2 ? 1 : -1);
      e.x = e.bx + Math.cos(a) * 18;
      e.y = e.y0 + Math.sin(a) * 30;
    } },
    // carrier: lumbers across, releasing escorts that circle it
    hauler8: { hp: 8, score: 600, hazard: false, move: function (e, s, dt, api) {
      e.x -= 40 * dt;
      e.y = e.y0 + Math.sin(e.age * 0.9) * 5;
      if (ready(e, dt, 1.5, 2.2) && (e.kids || 0) < ESCORTS && e.x > 70 && e.x < s.w - 10 &&
          api.spawn(s, 'remora8', e.x, e.y)) e.kids = (e.kids || 0) + 1;
    } },
    // escort: orbits its carrier; with no carrier it darts at you
    remora8: { hp: 1, score: 100, hazard: false, move: function (e, s, dt) {
      if (e.host === undefined) {
        e.host = -1;
        for (let i = 0; i < s.enemies.length; i++) {
          const h = s.enemies[i];
          if (h.type === 'hauler8' && h.hp > 0 && Math.abs(h.x - e.x) < 8 && Math.abs(h.y - e.y) < 8) e.host = h.id;
        }
      }
      const h = e.host >= 0 ? hostOf(e, s) : null;
      if (h) {
        const a = e.age * 2.6 + e.id * 2.1, r = Math.min(1, e.age / 0.8);
        e.x = h.x + Math.cos(a) * 26 * r;
        e.y = h.y + Math.sin(a) * 22 * r;
        return;
      }
      e.host = -1;
      e.x -= 125 * dt;
      toward(e, s.player.y, 50, dt);
      e.y += Math.sin(e.age * 5 + e.id) * 30 * dt;
    } },
    // sniper: parks at the right, fires fast aimed shots, then charges off
    piercer8: { hp: 3, score: 350, hazard: false, move: function (e, s, dt, api) {
      const px = s.w * 0.8 + ((e.id % 3) - 1) * 14;
      if (e.park === undefined) {
        e.x -= 160 * dt;
        if (e.x <= px) { e.x = px; e.park = 5.6; e.cd = 0.7; }
        return;
      }
      if (e.park > 0) {
        e.park -= dt;
        e.y = e.y0 + Math.sin((5.6 - e.park) * 1.3) * 8;
        if (ready(e, dt, 0.7, 1.25)) api.aim(s, e, SNIPE);
        return;
      }
      e.x -= 165 * dt;
    } },
    // shielded tank: slow, very tough, fires a three-way spread
    bulwark8: { hp: 8, score: 500, hazard: false, move: function (e, s, dt, api) {
      e.x -= 36 * dt;
      e.y = e.y0 + Math.sin(e.age * 0.8) * 6;
      if (ready(e, dt, 1.5, 2.9) && ahead(e, s)) {
        api.fire(s, e, -135, 0); api.fire(s, e, -125, -48); api.fire(s, e, -125, 48);
      }
    } },
    // obstacle: a storm cell sweeping up and down the whole field
    stormcell8: { hp: 5, score: 150, hazard: true, move: function (e, s, dt, api) {
      const amp = 62, c = clamp(e.y0, api.TOP + 10 + amp, s.h - api.BOTTOM - 10 - amp);
      e.x -= 50 * dt;
      e.y = c + Math.sin(e.age * 1.2 + e.id * 1.7) * amp;
    } },
    // obstacle: an ice spike thrown up from the floor again and again, as high as where it was aimed
    geyser8: { hp: 4, score: 100, hazard: true, move: function (e, s, dt, api) {
      const floor = s.h - api.BOTTOM, a = clamp(floor - e.y0, 50, 125);
      e.x -= 78 * dt;
      e.y = floor - a * Math.abs(Math.sin(e.age * Math.PI / 2.6));
    } },
    // obstacle: diamonds raining down and across
    diamond8: { hp: 2, score: 75, hazard: true, move: function (e, s, dt) {
      e.x -= 88 * dt;
      e.y += (34 + e.vy) * dt;
    } },
  };
  const types = {};
  Object.keys(rules).forEach(function (k) {             // the hitbox is the sprite
    types[k] = Object.assign({ w: sprites[k].rows[0].length, h: sprites[k].rows.length }, rules[k]);
  });

  // ---- scenery -------------------------------------------------------------------
  function star(ctx, x, y) {                            // the Sun, a long way off
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = '#fff6c8'; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 3, 3);
  }
  const HAZE = [[0.05, 0.2, 90], [0.55, 0.32, 130], [0.3, 0.5, 70], [0.8, 0.62, 110], [0.15, 0.74, 120], [0.62, 0.86, 80]];
  const BOLT = [[0, 0], [-2, 5], [1, 10], [-3, 15], [-1, 20], [-5, 25], [-3, 30]];
  const DIMPLE_ROWS = [5, 13, 22, 32];
  const STREAKS = [[0.04, 9, 46], [0.3, 16, 30], [0.33, 33, 44], [0.58, 8, 28], [0.64, 25, 38], [0.9, 15, 40], [0.12, 30, 34]];

  function plume(ctx, x, gy, dir, clock) {
    ctx.fillStyle = '#8a6a7c'; ctx.fillRect(x - 8, gy - 2, 16, 3);            // the vent
    ctx.fillStyle = '#5c4a62'; ctx.fillRect(x - 4, gy - 5, 8, 4);
    for (let k = 0; k < 11; k++) {                                            // the column, bending downwind
      const w = 4 + k, wob = Math.sin(clock * 2.4 + k * 0.9) * 1.2;
      ctx.globalAlpha = 0.95 - k * 0.05;
      ctx.fillRect(Math.round(x + dir * k * k * 0.3 + wob - w / 2), gy - 8 - k * 5, w, 5);
    }
    for (let i = 0; i < 5; i++) {                                             // fallout drifting away
      const u = (clock * 0.22 + i * 0.2) % 1;
      ctx.globalAlpha = 0.5 * (1 - u);
      ctx.fillRect(Math.round(x + dir * (34 + u * 46) - 5), Math.round(gy - 60 + u * 16 + (i % 2) * 6), 9 + i % 3 * 4, 3);
    }
    ctx.globalAlpha = 1;
  }

  const scene = {
    // Behind the fight. env: { W, H, t, duration, clock, drawPlanet(name, r, cx, cy, flip) }.
    backdrop: function (ctx, env) {
      const W = env.W, H = env.H, t = env.t;
      star(ctx, W * 0.09, H * 0.2);
      // Uranus shrinks away behind
      const ur = 2 * Math.round((42 - t * 1.3) / 2);
      if (ur >= 6) env.drawPlanet('URANUS', ur, 34 - t * 7, H * 0.64, true);
      // Neptune swells ahead through the second half
      const u = (t - env.duration * 0.45) / (env.duration * 0.55);
      if (u > 0) {
        const r = 2 * Math.round((14 + Math.min(1, u) * 50) / 2);
        env.drawPlanet('NEPTUNE', r, W + r - Math.min(1, u) * (W * 0.3 + r), H * 0.44);
      }
      // storm haze sliding past, thicker as Neptune nears
      ctx.fillStyle = '#2a4aa8';
      const thick = 0.07 + 0.08 * Math.max(0, Math.min(1, u));
      HAZE.forEach(function (h, i) {
        const span = W + 2 * h[2], x = ((h[0] * span - t * (9 + i * 3)) % span + span) % span - h[2];
        ctx.globalAlpha = thick;
        ctx.fillRect(Math.round(x), Math.round(H * h[1]), h[2], 3);
        ctx.fillRect(Math.round(x + 12), Math.round(H * h[1]) + 3, h[2] - 30, 2);
      });
      // far-off lightning: a short double flicker every few seconds
      const n = Math.floor(env.clock / 3.7), ph = env.clock - n * 3.7;
      if (ph < 0.07 || (ph > 0.12 && ph < 0.2)) {
        const bx = Math.round(W * (0.3 + ((n * 37) % 61) / 100)), by = Math.round(H * (0.14 + ((n * 23) % 40) / 100));
        ctx.fillStyle = '#9ab8ff';
        ctx.globalAlpha = 0.3;
        BOLT.forEach(function (b) { ctx.fillRect(bx + b[0], by + b[1], 2, 5); });
        ctx.fillRect(bx - 9, by + 22, 2, 4); ctx.fillRect(bx - 11, by + 26, 2, 4);
      }
      ctx.globalAlpha = 1;
    },

    // Triton: where this level lands and the last one lifts off.
    // env: { W, H, gy, cam, clock, lifted, drawPlanet }. The rocket stands at W/2 on the ground line gy.
    ground: function (ctx, env) {
      const W = env.W, H = env.H, gy = env.gy, cam = env.cam || 0;
      env.drawPlanet('NEPTUNE', 38, W * 0.76, H * 0.27 + cam * 0.15);
      star(ctx, W * 0.17, H * 0.16 + cam * 0.1);
      if (gy >= H) return;
      // nitrogen frost, pinkish white
      ctx.fillStyle = '#ecd3d6'; ctx.fillRect(0, gy, W, H - gy);
      ctx.fillStyle = '#fdf1f2'; ctx.fillRect(0, gy, W, 2);
      ctx.fillStyle = '#dcbcc3'; ctx.fillRect(0, gy + 24, W, H - gy - 24);
      // low ridges on the horizon, away from the pad
      ctx.fillStyle = '#fdf1f2';
      ctx.fillRect(Math.round(W * 0.05), gy - 2, 38, 2); ctx.fillRect(Math.round(W * 0.05) + 9, gy - 4, 16, 2);
      ctx.fillRect(Math.round(W * 0.62), gy - 2, 30, 2); ctx.fillRect(Math.round(W * 0.9), gy - 3, 26, 3);
      // cantaloupe terrain: rows of dimples, staggered
      DIMPLE_ROWS.forEach(function (dy, j) {
        const step = 20 + j * 3, wd = 9 + j * 2, ht = 3 + (j >> 1);
        for (let x = (j % 2) * Math.round(step / 2) + 3; x < W; x += step) {      // a shadowed rim, a lit far lip
          ctx.fillStyle = '#b98f9f'; ctx.fillRect(x + 1, gy + dy, wd - 2, 1); ctx.fillRect(x, gy + dy + 1, 2, ht);
          ctx.fillStyle = '#fffafa'; ctx.fillRect(x + 2, gy + dy + 1 + ht, wd - 2, 1);
        }
      });
      // dark streaks laid down by the wind
      ctx.fillStyle = '#5a4456';
      ctx.globalAlpha = 0.55;
      STREAKS.forEach(function (k) {
        const x = Math.round(W * k[0]);
        ctx.fillRect(x, gy + k[1], k[2], 2); ctx.fillRect(x + 6, gy + k[1] + 2, k[2] - 14, 1);
      });
      ctx.globalAlpha = 1;
      // geysers, their plumes bending away from the pad
      plume(ctx, Math.round(W * 0.21), gy, -1, env.clock);
      plume(ctx, Math.round(W * 0.82), gy, 1, env.clock + 1.7);
    },
  };

  const def = {
    number: 8, from: 'URANUS', to: 'NEPTUNE', title: 'STORMS OF NEPTUNE', fromShort: 'URANUS', toShort: 'NEPTUNE',
    go: 'RIDE THE STORMS TO NEPTUNE', reached: 'YOU REACHED NEPTUNE',
    duration: 90, shot: '#ffe45a',
    types: types,
    sprites: sprites,
    spawns: Game.script(
      // squid first, then one new thing at a time
      wave(3, 'jetsquid8', [0.5]),
      wave(5.5, 'jetsquid8', [0.3, 0.7], 0.8),
      wave(8.5, 'diamond8', [0.1, 0.25, 0.05], 0.7),
      wave(11.5, 'lantern8', [0.4]),
      wave(13, 'jetsquid8', [0.75, 0.2], 0.6),
      wave(15.5, 'lantern8', [0.7, 0.3], 1.2),
      wave(18, 'geyser8', [0.7, 0.55], 1.4),
      wave(20.5, 'gyre8', [0.35]),
      wave(22, 'gyre8', [0.65, 0.4], 1),
      wave(24, 'diamond8', [0.1, 0.3, 0.2], 0.6),
      wave(26, 'stormcell8', [0.5]),
      wave(27.5, 'jetsquid8', [0.2, 0.8, 0.5], 0.6),
      wave(30, 'piercer8', [0.3]),
      wave(31.5, 'lantern8', [0.75]),
      wave(33, 'heart', [0.5]),
      wave(33.5, 'geyser8', [0.8, 0.6], 1),
      wave(35.5, 'hauler8', [0.45]),
      wave(37, 'gyre8', [0.2, 0.8], 0.8),
      wave(39.5, 'remora8', [0.3, 0.5, 0.7], 0.5),
      wave(41.5, 'stormcell8', [0.35]),
      wave(42.5, 'diamond8', [0.15, 0.05], 0.6),
      wave(44, 'bulwark8', [0.5]),
      // the whole cast, closer together
      wave(46, 'jetsquid8', [0.2, 0.8, 0.35], 0.5),
      wave(47.5, 'piercer8', [0.7]),
      wave(49, 'lantern8', [0.3, 0.6], 1),
      wave(50.5, 'geyser8', [0.7, 0.55, 0.85], 0.9),
      wave(53, 'gyre8', [0.3, 0.7, 0.5], 0.6),
      wave(55, 'diamond8', [0.1, 0.25, 0.05, 0.2], 0.5),
      wave(57, 'hauler8', [0.3]),
      wave(58, 'stormcell8', [0.7]),
      wave(59.5, 'remora8', [0.8, 0.6], 0.5),
      wave(60.5, 'heart', [0.2]),
      wave(61, 'bulwark8', [0.65]),
      wave(62.5, 'jetsquid8', [0.15, 0.45, 0.85], 0.5),
      wave(64.5, 'piercer8', [0.25, 0.75], 1.2),
      wave(66, 'geyser8', [0.6, 0.8], 0.8),
      wave(67.5, 'lantern8', [0.5, 0.2], 0.8),
      wave(69.5, 'gyre8', [0.25, 0.75, 0.5, 0.35], 0.5),
      wave(72, 'stormcell8', [0.3, 0.7], 1.5),
      wave(73.5, 'diamond8', [0.05, 0.2, 0.3], 0.5),
      wave(75, 'hauler8', [0.6]),
      wave(76, 'jetsquid8', [0.2, 0.8, 0.5], 0.5),
      wave(77.5, 'heart', [0.5]),
      wave(78, 'bulwark8', [0.3]),
      wave(79, 'remora8', [0.7, 0.5, 0.85], 0.4),
      wave(80.5, 'piercer8', [0.5]),
      wave(81.5, 'geyser8', [0.75, 0.6, 0.9], 0.7),
      wave(83, 'lantern8', [0.25, 0.7], 0.7),
      wave(84, 'gyre8', [0.4, 0.6, 0.2], 0.5),
      wave(85.5, 'diamond8', [0.1, 0.3, 0.2], 0.4),
      wave(86.5, 'jetsquid8', [0.5, 0.75], 0.3)
    ),
    scene: scene,
  };

  if (node) module.exports = def;
  else Game.register(def);
})(typeof window !== 'undefined' ? window : globalThis);
