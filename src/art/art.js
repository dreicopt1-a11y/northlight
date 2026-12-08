/* art.js */
/* art.js */
/*
 * Voyage Game — low-fi placeholder art
 * Every scene background is a function that returns an SVG string drawn in a
 * 1600 × 1000 stage space (the same units as hotspot rects in content/prologue.js).
 * Swap any function for an <image> of real art later without touching the engine.
 */
window.VOYAGE_ART = (function () {
  'use strict';

  const NS = 'xmlns="http://www.w3.org/2000/svg"';
  const svg = (body, vb) => `<svg ${NS} viewBox="${vb || '0 0 1600 1000'}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${body}</svg>`;
  const HAND = "Kalam, 'Segoe Print', 'Bradley Hand', cursive";
  const HAND_ZH = "'Kaiti SC', STKaiti, KaiTi, BiauKai, 'Songti SC', SimSun, serif";

  // Language for text drawn inside the pictures. The engine calls setLang().
  let LANG = 'en', ZH = {};
  const T = (key, en) => (LANG === 'zh' && ZH[key] != null ? ZH[key] : en);
  const hand = () => (LANG === 'zh' ? HAND_ZH : HAND);
  const MONO = "'IBM Plex Mono', ui-monospace, Menlo, monospace";
  const STENCIL = "'Saira Stencil One', Impact, 'Arial Narrow', sans-serif";

  function rng(seed) {
    let s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => {
      const out = amt < 0 ? v * (1 + amt) : v + (255 - v) * amt;
      return Math.max(0, Math.min(255, Math.round(out))).toString(16).padStart(2, '0');
    });
    return '#' + ch.join('');
  }

  /* Pencil handwriting stand-in: a wavy stroke of roughly `len` units. */
  function scribble(r, x, y, len, color, w, op) {
    let d = `M${x.toFixed(1)},${y.toFixed(1)}`;
    let cx = x;
    while (cx < x + len) {
      const nx = Math.min(x + len, cx + 16 + r() * 28);
      d += ` Q${((cx + nx) / 2).toFixed(1)},${(y + (r() - 0.5) * 16).toFixed(1)} ${nx.toFixed(1)},${(y + (r() - 0.5) * 4).toFixed(1)}`;
      cx = nx;
      if (r() < 0.14 && cx < x + len - 30) { cx += 12 + r() * 10; d += ` M${cx.toFixed(1)},${y.toFixed(1)}`; }
    }
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
  }

  /* ── Wheelhouse (Day 22) ─────────────────────────────────────────────── */
  function wheelhouse(st) {
    st = st || {};
    const r = rng(3);
    // v0.8 I: 17:30–18:00 is the same sky and sea, later in the day: lower, warmer light and a dimmer room.
    // No clouds, rain or fog are drawn: the evening light implies nothing about the weather.
    const ev = !!st.evening;
    const sky = ev ? ['#7d8d9b', '#d8c2a0'] : ['#a6bfcc', '#e3e6df'], sea = ev ? ['#4d6773', '#2b414b'] : ['#6a8996', '#3a5763'];
    const sun = ev ? { cx: 330, cy: 282, glow: '#f2d3a6', disc: '#f6e2c2', r: 15 } : { cx: 390, cy: 222, glow: '#f8f7ef', disc: '#fbfaf4', r: 20 };
    let s = `<defs>
      <linearGradient id="wh-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
      <linearGradient id="wh-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sea[0]}"/><stop offset="1" stop-color="${sea[1]}"/></linearGradient>
      <linearGradient id="wh-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34454d"/><stop offset="1" stop-color="#25323a"/></linearGradient>
      <radialGradient id="wh-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${sun.glow}" stop-opacity=".95"/><stop offset="1" stop-color="${sun.glow}" stop-opacity="0"/></radialGradient>
      <linearGradient id="wh-port" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c7d8de"/><stop offset=".55" stop-color="#e3e6df"/><stop offset=".56" stop-color="#6a8996"/><stop offset="1" stop-color="#3a5763"/></linearGradient>
    </defs>`;
    s += `<rect width="1600" height="1000" fill="url(#wh-wall)"/>`;
    s += `<rect width="1600" height="62" fill="#1a252b"/>`;

    // Forward windows: silvery morning light through salt-streaked glass
    const panes = [[220, 340], [580, 380], [980, 360]];
    s += `<rect x="200" y="70" width="1162" height="384" rx="6" fill="#151e23"/>`;
    panes.forEach(([x, w]) => {
      s += `<rect x="${x}" y="90" width="${w}" height="210" fill="url(#wh-sky)"/>`;
      s += `<rect x="${x}" y="300" width="${w}" height="132" fill="url(#wh-sea)"/>`;
      for (let k = 0; k < 5; k++) {
        const yy = 318 + k * 24;
        s += `<path d="M${x + 12},${yy} q${w / 4},-6 ${w / 2},0 t${w / 2 - 24},0" stroke="#9ab8c3" stroke-width="2" fill="none" opacity="${(0.5 - k * 0.08).toFixed(2)}"/>`;
      }
      s += `<line x1="${x}" y1="300" x2="${x + w}" y2="300" stroke="#e7ebe6" stroke-width="2" opacity=".75"/>`;
    });
    s += `<circle cx="${sun.cx}" cy="${sun.cy}" r="96" fill="url(#wh-sun)"/><circle cx="${sun.cx}" cy="${sun.cy}" r="${sun.r}" fill="${sun.disc}"/>`;
    s += `<path d="M600,300 A170,170 0 0 1 940,300" stroke="#26333a" stroke-width="3" fill="none" opacity=".45"/>`;
    panes.forEach(([x, w]) => {
      for (let i = 0; i < 34; i++) {
        const px = x + 8 + r() * (w - 16), py = 96 + r() * 330, rr = 1.2 + r() * 3;
        s += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${rr.toFixed(1)}" ry="${(rr * 0.8).toFixed(1)}" fill="#ffffff" opacity="${(0.14 + r() * 0.22).toFixed(2)}"/>`;
      }
      for (let i = 0; i < 5; i++) {
        const px = x + 20 + r() * (w - 40), py = 100 + r() * 220, len = 30 + r() * 70;
        s += `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px - 6).toFixed(1)}" y2="${(py + len).toFixed(1)}" stroke="#ffffff" stroke-width="2" opacity=".14"/>`;
      }
      s += `<rect x="${x}" y="90" width="${w}" height="342" fill="none" stroke="#151e23" stroke-width="8"/>`;
    });

    // Light falling into the room
    const beam = ev ? '#f0d6b0' : '#eef1ea';
    s += `<polygon points="220,432 560,432 ${ev ? '820' : '720'},1000 ${ev ? '260' : '140'},1000" fill="${beam}" opacity="${ev ? '.06' : '.05'}"/>`;
    s += `<polygon points="580,432 960,432 ${ev ? '1190' : '1090'},1000 ${ev ? '620' : '500'},1000" fill="${beam}" opacity="${ev ? '.035' : '.04'}"/>`;

    // Corkboard on the port wall
    s += `<rect x="16" y="104" width="172" height="240" rx="4" fill="#6b4a2d"/><rect x="25" y="113" width="154" height="222" fill="#b48a58"/>`;
    for (let i = 0; i < 70; i++) s += `<circle cx="${(28 + r() * 148).toFixed(1)}" cy="${(116 + r() * 216).toFixed(1)}" r="${(1 + r() * 1.6).toFixed(1)}" fill="#8f6a3e" opacity=".5"/>`;
    s += `<g transform="rotate(-4 66 160)"><rect x="36" y="124" width="62" height="72" fill="#f1ede2"/>${[140, 152, 164, 176].map(y => `<line x1="44" y1="${y}" x2="90" y2="${y}" stroke="#9aa3a8" stroke-width="2"/>`).join('')}</g><circle cx="66" cy="126" r="5" fill="#c0392b"/>`;
    s += `<g transform="rotate(3 138 156)"><rect x="108" y="128" width="60" height="56" fill="#dfe8ea"/>${[142, 154, 166].map(y => `<line x1="114" y1="${y}" x2="162" y2="${y}" stroke="#7d97a3" stroke-width="2"/>`).join('')}</g><circle cx="138" cy="130" r="5" fill="#2f6db0"/>`;
    s += `<g transform="rotate(-3 112 244)"><rect x="52" y="206" width="122" height="80" fill="#f0a674"/><circle cx="76" cy="236" r="13" fill="#f7c38f" stroke="#c9734a" stroke-width="2"/><text x="96" y="240" font-family="${MONO}" font-size="12" fill="#6b3a22">${T('cork_peaches', 'PEACHES')}</text><path d="M60,262 q30,-6 54,-1 t52,0" stroke="#3a2c22" stroke-width="2.5" fill="none" opacity=".7"/><path d="M60,274 q26,-5 50,0" stroke="#3a2c22" stroke-width="2.5" fill="none" opacity=".7"/></g>`;
    s += `<circle cx="58" cy="210" r="5" fill="#c0392b"/><circle cx="168" cy="208" r="5" fill="#c0392b"/>`;
    // [v0.9.1] PREPARED, NOT PLAYABLE: the crew's handwritten Steady-Hand Barista certificate, taped up only after the
    // in-world award has actually happened (galley.js baristaAward sets persistent.barista_awarded). Never true in Day 22–23.
    const P = (window.Voyage && window.Voyage.persistent) || {};
    if (P.barista_awarded) s += `<g transform="rotate(2 104 314)" data-art="barista-cert"><rect x="34" y="290" width="140" height="50" fill="#f3efe2"/><rect x="40" y="285" width="26" height="10" fill="#d8d2bf" opacity=".9"/><rect x="142" y="285" width="26" height="10" fill="#d8d2bf" opacity=".9"/><text x="104" y="308" font-family="${MONO}" font-size="9" fill="#3a3e42" text-anchor="middle" letter-spacing="1">${T('cert_title', 'STEADY-HAND BARISTA')}</text><path d="M48,326 l14,-6 M54,330 h12 v-8 h-12 z" stroke="#3a3e42" stroke-width="1.6" fill="none"/><path d="M80,326 q20,-4 40,0 t40,0" stroke="#55595d" stroke-width="1.5" fill="none"/></g>`;

    // Floor
    s += `<rect y="772" width="1600" height="228" fill="#1c262b"/>`;
    for (let i = 0; i < 9; i++) s += `<line x1="0" y1="${790 + i * 26}" x2="1600" y2="${790 + i * 26}" stroke="#172025" stroke-width="2"/>`;

    // Console
    s += `<polygon points="60,452 1420,452 1462,540 18,540" fill="#3b4a51"/>`;
    s += `<line x1="60" y1="452" x2="1420" y2="452" stroke="#58686f" stroke-width="3"/>`;
    s += `<rect x="18" y="540" width="1444" height="232" fill="#27343b"/>`;
    s += `<line x1="18" y1="540" x2="1462" y2="540" stroke="#1b252a" stroke-width="4"/>`;
    // Radar scope. Its sweep and echoes share the screen's local coordinates.
    s += `<rect x="370" y="562" width="200" height="186" rx="10" fill="#1b2529"/>`;
    s += `<g data-art="wheelhouse-sonar" transform="translate(470 654)" pointer-events="none">
      <circle r="76" fill="#0f241c" stroke="#42604f" stroke-width="6"/>
      <circle r="50" fill="none" stroke="#2d5a43" stroke-width="2"/>
      <circle r="25" fill="none" stroke="#2d5a43" stroke-width="2"/>
      <g class="wh-sonar-sweep">
        <foreignObject x="-72" y="-72" width="144" height="144">
          <div xmlns="http://www.w3.org/1999/xhtml" class="wh-sonar-trail"></div>
        </foreignObject>
        <path d="M0 0V-70" stroke="#5bdf91" stroke-width="6" opacity=".25" stroke-linecap="round"/>
        <path d="M0 0V-71" stroke="#a5f1b9" stroke-width="2.5" stroke-linecap="round"/>
      </g>
      <g class="wh-sonar-echo" transform="translate(-28 -32)" style="--echo-delay: -1.2s">
        <circle r="7" fill="#7fe6a5" opacity=".24"/><circle r="3.5" fill="#aaf5be"/>
      </g>
      <g class="wh-sonar-echo" transform="translate(40 26)" style="--echo-delay: -3.92s">
        <circle r="6" fill="#7fe6a5" opacity=".24"/><circle r="3" fill="#aaf5be"/>
      </g>
      <circle r="2.5" fill="#a5e5b7"/>
    </g>`;
    // Binnacle
    s += `<ellipse cx="800" cy="492" rx="58" ry="20" fill="#2a373d"/><path d="M752,490 Q800,420 848,490 Z" fill="#7b8a8f"/><ellipse cx="800" cy="452" rx="10" ry="5" fill="#b39555"/>`;
    // Radio (VHF)
    s += `<rect x="1000" y="575" width="204" height="122" rx="6" fill="#1a2328"/>`;
    s += `<rect x="1016" y="590" width="96" height="34" rx="3" fill="#0f2319"/><text x="1064" y="614" font-family="${MONO}" font-size="18" fill="#86d39f" text-anchor="middle">CH 16</text>`;
    s += `<circle cx="1150" cy="608" r="18" fill="#2c383e" stroke="#59676d" stroke-width="3"/><circle cx="1150" cy="660" r="14" fill="#2c383e" stroke="#59676d" stroke-width="3"/>`;
    for (let i = 0; i < 6; i++) s += `<line x1="1018" y1="${640 + i * 8}" x2="1110" y2="${640 + i * 8}" stroke="#2f3b41" stroke-width="3"/>`;
    s += `<circle cx="1190" cy="588" r="4" fill="#e0544a"/>`;
    // Day 23: an old weather fax taped to the console front below the radio, curling at the corner
    if (st.day23) {
      s += `<g transform="rotate(-2 1050 742)"><rect x="1004" y="704" width="96" height="76" fill="#e9e7df"/>`;
      s += `<rect x="1004" y="704" width="96" height="8" fill="#cfccc2"/>`;
      [722, 732, 742, 752, 762].forEach((y, i) => { s += `<line x1="1012" y1="${y}" x2="${1090 - (i % 2) * 22}" y2="${y}" stroke="#7b7f84" stroke-width="2.5" opacity=".75"/>`; });
      s += `<path d="M1100,768 L1100,780 L1088,780 Z" fill="#b9b5a9"/>`;
      s += `<rect x="1040" y="698" width="22" height="10" fill="#d8cfa6" opacity=".85"/></g>`;
    }
    // Sam's camera, on the console by the radio (provisional prop)
    s += `<ellipse cx="1190" cy="510" rx="48" ry="7" fill="#11181c" opacity=".5"/>`;
    s += `<rect x="1148" y="464" width="86" height="44" rx="6" fill="#f0c02e"/><rect x="1148" y="492" width="86" height="16" rx="3" fill="#2a2a2a"/>`;
    s += `<circle cx="1176" cy="484" r="11" fill="#353535" stroke="#151515" stroke-width="3"/><circle cx="1176" cy="484" r="4" fill="#6f8794"/>`;
    s += `<rect x="1202" y="470" width="24" height="10" rx="2" fill="#eef2f3"/><rect x="1216" y="458" width="12" height="7" rx="2" fill="#2a2a2a"/>`;
    // Throttle and the brass speaking tube beside it
    s += `<rect x="1244" y="474" width="58" height="24" rx="4" fill="#1f292e"/><line x1="1273" y1="486" x2="1260" y2="420" stroke="#9aa4a8" stroke-width="8" stroke-linecap="round"/><circle cx="1259" cy="416" r="12" fill="#b83a2c"/>`;
    s += `<path d="M1324,540 L1324,452 Q1324,430 1334,424" stroke="#b08a45" stroke-width="12" fill="none" stroke-linecap="round"/>`;
    s += `<ellipse cx="1340" cy="420" rx="18" ry="13" fill="#c9a457" stroke="#8f6d31" stroke-width="3"/><ellipse cx="1342" cy="420" rx="9" ry="6" fill="#3a2c17"/>`;
    // Blue mug by the helm
    if (st.mug) {
      s += `<path d="M872,452 q-6,-14 2,-26 M888,450 q-6,-16 2,-30" stroke="#e7ebe4" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/>`;
      s += `<rect x="864" y="458" width="34" height="38" rx="5" fill="#3f6fb5"/><ellipse cx="881" cy="459" rx="17" ry="5" fill="#e9eef2"/><ellipse cx="881" cy="460" rx="13" ry="3" fill="#5b3a22"/>`;
      s += `<path d="M898,466 q14,2 12,14 q-2,10 -12,10" stroke="#3f6fb5" stroke-width="5" fill="none"/>`;
    }

    // Chart table, port side foreground
    s += `<polygon points="0,690 500,690 540,905 0,905" fill="#5a4630"/>`;
    s += `<polygon points="0,905 540,905 540,940 0,940" fill="#3f3122"/>`;
    s += `<line x1="0" y1="690" x2="500" y2="690" stroke="#7a6246" stroke-width="3"/>`;
    s += `<polygon points="20,702 470,702 500,880 10,880" fill="#d9d1b9" opacity=".35"/>`;

    // Day 23: the working chart on the port end of the table, with a pencilled track and dividers
    if (st.day23) {
      s += `<polygon points="14,704 226,704 230,868 8,868" fill="#e6dfc6"/>`;
      s += `<path d="M30,760 q40,-30 80,-8 t90,-20 M24,812 q50,-24 96,0 t96,-14" stroke="#9bb3ba" stroke-width="2" fill="none"/>`;
      s += `<path d="M44,846 L92,800 L150,770 L204,724" stroke="#4a4f55" stroke-width="2.5" stroke-dasharray="7 5" fill="none"/>`;
      s += `<circle cx="150" cy="770" r="5" fill="none" stroke="#c0392b" stroke-width="2.5"/>`;
      s += `<g stroke="#8d969b" stroke-width="4" stroke-linecap="round"><line x1="60" y1="730" x2="96" y2="790"/><line x1="60" y1="730" x2="44" y2="796"/></g><circle cx="60" cy="730" r="5" fill="#8d969b"/>`;
    }
    // Captain's logbook, lying open
    if (st.logOpen !== false) {
      const rr = rng(19);
      let lines = '';
      for (let i = 0; i < 4; i++) lines += scribble(rr, 246, 744 + i * 22, 100 + rr() * 20, '#5a5f64', 2, 0.7);
      for (let i = 0; i < 3; i++) lines += scribble(rr, 390, 744 + i * 22, 70 + rr() * 30, '#5a5f64', 2, 0.7);
      s += `<g transform="rotate(-4 372 772)">
        <rect x="184" y="742" width="60" height="26" rx="3" fill="#dfa9b8"/>
        <rect x="222" y="704" width="300" height="138" rx="6" fill="#6e2d28"/>
        <rect x="231" y="712" width="138" height="122" fill="#ece5cf"/><rect x="375" y="712" width="138" height="122" fill="#ece5cf"/>
        <line x1="372" y1="712" x2="372" y2="834" stroke="#b8ad92" stroke-width="3"/>
        ${lines}
      </g>`;
    } else {
      s += `<g transform="rotate(-6 372 778)">
        <rect x="236" y="715" width="270" height="126" rx="6" fill="#6e2d28"/>
        <rect x="236" y="715" width="24" height="126" fill="#4f1f1c"/>
        <text x="384" y="790" font-family="${MONO}" font-size="17" fill="#e2c9a0" text-anchor="middle" letter-spacing="3">${st.day23 ? T('journal_closed', 'JOURNAL') : T('log_closed', 'LOG')}</text>
      </g>`;
      // Day 23: Jonas's night watch log, a separate navy notebook left on the console ledge under the port window
      if (st.day23) s += `<g transform="translate(0 24) rotate(-3 370 470)"><ellipse cx="372" cy="497" rx="92" ry="6" fill="#11181c" opacity=".45"/>
        <rect x="292" y="448" width="158" height="48" rx="4" fill="#24324f"/><rect x="292" y="448" width="16" height="48" fill="#1a2440"/>
        <rect x="324" y="460" width="104" height="24" rx="2" fill="#e9e2c8"/>
        <text x="376" y="477" font-family="${MONO}" font-size="12" fill="#2a3350" text-anchor="middle" letter-spacing="1.5">${T('nightwatch', 'NIGHT WATCH')}</text>
        <line x1="456" y1="492" x2="486" y2="462" stroke="#c9a23a" stroke-width="5" stroke-linecap="round"/></g>`;
    }

    // Wheelhouse door (starboard side)
    s += `<rect x="1380" y="62" width="220" height="938" fill="#223038"/>`;
    s += `<rect x="1415" y="230" width="170" height="690" rx="8" fill="#33454e" stroke="#1b262b" stroke-width="6"/>`;
    s += `<circle cx="1500" cy="382" r="50" fill="url(#wh-port)" stroke="#9b8a5a" stroke-width="9"/>`;
    s += `<rect x="1426" y="590" width="14" height="70" rx="5" fill="#9aa4a8"/><rect x="1426" y="616" width="44" height="12" rx="5" fill="#9aa4a8"/>`;
    s += `<rect x="1572" y="300" width="10" height="40" fill="#1b262b"/><rect x="1572" y="780" width="10" height="40" fill="#1b262b"/>`;

    // Companionway down to the deck below
    s += `<polygon points="1110,1000 1172,862 1362,862 1384,1000" fill="#0c1215"/>`;
    s += `<g stroke="#7c878c" stroke-width="7" stroke-linecap="round"><line x1="1172" y1="862" x2="1172" y2="792"/><line x1="1362" y1="862" x2="1362" y2="792"/><line x1="1172" y1="792" x2="1362" y2="792"/></g>`;

    // Ship's wheel
    const cx = 800, cy = 888;
    for (let a = 0; a < 8; a++) {
      const ang = (a * 45 + 22.5) * Math.PI / 180;
      const x2 = cx + Math.cos(ang) * 212, y2 = cy + Math.sin(ang) * 212;
      s += `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#6b4a2d" stroke-width="16" stroke-linecap="round"/>`;
      s += `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="15" fill="#7d5836"/>`;
    }
    s += `<circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="#7a5534" stroke-width="26"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="138" fill="none" stroke="#5c3f26" stroke-width="3"/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="36" fill="#5a3c24" stroke="#3d2817" stroke-width="6"/><circle cx="${cx}" cy="${cy}" r="13" fill="#b39555"/>`;
    if (ev) s += `<rect width="1600" height="1000" fill="#1b130c" opacity=".22" style="mix-blend-mode:multiply"/>`;   // the room dims with the light
    return svg(s);
  }

  function humidityStrip(transform, label = '') {
    return `<g data-art="humidity-strip" transform="${transform}">
      <rect width="210" height="58" rx="6" fill="#ecc3cd" stroke="#d6a2b0" stroke-width="2"/>
      <circle cx="32" cy="29" r="14" fill="#dc97aa"/><circle cx="70" cy="29" r="14" fill="#dc97aa"/><circle cx="108" cy="29" r="14" fill="#c9b3d9"/>
      ${label ? `<text x="12" y="52" font-family="${MONO}" font-size="9" fill="#8a6470" letter-spacing="1.5">${label}</text>` : ''}
    </g>`;
  }

  /* ── Logbook close-up (open at Day 11) ───────────────────────────────── */
  function logbook() {
    const r = rng(11);
    let s = `<defs><linearGradient id="lb-spine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>`;
    s += `<rect width="1600" height="1000" fill="#4a3a2a"/>`;
    for (let i = 0; i < 16; i++) s += scribble(r, -20, 30 + i * 64, 1640, '#3d2f22', 3, 0.35);
    s += `<polygon points="1160,1000 1600,1000 1600,760 1300,840" fill="#d8d1b8" opacity=".5"/>`;
    s += `<rect x="228" y="92" width="1144" height="836" rx="16" fill="#5c2723"/>`;
    // Faded pink humidity strip, tucked into an earlier page and sticking out past the edge
    s += humidityStrip('rotate(-8 230 300) translate(92 272)', T('strip_label', 'HUMIDITY %'));
    for (let i = 0; i < 5; i++) s += `<line x1="${232 + i * 5}" y1="112" x2="${232 + i * 5}" y2="908" stroke="#d9d0b6" stroke-width="2"/>`;
    s += `<rect x="258" y="114" width="538" height="792" fill="#ede6d0"/>`;
    s += `<rect x="804" y="114" width="538" height="792" fill="#ebe3cc"/>`;
    s += `<rect x="740" y="114" width="120" height="792" fill="url(#lb-spine)"/>`;
    s += `<path d="M1180,92 L1180,180 L1196,164 L1212,180 L1212,92 Z" fill="#8c3a3a"/>`;
    for (let y = 222; y <= 880; y += 46) {
      s += `<line x1="258" y1="${y}" x2="796" y2="${y}" stroke="#9fb4bf" stroke-width="2" opacity=".55"/>`;
      s += `<line x1="804" y1="${y}" x2="1342" y2="${y}" stroke="#9fb4bf" stroke-width="2" opacity=".55"/>`;
    }
    s += `<line x1="330" y1="114" x2="330" y2="906" stroke="#c98585" stroke-width="2" opacity=".55"/>`;
    s += `<line x1="876" y1="114" x2="876" y2="906" stroke="#c98585" stroke-width="2" opacity=".55"/>`;
    // The single line in the captain's handwriting
    T('logbook_lines', ['Day 11 — Off Terskel Island.', 'Sam knocked on the wheelhouse', 'door after the morning cargo', 'round.']).forEach((t, i) => {
      s += `<text x="346" y="${306 + i * 46}" font-family="${hand()}" font-size="${LANG === 'zh' ? 27 : 29}" fill="#26324a">${t}</text>`;
    });
    // Pencil
    s += `<g transform="rotate(-14 1150 800)"><rect x="960" y="790" width="290" height="20" fill="#e2b34a"/><polygon points="1250,790 1284,800 1250,810" fill="#d9c3a0"/><polygon points="1274,797 1284,800 1274,803" fill="#3a3a3a"/><rect x="944" y="790" width="18" height="20" fill="#d77c8a"/></g>`;
    return svg(s);
  }

  /* ── Forward hold (Day 11) · `secured` draws the Terskel Cove state ─── */
  function crate(x, y, w, h, d, label, sub) {
    let s = `<polygon points="${x},${y} ${x + w},${y} ${x + w + d},${y - d} ${x + d},${y - d}" fill="#9c7c52"/>`;
    s += `<polygon points="${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${y + h - d} ${x + w},${y + h}" fill="#6c5336"/>`;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#8a6a44"/>`;
    for (let k = 1; k < 4; k++) s += `<line x1="${x}" y1="${y + k * h / 4}" x2="${x + w}" y2="${y + k * h / 4}" stroke="#735839" stroke-width="3"/>`;
    s += `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" fill="none" stroke="#654c31" stroke-width="8"/>`;
    s += `<text x="${x + w / 2}" y="${y + h * 0.7}" font-family="${STENCIL}" font-size="${Math.round(h * 0.45)}" fill="#2b2a26" opacity=".82" text-anchor="middle">${label}</text>`;
    if (sub) s += `<text x="${x + w / 2}" y="${y + h * 0.17}" font-family="${MONO}" font-size="${Math.round(h * 0.085)}" fill="#2b2a26" opacity=".75" text-anchor="middle" letter-spacing="2">${sub}</text>`;
    return s;
  }

  function hold(st) {
    const sec = !!(st && st.secured);
    const id = sec ? 'cv' : 'hd';
    const r = rng(sec ? 41 : 23);
    let s = `<defs>
      <radialGradient id="${id}-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}-shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf" stop-opacity="${sec ? '.42' : '.3'}"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></linearGradient>
    </defs>`;
    s += `<polygon points="0,0 1600,0 1180,160 420,160" fill="#1f272a"/>`;
    s += `<rect x="420" y="160" width="760" height="540" fill="#3a4448"/>`;
    s += `<polygon points="0,0 420,160 420,700 0,1000" fill="#2e373a"/>`;
    s += `<polygon points="1180,160 1600,0 1600,1000 1180,700" fill="#2a3235"/>`;
    s += `<polygon points="420,700 1180,700 1600,1000 0,1000" fill="#222829"/>`;
    [540, 680, 820, 960, 1090].forEach(x => { s += `<rect x="${x}" y="160" width="14" height="540" fill="#333c40"/>`; });
    [120, 250, 360].forEach(x => { s += `<line x1="${x}" y1="${(x * 160 / 420).toFixed(1)}" x2="${x}" y2="${(1000 - x * 300 / 420).toFixed(1)}" stroke="#283033" stroke-width="16"/>`; });
    [1260, 1400, 1530].forEach(x => { const t = (x - 1180) / 420; s += `<line x1="${x}" y1="${(160 - t * 160).toFixed(1)}" x2="${x}" y2="${(700 + t * 300).toFixed(1)}" stroke="#252c2f" stroke-width="16"/>`; });
    for (let i = 0; i <= 8; i++) s += `<line x1="${420 + i * 95}" y1="700" x2="${i * 200}" y2="1000" stroke="#1a1f20" stroke-width="3"/>`;

    // Condensation on the cold walls
    const drops = sec ? 24 : 78;
    for (let i = 0; i < drops; i++) {
      let x, y;
      if (r() < 0.55) { x = 430 + r() * 740; y = 180 + r() * 480; }
      else { x = 20 + r() * 390; const yt = x * 160 / 420 + 24, yb = 1000 - x * 300 / 420 - 40; y = yt + r() * (yb - yt); }
      const len = 6 + r() * 26;
      s += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + len).toFixed(1)}" stroke="#7f9ba5" stroke-width="2" opacity="${sec ? 0.22 : 0.45}"/>`;
      s += `<ellipse cx="${x.toFixed(1)}" cy="${(y + len).toFixed(1)}" rx="3.5" ry="5" fill="#a9c4cc" opacity="${sec ? 0.3 : 0.72}"/>`;
    }

    // Vent: leaking on Day 11, sealed at Terskel Cove
    s += `<polygon points="210,150 330,188 330,258 210,226" fill="#171c1e" stroke="#5a6468" stroke-width="5"/>`;
    for (let k = 0; k < 4; k++) s += `<line x1="216" y1="${164 + k * 17}" x2="324" y2="${199 + k * 17}" stroke="#4a5357" stroke-width="4"/>`;
    if (!sec) {
      s += `<path d="M262,236 q14,70 -6,160" stroke="#6d8a94" stroke-width="7" fill="none" opacity=".5"/>`;
      for (let i = 0; i < 30; i++) s += `<ellipse cx="${(232 + r() * 140).toFixed(1)}" cy="${(238 + r() * 120).toFixed(1)}" rx="${(2 + r() * 3).toFixed(1)}" ry="${(3 + r() * 4).toFixed(1)}" fill="#bcd5dc" opacity=".65"/>`;
    } else {
      s += `<polygon points="196,138 344,184 344,272 196,238" fill="#6c767a" stroke="#9aa3a6" stroke-width="4"/>`;
      [[206, 152], [334, 192], [334, 262], [206, 230]].forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="5" fill="#c4cacc"/>`; });
    }

    // Work light
    s += `<line x1="800" y1="160" x2="800" y2="236" stroke="#111" stroke-width="4"/>`;
    s += `<circle cx="800" cy="300" r="270" fill="url(#${id}-glow)"/>`;
    s += `<rect x="792" y="228" width="16" height="10" fill="#555"/><circle cx="800" cy="250" r="16" fill="#ffe9b0"/>`;

    // Hatchway and companionway stairs
    s += `<polygon points="1235,0 1475,0 1448,64 1262,64" fill="${sec ? '#cfe0e5' : '#e8dcb6'}"/>`;
    if (sec) s += `<polygon points="1262,64 1296,34 1356,44 1414,20 1448,64" fill="#6c8758"/>`;
    s += `<polygon points="1262,64 1448,64 1510,905 1170,905" fill="url(#${id}-shaft)"/>`;
    s += `<line x1="1270" y1="70" x2="1215" y2="905" stroke="#4c5254" stroke-width="14"/><line x1="1440" y1="70" x2="1470" y2="905" stroke="#4c5254" stroke-width="14"/>`;
    for (let k = 1; k < 12; k++) {
      const t = k / 12;
      s += `<line x1="${(1270 - 55 * t).toFixed(1)}" y1="${(70 + 835 * t).toFixed(1)}" x2="${(1440 + 30 * t).toFixed(1)}" y2="${(70 + 835 * t).toFixed(1)}" stroke="#636a6b" stroke-width="12"/>`;
    }
    s += `<line x1="1252" y1="36" x2="1190" y2="820" stroke="#7b8285" stroke-width="6"/>`;

    // Crates: against the cold left wall on Day 11, moved to the centre at anchor
    if (!sec) {
      s += crate(470, 575, 190, 135, 30, '02');
      s += crate(300, 560, 220, 175, 34, '03');
      s += crate(110, 640, 320, 240, 44, '04', 'NORTHLIGHT CLINIC');
    } else {
      s += crate(660, 560, 180, 130, 28, '02');
      s += crate(840, 592, 200, 150, 30, '03');
      s += crate(520, 652, 320, 236, 42, '04', 'NORTHLIGHT CLINIC');
      s += `<rect x="150" y="878" width="130" height="62" rx="6" fill="#7a2b22"/><rect x="190" y="862" width="50" height="18" rx="5" fill="none" stroke="#9aa1a4" stroke-width="6"/>`;
    }
    return svg(s);
  }

  /* ── Chart table (Day 11, 11:00) · `log` adds the open Captain's Logbook (prologue only) ── */
  function chart(st) {
    st = st || {};
    let s = `<rect width="1600" height="1000" fill="#3a2b1f"/>`;
    s += `<rect x="70" y="48" width="1460" height="904" fill="#ebe5d1"/>`;
    for (let x = 90; x < 1510; x += 40) {
      const dark = ((x - 90) / 40) % 2 === 0;
      s += `<rect x="${x}" y="62" width="40" height="10" fill="${dark ? '#3b3a35' : '#ebe5d1'}" stroke="#3b3a35" stroke-width="1.5"/>`;
      s += `<rect x="${x}" y="928" width="40" height="10" fill="${dark ? '#3b3a35' : '#ebe5d1'}" stroke="#3b3a35" stroke-width="1.5"/>`;
    }
    for (let y = 90; y < 910; y += 40) {
      const dark = ((y - 90) / 40) % 2 === 0;
      s += `<rect x="82" y="${y}" width="10" height="40" fill="${dark ? '#3b3a35' : '#ebe5d1'}" stroke="#3b3a35" stroke-width="1.5"/>`;
      s += `<rect x="1508" y="${y}" width="10" height="40" fill="${dark ? '#3b3a35' : '#ebe5d1'}" stroke="#3b3a35" stroke-width="1.5"/>`;
    }
    for (let x = 330; x < 1500; x += 260) s += `<line x1="${x}" y1="72" x2="${x}" y2="928" stroke="#b9c3bd" stroke-width="1.5"/>`;
    for (let y = 260; y < 920; y += 220) s += `<line x1="92" y1="${y}" x2="1508" y2="${y}" stroke="#b9c3bd" stroke-width="1.5"/>`;

    // Terskel Island, with the cove opening to the west
    const isl = 'M900,318 L972,264 L1082,248 L1172,298 L1228,388 L1208,488 L1142,570 L1042,612 L962,594 L915,560 L960,534 L1000,505 L966,455 L905,450 L868,414 L874,356 Z';
    s += `<path d="${isl}" fill="none" stroke="#dde9e4" stroke-width="112" stroke-linejoin="round"/>`;
    s += `<path d="${isl}" fill="none" stroke="#cfe0dd" stroke-width="56" stroke-linejoin="round"/>`;
    s += `<path d="${isl}" fill="#e2d4a8" stroke="#6b6650" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<path d="${isl}" fill="none" stroke="#c9b98a" stroke-width="2" transform="translate(1070 410) scale(.62) translate(-1070 -410)"/>`;
    s += `<path d="${isl}" fill="none" stroke="#c9b98a" stroke-width="2" transform="translate(1080 400) scale(.32) translate(-1080 -400)"/>`;
    s += `<text x="1080" y="404" font-family="Georgia, 'Times New Roman', serif" font-size="30" letter-spacing="6" fill="#4b4636" text-anchor="middle">${T('chart_island', 'TERSKEL I.')}</text>`;
    s += `<text x="1012" y="574" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="21" fill="#4b4636">${T('chart_cove', 'Terskel Cove')}</text>`;

    // Soundings
    [[300, 200, 48], [460, 150, 52], [1320, 210, 61], [1400, 430, 57], [1360, 610, 44], [760, 770, 31], [560, 830, 38], [1100, 760, 26], [1250, 870, 35], [380, 560, 41], [250, 420, 46], [820, 170, 40], [1000, 180, 33], [1300, 520, 18], [830, 690, 14], [880, 620, 9], [1180, 660, 12], [470, 700, 36]]
      .forEach(([x, y, d]) => { s += `<text x="${x}" y="${y}" font-family="Georgia, serif" font-style="italic" font-size="18" fill="#6c7d86" text-anchor="middle">${d}</text>`; });

    // Scale bar
    s += `<line x1="1170" y1="130" x2="1450" y2="130" stroke="#3b3a35" stroke-width="3"/>`;
    [1170, 1310, 1450].forEach(x => { s += `<line x1="${x}" y1="120" x2="${x}" y2="140" stroke="#3b3a35" stroke-width="3"/>`; });
    s += `<text x="1170" y="162" font-family="${MONO}" font-size="16" fill="#3b3a35" text-anchor="middle">0</text><text x="1310" y="162" font-family="${MONO}" font-size="16" fill="#3b3a35" text-anchor="middle">5</text><text x="1450" y="162" font-family="${MONO}" font-size="16" fill="#3b3a35" text-anchor="middle">${T('chart_scale', '10 n.mi.')}</text>`;

    // Compass rose (magenta, as printed on charts)
    const rx = 1330, ry = 780;
    s += `<circle cx="${rx}" cy="${ry}" r="112" fill="none" stroke="#a65c86" stroke-width="2.5"/><circle cx="${rx}" cy="${ry}" r="92" fill="none" stroke="#a65c86" stroke-width="1.5"/>`;
    for (let a = 0; a < 360; a += 10) {
      const t = a * Math.PI / 180, l = a % 30 === 0 ? 18 : 9;
      s += `<line x1="${(rx + Math.sin(t) * 112).toFixed(1)}" y1="${(ry - Math.cos(t) * 112).toFixed(1)}" x2="${(rx + Math.sin(t) * (112 - l)).toFixed(1)}" y2="${(ry - Math.cos(t) * (112 - l)).toFixed(1)}" stroke="#a65c86" stroke-width="2"/>`;
    }
    s += `<polygon points="${rx},${ry - 84} ${rx + 14},${ry} ${rx},${ry + 84} ${rx - 14},${ry}" fill="none" stroke="#a65c86" stroke-width="2"/><polygon points="${rx},${ry - 84} ${rx + 14},${ry} ${rx - 14},${ry}" fill="#a65c86" opacity=".55"/>`;
    s += `<text x="${rx}" y="${ry - 122}" font-family="Georgia, serif" font-size="22" fill="#a65c86" text-anchor="middle">N</text>`;

    // Dividers
    s += `<g stroke="#8c9396" stroke-width="5" stroke-linecap="round"><line x1="380" y1="250" x2="300" y2="420"/><line x1="380" y1="250" x2="470" y2="410"/></g><circle cx="380" cy="250" r="9" fill="#a7adaf"/>`;

    // Pencilled track approaching Terskel
    s += `<path d="M230,905 L720,600" stroke="#3d4043" stroke-width="4" stroke-linecap="round"/>`;
    [0.25, 0.5, 0.75].forEach(t => {
      const x = 230 + 490 * t, y = 905 - 305 * t;
      s += `<circle cx="${x}" cy="${y}" r="10" fill="none" stroke="#3d4043" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="2.5" fill="#3d4043"/>`;
    });
    // Direct crossing — light dotted pencil
    s += `<path d="M720,600 L600,72" stroke="#7d8083" stroke-width="3.5" stroke-dasharray="2 12" stroke-linecap="round" fill="none"/>`;
    s += `<circle cx="618" cy="330" r="17" fill="none" stroke="#7d8083" stroke-width="2.5"/><text x="618" y="340" font-family="${HAND}" font-size="26" text-anchor="middle" fill="#6a6d70">*</text>`;
    // Historical route into Terskel Cove — darker pencil, already drawn
    s += `<path d="M720,600 Q800,522 940,522" stroke="#26292b" stroke-width="5.5" fill="none" stroke-linecap="round"/>`;
    s += `<g transform="translate(948 500)" stroke="#26292b" stroke-width="4.5" fill="none" stroke-linecap="round">
      <circle cx="0" cy="-20" r="6"/><line x1="0" y1="-14" x2="0" y2="22"/><line x1="-12" y1="-6" x2="12" y2="-6"/><path d="M-20,8 Q-16,26 0,24 Q16,26 20,8"/>
    </g>`;

    // Pencil
    s += `<g transform="rotate(-18 1080 870)"><rect x="980" y="860" width="200" height="16" fill="#e2b34a"/><polygon points="1180,860 1206,868 1180,876" fill="#d9c3a0"/><rect x="968" y="860" width="14" height="16" fill="#d77c8a"/></g>`;
    // The Captain's Logbook, open at Day 11 on the edge of the chart table (the same book as on Day 22)
    if (st.log) {
      const rl = rng(53);
      let lines = '';
      for (let i = 0; i < 3; i++) lines += scribble(rl, 534, 852 + i * 24, 120 + rl() * 30, '#5a5f64', 2.4, 0.7);
      for (let i = 0; i < 4; i++) lines += scribble(rl, 704, 812 + i * 24, 110 + rl() * 30, '#5a5f64', 2.4, 0.7);
      s += `<g transform="rotate(-3 690 875)">
        <rect x="508" y="780" width="364" height="190" rx="7" fill="#11181c" opacity=".3" transform="translate(8 8)"/>
        <rect x="508" y="780" width="364" height="190" rx="7" fill="#6e2d28"/>
        <rect x="518" y="789" width="168" height="172" fill="#ece5cf"/><rect x="694" y="789" width="168" height="172" fill="#ebe3cc"/>
        <line x1="690" y1="789" x2="690" y2="961" stroke="#b8ad92" stroke-width="3"/>
        <text x="532" y="826" font-family="${hand()}" font-size="${LANG === 'zh' ? 21 : 23}" fill="#26324a">${T('chart_log_day', 'Day 11')}</text>
        ${lines}
        <rect x="830" y="770" width="16" height="44" fill="#8c3a3a"/>
      </g>`;
    }
    return svg(s);
  }

  /* ── Outside the wheelhouse door: foredeck and the northern sea ──────── */
  /* [V2.3 environments · composition pass] Foredeck from the wheelhouse door. The sea is the picture: sky to the horizon
     at 400, an open band of water below it, and the bow entering the view low down (stem at about y 650). No tall mast in
     the sightline: a short jackstaff at the stem only. Neutral weather. Layers carry mv-* classes for slow CSS movement. */
  function skyAndSea(o) {
    // Shared by the foredeck and the Day 24 views: gradients, layered cloud, horizon, swell lines. o: { id, H, sky[3], sea[3], sun[x,y]|null, swell, caps }
    const r = rng(o.seed || 5), H = o.H;
    let s = `<defs>
      <linearGradient id="${o.id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.sky[0]}"/><stop offset=".6" stop-color="${o.sky[1]}"/><stop offset="1" stop-color="${o.sky[2]}"/></linearGradient>
      <linearGradient id="${o.id}-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.sea[0]}"/><stop offset=".3" stop-color="${o.sea[1]}"/><stop offset="1" stop-color="${o.sea[2]}"/></linearGradient>
      <radialGradient id="${o.id}-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f7f6ee" stop-opacity=".8"/><stop offset="1" stop-color="#f7f6ee" stop-opacity="0"/></radialGradient>
    </defs>`;
    s += `<rect width="1600" height="${H}" fill="url(#${o.id}-sky)"/>`;
    if (o.sun) s += `<circle cx="${o.sun[0]}" cy="${o.sun[1]}" r="230" fill="url(#${o.id}-sun)"/><circle cx="${o.sun[0]}" cy="${o.sun[1]}" r="20" fill="#f8f7f1" opacity=".85"/>`;
    const cloud = ([cx, cy, rx, ry, c, op]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${op}"/><ellipse cx="${cx + rx * .3}" cy="${cy + ry * .5}" rx="${rx * .6}" ry="${ry * .7}" fill="${c}" opacity="${(op * .7).toFixed(2)}"/>`;
    const k = H / 440;
    s += `<g class="mv-cloud-a">${[[260, 90, 440, 26, o.cloud[0], .7], [1000, 64, 540, 22, o.cloud[0], .6], [1480, 128, 340, 24, o.cloud[0], .65]].map(c => cloud([c[0], c[1] * k, c[2], c[3], c[4], c[5]])).join('')}</g>`;
    s += `<g class="mv-cloud-b">${[[520, 190, 400, 19, o.cloud[1], .55], [1240, 250, 380, 15, o.cloud[1], .65], [300, 296, 360, 12, o.cloud[1], .55], [840, 336, 440, 10, o.cloud[1], .6], [1400, 372, 280, 8, o.cloud[1], .5], [560, 398, 320, 6, o.cloud[1], .45]].map(c => cloud([c[0], c[1] * k, c[2], c[3], c[4], c[5]])).join('')}</g>`;
    s += `<rect y="${H}" width="1600" height="${1000 - H}" fill="url(#${o.id}-sea)"/>`;
    s += `<line x1="0" y1="${H}" x2="1600" y2="${H}" stroke="#eef0ea" stroke-width="2" opacity=".7"/>`;
    if (o.sun) for (let i = 0; i < 30; i++) { const y = H + 7 + i * 7, w = 10 + r() * 30, x = o.sun[0] + (r() - 0.5) * (40 + i * 9); s += `<line x1="${(x - w / 2).toFixed(1)}" y1="${y}" x2="${(x + w / 2).toFixed(1)}" y2="${y}" stroke="#f3f2e8" stroke-width="3" opacity="${(0.5 * (1 - i / 30)).toFixed(2)}"/>`; }
    const band = (i0, i1) => { let g = ''; for (let i = i0; i < i1; i++) { const y = H + 12 + i * i * o.swell[0] + r() * 4, amp = o.swell[1] + i * o.swell[2];
      g += `<path d="M-60,${y.toFixed(1)} q215,-${amp.toFixed(1)} 430,0 t430,0 t430,0 t430,0" stroke="${o.line}" stroke-width="${(1.2 + i * 0.09).toFixed(1)}" fill="none" opacity="${o.lineOp}"/>`; } return g; };
    s += `<g class="mv-sea-far">${band(0, 12)}</g><g class="mv-sea-near">${band(12, 24)}`;
    for (let i = 0; i < (o.caps || 0); i++) { const x = r() * 1600, y = H + 40 + r() * (o.capY || 300), w = 16 + r() * 40; s += `<path d="M${x.toFixed(0)},${y.toFixed(0)} q${(w / 2).toFixed(0)},-5 ${w.toFixed(0)},0" stroke="#eef2ee" stroke-width="2.5" fill="none" opacity=".4" stroke-linecap="round"/>`; }
    return s + '</g>';
  }
  function vista() {
    const r = rng(5), H = 400;
    let s = skyAndSea({ id: 'vs', H, seed: 5, sky: ['#8fa6b8', '#c3d0d4', '#e6e8e1'], sea: ['#8aa3ad', '#5b7b88', '#2f4b57'], cloud: ['#a7b9c5', '#e9ece7'], sun: [1150, 215], swell: [1.0, 2, 0.6], line: '#a9bfc7', lineOp: '.32', caps: 22, capY: 420 });
    s += `<defs><linearGradient id="vs-deck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6263"/><stop offset="1" stop-color="#3b4244"/></linearGradient>
      <linearGradient id="vs-bul" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33505a"/><stop offset="1" stop-color="#22363e"/></linearGradient></defs>`;
    s += `<path d="M420,150 l16,9 l16,-9 M472,176 l12,7 l12,-7 M1010,128 l11,6 l11,-6" stroke="#3f4b50" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    s += '<g class="mv-ship">';
    // Deck edges from the stem (t 0) to the door (t 1). The bow sits low: stem at y 650, so the water above it stays open.
    const Y0 = 676, L = t => [690 + (150 - 690) * t, Y0 + (1000 - Y0) * t], R = t => [910 + (1450 - 910) * t, Y0 + (1000 - Y0) * t];
    for (let i = 0; i < 7; i++) { const t = 0.1 + i * 0.13, [lx, ly] = L(t), [rx] = R(t);
      s += `<path d="M${(lx - 30).toFixed(0)},${(ly - 26).toFixed(0)} q-${50 + i * 10},${10 + i * 2} -${110 + i * 20},${5 + i}" stroke="#f4f6f2" stroke-width="${(4 + i * .6).toFixed(1)}" fill="none" opacity="${(0.6 - i * .05).toFixed(2)}" stroke-linecap="round"/>`;
      s += `<path d="M${(rx + 30).toFixed(0)},${(ly - 26).toFixed(0)} q${50 + i * 10},${10 + i * 2} ${110 + i * 20},${5 + i}" stroke="#f4f6f2" stroke-width="${(4 + i * .6).toFixed(1)}" fill="none" opacity="${(0.6 - i * .05).toFixed(2)}" stroke-linecap="round"/>`; }
    s += `<path d="M776,650 q24,-16 48,0" stroke="#f4f6f2" stroke-width="5" fill="none" opacity=".7"/>`;
    // bulwarks (outer faces above the deck edge), deck
    s += `<polygon points="800,632 690,650 108,952 150,1000 690,${Y0} 800,660" fill="url(#vs-bul)"/><polygon points="800,632 910,650 1492,952 1450,1000 910,${Y0} 800,660" fill="#2b444d"/>`;
    s += `<polygon points="150,1000 1450,1000 910,${Y0} 800,660 690,${Y0}" fill="url(#vs-deck)"/>`;
    for (let i = 1; i < 8; i++) { const t = i / 8, tt = t * t * .85 + t * .15, [lx, ly] = L(tt), [rx] = R(tt); s += `<line x1="${lx.toFixed(0)}" y1="${ly.toFixed(0)}" x2="${rx.toFixed(0)}" y2="${ly.toFixed(0)}" stroke="#474e50" stroke-width="2.5" opacity=".8"/>`; }
    for (let i = 0; i < 18; i++) { const t = 0.3 + r() * 0.7, [lx, ly] = L(t), [rx] = R(t), x = lx + 30 + r() * (rx - lx - 60); s += `<ellipse cx="${x.toFixed(0)}" cy="${ly.toFixed(0)}" rx="${(8 + r() * 24).toFixed(0)}" ry="${(2 + r() * 4).toFixed(0)}" fill="${r() < .5 ? '#6b5a48' : '#30383a'}" opacity=".22"/>`; }
    s += `<polygon points="880,690 910,${Y0} 1250,900 1090,912" fill="#cfd8d8" opacity=".07"/>`;
    // rail on stanchions, scuppers
    s += `<path d="M96,914 L690,616 L800,598 L910,616 L1504,914" stroke="#cdd3d3" stroke-width="7" fill="none" stroke-linejoin="round"/>`;
    [.2, .42, .64, .86].forEach(t => { const [lx, ly] = L(t), [rx] = R(t), bx = lx - 26 * t - 4, by = ly - 26 * t - 6, tx = 690 + (96 - 690) * t, ty = 616 + (914 - 616) * t;
      s += `<line x1="${bx.toFixed(0)}" y1="${by.toFixed(0)}" x2="${tx.toFixed(0)}" y2="${ty.toFixed(0)}" stroke="#cdd3d3" stroke-width="5"/><line x1="${(1600 - bx).toFixed(0)}" y1="${by.toFixed(0)}" x2="${(1600 - tx).toFixed(0)}" y2="${ty.toFixed(0)}" stroke="#cdd3d3" stroke-width="5"/>`;
      s += `<ellipse cx="${(lx + 12).toFixed(0)}" cy="${(ly - 2).toFixed(0)}" rx="${(8 + 10 * t).toFixed(0)}" ry="3" fill="#1c2527"/><ellipse cx="${(rx - 12).toFixed(0)}" cy="${(ly - 2).toFixed(0)}" rx="${(8 + 10 * t).toFixed(0)}" ry="3" fill="#1c2527"/>`; });
    // Stem: short jackstaff with a stay each side (nothing tall in the sightline), windlass and chain
    s += `<line x1="800" y1="664" x2="800" y2="560" stroke="#2c3337" stroke-width="5"/><circle cx="800" cy="558" r="5" fill="#d9c58c"/><path d="M800,566 L724,644 M800,566 L876,644" stroke="#2c3337" stroke-width="2" opacity=".65"/>`;
    s += `<rect x="762" y="688" width="76" height="24" rx="4" fill="#2c3538"/><rect x="752" y="694" width="14" height="18" rx="3" fill="#3d484b"/><rect x="834" y="694" width="14" height="18" rx="3" fill="#3d484b"/><path d="M778,688 L790,670 M822,688 L810,670" stroke="#20282a" stroke-width="3.5" stroke-dasharray="5 4"/>`;
    // Bollards, a coil of rope
    [[610, 760, .8], [300, 936, 1.3], [1300, 944, 1.3]].forEach(([x, y, k]) => { s += `<ellipse cx="${x}" cy="${y + 20 * k}" rx="${34 * k}" ry="${8 * k}" fill="#252d2f"/><rect x="${x - 22 * k}" y="${y - 12 * k}" width="${14 * k}" height="${32 * k}" rx="3" fill="#39454a"/><rect x="${x + 8 * k}" y="${y - 12 * k}" width="${14 * k}" height="${32 * k}" rx="3" fill="#39454a"/><rect x="${x - 26 * k}" y="${y - 16 * k}" width="${22 * k}" height="${7 * k}" rx="3" fill="#4b585d"/><rect x="${x + 4 * k}" y="${y - 16 * k}" width="${22 * k}" height="${7 * k}" rx="3" fill="#4b585d"/>`; });
    for (let k = 0; k < 4; k++) s += `<ellipse cx="1190" cy="${884 - k * 5}" rx="${54 - k * 7}" ry="${15 - k * 2}" fill="none" stroke="#b79e6c" stroke-width="8"/>`;
    s += `<path d="M1244,884 q36,10 16,52" stroke="#b79e6c" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    // Hold 2: cargo hatch on its coaming, battened under canvas
    s += `<polygon points="690,772 910,772 946,866 654,866" fill="#262d2f"/><polygon points="654,866 946,866 946,890 654,890" fill="#1e2527"/>`;
    s += `<polygon points="698,764 902,764 936,856 664,856" fill="#a8946f"/><polygon points="698,764 902,764 908,780 692,780" fill="#b9a680" opacity=".8"/>`;
    for (let i = 1; i < 4; i++) { const t = i / 4; s += `<line x1="${(698 - 34 * t).toFixed(0)}" y1="${(764 + 92 * t).toFixed(0)}" x2="${(902 + 34 * t).toFixed(0)}" y2="${(764 + 92 * t).toFixed(0)}" stroke="#7d6a48" stroke-width="2.5" opacity=".7"/>`; }
    s += `<path d="M720,765 L708,856 M800,764 L800,856 M880,765 L892,856" stroke="#4d5a4a" stroke-width="6"/>`;
    [670, 800, 930].forEach(x => { s += `<rect x="${x - 6}" y="860" width="12" height="16" fill="#59666a"/>`; });
    s += `<text x="784" y="883" font-family="${STENCIL}" font-size="16" fill="#8d999b" text-anchor="middle" letter-spacing="3">HOLD 2</text>`;
    s += `<rect x="868" y="864" width="44" height="24" rx="2" fill="#e9dfc4"/><circle cx="875" cy="871" r="2.5" fill="#6b5a3c"/><line x1="881" y1="872" x2="906" y2="872" stroke="#7b7f84" stroke-width="2"/><line x1="881" y1="880" x2="900" y2="880" stroke="#7b7f84" stroke-width="2"/>`;
    // Access scuttle beside it: raised coaming, lid hinged open, ladder going down into the dark
    s += `<polygon points="452,872 566,872 578,962 434,962" fill="#262d2f"/><polygon points="464,882 556,882 564,952 450,952" fill="#0e1416"/>`;
    s += `<polygon points="452,872 566,872 558,800 460,800" fill="#4b585d"/><polygon points="460,800 558,800 556,811 462,811" fill="#5f6d72"/><circle cx="509" cy="838" r="12" fill="none" stroke="#2c3538" stroke-width="5"/>`;
    s += `<path d="M480,962 L486,886 M536,962 L532,886" stroke="#c7cdce" stroke-width="5"/><path d="M484,920 L534,920 M482,940 L536,940 M486,900 L532,900" stroke="#8d999b" stroke-width="4"/>`;
    s += `<path d="M486,886 q-4,-32 16,-38 M532,886 q4,-32 -16,-38" stroke="#c7cdce" stroke-width="5" fill="none"/><path d="M495,908 l14,16 l14,-16" stroke="#d9c58c" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += '</g>';
    // Back toward the wheelhouse: slim door jambs and the sill underfoot
    s += `<rect x="0" y="0" width="44" height="1000" fill="#1f2a30"/><rect x="1556" y="0" width="44" height="1000" fill="#1f2a30"/><rect x="0" y="0" width="1600" height="22" fill="#1f2a30"/>`;
    s += `<rect x="40" y="0" width="7" height="1000" fill="#2c3a42"/><rect x="1553" y="0" width="7" height="1000" fill="#2c3a42"/><rect x="0" y="978" width="1600" height="22" fill="#182126"/><rect x="44" y="972" width="1512" height="7" fill="#b08a45"/>`;
    [[22, 300], [22, 700], [1578, 300], [1578, 700]].forEach(([x, y]) => { s += `<rect x="${x - 10}" y="${y - 30}" width="20" height="60" rx="4" fill="#2c3a42"/><circle cx="${x}" cy="${y}" r="4" fill="#465862"/>`; });
    return svg(s);
  }

  /* [V2.3 · Day 24 opening] The morning after Point Meridian, seen over the starboard rail (three-quarter view).
     st.route: 'outer' → open water, nothing but horizon; 'inner' → headlands on both sides, a water corridor ahead.
     Atmosphere only. Stylized shapes: no chart geometry, no named features, no storm, no fog bank, no event state. */
  /* Route views and route scenes. What a route shows is drawn in that route's own file (src/art/route-outer.art.js,
     src/art/route-inner.art.js), which registers it here; nothing route-specific is drawn in this file. The rail and the
     ship in the foreground of the sea view are shared and stay here. */
  const routeViews = {}, kit = { svg, rng, skyAndSea, STENCIL };
  // One view per route, registered once: a second registration is refused, never a silent replacement.
  function registerRouteView(route, draw) {
    if (!/^(outer|inner)$/.test(route) || typeof draw !== 'function' || Object.prototype.hasOwnProperty.call(routeViews, route)) { console.warn('[art] route view refused:', route); return false; }
    routeViews[route] = draw; return true;
  }
  function seaview(st) {
    const route = st && st.route === 'inner' ? 'inner' : 'outer', H = 400;
    let s = routeViews[route] ? routeViews[route](H, kit) : '';
    // The Cormorant's starboard rail in the foreground (same steel, same rail as the foredeck): about the bottom sixth
    s += `<g class="mv-ship">`;
    s += `<polygon points="0,914 1600,872 1600,1000 0,1000" fill="#2b444d"/><polygon points="0,914 1600,872 1600,886 0,930" fill="#3a5a66"/>`;
    s += `<line x1="0" y1="846" x2="1600" y2="800" stroke="#cdd3d3" stroke-width="8"/><line x1="0" y1="882" x2="1600" y2="838" stroke="#aab4b6" stroke-width="4"/>`;
    [90, 380, 670, 960, 1250, 1540].forEach(x => { const yt = 846 - 46 * x / 1600, yb = 914 - 42 * x / 1600; s += `<line x1="${x}" y1="${yt.toFixed(0)}" x2="${x}" y2="${(yb + 8).toFixed(0)}" stroke="#cdd3d3" stroke-width="6"/>`; });
    // lifebuoy on the rail with the ship's name, a scupper, a cleat
    s += `<g transform="translate(1400,864)"><circle r="46" fill="none" stroke="#d8664e" stroke-width="20"/><path d="M-46,0 a46,46 0 0 1 13.5,-32.5 M46,0 a46,46 0 0 1 -13.5,32.5 M0,-46 a46,46 0 0 1 32.5,13.5 M0,46 a46,46 0 0 1 -32.5,-13.5" stroke="#f1ede2" stroke-width="20" fill="none"/></g>`;
    s += `<text x="1400" y="962" font-family="${STENCIL}" font-size="22" fill="#8fa3a8" text-anchor="middle" letter-spacing="4">M/S CORMORANT</text>`;
    s += `<rect x="300" y="938" width="70" height="12" rx="6" fill="#16242a"/><rect x="560" y="900" width="64" height="10" rx="4" fill="#4b585d"/><rect x="574" y="908" width="10" height="16" fill="#39454a"/><rect x="600" y="906" width="10" height="16" fill="#39454a"/>`;
    s += `</g>`;
    return svg(s);
  }

  /* [V2.3 environments] Hold 2, Day 23 morning, seen from the foot of the ladder looking along the aisle.
     NEUTRAL by design: every strap, frame and crate is drawn the same way whatever the hidden world state is. This function
     takes no state and reads no flag, so it can never show a fault, a movement or a repair. */
  function hold2() {
    const r = rng(77);
    let s = `<defs>
      <radialGradient id="h2-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>
      <linearGradient id="h2-shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe8ea" stop-opacity=".5"/><stop offset="1" stop-color="#dfe8ea" stop-opacity="0"/></linearGradient>
      <linearGradient id="h2-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#252d31"/><stop offset="1" stop-color="#171d20"/></linearGradient>
    </defs>`;
    // Box in one-point perspective: back bulkhead 560–1040 × 300–640; the deckhead is low and takes the top third
    s += `<rect width="1600" height="1000" fill="#1b2226"/>`;
    s += `<polygon points="0,0 1600,0 1040,300 560,300" fill="#20282c"/>`;
    s += `<polygon points="0,0 560,300 560,640 0,1000" fill="#2b363b"/><polygon points="1600,0 1040,300 1040,640 1600,1000" fill="#27323a"/>`;
    s += `<rect x="560" y="300" width="480" height="340" fill="#34424a"/>`;
    s += `<polygon points="560,640 1040,640 1600,1000 0,1000" fill="url(#h2-floor)"/>`;
    // back bulkhead: stiffeners, a closed watertight door to the chain locker side, stencil
    [640, 720, 880, 960].forEach(x => { s += `<rect x="${x}" y="300" width="10" height="340" fill="#2c383f"/>`; });
    s += `<rect x="742" y="392" width="118" height="248" rx="14" fill="#2a353b" stroke="#465660" stroke-width="5"/><circle cx="801" cy="500" r="20" fill="none" stroke="#56666f" stroke-width="6"/><path d="M787,500 h28 M801,486 v28" stroke="#56666f" stroke-width="5"/>`;
    s += `<text x="800" y="350" font-family="${STENCIL}" font-size="30" fill="#6f828b" text-anchor="middle" letter-spacing="6">HOLD 2</text>`;
    // deckhead beams (heavy, transverse) and two longitudinal girders
    [[0, 0.0], [1, 0.3], [2, 0.54], [3, 0.72], [4, 0.86], [5, 0.95]].forEach(([i, t]) => { const y = 300 * t, xl = 560 * t, xr = 1600 - 560 * t, th = 46 * (1 - t) + 10;
      s += `<polygon points="${xl.toFixed(0)},${y.toFixed(0)} ${xr.toFixed(0)},${y.toFixed(0)} ${(xr - th * .9).toFixed(0)},${(y + th).toFixed(0)} ${(xl + th * .9).toFixed(0)},${(y + th).toFixed(0)}" fill="#161c1f"/><line x1="${(xl + th * .9).toFixed(0)}" y1="${(y + th).toFixed(0)}" x2="${(xr - th * .9).toFixed(0)}" y2="${(y + th).toFixed(0)}" stroke="#3a474e" stroke-width="3"/>`; });
    s += `<path d="M560,0 L740,300 M1040,0 L860,300" stroke="#161c1f" stroke-width="14"/>`;
    // pipe run and cable along the deckhead
    s += `<path d="M120,62 L590,316" stroke="#4a5a55" stroke-width="12"/><path d="M1500,52 L1020,310" stroke="#2f3a40" stroke-width="7"/>`;
    // side frames on both walls
    [.2, .45, .66, .84].forEach(t => { const xl = 560 * t, xr = 1600 - 560 * t; s += `<line x1="${xl.toFixed(0)}" y1="${(300 * t).toFixed(0)}" x2="${xl.toFixed(0)}" y2="${(1000 - 360 * t).toFixed(0)}" stroke="#222b30" stroke-width="${(18 - 10 * t).toFixed(0)}"/><line x1="${xr.toFixed(0)}" y1="${(300 * t).toFixed(0)}" x2="${xr.toFixed(0)}" y2="${(1000 - 360 * t).toFixed(0)}" stroke="#1f282d" stroke-width="${(18 - 10 * t).toFixed(0)}"/>`; });
    // floor plates down the narrow aisle
    for (let i = 0; i <= 6; i++) s += `<line x1="${560 + i * 80}" y1="640" x2="${i * 266.7}" y2="1000" stroke="#12181a" stroke-width="3"/>`;
    [.15, .34, .58, .85].forEach(t => { const y = 640 + 360 * t; s += `<line x1="${(560 - 560 * t).toFixed(0)}" y1="${y.toFixed(0)}" x2="${(1040 + 560 * t).toFixed(0)}" y2="${y.toFixed(0)}" stroke="#12181a" stroke-width="3"/>`; });
    s += `<polygon points="700,640 900,640 1010,1000 590,1000" fill="#2c363a" opacity=".5"/>`;

    // Racks: three bays a side, two tiers, crates strapped in. Left rack then right rack (mirrored).
    const bay = (side, t0, t1, tier) => {   // t along the wall 0 (near) → 1 (back bulkhead)
      const X = t => (side < 0 ? 40 + 500 * t : 1560 - 500 * t), yTop = t => (tier ? 250 + 80 * t : 520 + 44 * t) + (tier ? 0 : 0), yBot = t => (tier ? 500 + 48 * t : 880 - 250 * t);
      const x0 = X(t0), x1 = X(t1), g = 10;
      const a = [x0 + side * -g * 0, yTop(t0) + 16], b = [x1, yTop(t1) + 12], c = [x1, yBot(t1) - 8], d = [x0, yBot(t0) - 10];
      const col = ['#8b7350', '#7d6a4c', '#5f7078', '#86704e'][Math.floor(r() * 4)];
      let o = `<polygon points="${a} ${b} ${c} ${d}" fill="${col}"/>`;
      o += `<polygon points="${a} ${b} ${[b[0], b[1] + 14]} ${[a[0], a[1] + 20]}" fill="${shade(col, .14)}" opacity=".7"/>`;
      // planks, a stencil mark, two straps over the face, one ratchet
      for (let k = 1; k < 3; k++) { const f = k / 3; o += `<line x1="${a[0]}" y1="${(a[1] + (d[1] - a[1]) * f).toFixed(0)}" x2="${b[0]}" y2="${(b[1] + (c[1] - b[1]) * f).toFixed(0)}" stroke="${shade(col, -.25)}" stroke-width="2.5"/>`; }
      [.3, .72].forEach(f => { const xt = a[0] + (b[0] - a[0]) * f, yt = a[1] + (b[1] - a[1]) * f, yb = d[1] + (c[1] - d[1]) * f; o += `<line x1="${xt.toFixed(0)}" y1="${yt.toFixed(0)}" x2="${xt.toFixed(0)}" y2="${yb.toFixed(0)}" stroke="#c9792e" stroke-width="${(9 - 5 * t0).toFixed(0)}"/><rect x="${(xt - 7).toFixed(0)}" y="${((yt + yb) / 2 - 8).toFixed(0)}" width="14" height="16" rx="2" fill="#2a3135"/>`; });
      const mx = (a[0] + b[0]) / 2, my = (a[1] + d[1]) / 2 + 6;
      o += `<rect x="${(mx - 26).toFixed(0)}" y="${(my - 12).toFixed(0)}" width="52" height="22" fill="${shade(col, -.3)}" opacity=".55"/>`;
      return o;
    };
    [-1, 1].forEach(side => {
      const X = t => (side < 0 ? 40 + 500 * t : 1560 - 500 * t);
      [[.02, .34], [.38, .64], [.68, .9]].forEach(([t0, t1]) => { s += bay(side, t0, t1, 1) + bay(side, t0, t1, 0); });
      // rack steel: uprights, shelf rails, and the support frames at the foot (diagonal braces on fastening plates)
      [.0, .36, .66, .92].forEach(t => { const x = X(t); s += `<line x1="${x.toFixed(0)}" y1="${(232 + 84 * t).toFixed(0)}" x2="${x.toFixed(0)}" y2="${(900 - 262 * t).toFixed(0)}" stroke="#56666f" stroke-width="${(16 - 9 * t).toFixed(0)}"/>`; });
      [[250, 80], [506, 50], [882, -252]].forEach(([y0, dy]) => { s += `<line x1="${X(0).toFixed(0)}" y1="${y0}" x2="${X(.92).toFixed(0)}" y2="${(y0 + dy * .92).toFixed(0)}" stroke="#56666f" stroke-width="9"/>`; });
      [.0, .36, .66].forEach(t => { const x = X(t), yb = 900 - 262 * t, k = 1 - t * .6, dx = side * -1 * 86 * k;
        s += `<line x1="${x.toFixed(0)}" y1="${(yb - 120 * k).toFixed(0)}" x2="${(x - dx).toFixed(0)}" y2="${(yb + 14 * k).toFixed(0)}" stroke="#6d7f88" stroke-width="${(10 * k).toFixed(0)}"/>`;
        s += `<rect x="${(x - dx - 22 * k).toFixed(0)}" y="${(yb + 8 * k).toFixed(0)}" width="${(44 * k).toFixed(0)}" height="${(12 * k).toFixed(0)}" fill="#414f57"/><circle cx="${(x - dx - 12 * k).toFixed(0)}" cy="${(yb + 14 * k).toFixed(0)}" r="${(3.5 * k).toFixed(1)}" fill="#8b9aa1"/><circle cx="${(x - dx + 12 * k).toFixed(0)}" cy="${(yb + 14 * k).toFixed(0)}" r="${(3.5 * k).toFixed(1)}" fill="#8b9aa1"/>`; });
    });

    // Ladder up to the hatch: daylight falls down the trunk, nothing of the outside is visible
    s += `<polygon points="900,0 1010,0 1004,300 912,300" fill="#0f1518"/><polygon points="916,0 996,0 1010,640 900,640" fill="url(#h2-shaft)" opacity=".5"/>`;
    s += `<rect x="922" y="0" width="68" height="14" fill="#dfe8ea" opacity=".85"/>`;
    s += `<path d="M926,0 L918,640 M990,0 L996,640" stroke="#b9c3c6" stroke-width="8"/>`;
    for (let k = 0; k < 13; k++) { const y = 40 + k * 48; s += `<line x1="${(926 - 8 * y / 640).toFixed(0)}" y1="${y}" x2="${(990 + 6 * y / 640).toFixed(0)}" y2="${y}" stroke="#98a4a8" stroke-width="6"/>`; }
    // document pouch on the bulkhead by the ladder
    s += `<rect x="606" y="430" width="92" height="118" rx="4" fill="#3d4b53" stroke="#56666f" stroke-width="4"/><rect x="616" y="446" width="72" height="92" fill="#e4dcc4"/><rect x="636" y="424" width="32" height="14" rx="3" fill="#8f9ba0"/>`;
    for (let k = 0; k < 5; k++) s += `<line x1="624" y1="${462 + k * 15}" x2="${672 - (k % 2) * 14}" y2="${462 + k * 15}" stroke="#8a8f92" stroke-width="2.5"/>`;
    // Work lights: caged lamps under the beams, warm pools on steel
    [[420, 150, 1], [1180, 150, 1], [800, 268, .55]].forEach(([x, y, k]) => {
      s += `<ellipse cx="${x}" cy="${y + 40 * k}" rx="${330 * k}" ry="${250 * k}" fill="url(#h2-lamp)"/>`;
      s += `<line x1="${x}" y1="${y - 40 * k}" x2="${x}" y2="${y - 8 * k}" stroke="#11171a" stroke-width="${5 * k}"/><rect x="${x - 22 * k}" y="${y - 10 * k}" width="${44 * k}" height="${12 * k}" rx="3" fill="#2a3338"/><ellipse cx="${x}" cy="${y + 18 * k}" rx="${17 * k}" ry="${20 * k}" fill="#ffe7b8"/>`;
      s += `<path d="M${x - 19 * k},${y + 4 * k} q0,${40 * k} ${19 * k},${40 * k} q${19 * k},0 ${19 * k},-${40 * k} M${x},${y + 2 * k} v${42 * k} M${x - 18 * k},${y + 22 * k} h${36 * k}" stroke="#1b2226" stroke-width="${3 * k}" fill="none"/>`; });
    s += `<ellipse cx="800" cy="860" rx="520" ry="150" fill="url(#h2-lamp)" opacity=".35"/>`;
    // cold shadow closing in at the edges
    s += `<rect width="1600" height="1000" fill="none" stroke="#0c1114" stroke-width="90" opacity=".45"/>`;
    return svg(s);
  }

  /* ── Mess (Day 22 evening; Day 23 morning) ───────────────────────────
     Background: wall, galley, porthole, ship's clock, door to the wheelhouse stairs, bench.
     The table and everything on it is drawn in ART.fg.mess, over the crew, so they sit behind it.
     artState: light 'evening' | 'dusk' | 'night' | 'morning' · clock 'HH:MM'
               tin 'open' | 'empty' | 'marek' | 'sam' · deck 'playing' | 'jammed' | 'marek' | 'sam'
               log 'taken' (Jonas has picked up his logbook) · carry true (Day 23: read Day 22's result from flags) */
  function clockFace(cx, cy, r, hhmm, dim) {
    const m = /(\d{1,2}):(\d{2})/.exec(hhmm || '20:30') || [0, 20, 30];
    const h = (+m[1] % 12) + (+m[2]) / 60, mm = +m[2];
    const ha = h / 12 * 2 * Math.PI, ma = mm / 60 * 2 * Math.PI;
    let s = `<circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="#9b7b3f"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${dim ? '#8f8778' : '#efe8d3'}"/>`;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; s += `<line x1="${(cx + Math.sin(a) * (r - 4)).toFixed(1)}" y1="${(cy - Math.cos(a) * (r - 4)).toFixed(1)}" x2="${(cx + Math.sin(a) * (r - (i % 3 ? 9 : 13))).toFixed(1)}" y2="${(cy - Math.cos(a) * (r - (i % 3 ? 9 : 13))).toFixed(1)}" stroke="#3a3e42" stroke-width="${i % 3 ? 2 : 3.5}"/>`; }
    s += `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.sin(ha) * r * 0.5).toFixed(1)}" y2="${(cy - Math.cos(ha) * r * 0.5).toFixed(1)}" stroke="#26292b" stroke-width="5" stroke-linecap="round"/>`;
    s += `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.sin(ma) * r * 0.78).toFixed(1)}" y2="${(cy - Math.cos(ma) * r * 0.78).toFixed(1)}" stroke="#26292b" stroke-width="3" stroke-linecap="round"/>`;
    return s + `<circle cx="${cx}" cy="${cy}" r="4" fill="#c0392b"/>`;
  }

  function galleyCorner() {
    // [v0.9.2] Easier to find: a larger machine with a clear dark silhouette against the panelling, and a small practical
    // lamp under the cupboard that throws a warm pool of light on this corner of the counter (flat shapes, no glow effects).
    let g = '';
    // under-cupboard lamp and its light on the wall and counter
    g += `<polygon points="196,240 330,240 352,462 168,462" fill="#ffe2b0" opacity=".13"/><rect x="194" y="236" width="138" height="7" rx="2" fill="#d9c9a0"/><rect x="206" y="243" width="114" height="3" fill="#fff1cf" opacity=".8"/>`;
    // machine: base plate, back column, filter head (a little larger than before)
    g += `<rect x="178" y="444" width="132" height="18" rx="4" fill="#23272b"/><rect x="262" y="316" width="48" height="138" rx="4" fill="#2b3035"/>`;
    g += `<path d="M172,316 L310,316 L310,356 L188,356 Q172,356 172,340 Z" fill="#23272b"/><rect x="186" y="356" width="64" height="8" fill="#191c1f"/>`;
    g += `<line x1="174" y1="318" x2="308" y2="318" stroke="#5b6670" stroke-width="3"/><line x1="308" y1="320" x2="308" y2="452" stroke="#5b6670" stroke-width="3"/>`;
    g += `<rect x="274" y="334" width="22" height="64" rx="3" fill="#56606a" opacity=".75"/><line x1="278" y1="380" x2="292" y2="380" stroke="#a9c3cf" stroke-width="2.5" opacity=".85"/>`;
    // glass jug on the warming plate: coffee about two-thirds up, glass highlight, black handle
    g += `<path d="M188,380 L250,380 L245,444 L193,444 Z" fill="#d7e3e6" opacity=".38" stroke="#a9bcc2" stroke-width="2.5"/>`;
    g += `<path d="M191,404 L247,404 L245,444 L193,444 Z" fill="#3b2516"/><line x1="198" y1="388" x2="201" y2="436" stroke="#ffffff" stroke-width="3" opacity=".5"/>`;
    g += `<path d="M250,388 q20,5 17,25 q-2,14 -19,16" stroke="#15181a" stroke-width="7" fill="none"/><rect x="185" y="375" width="68" height="7" rx="3" fill="#15181a"/>`;
    // a little steam from the warm jug; a clean mug waiting by the machine
    g += `<path d="M206,372 q-7,-12 2,-21 q7,-9 0,-18 M226,372 q-7,-12 2,-21 q7,-9 0,-18" stroke="#eef3f4" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>`;
    g += `<rect x="140" y="436" width="28" height="26" rx="3" fill="#eef1ee"/><path d="M168,443 q10,1 9,10 q-1,6 -9,6" stroke="#eef1ee" stroke-width="3.5" fill="none"/><rect x="140" y="436" width="28" height="5" fill="#3f6fb5"/>`;
    // power switch glows amber; webbing strap across the machine
    g += `<circle cx="298" cy="453" r="4" fill="#f0a742"/><path d="M168,404 L316,394" stroke="#3f6f5a" stroke-width="6" opacity=".9"/>`;
    // tea tin and juice carton
    g += `<rect x="314" y="424" width="24" height="38" rx="3" fill="#8a3b2a"/><rect x="314" y="434" width="24" height="13" fill="#e9dcc0"/><text x="326" y="444.5" font-family="${MONO}" font-size="8.5" fill="#5a2a1e" text-anchor="middle">${T('tea_tin', 'TEA')}</text>`;
    g += `<path d="M340,420 L356,420 L356,462 L340,462 Z" fill="#f2ead6"/><path d="M340,420 L348,410 L356,420 Z" fill="#e7dcc3"/><rect x="340" y="434" width="16" height="12" fill="#e8913a"/>`;
    // brass guard rail along the front edge of the counter
    g += `<line x1="2" y1="455" x2="358" y2="455" stroke="#b08a45" stroke-width="3"/>${[6, 70, 176, 312, 356].map(x => `<line x1="${x}" y1="455" x2="${x}" y2="463" stroke="#8f6d31" stroke-width="3"/>`).join('')}`;
    return g;
  }

  function mess(st) {
    st = st || {};
    const light = st.light || 'evening', night = light === 'night', morning = light === 'morning';
    const r = rng(7);
    const wall = night ? '#2b2724' : morning ? '#574a3f' : '#5f4535';
    const sky = morning ? ['#c3ccd0', '#dfe3e1'] : night ? ['#121c2a', '#2b3a4c'] : ['#9fb4c4', '#f2cf93'];
    const sea = morning ? ['#6e8590', '#4f6670'] : night ? ['#0d1620', '#0a1118'] : ['#6f8792', '#465f6b'];
    let s = `<defs>
      <radialGradient id="ms-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd8a0" stop-opacity="${night ? 0.3 : morning ? 0.1 : 0.4}"/><stop offset="1" stop-color="#ffd8a0" stop-opacity="0"/></radialGradient>
      <radialGradient id="ms-red" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff3a22" stop-opacity="0"/><stop offset="1" stop-color="#ff3a22" stop-opacity="0"/></radialGradient>
      <linearGradient id="ms-port" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".58" stop-color="${sky[1]}"/><stop offset=".59" stop-color="${sea[0]}"/><stop offset="1" stop-color="${sea[1]}"/></linearGradient>
    </defs>`;
    s += `<rect width="1600" height="1000" fill="${wall}"/>`;
    // Tongue-and-groove panelling, a little uneven
    for (let x = 22; x < 1600; x += 58) s += `<line x1="${x + (r() - 0.5) * 3}" y1="64" x2="${x + (r() - 0.5) * 3}" y2="600" stroke="${shade(wall, -0.2)}" stroke-width="2.5" opacity=".7"/>`;
    s += `<rect y="360" width="1600" height="10" fill="${shade(wall, -0.28)}"/>`;
    // Deckhead and beams
    s += `<rect width="1600" height="64" fill="#221915"/>`;
    [180, 560, 1040, 1420].forEach(x => { s += `<rect x="${x - 16}" y="0" width="32" height="82" fill="#2c211b"/>`; });

    // Porthole over the table: evening light at 62°N, grey morning, or dark sea at night
    s += `<circle cx="800" cy="236" r="84" fill="url(#ms-port)"/>`;
    if (!night) for (let k = 0; k < 4; k++) s += `<path d="M738,${276 + k * 13} q31,-4 62,0 t62,0" stroke="#a9bfc6" stroke-width="2" fill="none" opacity="${(0.5 - k * 0.1).toFixed(2)}"/>`;
    if (!morning && !night) s += `<circle cx="770" cy="214" r="13" fill="#fbe7b7" opacity=".9"/>`;
    s += `<circle cx="800" cy="236" r="84" fill="none" stroke="#b08a45" stroke-width="16"/><circle cx="800" cy="236" r="96" fill="none" stroke="#8f6d31" stroke-width="5"/>`;
    [0, 60, 120, 180, 240, 300].forEach(a => { const t = a * Math.PI / 180; s += `<circle cx="${(800 + Math.cos(t) * 90).toFixed(1)}" cy="${(236 + Math.sin(t) * 90).toFixed(1)}" r="4.5" fill="#d8bd7a"/>`; });
    s += `<path d="M752,190 q18,-20 44,-24" stroke="#ffffff" stroke-width="5" fill="none" opacity=".25" stroke-linecap="round"/>`;

    // Ship's clock on the bulkhead
    s += clockFace(560, 168, 40, st.clock, night);

    // Galley, port side: cupboards, mugs on hooks, counter, sink and tap, kettle
    s += `<rect x="0" y="78" width="330" height="150" fill="#76583e"/>`;
    [0, 110, 220].forEach(x => { s += `<rect x="${x + 8}" y="88" width="94" height="130" fill="none" stroke="#5d432e" stroke-width="5"/><circle cx="${x + 90}" cy="154" r="5" fill="#b39555"/>`; });
    s += `<rect x="0" y="228" width="330" height="8" fill="#4a3627"/>`;
    [40, 98, 156, 214, 272].forEach((x, i) => {
      s += `<line x1="${x}" y1="236" x2="${x}" y2="250" stroke="#9aa4a8" stroke-width="3"/>`;
      s += `<rect x="${x - 16}" y="250" width="32" height="34" rx="4" fill="${i % 2 ? '#3f6fb5' : '#eef1ee'}"/><rect x="${x - 16}" y="250" width="32" height="5" fill="${i % 2 ? '#e9eef2' : '#3f6fb5'}"/>`;
    });
    s += `<polygon points="0,462 352,462 360,486 0,486" fill="#b8a283"/><rect y="486" width="360" height="130" fill="#654a33"/>`;
    [0, 120, 240].forEach(x => { s += `<rect x="${x + 8}" y="496" width="104" height="110" fill="none" stroke="#4e3826" stroke-width="5"/>`; });
    s += `<rect x="46" y="466" width="150" height="14" rx="4" fill="#3b474d"/>`;
    s += `<path d="M118,466 L118,420 Q118,404 136,404 L150,404 L150,420" stroke="#9aa4a8" stroke-width="9" fill="none" stroke-linecap="round"/>`;
    if (!st.galley) s += `<path d="M262,462 q-26,0 -26,-30 q0,-26 30,-30 q30,4 30,30 q0,30 -26,30 Z" fill="#3c4a52"/><path d="M290,424 q22,-6 28,-24" stroke="#3c4a52" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M244,408 q22,-26 44,0" stroke="#2a353b" stroke-width="7" fill="none"/>`;
    // [v0.9.1] Day 23 coffee corner (artState galley): a plain 1990s drip coffee machine with a glass jug on its warming
    // plate, strapped against the bulkhead, a tea tin and a juice carton, all inside a brass guard rail. Not an espresso machine.
    if (st.galley) s += galleyCorner();

    // Door to the wheelhouse stairs, starboard side
    s += `<rect x="1328" y="98" width="218" height="520" fill="#2a201b"/>`;
    s += `<rect x="1346" y="116" width="182" height="502" fill="#4a392d" stroke="#2e231c" stroke-width="5"/>`;
    s += `<circle cx="1437" cy="250" r="36" fill="${night ? '#10161e' : '#2b3236'}" stroke="#9b8a5a" stroke-width="7"/>`;
    s += `<rect x="1360" y="400" width="14" height="60" rx="5" fill="#9aa4a8"/>`;
    s += `<text x="1437" y="86" font-family="${MONO}" font-size="17" fill="#e2c9a0" text-anchor="middle" letter-spacing="3">${T('mess_sign', 'WHEELHOUSE ↑')}</text>`;

    // Bench back along the far side of the table (the crew sit in front of it)
    s += `<path d="M300,600 L300,486 Q300,466 322,466 L1278,466 Q1300,466 1300,486 L1300,600 Z" fill="#6b2f2a"/>`;
    [460, 640, 820, 1000, 1160].forEach(x => { s += `<line x1="${x}" y1="474" x2="${x}" y2="598" stroke="#552520" stroke-width="4"/>`; });
    s += `<path d="M310,476 L1290,476" stroke="#84403a" stroke-width="5" opacity=".7"/>`;
    s += `<rect y="600" width="1600" height="400" fill="#2a201a"/>`;

    // Hanging lamp; at night it is turned down to a low warm glow. The small lamp by the door stays unlit.
    s += `<circle cx="800" cy="150" r="560" fill="url(#ms-lamp)"/>`;
    s += `<line x1="800" y1="64" x2="800" y2="96" stroke="#141010" stroke-width="3"/><polygon points="772,96 828,96 846,124 754,124" fill="${night ? '#9a7a46' : '#c7a45a'}"/><ellipse cx="800" cy="126" rx="22" ry="6" fill="${night ? '#f1d39a' : '#fff0c8'}"/>`;
    s += `<circle cx="1306" cy="132" r="200" fill="url(#ms-red)"/><circle cx="1306" cy="132" r="9" fill="#6a2a22"/>`;
    return svg(s);
  }

  /* Things on the mess table (stage units; hotspot rects in content/day22.js match these). */
  const bowl = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">
    <ellipse cx="0" cy="22" rx="56" ry="10" fill="#3a2a1c" opacity=".3"/>
    <path d="M-50,0 Q-46,32 0,34 Q46,32 50,0 Z" fill="#eef0ea"/>
    <ellipse cx="0" cy="0" rx="50" ry="13" fill="#d6dad3" stroke="#2f5d8a" stroke-width="4"/>
    <ellipse cx="2" cy="3" rx="34" ry="7" fill="#c3c7bf"/>
    <path d="M10,-2 L58,-22" stroke="#aab2b5" stroke-width="5" stroke-linecap="round"/></g>`;
  const thermos = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">
    <ellipse cx="0" cy="2" rx="32" ry="7" fill="#3a2a1c" opacity=".35"/>
    <rect x="-23" y="-120" width="46" height="120" rx="9" fill="#c0392b"/>
    <rect x="-26" y="-142" width="52" height="28" rx="6" fill="#8e2a20"/>
    <rect x="-15" y="-110" width="7" height="96" fill="#e66b57" opacity=".55"/>
    <path d="M6,-74 q8,6 0,16" stroke="#7d2219" stroke-width="3.5" fill="none"/></g>`;
  const camera = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">
    <ellipse cx="0" cy="24" rx="50" ry="7" fill="#3a2a1c" opacity=".35"/>
    <rect x="-44" y="-22" width="88" height="44" rx="6" fill="#f0c02e"/><rect x="-44" y="6" width="88" height="16" rx="3" fill="#2a2a2a"/>
    <circle cx="-16" cy="-2" r="11" fill="#353535" stroke="#151515" stroke-width="3"/><circle cx="-16" cy="-2" r="4" fill="#6f8794"/>
    <rect x="10" y="-16" width="24" height="10" rx="2" fill="#eef2f3"/><rect x="24" y="-28" width="12" height="7" rx="2" fill="#2a2a2a"/></g>`;

  function peachTin(x, y, k, state) {
    const clean = state === 'marek' || state === 'sam';
    let s = `<g transform="translate(${x} ${y}) scale(${k})">`;
    s += `<ellipse cx="0" cy="4" rx="50" ry="10" fill="#3a2a1c" opacity=".35"/>`;
    // Pencils and pens standing in the rinsed tin (drawn first, so the tin hides their lower ends)
    if (state === 'marek') {
      s += `<g transform="rotate(-12 -10 -100)"><rect x="-16" y="-178" width="12" height="96" fill="#b5bcc0"/><rect x="-20" y="-140" width="20" height="46" rx="4" fill="#d1462f"/><rect x="-20" y="-124" width="20" height="8" fill="#f0c02e"/></g>`;
      s += `<g transform="rotate(10 14 -100)"><rect x="6" y="-170" width="18" height="88" fill="#c0392b"/><rect x="6" y="-170" width="18" height="10" fill="#d9c3a0"/></g>`;
    }
    if (state === 'sam') {
      s += `<g transform="rotate(-8 -6 -100)"><polygon points="-14,-176 -2,-176 -2,-84 -14,-84" fill="#e2b34a"/><polygon points="-14,-176 -2,-176 -8,-194" fill="#d9c3a0"/><polygon points="-10,-188 -6,-188 -8,-194" fill="#3a3a3a"/><line x1="-8" y1="-176" x2="-8" y2="-84" stroke="#c99a2e" stroke-width="2"/></g>`;
      s += `<g transform="rotate(9 12 -100)"><rect x="6" y="-166" width="10" height="80" rx="4" fill="#2f6db0"/><rect x="8" y="-174" width="6" height="10" fill="#d9dde0"/></g>`;
      s += `<g transform="rotate(20 22 -100)"><rect x="18" y="-160" width="10" height="76" rx="4" fill="#26292b"/><rect x="20" y="-168" width="6" height="10" fill="#d9dde0"/></g>`;
    }
    s += `<path d="M-42,-96 L-42,0 Q0,13 42,0 L42,-96 Z" fill="#b9c0c3"/>`;
    // Label (Sam cut a strip from it for his note)
    s += `<path d="M-42,-80 L-42,-14 Q0,-2 42,-14 L42,-80 Q0,-68 -42,-80 Z" fill="#f0a674"/>`;
    if (state === 'sam') s += `<path d="M-42,-56 L-42,-40 Q0,-28 42,-40 L42,-56 Q0,-44 -42,-56 Z" fill="#b9c0c3"/>`;
    s += `<circle cx="-14" cy="-44" r="13" fill="#f7c38f" stroke="#c86f45" stroke-width="2.5"/><path d="M-14,-57 q6,-8 13,-4" stroke="#5f7a3d" stroke-width="3" fill="none"/>`;
    if (state !== 'sam') s += `<text x="19" y="-39" font-family="${STENCIL}" font-size="11.5" fill="#6b3a22" text-anchor="middle">${T('tin_label', 'PEACHES')}</text>`;
    if (clean) s += `<rect x="-34" y="-92" width="8" height="88" fill="#ffffff" opacity=".35"/>`;
    // Rim and what is (or isn't) left inside
    s += `<ellipse cx="0" cy="-96" rx="42" ry="12" fill="#d3d8da"/>`;
    const inside = state === 'open' ? '#e3a43e' : state === 'empty' ? '#7b7466' : '#5f6466';
    s += `<ellipse cx="0" cy="-95" rx="35" ry="8.5" fill="${inside}"/>`;
    if (state === 'empty') s += `<ellipse cx="6" cy="-94" rx="16" ry="4" fill="#c99a3e" opacity=".6"/>`;
    if (state === 'open') s += `<ellipse cx="-4" cy="-99" rx="17" ry="7" fill="#f6b84c"/><ellipse cx="-8" cy="-101" rx="7" ry="2.5" fill="#fde3a0"/>`;
    if (state === 'open' || state === 'empty') s += `<g transform="rotate(-24 36 -104)"><ellipse cx="44" cy="-128" rx="30" ry="9" fill="#c6ccce" stroke="#9aa1a4" stroke-width="2"/></g>`;
    return s + `</g>`;
  }

  function tapeDeck(x, y, k, state) {
    let s = `<g transform="translate(${x} ${y}) scale(${k})">`;
    s += `<ellipse cx="0" cy="64" rx="140" ry="12" fill="#3a2a1c" opacity=".35"/>`;
    s += `<path d="M-96,-58 L-96,-86 Q-96,-96 -86,-96 L86,-96 Q96,-96 96,-86 L96,-58" stroke="#22262a" stroke-width="11" fill="none"/>`;
    s += `<rect x="-132" y="-60" width="264" height="122" rx="12" fill="#3a3f44"/><rect x="-132" y="-60" width="264" height="14" rx="6" fill="#4a5056"/>`;
    for (let i = 0; i < 6; i++) s += `<rect x="${-122 + i * 20}" y="-70" width="16" height="12" rx="2" fill="${i === 1 ? '#c0392b' : '#9aa1a4'}"/>`;
    s += `<rect x="-14" y="-48" width="34" height="12" rx="2" fill="#1d2023"/><text x="3" y="-38.5" font-family="${MONO}" font-size="10" fill="#86d39f" text-anchor="middle">${state === 'marek' ? '061' : '047'}</text>`;
    s += `<circle cx="-72" cy="6" r="44" fill="#24282b"/>`;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j <= 10) s += `<circle cx="${-72 + i * 11}" cy="${6 + j * 11}" r="2.6" fill="#3d4347"/>`;
    s += `<circle cx="${state === 'playing' ? 112 : 112}" cy="-44" r="4" fill="${state === 'playing' ? '#e0544a' : '#552723'}"/>`;
    // Cassette door with its window and two reels
    const reel = (cx, spin) => `<g transform="translate(${cx} -6)"><circle r="13" fill="#eae6da"/><g>${[0, 60, 120].map(a => `<rect x="-2" y="-12" width="4" height="24" fill="#8a8578" transform="rotate(${a})"/>`).join('')}${spin ? `<animateTransform attributeName="transform" type="rotate" from="0" to="${spin}" dur="1.6s" repeatCount="indefinite"/>` : ''}</g><circle r="4" fill="#3a3f44"/></g>`;
    const doorBody = `<rect x="-2" y="-42" width="118" height="88" rx="4" fill="#2c3135" stroke="#59616a" stroke-width="3"/><rect x="12" y="-26" width="90" height="42" rx="3" fill="#7d6a52"/><rect x="12" y="-26" width="90" height="42" rx="3" fill="#000" opacity=".25"/>${reel(36, state === 'playing' ? 360 : 0)}${reel(78, state === 'playing' ? 360 : 0)}`;
    if (state === 'jammed') {
      s += `<rect x="-2" y="-42" width="118" height="88" rx="4" fill="#141719"/>`;
      s += `<g transform="translate(0 46) skewX(-14) scale(1 .62) translate(0 -46)">${doorBody}</g>`;
      // Tape pulled out and tangled, spilling over the door edge onto the table
      s += `<path d="M20,30 q-14,22 6,34 q22,12 30,-8 q8,-22 -16,-18 q-26,6 -10,30 q14,20 40,8 q24,-14 6,-30 q-18,-12 -26,10 q-6,24 24,30 q28,4 30,-20" stroke="#5a3b22" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      s += `<path d="M70,26 q20,18 6,36 q-14,14 -30,2" stroke="#6b4628" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    } else {
      s += doorBody;
    }
    // Day 22 outcomes, kept on the machine
    if (state === 'marek') {
      s += `<g transform="rotate(-1 -50 44)"><rect x="-128" y="34" width="128" height="20" fill="#151515"/><text x="-64" y="48.5" font-family="${MONO}" font-size="11.5" font-weight="600" fill="#f2f2ec" text-anchor="middle" letter-spacing="1">${T('deck_marek_tape', 'BELT TENSION OK')}</text></g>`;
    }
    if (state === 'sam') {
      s += `<g transform="rotate(-3 57 -5)"><rect x="8" y="-14" width="98" height="22" fill="#f0a674"/><text x="57" y="1" font-family="${hand()}" font-size="${LANG === 'zh' ? 12 : 12.5}" font-weight="700" fill="#2a1c14" text-anchor="middle">${T('deck_sam_label', 'STOP BEFORE REW')}</text></g>`;
    }
    return s + `</g>`;
  }

  function messFg(st, flags) {
    st = st || {}; flags = flags || {};
    const outcome = flags.d22_tape_marek ? 'marek' : flags.d22_tape_sam ? 'sam' : null;
    // [opening redesign] Without the (parked) Day 22 evening cassette event the player sits closed and idle, not jammed.
    const deck = st.carry ? (outcome || 'idle') : (st.deck || 'playing');
    const tin = st.carry ? (outcome || 'empty') : (st.tin || 'open');
    const morning = st.light === 'morning';
    const r = rng(13);
    let s = `<polygon class="actor-occluder" points="330,600 1270,600 1490,960 110,960" fill="#9b7a52"/>`;
    for (let i = 0; i < 9; i++) { const yy = 625 + i * 38, tx = (yy - 600) / 360; s += `<path d="M${(330 - 220 * tx + 30).toFixed(0)},${yy} q${300 + r() * 80},${(r() - 0.5) * 10} ${(940 + 440 * tx - 60).toFixed(0)},${(r() - 0.5) * 6}" stroke="#8a6a45" stroke-width="2" fill="none" opacity=".55"/>`; }
    s += `<polygon points="110,960 1490,960 1490,1000 110,1000" fill="#5e4630"/>`;
    s += `<path class="actor-occluder" d="M330,600 L1270,600 L1490,960 L110,960 Z" fill="none" stroke="#6e5236" stroke-width="11" stroke-linejoin="round"/>`;
    if (!morning) {
      s += bowl(545, 655, 0.7) + bowl(1060, 655, 0.7) + bowl(470, 905, 1) + bowl(800, 930, 1.1);
      s += thermos(400, 672, 0.9) + camera(1165, 645, 0.9);
      // Claire's sketchbook (a half-drawn fulmar) and an unsent postcard; Jonas's night-watch log
      s += `<g transform="rotate(-6 1210 870)"><rect x="1120" y="818" width="184" height="108" fill="#e9e3cf"/><line x1="1212" y1="818" x2="1212" y2="926" stroke="#b9ae92" stroke-width="3"/>`;
      s += scribble(rng(29), 1132, 848, 64, '#7b7f84', 2, 0.6) + scribble(rng(31), 1132, 872, 54, '#7b7f84', 2, 0.6);
      s += `<path d="M1226,872 q24,-22 52,-6 q-18,4 -26,14 M1240,868 q10,8 28,4 M1250,880 l-14,10" stroke="#4a4f55" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>`;
      s += `<g transform="rotate(9 1300 830)"><rect x="1256" y="800" width="92" height="60" fill="#e7d9bd"/><rect x="1322" y="806" width="18" height="22" fill="#c0392b" opacity=".85"/><line x1="1264" y1="840" x2="1318" y2="840" stroke="#9aa3a8" stroke-width="2"/><line x1="1264" y1="850" x2="1310" y2="850" stroke="#9aa3a8" stroke-width="2"/></g>`;
      if (st.log !== 'taken') s += `<g transform="rotate(-10 1372 902)"><rect x="1312" y="862" width="122" height="84" rx="4" fill="#24324f"/><rect x="1312" y="862" width="14" height="84" fill="#1a2440"/><rect x="1346" y="890" width="66" height="22" fill="#d9cfb2"/><text x="1379" y="905.5" font-family="${MONO}" font-size="11" fill="#24324f" text-anchor="middle" letter-spacing="1">${T('night_log', 'NIGHT LOG')}</text></g>`;
      // Marek's offcut: the chewed inch of tape, curled by his thermos
      if (deck === 'marek') s += `<path d="M436,690 q12,-10 20,0 q6,10 -6,12 q-10,0 -8,-8" stroke="#5a3b22" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    }
    // [V2] No visible but inert carry-over props: on Day 23 (carry) the tin and the tape player are drawn only when the
    // parked Day 22 evening event has left an outcome to show.
    if (!(st.carry && !outcome)) {
      s += peachTin(695, 805, 1, tin);
      s += tapeDeck(975, 772, 1, deck);
    }
    // [V2.3 environments] Day 23 morning: grey daylight from the porthole on the table, and Marek's place at it
    // (his thermos and a mug on a non-slip mat). Drawn in the foreground layer so he sits behind the table.
    if (morning) s += `<ellipse cx="800" cy="700" rx="250" ry="92" fill="#e9eef0" opacity=".07"/><ellipse cx="800" cy="690" rx="150" ry="54" fill="#e9eef0" opacity=".06"/>`;
    if (st.marek) {
      s += `<rect x="1010" y="622" width="210" height="74" rx="8" fill="#3f6f5a" opacity=".55"/>`;
      s += thermos(1060, 668, 0.95);
      s += `<rect x="1136" y="640" width="40" height="38" rx="4" fill="#eef1ee"/><rect x="1136" y="640" width="40" height="7" fill="#3f6fb5"/><path d="M1176,650 q14,2 12,14 q-2,9 -12,9" stroke="#eef1ee" stroke-width="5" fill="none"/><ellipse cx="1156" cy="644" rx="15" ry="3" fill="#3b2516"/>`;
    }
    if (st.light === 'dusk') s += `<rect width="1600" height="1000" fill="#160c05" opacity=".24"/>`;
    // Night: cool blue-grey shadows over the room, with the turned-down lamp leaving a soft warm pool on the table.
    if (st.light === 'night') s += `<defs><radialGradient id="mf-pool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf8f" stop-opacity=".3"/><stop offset=".5" stop-color="#ffcf8f" stop-opacity=".1"/><stop offset="1" stop-color="#ffcf8f" stop-opacity="0"/></radialGradient></defs>`
      + `<rect width="1600" height="1000" fill="#33445a" opacity=".55" style="mix-blend-mode:multiply"/><rect width="1600" height="1000" fill="#0a0f16" opacity=".2"/>`
      + `<ellipse cx="800" cy="600" rx="600" ry="400" fill="url(#mf-pool)" style="mix-blend-mode:screen"/>`;
    return svg(s);
  }

  /* ── Close-up views (800 × 500) ──────────────────────────────────────── */
  const inspect = {
    camera() {
      // Back of Sam's camera (PROVISIONAL: drawn before it became an instant camera; final art outstanding)
      let s = `<rect width="800" height="500" fill="#2f3d44"/><rect y="400" width="800" height="100" fill="#3b4a51"/>`;
      s += `<ellipse cx="400" cy="402" rx="250" ry="16" fill="#11181c" opacity=".5"/>`;
      s += `<rect x="170" y="120" width="460" height="270" rx="26" fill="#f0c02e"/>`;
      s += `<rect x="170" y="330" width="460" height="60" rx="14" fill="#2a2a2a"/><rect x="170" y="330" width="460" height="22" fill="#2a2a2a"/>`;
      s += `<rect x="232" y="150" width="70" height="48" rx="6" fill="#1b1f21" stroke="#111" stroke-width="4"/><rect x="242" y="160" width="50" height="28" rx="3" fill="#3d4a52"/>`;
      s += `<rect x="520" y="94" width="78" height="30" rx="8" fill="#2a2a2a"/>`;
      for (let i = 0; i < 7; i++) s += `<line x1="${528 + i * 10}" y1="98" x2="${528 + i * 10}" y2="120" stroke="#454545" stroke-width="3"/>`;
      s += `<circle cx="556" cy="176" r="30" fill="#1b1f21" stroke="#111" stroke-width="4"/>`;   // [Schema 5] no number on the prop: the film count is the shared inventory's, never the picture's
      s += `<path d="M584,156 l10,-6" stroke="#f2f2ec" stroke-width="3"/>`;
      s += `<g transform="rotate(-3 400 272)"><rect x="206" y="236" width="388" height="72" fill="#e7dbb0" opacity=".96"/><path d="M206,236 l-6,8 l6,8 l-6,8 l6,8 l-6,8 l6,8 l-6,8 l6,8 M594,236 l6,8 l-6,8 l6,8 l-6,8 l6,8 l-6,8 l6,8 l-6,8" stroke="#e7dbb0" stroke-width="3" fill="none"/>
        <text x="400" y="284" font-family="${hand()}" font-size="${LANG === 'zh' ? 26 : 28}" font-weight="700" fill="#2e2b28" text-anchor="middle">${T('camera_tape', 'SAM — NO MORE SEAGULLS')}</text></g>`;
      return svg(s, '0 0 800 500');
    },
    tapedeck() {
      // The jammed cassette player, door hanging open, tape wound round the pinch roller
      let s = `<rect width="800" height="500" fill="#2a2420"/><rect y="390" width="800" height="110" fill="#8a6b48"/>`;
      s += `<rect x="70" y="58" width="660" height="360" rx="28" fill="#3a3f44"/><rect x="70" y="58" width="660" height="30" rx="14" fill="#4a5056"/>`;
      s += `<rect x="300" y="104" width="390" height="250" rx="8" fill="#141719"/>`;
      // Cassette shell with its two hubs
      s += `<rect x="328" y="124" width="334" height="186" rx="10" fill="#d9d2c1"/><rect x="348" y="138" width="294" height="30" fill="#f0a674" opacity=".85"/>`;
      s += `<rect x="404" y="192" width="182" height="78" rx="8" fill="#6d5a44"/>`;
      [440, 552].forEach(cx => { s += `<circle cx="${cx}" cy="231" r="30" fill="#4a3a2a"/><circle cx="${cx}" cy="231" r="18" fill="#f2efe6"/>`; [0, 60, 120].forEach(a => { s += `<rect x="${cx - 3}" y="215" width="6" height="32" fill="#9a9384" transform="rotate(${a} ${cx} 231)"/>`; }); });
      // Head, capstan and the rubber pinch roller at the foot of the compartment
      s += `<rect x="452" y="318" width="52" height="30" rx="4" fill="#9aa4a8"/><circle cx="548" cy="334" r="7" fill="#d4d9db"/><circle cx="590" cy="334" r="22" fill="#151515"/><circle cx="590" cy="334" r="7" fill="#555"/>`;
      // Tape wound tight round the roller, loops pulled out over the door
      for (let k = 0; k < 4; k++) s += `<ellipse cx="590" cy="334" rx="${25 + k * 3}" ry="${24 + k * 2.6}" fill="none" stroke="#5a3b22" stroke-width="4" opacity="${(0.95 - k * 0.15).toFixed(2)}"/>`;
      s += `<path d="M560,312 q-30,40 -80,46 q-60,8 -70,50 q-6,36 40,40 q50,0 44,-34 q-4,-26 -36,-20" stroke="#5a3b22" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      s += `<path d="M612,320 q40,30 30,70 q-10,34 -50,30" stroke="#6b4628" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      // The door, hanging half open
      s += `<polygon points="296,354 694,354 724,440 266,440" fill="#2c3135" stroke="#59616a" stroke-width="4"/><polygon points="340,368 650,368 668,420 322,420" fill="#4b4036" opacity=".8"/>`;
      s += `<rect x="96" y="110" width="170" height="250" rx="16" fill="#24282b"/>`;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) s += `<circle cx="${122 + i * 24}" cy="${132 + j * 26}" r="5" fill="#3d4347"/>`;
      return svg(s, '0 0 800 500');
    },
    peach() {
      // Peach can label pinned to the corkboard
      const r = rng(31);
      let s = `<rect width="800" height="500" fill="#b48a58"/>`;
      for (let i = 0; i < 260; i++) s += `<circle cx="${(r() * 800).toFixed(1)}" cy="${(r() * 500).toFixed(1)}" r="${(1 + r() * 2.4).toFixed(1)}" fill="#8f6a3e" opacity=".45"/>`;
      s += `<g transform="rotate(-2.5 400 250)">
        <rect x="128" y="86" width="544" height="330" fill="#11181c" opacity=".25" transform="translate(8 10)"/>
        <rect x="128" y="86" width="544" height="330" fill="#f0a674"/>
        <rect x="128" y="86" width="544" height="58" fill="#e28d5c"/>
        <text x="400" y="128" font-family="${STENCIL}" font-size="34" fill="#6b3a22" text-anchor="middle" letter-spacing="3">${T('peach_head', 'PEACHES')}</text>
        <circle cx="196" cy="214" r="38" fill="#f7c38f" stroke="#c86f45" stroke-width="4"/><path d="M196,176 q14,-20 30,-10" stroke="#5f7a3d" stroke-width="5" fill="none"/>
        ${T('peach_lines', ['LOCKED UNTIL', '62° NORTH.', 'NO POKER DEBTS.']).map((t, i) => `<text x="${i < 2 ? 420 : 400}" y="${[214, 270, 352][i]}" font-family="${hand()}" font-size="${LANG === 'zh' ? 38 : (i < 2 ? 44 : 40)}" font-weight="700" fill="#2a1c14" text-anchor="middle">${t}</text>`).join('')}
        <text x="400" y="400" font-family="${MONO}" font-size="12" fill="#6b3a22" text-anchor="middle" letter-spacing="2">${T('peach_small', 'IN LIGHT SYRUP')}</text>
      </g>`;
      s += `<circle cx="150" cy="100" r="11" fill="#c0392b"/><circle cx="650" cy="88" r="11" fill="#c0392b"/><circle cx="146" cy="88" r="4" fill="#f2b5ab"/><circle cx="646" cy="76" r="4" fill="#f2b5ab"/>`;
      return svg(s, '0 0 800 500');
    },
    crate04() {
      let s = `<rect width="800" height="500" fill="#262c2e"/>`;
      s += `<rect x="110" y="60" width="580" height="380" fill="#8a6a44"/>`;
      for (let k = 1; k < 4; k++) s += `<line x1="110" y1="${60 + k * 95}" x2="690" y2="${60 + k * 95}" stroke="#73583a" stroke-width="6"/>`;
      s += `<rect x="117" y="67" width="566" height="366" fill="none" stroke="#654c31" stroke-width="14"/>`;
      s += `<text x="400" y="122" font-family="${MONO}" font-size="26" fill="#2b2a26" opacity=".8" text-anchor="middle" letter-spacing="4">NORTHLIGHT CLINIC</text>`;
      s += `<text x="400" y="330" font-family="${STENCIL}" font-size="190" fill="#2b2a26" opacity=".85" text-anchor="middle">04</text>`;
      s += `<g transform="translate(176 372)" stroke="#2b2a26" stroke-width="5" fill="none" opacity=".8"><path d="M-34,0 Q0,-40 34,0 Z"/><line x1="0" y1="0" x2="0" y2="30"/><path d="M0,30 q0,8 -8,8"/><line x1="-20" y1="-44" x2="-24" y2="-34"/><line x1="0" y1="-50" x2="-4" y2="-40"/><line x1="20" y1="-44" x2="16" y2="-34"/></g>`;
      s += `<g transform="translate(624 372)" stroke="#2b2a26" stroke-width="5" fill="none" opacity=".8"><path d="M-16,30 L-16,-24 M-28,-10 L-16,-28 L-4,-10 M16,30 L16,-24 M4,-10 L16,-28 L28,-10"/><line x1="-30" y1="34" x2="30" y2="34"/></g>`;
      s += `<g transform="rotate(-3 600 210)"><rect x="548" y="178" width="118" height="60" rx="5" fill="#f6f1e8" stroke="#cfc4b6" stroke-width="2"/><circle cx="574" cy="208" r="12" fill="#e7879f"/><circle cx="607" cy="208" r="12" fill="#e7879f"/><circle cx="640" cy="208" r="12" fill="#c3a9d8"/><rect x="540" y="172" width="36" height="12" fill="#e9e3c2" opacity=".85"/></g>`;
      return svg(s, '0 0 800 500');
    },
    // Sam's Crate 04 clipboard. At Terskel Cove (Day 11) it holds only what had been measured by then;
    // on Day 22 it carries every check since. (The Day 11 memory must not show later readings.)
    clipboard() { return clipSheet([[T('clip_day', 'Day {d}').replace('{d}', 10), '45%'], [T('clip_day', 'Day {d}').replace('{d}', 11), '70%'], [T('clip_terskel', 'Day 11 · Terskel'), '48%']], 44); },
    clipboard_d22() {
      const rows = [[T('clip_terskel', 'Day 11 · Terskel'), '48%']];
      for (let d = 12; d <= 21; d++) rows.push([T('clip_day', 'Day {d}').replace('{d}', d), d === 16 ? '47%' : d === 21 ? '46%' : '']);
      rows.push([T('clip_d22', 'Day 22 · 06:00'), '46%']);
      return clipSheet(rows, 28);
    }
  };

  function clipSheet(rows, step) {
    let s = `<rect width="800" height="500" fill="#2a3235"/>`;
    s += `<rect x="250" y="20" width="300" height="470" rx="18" fill="#8b6b45"/>`;
    s += `<rect x="268" y="62" width="264" height="414" fill="#f4efe2"/>`;
    s += `<rect x="345" y="8" width="110" height="46" rx="8" fill="#a9b0b3"/><rect x="368" y="20" width="64" height="16" rx="5" fill="#7d8588"/>`;
    s += `<text x="286" y="98" font-family="${hand()}" font-size="24" fill="#2f3a52">${T('clip_title', 'Crate 04 — RH %')}</text>`;
    s += `<line x1="284" y1="108" x2="516" y2="108" stroke="#2f3a52" stroke-width="2"/>`;
    rows.forEach(([label, val], i) => {
      const y = 140 + i * step;
      s += `<text x="288" y="${y}" font-family="${hand()}" font-size="${step < 30 ? 18 : 21}" fill="#2f3a52">${label}</text>`;
      s += `<path d="M446,${y - 8} l6,7 l13,-15" stroke="#2f6b46" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      if (val) s += `<text x="514" y="${y}" font-family="${HAND}" font-size="${step < 30 ? 20 : 23}" fill="#2f3a52" text-anchor="end">${val}</text>`;
      s += `<line x1="284" y1="${y + 9}" x2="516" y2="${y + 9}" stroke="#c4d1d8" stroke-width="1.5"/>`;
    });
    return svg(s, '0 0 800 500');
  }

  /* ── Placeholder crew figures (viewBox 200 × 400, feet at the bottom) ─── */
  function actor(id, ch, a) {
    const c = ch.color, dk = shade(c, -0.4), skin = '#c7b39b';
    let s = '';
    if (id === 'claire') s += `<circle cx="100" cy="36" r="20" fill="#3d3027"/>`;
    s += `<path d="M16,400 L22,210 Q30,130 100,122 Q170,130 178,210 L184,400 Z" fill="${c}"/>`;
    s += `<path d="M100,128 L100,400" stroke="${dk}" stroke-width="3" opacity=".6"/>`;
    s += `<path d="M64,128 Q100,162 136,128" fill="none" stroke="${dk}" stroke-width="6"/>`;
    s += `<rect x="86" y="100" width="28" height="30" fill="${shade(skin, -0.12)}"/>`;
    s += `<circle cx="100" cy="72" r="42" fill="${skin}"/>`;
    if (id === 'sam') s += `<path d="M58,66 Q58,22 100,22 Q142,22 142,66 Z" fill="${dk}"/><rect x="55" y="56" width="90" height="15" rx="6" fill="${shade(c, -0.18)}"/>`;
    if (id === 'marek') s += `<path d="M59,78 Q64,121 100,123 Q136,121 141,78 Q122,97 100,97 Q78,97 59,78 Z" fill="#5c4a3b"/>`;
    if (id === 'claire') s += `<path d="M58,72 Q60,28 100,28 Q140,28 142,72 Q128,48 100,46 Q72,48 58,72 Z" fill="#3d3027"/>`;
    // Jonas: knitted watch cap with a rolled brim
    if (id === 'jonas') s += `<path d="M57,62 Q57,18 100,18 Q143,18 143,62 Z" fill="#2f3a55"/><rect x="54" y="52" width="92" height="16" rx="7" fill="#3b4868"/><circle cx="100" cy="16" r="8" fill="#3b4868"/>`;
    const p = a && a.prop;
    const steam = (x) => `<path d="M${x},196 q-8,-14 0,-26 q8,-12 0,-24" stroke="#e7ebe4" stroke-width="4" fill="none" opacity=".55" stroke-linecap="round"/>`;
    if (p === 'strip') {
      s += `<path d="M156,190 Q192,150 176,100" stroke="${c}" stroke-width="26" fill="none" stroke-linecap="round"/>`;
      s += humidityStrip('translate(175 94) rotate(82) scale(.42) translate(-206 -29)');
      s += `<circle cx="175" cy="94" r="14" fill="${skin}"/>`;
    }
    if (p === 'mugs') s += steam(66) + steam(134) + `<rect x="42" y="204" width="48" height="52" rx="6" fill="#3f6fb5"/><ellipse cx="66" cy="205" rx="24" ry="6" fill="#e9eef2"/><path d="M42,218 q-14,4 -10,18 q4,10 10,8" stroke="#3f6fb5" stroke-width="6" fill="none"/>`
      + `<rect x="110" y="204" width="48" height="52" rx="6" fill="#eef1ee"/><ellipse cx="134" cy="205" rx="24" ry="6" fill="#ffffff"/><rect x="110" y="204" width="48" height="6" fill="#3f6fb5"/><path d="M158,218 q14,4 10,18 q-4,10 -10,8" stroke="#eef1ee" stroke-width="6" fill="none"/>`
      + `<circle cx="66" cy="266" r="13" fill="${skin}"/><circle cx="134" cy="266" r="13" fill="${skin}"/>`;
    if (p === 'mug') s += steam(146) + `<rect x="122" y="214" width="46" height="50" rx="6" fill="#eef1ee"/><rect x="122" y="214" width="46" height="6" fill="#3f6fb5"/><ellipse cx="145" cy="215" rx="23" ry="6" fill="#ffffff"/><circle cx="145" cy="274" r="13" fill="${skin}"/>`;
    if (p === 'clipboard') s += `<rect x="30" y="196" width="86" height="110" rx="6" fill="#8a6a44"/><rect x="38" y="210" width="70" height="90" fill="#f4efe2"/><rect x="58" y="190" width="30" height="14" rx="3" fill="#9aa1a4"/><line x1="46" y1="232" x2="100" y2="232" stroke="#9aa" stroke-width="3"/><line x1="46" y1="252" x2="96" y2="252" stroke="#9aa" stroke-width="3"/><circle cx="44" cy="300" r="13" fill="${skin}"/>`;
    if (p === 'thermos') s += `<rect x="126" y="200" width="36" height="98" rx="8" fill="#c0392b"/><rect x="123" y="190" width="42" height="18" rx="4" fill="#8e2a20"/><path d="M134,240 q7,7 0,15" stroke="#7d2219" stroke-width="3" fill="none"/><circle cx="140" cy="290" r="13" fill="${skin}"/>`;
    if (p === 'wrench') s += `<path d="M42,318 L74,256" stroke="#9aa1a4" stroke-width="12" stroke-linecap="round"/><circle cx="78" cy="248" r="13" fill="none" stroke="#9aa1a4" stroke-width="8"/><circle cx="42" cy="322" r="13" fill="${skin}"/>`;
    if (p === 'logbook') s += `<rect x="114" y="192" width="60" height="80" rx="4" fill="#24324f"/><rect x="114" y="192" width="12" height="80" fill="#1a2440"/><circle cx="146" cy="278" r="13" fill="${skin}"/>`;
    if (p === 'dividers') s += `<path d="M140,262 L152,206 L164,262" stroke="#c9cfd2" stroke-width="4" fill="none"/><circle cx="152" cy="206" r="5" fill="#c9cfd2"/><circle cx="152" cy="270" r="13" fill="${skin}"/>`;
    return `<svg ${NS} viewBox="0 0 200 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">${s}</svg>`;
  }

  function setLang(lang, table) { LANG = lang === 'zh' ? 'zh' : 'en'; ZH = table || {}; }

  // Scene edges use the 1600 × 1000 view; crew and held props use the actor's 200 × 400 view.
  const doorOutline = ['M1423 230H1577Q1585 230 1585 238V912Q1585 920 1577 920H1423Q1415 920 1415 912V238Q1415 230 1423 230Z'];
  const pouchOutline = ['M610 429H636V427Q636 424 639 424H665Q668 424 668 427V429H694Q700 429 700 435V544Q700 550 694 550H610Q604 550 604 544V435Q604 429 610 429Z'];
  const hotspotOutlines = {
    camera: ['M1154 464H1216V460Q1216 458 1218 458H1226Q1228 458 1228 460V464Q1234 464 1234 470V502Q1234 508 1228 508H1154Q1148 508 1148 502V470Q1148 464 1154 464Z'],
    peach_label: ['M52 206H174V286H52Z', 'rotate(-3 112 244)'],
    logbook: ['M228 704H516Q522 704 522 710V836Q522 842 516 842H228Q222 842 222 836V768H187Q184 768 184 765V745Q184 742 187 742H222V710Q222 704 228 704Z', 'rotate(-4 372 772)'],
    // The open ends meet the page edge at stage x=258.
    humidity_strip: ['M262.21 272H98A6 6 0 0 0 92 278V324A6 6 0 0 0 98 330H254.06', 'rotate(-8 230 300)'],
    sam_checks: ['M36 196H58V193Q58 190 61 190H85Q88 190 88 193V196H110Q116 196 116 202V300Q116 306 110 306H36Q30 306 30 300V202Q30 196 36 196Z'],
    wheelhouse_door: doorOutline,
    door_deck: doorOutline,
    chart_table: ['M242 715H500Q506 715 506 721V835Q506 841 500 841H242Q236 841 236 835V721Q236 715 242 715Z', 'rotate(-6 372 778)'],
    desk_chart: ['M14 704H226L230 868H8Z'],
    night_log: ['M296 448H446Q450 448 450 452V492Q450 496 446 496H296Q292 496 292 492V452Q292 448 296 448Z', 'translate(0 24) rotate(-3 370 470)'],
    weather_fax: ['M1004 704H1040V698H1062V704H1100V780H1004Z', 'rotate(-2 1050 742)'],
    stairs_mess: ['M1110 1000L1172 862V792H1362V862L1384 1000Z'],
    claire_talk: ['M16 400L22 210Q29 143 86 125V111Q58 100 58 72C58 51 66 37 80 31C82 22 90 16 100 16C110 16 118 22 120 31C134 37 142 51 142 72Q142 100 114 111V125Q171 143 178 210L184 400Z'],
    mess_door_wheelhouse: ['M1346 116H1528V618H1346Z'],
    mess_coffee_corner: ['M172 316H310V458Q310 462 306 462H182Q178 462 178 458V448Q178 444 182 444H193L188 382H185V375H253V382H250L245 444H262V356H188Q172 356 172 340Z'],
    marek_talk: ['M16 400L22 210Q30 130 86 125V120Q58 107 58 72A42 42 0 1 1 142 72Q142 107 114 120V125Q170 130 178 210L184 400Z'],
    mess_thermos: ['M1041 534H1079Q1085 534 1085 540V555Q1085 560 1082 560V659Q1082 668 1073 668H1047Q1038 668 1038 659V560Q1035 560 1035 555V540Q1035 534 1041 534Z'],
    horizon: ['M330 400H1270'],
    hold2_hatch: ['M698 764H902L946 866V890H654V866Z'],
    hold2_below: ['M460 800H558L566 872L578 962H434L452 872Z'],
    sam_talk: ['M16 400L22 210Q30 143 86 125V112Q59 102 58 71H61Q55 71 55 65V62Q55 57 60 56Q66 22 100 22Q134 22 140 56Q145 56 145 62V65Q145 71 139 71H142Q141 102 114 112V125Q170 143 178 210L184 400Z'],
    h2_racks: ['M50 268L210 289L360 313L490 334V535L360 523L210 508L50 491Z'],
    h2_supports: ['M1375 712L1383 709L1450 813H1464V822H1430V813H1441Z M1227 656L1233 653L1284 732H1296V740H1269V732H1278Z'],
    h2_record: pouchOutline,
    h2_pouch: pouchOutline,
    h2_ladder: ['M922 7H994L1000 640H914Z']
  };

  // fg: optional foreground drawn over the crew (same 1600 × 1000 space).
  const scenes = { wheelhouse, logbook, hold, chart, vista, mess, hold2, seaview };
  // A route's own scene: the name carries the route (outer_… / inner_…) and can never replace one of the scenes above.
  function registerScene(name, draw) {
    if (!/^(outer|inner)_[a-z0-9_]+$/.test(name) || typeof draw !== 'function' || Object.prototype.hasOwnProperty.call(scenes, name)) { console.warn('[art] route scene refused:', name); return false; }
    scenes[name] = st => draw(st, kit); return true;
  }
  return { scenes, fg: { mess: messFg }, inspect, actor, setLang, hotspotOutlines, registerRouteView, registerScene };
})();
