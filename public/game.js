// Space Flying — game rules. No DOM and no randomness, so a run is fully
// determined by its inputs and the whole thing is testable under node.
//
// Coordinates are scene pixels; every entity's x,y is its centre.
(function (root) {
  'use strict';

  // w/h are hitboxes and match the sprites in sprites.js drawn at 2x.
  const TYPES = {
    drifter:   { w: 18, h: 14, hp: 1, score: 100 },  // slow, weaves up and down
    swooper:   { w: 18, h: 10, hp: 1, score: 150 },  // fast, homes in on your height
    shooter:   { w: 22, h: 16, hp: 3, score: 300 },  // parks on the right and fires
    junk:      { w: 12, h: 12, hp: 2, score: 50 },   // hazard: tumbling debris
    satellite: { w: 26, h: 10, hp: 4, score: 75 },   // hazard: slow and tough
  };
  const PLAYER = { w: 30, h: 12, speed: 130, cooldown: 0.22, invuln: 1.6, hearts: 3 };
  const SHOT = { w: 8, h: 2, speed: 340 };
  const ENEMY_SHOT = { w: 4, h: 4, speed: 110 };
  const LAUNCH_TIME = 4.2;   // seconds from ignition to open space
  const LANDING_TIME = 5.5;
  const CLEAR_GRACE = 8;     // stragglers are abandoned this long after the script ends
  const TOP = 22, BOTTOM = 8; // playfield margins (HUD above, edge below)

  const STRINGS = {
    level: 'LEVEL 1', press: 'PRESS SPACE TO BLAST OFF', blast: 'BLAST OFF!',
    controls: 'ARROWS OR WASD MOVE - SPACE SHOOT - ESC PAUSE',
    go: 'FIGHT YOUR WAY TO THE MOON', touchdown: 'TOUCHDOWN!',
    complete: 'LEVEL 1 COMPLETE', reached: 'YOU REACHED THE MOON', next: 'LEVEL 2 COMING SOON',
    home: 'PRESS ENTER FOR THE HOME SCREEN', over: 'GAME OVER', retry: 'PRESS ENTER TO TRY AGAIN',
    paused: 'PAUSED', resume: 'PRESS ESC TO RESUME', score: 'SCORE ', earth: 'EARTH', moon: 'MOON',
  };

  // ys are fractions of the playfield height; gap staggers the wave in time.
  function wave(t, type, ys, gap) {
    return ys.map(function (y, i) { return { t: t + i * (gap || 0), type: type, y: y }; });
  }

  const LEVELS = [{
    number: 1, from: 'EARTH', to: 'THE MOON', title: 'EARTH TO THE MOON', duration: 70,
    spawns: [].concat(
      wave(3, 'drifter', [0.5]),
      wave(5.5, 'drifter', [0.3, 0.7], 1.2),
      wave(9, 'junk', [0.2, 0.62], 1),
      wave(12, 'drifter', [0.25, 0.5, 0.75], 0.6),
      wave(16, 'satellite', [0.4]),
      wave(18.5, 'drifter', [0.7, 0.5, 0.3], 0.6),
      wave(22, 'swooper', [0.2, 0.8], 1.8),
      wave(26, 'junk', [0.3, 0.75, 0.5], 0.8),
      wave(30, 'drifter', [0.2, 0.4, 0.6, 0.8], 0.5),
      wave(32.5, 'swooper', [0.5]),
      wave(35, 'satellite', [0.7]),
      wave(35.8, 'junk', [0.3]),
      wave(38, 'shooter', [0.35]),
      wave(43, 'swooper', [0.25, 0.5, 0.75], 0.9),
      wave(47, 'drifter', [0.8, 0.6, 0.4, 0.2], 0.5),
      wave(51, 'shooter', [0.65]),
      wave(52, 'junk', [0.2, 0.45], 0.8),
      wave(55.5, 'swooper', [0.3, 0.7], 0.6),
      wave(56.5, 'drifter', [0.5, 0.15], 0.7),
      wave(60, 'shooter', [0.3, 0.7], 1.5),
      wave(64, 'drifter', [0.2, 0.35, 0.5, 0.65, 0.8], 0.45)
    ).sort(function (a, b) { return a.t - b.t; }),
  }];

  function createGame(level, w, h, opts) {
    const skip = !!(opts && opts.skipLaunch);
    return {
      level: level, w: w, h: h,
      phase: skip ? 'flight' : 'launch', ignited: false,
      t: 0,            // seconds in the current phase (launch: since ignition)
      flightT: 0, next: 0, spawned: 0, score: 0,
      player: { x: Math.round(w * 0.16), y: Math.round(h / 2), hearts: PLAYER.hearts, invuln: 0, cooldown: 0 },
      shots: [], enemies: [], enemyShots: [],
      events: [],      // what happened during the last step, for effects
    };
  }

  function spawn(s, type, yFrac) {
    const y = TOP + 8 + yFrac * (s.h - TOP - BOTTOM - 16);
    const e = { type: type, x: s.w + 20, y: y, y0: y, hp: TYPES[type].hp, age: 0, fire: 0.6,
      vy: ((s.spawned % 3) - 1) * 7 };
    s.spawned++;
    s.enemies.push(e);
    return e;
  }

  function overlap(a, aw, ah, b, bw, bh) {
    return Math.abs(a.x - b.x) * 2 < aw + bw && Math.abs(a.y - b.y) * 2 < ah + bh;
  }

  function moveEnemy(s, e, dt) {
    const p = s.player;
    e.age += dt;
    if (e.type === 'drifter') {
      e.x -= 45 * dt;
      e.y = e.y0 + Math.sin(e.age * 2.2) * 16;
    } else if (e.type === 'swooper') {
      e.x -= 115 * dt;
      e.y += Math.max(-55 * dt, Math.min(55 * dt, p.y - e.y));
    } else if (e.type === 'shooter') {
      if (e.age > 10) e.x -= 80 * dt;                 // gives up and flies past
      else if (e.x > s.w * 0.8) e.x -= 70 * dt;       // flying in
      else {
        e.y = e.y0 + Math.sin(e.age * 1.5) * 12;
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = 1.7;
          const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
          s.enemyShots.push({ x: e.x - TYPES.shooter.w / 2, y: e.y,
            vx: dx / d * ENEMY_SHOT.speed, vy: dy / d * ENEMY_SHOT.speed });
          s.events.push({ type: 'enemyShot', x: e.x, y: e.y });
        }
      }
    } else if (e.type === 'junk') {
      e.x -= 70 * dt;
      e.y += e.vy * dt;
    } else {
      e.x -= 38 * dt;
    }
  }

  function hurt(s) {
    const p = s.player;
    p.hearts--;
    p.invuln = PLAYER.invuln;
    s.events.push({ type: 'hurt', x: p.x, y: p.y });
  }

  function stepFlight(s, input, dt) {
    const p = s.player, L = s.level;
    s.flightT += dt;

    // player
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0), dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const norm = dx && dy ? Math.SQRT1_2 : 1;
    p.x = Math.max(PLAYER.w / 2 + 4, Math.min(s.w * 0.7, p.x + dx * norm * PLAYER.speed * dt));
    p.y = Math.max(TOP + PLAYER.h / 2, Math.min(s.h - BOTTOM - PLAYER.h / 2, p.y + dy * norm * PLAYER.speed * dt));
    p.invuln = Math.max(0, p.invuln - dt);
    p.cooldown = Math.max(0, p.cooldown - dt);
    if (input.fire && p.cooldown <= 0) {
      p.cooldown = PLAYER.cooldown;
      s.shots.push({ x: p.x + PLAYER.w / 2, y: p.y });
      s.events.push({ type: 'shot', x: p.x + PLAYER.w / 2, y: p.y });
    }

    // scripted arrivals
    while (s.next < L.spawns.length && L.spawns[s.next].t <= s.flightT) {
      spawn(s, L.spawns[s.next].type, L.spawns[s.next].y);
      s.next++;
    }

    s.enemies.forEach(function (e) { moveEnemy(s, e, dt); });
    s.shots.forEach(function (b) { b.x += SHOT.speed * dt; });
    s.enemyShots.forEach(function (b) { b.x += b.vx * dt; b.y += b.vy * dt; });

    // player shots against enemies
    s.shots.forEach(function (b) {
      for (let i = 0; i < s.enemies.length; i++) {
        const e = s.enemies[i], T = TYPES[e.type];
        if (e.hp <= 0 || !overlap(b, SHOT.w, SHOT.h, e, T.w, T.h)) continue;
        b.dead = true;
        if (--e.hp <= 0) {
          s.score += T.score;
          s.events.push({ type: 'boom', x: e.x, y: e.y, kind: e.type });
        } else {
          s.events.push({ type: 'hit', x: b.x, y: b.y });
        }
        break;
      }
    });

    // things that hit the player
    s.enemies.forEach(function (e) {
      const T = TYPES[e.type];
      if (e.hp <= 0 || !overlap(p, PLAYER.w, PLAYER.h, e, T.w, T.h)) return;
      e.hp = 0;                                        // the collision wrecks it either way
      s.events.push({ type: 'boom', x: e.x, y: e.y, kind: e.type });
      if (p.invuln <= 0) hurt(s);
    });
    s.enemyShots.forEach(function (b) {
      if (!overlap(p, PLAYER.w, PLAYER.h, b, ENEMY_SHOT.w, ENEMY_SHOT.h)) return;
      b.dead = true;
      if (p.invuln <= 0) hurt(s);
    });

    s.shots = s.shots.filter(function (b) { return !b.dead && b.x < s.w + 10; });
    s.enemies = s.enemies.filter(function (e) { return e.hp > 0 && e.x > -40; });
    s.enemyShots = s.enemyShots.filter(function (b) {
      return !b.dead && b.x > -10 && b.x < s.w + 10 && b.y > -10 && b.y < s.h + 10;
    });

    if (p.hearts <= 0) { s.phase = 'gameover'; s.t = 0; return; }
    const scriptDone = s.next >= L.spawns.length && s.flightT >= L.duration;
    if (scriptDone && (s.enemies.length === 0 || s.flightT >= L.duration + CLEAR_GRACE)) {
      s.phase = 'landing'; s.t = 0;
      s.shots = []; s.enemies = []; s.enemyShots = [];
    }
  }

  // Advance the game by dt seconds. input: { left, right, up, down, fire }.
  function step(s, input, dt) {
    s.events = [];
    if (s.phase === 'launch') {
      if (s.ignited) {
        s.t += dt;
        if (s.t >= LAUNCH_TIME) { s.phase = 'flight'; s.t = 0; }
      } else if (input.fire) {
        s.ignited = true; s.t = 0;
        s.events.push({ type: 'ignite' });
      }
    } else if (s.phase === 'flight') {
      s.t += dt;
      stepFlight(s, input, dt);
    } else if (s.phase === 'landing') {
      s.t += dt;
      if (s.t >= LANDING_TIME) { s.phase = 'complete'; s.t = 0; }
    }
    return s;
  }

  // 0..1 along the journey.
  function progress(s) {
    if (s.phase === 'landing' || s.phase === 'complete') return 1;
    return Math.max(0, Math.min(1, s.flightT / s.level.duration));
  }

  const api = { TYPES: TYPES, PLAYER: PLAYER, SHOT: SHOT, ENEMY_SHOT: ENEMY_SHOT, LEVELS: LEVELS, STRINGS: STRINGS,
    LAUNCH_TIME: LAUNCH_TIME, LANDING_TIME: LANDING_TIME, CLEAR_GRACE: CLEAR_GRACE, TOP: TOP,
    createGame: createGame, spawn: spawn, step: step, progress: progress };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SFGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
