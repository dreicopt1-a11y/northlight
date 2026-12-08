/* src/art/route-outer.art.js */
/*
 * Northlight — art that belongs to the Outer Pelagic (open sea) route only.
 *
 * Edit this file for Outer Pelagic (open sea) scenery; the other route has its own file and neither touches src/art/art.js.
 *   - `registerRouteView('outer', draw)`: what is seen beyond the rail in the Day 24 sea view (art: 'seaview',
 *     artState: { route: 'outer' }). The rail and the ship in the foreground are shared and drawn by art.js.
 *   - `registerScene('outer_<name>', draw)`: a new scene of this route. The name must start with `outer_`;
 *     use it in this route's content file as `art: 'outer_<name>'`. draw(st, kit) returns a complete SVG (kit.svg(...)).
 *   kit = { svg, rng, skyAndSea, STENCIL }: the drawing helpers of art.js. Canvas 1600 x 1000; H is the horizon line.
 * Atmosphere only. Stylized shapes: no chart geometry, no named features, no storm, no fog bank, no event state.
 *   - Evidence card faces of this route: `VOYAGE_ROUTE_CARD_ART.outer_<name> = { src, w, h, previewBox, evidence: [ids] }`,
 *     pictures under assets/images/route-outer/ (640 x 826, the team's card frame). cards.js shows the face wherever the
 *     record's card is shown. A face may show no more than its record says.
 */
(function () {
  'use strict';
  const R = window.VOYAGE_ROUTE_CARD_ART = window.VOYAGE_ROUTE_CARD_ART || {};
  // Sam's 10:30 cargo note (artwork supplied by the product owner 11-30: crate H2-01 at the chalk line, his notebook)
  R.outer_sam_cargo_note = { src: 'assets/images/route-outer/sam_cargo_note.webp', w: 640, h: 826, previewBox: '53 24 545 761', evidence: ['EV_D24_SAM_CARGO_NOTE'] };
  // Jonas's night watch report (EV_D24_JONAS_D24): an open watch log and a mug. The page is not readable: no time, no reading.
  R.outer_jonas_night_watch = { src: 'assets/images/route-outer/jonas_night_watch.webp', w: 640, h: 826, previewBox: '53 24 545 761', evidence: ['EV_D24_JONAS_D24'] };
  // Work-report illustrations (not evidence cards): `report` says which result a picture belongs to; dayflow.js shows it on
  // a result that matches every term, in that record's page of the Journal only.
  // The passage review, finished: chart, dividers, a pencilled track. No figure, no window (DEC-02).
  R.outer_passage_review = { src: 'assets/images/route-outer/passage_review.webp', w: 640, h: 826, previewBox: '53 24 545 761', report: { task: 'O24-ETA', outcome: 'DONE' } };
})();
(function () {
  'use strict';
  const A = window.VOYAGE_ART;
  if (!A || typeof A.registerRouteView !== 'function') return;

  A.registerRouteView('outer', function (H, kit) {
    let s = kit.skyAndSea({ id: 'sv', H, seed: 37, sky: ['#7f96ab', '#b3c3cc', '#dfe4e1'], sea: ['#7f98a6', '#4f6f80', '#27424f'], cloud: ['#9cb0bf', '#e3e8e6'], sun: [420, 200], swell: [1.0, 3.2, 0.9], line: '#a3bbc6', lineOp: '.36', caps: 34, capY: 440 });
    // open water: a second, lower horizon haze and nothing else out there
    s += `<rect x="0" y="${H - 5}" width="1600" height="12" fill="#eef1ee" opacity=".3"/>`;
    s += `<path d="M1180,140 l14,8 l14,-8 M1236,170 l11,6 l11,-6" stroke="#3f4b50" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return s;
  });
})();
