/* src/art/route-inner.art.js */
/*
 * Northlight — art that belongs to the Sherrard Sound (inner passage) route only.
 *
 * Edit this file for Sherrard Sound (inner passage) scenery; the other route has its own file and neither touches src/art/art.js.
 *   - `registerRouteView('inner', draw)`: what is seen beyond the rail in the Day 24 sea view (art: 'seaview',
 *     artState: { route: 'inner' }). The rail and the ship in the foreground are shared and drawn by art.js.
 *   - `registerScene('inner_<name>', draw)`: a new scene of this route. The name must start with `inner_`;
 *     use it in this route's content file as `art: 'inner_<name>'`. draw(st, kit) returns a complete SVG (kit.svg(...)).
 *   kit = { svg, rng, skyAndSea, STENCIL }: the drawing helpers of art.js. Canvas 1600 x 1000; H is the horizon line.
 * Atmosphere only. Stylized shapes: no chart geometry, no named features, no storm, no fog bank, no event state.
 *
 * [Inner V1.4] PLACEHOLDER scenes (stable logical keys of the package's ASSET_MANIFEST; final artwork replaces them
 * without any change of state or content):
 *   inner_gull    SS_GULL_MAP: the paper schematic H0 → E0 → X0 → W0 (after the package's gull_schematic.svg; fictional,
 *                 not to scale, not for navigation). No words in the picture (both languages read it); no location marker yet.
 *   inner_cape    SS_CAPE_WREN: a neutral lighthouse on a dark rock slope at dusk, seen from the rail.
 *   inner_engine  the engine room for Marek's cassette: a plain silhouette of the engine and workbench.
 */
(function () {
  'use strict';
  const A = window.VOYAGE_ART;
  if (!A || typeof A.registerRouteView !== 'function') return;

  A.registerRouteView('inner', function (H, kit) {
    const r = kit.rng(91);
    let s = kit.skyAndSea({ id: 'sv', H, seed: 91, sky: ['#a9b8bf', '#cfd8d8', '#e6e8e2'], sea: ['#a9b8b2', '#7b918b', '#4f6964'], cloud: ['#b9c5c9', '#e6eae6'], sun: null, swell: [0.9, 0.6, 0.12], line: '#c4d1cc', lineOp: '.3', caps: 0 });
    // Land in three depths (paler = farther), closing gently on the passage ahead; a little haze at the waterline
    const land = (pts, c, op) => `<polygon points="${pts}" fill="${c}" opacity="${op || 1}"/>`;
    s += land(`0,${H} 0,318 120,300 260,312 380,292 520,318 640,336 720,362 760,${H}`, '#b3c0c2') + land(`1600,${H} 1600,300 1480,286 1340,304 1220,296 1080,322 960,344 890,368 860,${H}`, '#b7c3c4');
    s += `<g class="mv-land-mid">` + land(`0,${H} 0,268 90,240 200,256 300,228 410,270 500,300 570,340 610,${H}`, '#8fa1a1') + land(`1600,${H} 1600,250 1500,226 1390,252 1290,238 1180,280 1100,318 1050,356 1020,${H}`, '#93a4a4') + `</g>`;
    s += `<g class="mv-land-near">` + land(`-40,${H + 2} -40,196 60,160 150,188 230,150 300,214 350,280 390,350 410,${H + 2}`, '#5f7672') + land(`1640,${H + 2} 1640,176 1560,150 1470,190 1400,170 1330,236 1280,306 1250,362 1236,${H + 2}`, '#637a76');
    // tree line texture on the near slopes, kept very plain
    for (let i = 0; i < 22; i++) { const x = r() * 330, y = 250 + r() * 120; s += `<path d="M${x.toFixed(0)},${y.toFixed(0)} l6,-14 l6,14" fill="#516761" opacity=".6"/>`; const x2 = 1290 + r() * 300, y2 = 240 + r() * 130; s += `<path d="M${x2.toFixed(0)},${y2.toFixed(0)} l6,-14 l6,14" fill="#556b65" opacity=".6"/>`; }
    s += `</g>`;
    s += `<rect x="0" y="${H - 22}" width="1600" height="30" fill="#e9eeec" opacity=".28"/><rect x="0" y="${H - 8}" width="1600" height="14" fill="#eef2f0" opacity=".3"/>`;
    // reflections of the shores and small ripples on sheltered water
    s += `<polygon points="-40,${H} 410,${H} 330,470 180,520 -40,560" fill="#4f6661" opacity=".28"/><polygon points="1640,${H} 1236,${H} 1310,470 1460,520 1640,560" fill="#4f6661" opacity=".26"/>`;
    s += `<polygon points="760,${H} 860,${H} 1060,1000 560,1000" fill="#dfe8e4" opacity=".08"/>`;
    s += `<g class="mv-ripple">`;
    for (let i = 0; i < 90; i++) { const t = r(), y = H + 16 + t * t * 430, x = r() * 1600, w = 8 + t * 34; s += `<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x + w).toFixed(0)}" y2="${y.toFixed(0)}" stroke="#dbe5e1" stroke-width="${(1 + t * 1.6).toFixed(1)}" opacity=".35" stroke-linecap="round"/>`; }
    s += `</g><path d="M700,170 l12,7 l12,-7 M748,196 l10,6 l10,-6 M980,150 l10,6 l10,-6" stroke="#4a5659" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return s;
  });

  // ── placeholders (see the header) ──
  A.registerScene('inner_gull', function (st, kit) {
    const node = (x, y, t) => `<circle cx="${x}" cy="${y}" r="46" fill="#f6edd8" stroke="#435a60" stroke-width="4"/><text x="${x}" y="${y + 11}" font-family="serif" font-size="32" text-anchor="middle" fill="#283b42">${t}</text>`;
    let s = `<rect width="1600" height="1000" fill="#3d4a4c"/><rect x="120" y="180" width="1360" height="640" rx="6" fill="#efe6cf" transform="rotate(-1.2 800 500)"/>`;
    s += `<g transform="rotate(-1.2 800 500)"><g fill="none" stroke="#85978f" stroke-width="10"><path d="M120 300 Q390 230 600 330 T1080 310 T1480 260"/><path d="M120 720 Q410 640 600 700 T1080 700 T1480 730"/></g>`;
    s += `<path d="M340 512 C500 512 520 470 680 470 S960 530 1100 530 S1330 480 1360 480" fill="none" stroke="#435a60" stroke-width="5" stroke-dasharray="16 12"/>`;
    s += node(340, 512, 'H0') + node(680, 470, 'E0') + node(1100, 530, 'X0') + node(1360, 480, 'W0');
    s += `<path d="M1360 420 l0 -64 m-10 10 l10 -14 l10 14" stroke="#283b42" stroke-width="4" fill="none"/></g>`;
    return kit.svg(s);
  });
  A.registerScene('inner_cape', function (st, kit) {
    const H = 520;
    let s = kit.skyAndSea({ id: 'cw', H, seed: 37, sky: ['#5d6a85', '#b58e86', '#e8c39a'], sea: ['#7d7f86', '#525a66', '#353d49'], cloud: ['#8d8b9a', '#c9a59a'], sun: null, swell: [0.6, 0.4, 0.1], line: '#c9b8a6', lineOp: '.25', caps: 0 });
    s += `<polygon points="820,${H} 900,430 980,380 1080,360 1190,330 1300,350 1420,400 1520,450 1600,470 1600,${H}" fill="#2f3a3d"/>`;
    s += `<polygon points="0,${H} 0,440 140,410 260,430 380,470 460,${H}" fill="#3a4749" opacity=".8"/>`;
    s += `<rect x="1176" y="262" width="22" height="72" fill="#e9e3d6"/><rect x="1170" y="250" width="34" height="14" fill="#3b3f44"/><circle cx="1187" cy="244" r="6" fill="#fff4c8"/>`;
    s += `<polygon points="1187,244 1600,214 1600,274" fill="#fff4c8" opacity=".10"/>`;
    s += `<rect x="0" y="880" width="1600" height="16" fill="#4a4f55"/><rect x="0" y="896" width="1600" height="104" fill="#2c3035"/>`;
    for (let x = 40; x < 1600; x += 160) s += `<rect x="${x}" y="830" width="10" height="66" fill="#4a4f55"/>`;
    return kit.svg(s);
  });
  A.registerScene('inner_engine', function (st, kit) {
    let s = `<rect width="1600" height="1000" fill="#2b2f31"/><rect x="0" y="760" width="1600" height="240" fill="#1f2224"/>`;
    s += `<rect x="260" y="380" width="700" height="380" rx="18" fill="#4b5a55"/><rect x="300" y="320" width="620" height="80" rx="10" fill="#56665f"/>`;
    for (let i = 0; i < 6; i++) s += `<rect x="${330 + i * 100}" y="300" width="60" height="40" rx="6" fill="#6b7a72"/>`;
    s += `<path d="M960 520 h220 v-260 h60" stroke="#6d6a5c" stroke-width="18" fill="none"/>`;
    s += `<rect x="1080" y="620" width="420" height="24" fill="#6b5a44"/><rect x="1100" y="644" width="16" height="120" fill="#4d4234"/><rect x="1464" y="644" width="16" height="120" fill="#4d4234"/>`;
    s += `<rect x="1160" y="578" width="120" height="44" rx="4" fill="#3a3a3a"/><circle cx="1190" cy="600" r="12" fill="#222"/><circle cx="1250" cy="600" r="12" fill="#222"/>`;
    s += `<rect x="1320" y="548" width="34" height="74" rx="8" fill="#b23a2e"/>`;
    s += `<circle cx="800" cy="120" r="40" fill="#e8dcaa" opacity=".35"/><rect x="790" y="0" width="20" height="90" fill="#3b3f41"/>`;
    return kit.svg(s);
  });
})();
