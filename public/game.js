// Space Flying — game rules. No DOM and no randomness, so a run is fully
// determined by its inputs and the whole thing is testable under node.
//
// Coordinates are scene pixels; every entity's x,y is its centre.
(function (root) {
  'use strict';

  // Every level brings its own aliens and obstacles (public/levels/lN.js) and adds
  // them here through register(). w/h are hitboxes and match the sprite sizes.
  //   { w, h, hp, score, hazard, move(e, s, dt, api) }
  // The heart is the one thing shared by all levels: fly into it to mend a heart.
  const TYPES = {
    heart: { w: 14, h: 12, hp: 1, score: 0, pickup: true, level: 0, move: function (e, s, dt) { e.x -= 50 * dt; } },
  };
  // Tuned for players aged 8 to 10: five hearts, a long safe spell after a hit, and
  // only the middle of the rocket (hitW x hitH) can be hit, so a graze does not count.
  const PLAYER = { w: 30, h: 12, hitW: 20, hitH: 8, speed: 130, cooldown: 0.18, invuln: 2.2, hearts: 5 };
  const SHOT = { w: 8, h: 2, speed: 340 };
  const ENEMY_SHOT = { w: 4, h: 4, speed: 110, max: 220, pace: 0.7 };   // pace: shots fly at this fraction of the asked speed
  const LAUNCH_TIME = 4.2;   // seconds from ignition to open space
  const LANDING_TIME = 5.5;
  const CLEAR_GRACE = 8;     // stragglers are abandoned this long after the script ends
  const MAX_ENEMIES = 48;
  const TOP = 22, BOTTOM = 8; // playfield margins (HUD above, edge below)

  const STRINGS = {
    level: 'LEVEL ', press: 'PRESS SPACE TO BLAST OFF', blast: 'BLAST OFF!',
    controls: 'ARROW KEYS MOVE - SPACE BAR SHOOTS - ESC PAUSES - M MUTES',
    touchdown: 'TOUCHDOWN!', complete: ' COMPLETE', next: 'PRESS ENTER FOR LEVEL ',
    home: 'PRESS ENTER FOR THE HOME SCREEN', over: 'GAME OVER', retry: 'PRESS ENTER TO TRY AGAIN',
    go: 'PRESS ENTER', paused: 'PAUSED', resume: 'PRESS ESC TO RESUME', score: 'SCORE ',
    welcome: 'WELCOME HOME!', won: 'YOU FLEW THE WHOLE SOLAR SYSTEM',
    // the same prompts for the on-screen buttons
    touch: {
      press: 'TAP FIRE TO BLAST OFF', controls: 'PAD MOVES - FIRE SHOOTS', next: 'TAP FIRE FOR LEVEL ',
      home: 'TAP FIRE FOR THE HOME SCREEN', retry: 'TAP FIRE TO TRY AGAIN', go: 'TAP FIRE',
      resume: 'TAP THE PAUSE BUTTON TO RESUME', initialsHow: 'PAD PICKS A LETTER - FIRE SETS IT',
    },
    // one per level, shown with the confetti after touchdown
    cheers: ['HIGH FIVE!', 'AWESOME FLYING!', 'YOU ROCK!', 'SUPER PILOT!', 'WOOHOO! HIGH FIVE!',
      'OUT OF THIS WORLD!', 'COOL AS ICE!', 'STELLAR FLYING!', 'HIGH FIVE - HERO!'],
    top: 'TOP SCORES', newTop: 'NEW TOP SCORE!', initials: 'ENTER YOUR INITIALS',
    initialsHow: 'UP AND DOWN PICK A LETTER - ENTER SETS IT', lv: 'LV',
  };

  // ys are fractions of the playfield height; gap staggers the wave in time.
  function wave(t, type, ys, gap) {
    return ys.map(function (y, i) { return { t: t + i * (gap || 0), type: type, y: y }; });
  }
  // Waves -> one script sorted by time.
  function script() {
    return [].concat.apply([], arguments).sort(function (a, b) { return a.t - b.t; });
  }

  const LEVELS = [];

  // Add a level and its types. Type names are global, so no two levels may share one.
  function register(def) {
    if (LEVELS[def.number - 1] === def) return def;
    Object.keys(def.types).forEach(function (k) {
      if (TYPES[k] && TYPES[k].level !== def.number) throw new Error('type ' + k + ' is already used by level ' + TYPES[k].level);
    });
    Object.keys(def.types).forEach(function (k) { TYPES[k] = Object.assign(def.types[k], { level: def.number }); });
    LEVELS[def.number - 1] = def;
    return def;
  }

  function createGame(level, w, h, opts) {
    const skip = !!(opts && opts.skipLaunch);
    return {
      level: level, w: w, h: h,
      phase: skip ? 'flight' : 'launch', ignited: false,
      t: 0,            // seconds in the current phase (launch: since ignition)
      flightT: 0, next: 0, spawned: 0, score: (opts && opts.score) || 0,
      player: { x: Math.round(w * 0.16), y: Math.round(h / 2), hearts: PLAYER.hearts, invuln: 0, cooldown: 0 },
      shots: [], enemies: [], enemyShots: [], born: [],
      events: [],      // what happened during the last step, for effects
    };
  }

  // e.vy is a small per-spawn drift (-7, 0 or 7) that types may use for variety.
  function spawn(s, type, yFrac) {
    const y = TOP + 8 + yFrac * (s.h - TOP - BOTTOM - 16);
    return place(s, type, s.w + 20 + TYPES[type].w / 2, y);
  }

  function place(s, type, x, y) {
    const e = { id: s.spawned, type: type, x: x, y: y, y0: y, hp: TYPES[type].hp, age: 0, fire: 0.6,
      vy: ((s.spawned % 3) - 1) * 7 };
    s.spawned++;
    s.enemies.push(e);
    return e;
  }

  function overlap(a, aw, ah, b, bw, bh) {
    return Math.abs(a.x - b.x) * 2 < aw + bw && Math.abs(a.y - b.y) * 2 < ah + bh;
  }

  // What a type's move() may do besides moving itself.
  const api = {
    TOP: TOP, BOTTOM: BOTTOM,
    // fire a shot from e with velocity (vx, vy), capped at ENEMY_SHOT.max
    fire: function (s, e, vx, vy) {
      const v = Math.hypot(vx, vy) || 1, k = Math.min(1, ENEMY_SHOT.max / v);
      s.enemyShots.push({ x: e.x - TYPES[e.type].w / 2, y: e.y, vx: vx * k, vy: vy * k });
      s.events.push({ type: 'enemyShot', x: e.x, y: e.y, vx: vx * k, vy: vy * k, src: e.id });
    },
    // fire a shot from e straight at the player
    aim: function (s, e, speed) {
      const dx = s.player.x - e.x, dy = s.player.y - e.y, d = Math.hypot(dx, dy) || 1;
      api.fire(s, e, dx / d * speed, dy / d * speed);
    },
    // add another thing at (x, y), e.g. the pieces of something that splits
    spawn: function (s, type, x, y) {
      return s.enemies.length + s.born.length < MAX_ENEMIES ? (s.born.push({ type: type, x: x, y: y }), true) : false;
    },
  };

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

    s.enemies.forEach(function (e) { e.age += dt; TYPES[e.type].move(e, s, dt, api); });
    s.born.forEach(function (b) { place(s, b.type, b.x, b.y); });
    s.born = [];
    s.shots.forEach(function (b) { b.x += SHOT.speed * dt; });
    s.enemyShots.forEach(function (b) { b.x += b.vx * ENEMY_SHOT.pace * dt; b.y += b.vy * ENEMY_SHOT.pace * dt; });

    // player shots against enemies
    s.shots.forEach(function (b) {
      for (let i = 0; i < s.enemies.length; i++) {
        const e = s.enemies[i], T = TYPES[e.type];
        if (e.hp <= 0 || T.pickup || !overlap(b, SHOT.w, SHOT.h, e, T.w, T.h)) continue;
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
      if (e.hp <= 0) return;
      // a heart is caught by any part of the rocket; harm needs the middle
      if (!overlap(p, T.pickup ? PLAYER.w : PLAYER.hitW, T.pickup ? PLAYER.h : PLAYER.hitH, e, T.w, T.h)) return;
      if (T.boss) { if (p.invuln <= 0) hurt(s); return; }   // a boss shrugs off a ramming
      e.hp = 0;                                        // the collision wrecks anything smaller
      if (T.pickup) {
        p.hearts = Math.min(PLAYER.hearts, p.hearts + 1);
        s.events.push({ type: 'pickup', x: e.x, y: e.y });
        return;
      }
      s.events.push({ type: 'boom', x: e.x, y: e.y, kind: e.type });
      if (p.invuln <= 0) hurt(s);
    });
    s.enemyShots.forEach(function (b) {
      if (!overlap(p, PLAYER.hitW, PLAYER.hitH, b, ENEMY_SHOT.w, ENEMY_SHOT.h)) return;
      b.dead = true;
      if (p.invuln <= 0) hurt(s);
    });

    s.shots = s.shots.filter(function (b) { return !b.dead && b.x < s.w + 10; });
    s.enemies = s.enemies.filter(function (e) {             // gone: destroyed, or far off any edge
      return e.hp > 0 && e.x > -60 && e.x < s.w + 140 && e.y > -80 && e.y < s.h + 80;
    });
    s.enemyShots = s.enemyShots.filter(function (b) {
      return !b.dead && b.x > -10 && b.x < s.w + 10 && b.y > -10 && b.y < s.h + 10;
    });

    if (p.hearts <= 0) { s.phase = 'gameover'; s.t = 0; return; }
    const scriptDone = s.next >= L.spawns.length && s.flightT >= L.duration;
    if (scriptDone && (s.enemies.length === 0 || s.flightT >= L.duration + (L.grace || CLEAR_GRACE))) {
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

  const exported = { TYPES: TYPES, register: register, wave: wave, script: script, api: api, place: place, MAX_ENEMIES: MAX_ENEMIES, PLAYER: PLAYER, SHOT: SHOT, ENEMY_SHOT: ENEMY_SHOT, LEVELS: LEVELS, STRINGS: STRINGS,
    LAUNCH_TIME: LAUNCH_TIME, LANDING_TIME: LANDING_TIME, CLEAR_GRACE: CLEAR_GRACE, TOP: TOP,
    createGame: createGame, spawn: spawn, step: step, progress: progress };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.SFGame = exported;
})(typeof window !== 'undefined' ? window : globalThis);
