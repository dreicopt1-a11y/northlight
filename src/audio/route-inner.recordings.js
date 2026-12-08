/* src/audio/route-inner.recordings.js */
/*
 * Northlight — recordings that belong to the Sherrard Sound route only. Loaded after recordings.js and before audio.js.
 * Add this route's clips here (never to recordings.js), with the files under assets/audio/route-inner/:
 *     "NL-INNER-CLAIRE-001": "assets/audio/route-inner/voice/claire/NL-INNER-CLAIRE-001.mp3",
 * Every id starts with `NL-INNER-`, `amb_inner_`, `sfx_inner_` or `bgm_inner_`. An id that recordings.js or the other route
 * already uses is refused (tests/route_boundaries.py); nothing here can replace a shared recording.
 * No route recording exists yet.
 */
(function () {
  'use strict';
  const mine = {
  };
  const all = window.VOYAGE_AUDIO_FILES = window.VOYAGE_AUDIO_FILES || {};
  Object.keys(mine).forEach(id => { if (Object.prototype.hasOwnProperty.call(all, id)) console.warn('[audio] route-inner: id already in use, ignored:', id); else all[id] = mine[id]; });
  (window.VOYAGE_ROUTE_AUDIO = window.VOYAGE_ROUTE_AUDIO || {}).inner = Object.keys(mine);
})();
