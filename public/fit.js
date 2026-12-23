// Space Flying — how many scene pixels fit the screen. The scene is drawn small
// and scaled up, so one scene pixel is a crisp block. No DOM.
(function (root) {
  'use strict';
  const REF_H = 270;   // the height the art is designed for
  const MIN_W = 460;   // narrower than this and the home screen runs out of room
  const MIN_H = 230;

  // cssW x cssH is the visible area in CSS pixels -> { w, h, scale }.
  function sceneSize(cssW, cssH) {
    let scale = Math.max(1, Math.round(cssH / REF_H));              // whole pixels when they fit
    if (cssW / scale < MIN_W || cssH / scale < MIN_H) scale = Math.min(cssW / MIN_W, cssH / MIN_H);
    return { w: Math.ceil(cssW / scale), h: Math.ceil(cssH / scale), scale: scale };
  }

  const api = { sceneSize: sceneSize, REF_H: REF_H, MIN_W: MIN_W, MIN_H: MIN_H };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SFFit = api;
})(typeof window !== 'undefined' ? window : globalThis);
