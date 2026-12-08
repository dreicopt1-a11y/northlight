/* sfx.js */
/* sfx.js */
/*
 * Voyage Game — placeholder sound effects (synthesised; no audio files needed)
 *
 * Action: { sfx: 'name' } waits until the sound has finished; { sfx: 'name', wait: false } does not.
 * With sound off the action still waits a short moment, so the pacing holds.
 *
 * To use real recordings later, list them in any content file:
 *   audioFiles: { tape_jam: 'audio/sfx_tape_jam_opening.mp3', work_marek: 'audio/sfx_runturn_marek.mp3' }
 * A listed file replaces the synthesised version of that sound; nothing else changes.
 *
 * Names (Day 22 manifest in brackets):
 *   tape_jam      guitar tune for ~5 s, the tape drags, a clunk, silence   [sfx_tape_jam_opening]
 *   work_marek    screwdriver, spring, snip, splice, the case snaps shut    [sfx_runturn_marek]
 *   work_sam      tap water and the tin, then slow pencil winding           [sfx_runturn_sam]
 *   play_spliced  steady motor; the tune jumps ~1.5 s mid-chorus            [sfx_playback_spliced]
 *   play_intact   the tune carries on whole; the motor still hisses         [sfx_playback_intact]
 *   stamp         paper and a rubber stamp                                  [sfx_card_stamp]
 *   page          a logbook page turned (prologue)
 *   creak         hull timbers on a slow roll
 *   bell          ship's bell, two strikes (21:00, end of the evening watch handover)
 */
(function () {
  'use strict';
  const V = window.Voyage, C = window.VOYAGE_CONTENT || {};
  if (!V) return;
  const FILES = C.audioFiles || {};
  const DUR = { page: 400, tape_jam: 7200, work_marek: 6000, work_sam: 6000, play_spliced: 8000, play_intact: 8000, stamp: 350, creak: 1300, bell: 2200 };
  const DUR_SILENT = { page: 0, tape_jam: 2600, work_marek: 2600, work_sam: 2600, play_spliced: 0, play_intact: 0, stamp: 0, creak: 300, bell: 600 };
  // Level trims so the short, clicky sounds sit at about the loudness of the tune.
  const GAIN = { work_marek: 1.8, work_sam: 2.4, creak: 2.8, stamp: 0.8 };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ── Building blocks ─────────────────────────────────────────────── */
  let noiseBuf = null;
  function noise(ctx) {
    if (noiseBuf) return noiseBuf;
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return (noiseBuf = b);
  }
  // Short filtered noise burst: clicks, ticks, splashes.
  function burst(ctx, dest, t, { dur = 0.03, type = 'bandpass', freq = 3000, q = 1, gain = 0.3, attack = 0.002 } = {}) {
    const src = ctx.createBufferSource(); src.buffer = noise(ctx);
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.loop = true; src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
    return { src, f, g };
  }
  // Pitched blip with a falling pitch: thumps and knocks.
  function thump(ctx, dest, t, { from = 160, to = 50, dur = 0.14, gain = 0.5, type = 'sine' } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function tone(ctx, dest, t, { freq = 440, dur = 0.3, gain = 0.2, type = 'sine', slide = null } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  function sonarPing(ctx, dest) {
    tone(ctx, dest, ctx.currentTime, { freq: 760, slide: 700, dur: 0.13, gain: 0.028 });
  }

  // Plucked string (Karplus–Strong), cached per pitch: a stand-in for the acoustic guitar on the tape.
  const plucks = new Map();
  function pluck(ctx, freq) {
    const key = Math.round(freq * 10);
    if (plucks.has(key)) return plucks.get(key);
    const sr = ctx.sampleRate, len = Math.floor(sr * 1.8), N = Math.max(2, Math.round(sr / freq));
    const b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; prev = (prev + w) / 2; d[i] = prev; }
    for (let i = N; i < len; i++) d[i] = 0.4975 * (d[i - N] + d[i - N + 1]);
    let m = 0; for (let i = 0; i < N * 4; i++) m = Math.max(m, Math.abs(d[i]));
    if (m) for (let i = 0; i < len; i++) d[i] /= m;
    plucks.set(key, b);
    return b;
  }
  // G – Em – C – D, picked as eighth notes.
  const CHORDS = [[98, 146.8, 196, 246.9, 293.7, 392], [82.4, 123.5, 164.8, 196, 246.9, 329.6], [130.8, 196, 261.6, 329.6, 392, 523.3], [146.8, 220, 293.7, 370, 440, 587.3]];
  const PATTERN = [0, 2, 3, 4, 5, 4, 3, 2];
  const EIGHTH = 0.27;
  const noteAt = step => { const ch = CHORDS[Math.floor(step / 8) % CHORDS.length]; return ch[PATTERN[step % 8]]; };

  // Schedules the tune from `step`, `count` eighths, starting at time t. Returns the sources (for the jam).
  function tune(ctx, dest, t, step, count, opts = {}) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const s = ctx.createBufferSource(); s.buffer = pluck(ctx, noteAt(step + i));
      if (opts.wow) opts.wow.connect(s.detune);
      const g = ctx.createGain(); g.gain.value = (step + i) % 8 === 0 ? 0.32 : 0.22;
      s.connect(g); g.connect(dest);
      const at = t + i * EIGHTH; s.start(at); s.stop(at + 1.7);
      out.push({ s, at });
    }
    return out;
  }
  // Tape-machine colour: a low motor hum and (optionally) hiss.
  function motor(ctx, dest, t, dur, { hum = 0.025, hiss = 0, wobble = 0 } = {}) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(hum, t + 0.2); g.gain.setValueAtTime(hum, t + dur - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    let lfo = null;
    if (wobble) { lfo = ctx.createOscillator(); lfo.frequency.value = 0.7; const lg = ctx.createGain(); lg.gain.value = wobble; lfo.connect(lg); lfo.start(t); lfo.stop(t + dur + 0.05); lfo = lg; }
    if (hiss) {
      const src = ctx.createBufferSource(); src.buffer = noise(ctx); src.loop = true;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500;
      const hg = ctx.createGain(); hg.gain.setValueAtTime(0, t); hg.gain.linearRampToValueAtTime(hiss, t + 0.2); hg.gain.setValueAtTime(hiss, t + dur - 0.2); hg.gain.linearRampToValueAtTime(0.0001, t + dur);
      src.connect(hp); hp.connect(hg); hg.connect(dest); src.start(t); src.stop(t + dur + 0.05);
    }
    return { osc: o, wow: lfo };
  }

  /* ── The sounds ──────────────────────────────────────────────────── */
  const SYNTH = {
    tape_jam(ctx, dest, t) {
      const bus = ctx.createGain(); bus.gain.value = 0.9;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
      bus.connect(lp); lp.connect(dest);
      const m = motor(ctx, bus, t, 6.4, { hum: 0.02, hiss: 0.006 });
      const play = 5.1, steps = Math.round(play / EIGHTH);
      const srcs = tune(ctx, bus, t, 0, steps + 3);
      // The capstan grabs the tape: everything slows, sags in pitch and muffles, then a clunk.
      const j = t + play;
      srcs.forEach(({ s }) => { s.playbackRate.setValueAtTime(1, j); s.playbackRate.linearRampToValueAtTime(0.32, j + 1.1); });
      m.osc.frequency.setValueAtTime(50, j); m.osc.frequency.linearRampToValueAtTime(18, j + 1.1);
      lp.frequency.setValueAtTime(9000, j); lp.frequency.exponentialRampToValueAtTime(500, j + 1.1);
      bus.gain.setValueAtTime(0.9, j + 1.05); bus.gain.linearRampToValueAtTime(0.0001, j + 1.16);
      burst(ctx, dest, j + 1.14, { dur: 0.02, type: 'highpass', freq: 2500, gain: 0.5 });
      thump(ctx, dest, j + 1.15, { from: 130, to: 45, dur: 0.18, gain: 0.7 });
    },
    work_marek(ctx, dest, t) {
      for (let i = 0; i < 7; i++) burst(ctx, dest, t + 0.2 + i * 0.17, { dur: 0.018, freq: 4200, q: 3, gain: 0.28 });  // screwdriver ratchet
      for (let i = 0; i < 6; i++) burst(ctx, dest, t + 1.6 + i * 0.16, { dur: 0.018, freq: 3800, q: 3, gain: 0.24 });
      tone(ctx, dest, t + 2.7, { freq: 330, slide: 290, dur: 0.45, gain: 0.12, type: 'triangle' });                    // spring
      tone(ctx, dest, t + 2.72, { freq: 660, slide: 520, dur: 0.3, gain: 0.05, type: 'sine' });
      burst(ctx, dest, t + 3.5, { dur: 0.012, type: 'highpass', freq: 6000, gain: 0.5 });                              // snip
      burst(ctx, dest, t + 3.56, { dur: 0.012, type: 'highpass', freq: 5000, gain: 0.45 });
      burst(ctx, dest, t + 4.3, { dur: 0.08, type: 'lowpass', freq: 900, gain: 0.2 });                                 // splice pressed down
      thump(ctx, dest, t + 4.32, { from: 180, to: 90, dur: 0.08, gain: 0.25 });
      burst(ctx, dest, t + 5.2, { dur: 0.015, type: 'highpass', freq: 3000, gain: 0.45 });                             // case snaps shut
      thump(ctx, dest, t + 5.21, { from: 220, to: 70, dur: 0.12, gain: 0.45 });
    },
    work_sam(ctx, dest, t) {
      const water = burst(ctx, dest, t, { dur: 1.6, type: 'bandpass', freq: 1300, q: 0.6, gain: 0.12, attack: 0.25 });  // tap running
      water.f.frequency.setValueAtTime(1300, t); water.f.frequency.linearRampToValueAtTime(1900, t + 1.4);
      [1820, 2730, 4100].forEach((f, i) => tone(ctx, dest, t + 1.75, { freq: f, dur: 0.5 - i * 0.1, gain: 0.05 }));      // tin set down
      thump(ctx, dest, t + 1.75, { from: 300, to: 120, dur: 0.06, gain: 0.18 });
      for (let i = 0; i < 15; i++) burst(ctx, dest, t + 2.4 + i * 0.23 + Math.random() * 0.04, { dur: 0.012, freq: 2200, q: 2, gain: 0.12 }); // pencil winding the spool
      burst(ctx, dest, t + 2.4, { dur: 3.4, type: 'bandpass', freq: 5000, q: 0.5, gain: 0.015, attack: 0.4 });
    },
    play_spliced(ctx, dest, t) {
      motor(ctx, dest, t, 8, { hum: 0.03 });
      const first = tune(ctx, dest, t, 8, 11);                 // into the chorus
      const cut = t + 11 * EIGHTH;
      first.forEach(({ s }) => { try { s.stop(cut); } catch (_) { /* already stopped */ } });
      burst(ctx, dest, cut, { dur: 0.012, type: 'highpass', freq: 3000, gain: 0.35 }); // the splice goes over the head
      tune(ctx, dest, cut + 0.03, 8 + 11 + 5, Math.floor((8 - 11 * EIGHTH) / EIGHTH)); // ~1.5 s of music missing
    },
    play_intact(ctx, dest, t) {
      const m = motor(ctx, dest, t, 8, { hum: 0.022, hiss: 0.012, wobble: 9 });
      tune(ctx, dest, t, 19, Math.floor(8 / EIGHTH), { wow: m.wow }); // picks up where it stopped
    },
    stamp(ctx, dest, t) {
      burst(ctx, dest, t, { dur: 0.07, type: 'highpass', freq: 2200, gain: 0.12, attack: 0.01 });
      thump(ctx, dest, t + 0.16, { from: 150, to: 55, dur: 0.12, gain: 0.5 });
      burst(ctx, dest, t + 0.16, { dur: 0.03, type: 'lowpass', freq: 1200, gain: 0.25 });
    },
    page(ctx, dest, t) {
      // A heavy page turned over: a soft swish rising, then settling
      const b = burst(ctx, dest, t, { dur: 0.32, type: 'bandpass', freq: 1800, q: 0.7, gain: 0.16, attack: 0.08 });
      b.f.frequency.setValueAtTime(900, t); b.f.frequency.exponentialRampToValueAtTime(3200, t + 0.25);
      burst(ctx, dest, t + 0.3, { dur: 0.05, type: 'lowpass', freq: 900, gain: 0.12 });
    },
    creak(ctx, dest, t) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t);
      o.frequency.linearRampToValueAtTime(96, t + 0.6); o.frequency.linearRampToValueAtTime(64, t + 1.2);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = 4;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
      o.connect(bp); bp.connect(g); g.connect(dest); o.start(t); o.stop(t + 1.3);
    },
    bell(ctx, dest, t) {
      [0, 0.42].forEach(dt => [[1, 0.22, 2.0], [2.0, 0.09, 1.4], [2.76, 0.07, 1.1], [5.4, 0.03, 0.6]].forEach(([r, g, d]) => tone(ctx, dest, t + dt, { freq: 520 * r, dur: d, gain: g })));
      thump(ctx, dest, t, { from: 900, to: 600, dur: 0.02, gain: 0.15, type: 'triangle' });
      thump(ctx, dest, t + 0.42, { from: 900, to: 600, dur: 0.02, gain: 0.15, type: 'triangle' });
    }
  };

  function playFile(url) {
    return new Promise(res => {
      try {
        const a = new Audio(url); a.volume = 0.9;
        a.addEventListener('ended', () => res(true), { once: true });
        a.addEventListener('error', () => res(false), { once: true });
        const p = a.play(); if (p && p.catch) p.catch(() => res(false));
      } catch (_) { res(false); }
    });
  }

  // Plays a sound. Resolves when it has finished (or after a short pause when sound is off).
  async function play(name) {
    const A = V.audio && V.audio();
    const on = !!(V.settings.sound && A);
    V.log.log('sfx', { name, played: on, file: !!FILES[name] });
    if (!on) { await sleep(DUR_SILENT[name] || 0); return false; }
    if (FILES[name]) { const ok = await playFile(FILES[name]); if (ok) return true; }
    const fn = SYNTH[name]; if (!fn) return false;
    try {
      const g = A.ctx.createGain(); g.gain.value = GAIN[name] || 1; g.connect(A.out);
      fn(A.ctx, g, A.ctx.currentTime + 0.05);
      setTimeout(() => { try { g.disconnect(); } catch (_) { /* already gone */ } }, (DUR[name] || 0) + 2500);
    } catch (err) { console.warn('[sfx]', name, err); }
    await sleep(DUR[name] || 0);
    return true;
  }

  V.registerAction('sfx', (name, a) => { const p = play(name); return a && a.wait === false ? undefined : p; });
  window.VoyageSfx = { play, sonarPing, names: Object.keys(SYNTH) };
})();
