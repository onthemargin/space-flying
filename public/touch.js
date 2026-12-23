// Space Flying — the on-screen pad: where a thumb is -> which way to fly. No DOM.
(function (root) {
  'use strict';
  const DEAD = 0.22;    // of the pad's radius: a thumb resting in the middle steers nowhere
  const AXIS = 0.38;    // how much of the push must lie along an axis for it to count (gives 8 directions)

  // dx, dy: thumb position from the pad's centre, in the same units as radius.
  function padDirs(dx, dy, radius) {
    const d = Math.hypot(dx, dy);
    if (d < radius * DEAD) return { left: false, right: false, up: false, down: false };
    const ax = dx / d, ay = dy / d;
    return { left: ax < -AXIS, right: ax > AXIS, up: ay < -AXIS, down: ay > AXIS };
  }

  const api = { padDirs: padDirs, DEAD: DEAD };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SFTouch = api;
})(typeof window !== 'undefined' ? window : globalThis);
