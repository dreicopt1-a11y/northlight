/* src/audio/route-outer.recordings.js */
/*
 * Northlight — recordings that belong to the Outer Pelagic route only. Loaded after recordings.js and before audio.js.
 * Add this route's clips here (never to recordings.js), with the files under assets/audio/route-outer/:
 *     "NL-OUTER-CLAIRE-001": "assets/audio/route-outer/voice/claire/NL-OUTER-CLAIRE-001.mp3",
 * Every id starts with `NL-OUTER-`, `amb_outer_`, `sfx_outer_` or `bgm_outer_`. An id that recordings.js or the other route
 * already uses is refused (tests/route_boundaries.py); nothing here can replace a shared recording.
 * No route recording exists yet.
 */
(function () {
  'use strict';
  const mine = {
  };
  const all = window.VOYAGE_AUDIO_FILES = window.VOYAGE_AUDIO_FILES || {};
  Object.keys(mine).forEach(id => { if (Object.prototype.hasOwnProperty.call(all, id)) console.warn('[audio] route-outer: id already in use, ignored:', id); else all[id] = mine[id]; });
  (window.VOYAGE_ROUTE_AUDIO = window.VOYAGE_ROUTE_AUDIO || {}).outer = Object.keys(mine);
})();
