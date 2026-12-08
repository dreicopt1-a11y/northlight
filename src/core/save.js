/* Northlight — save storage and checkpoint coordinator [Save/Load stage 3 · docs/save-load-architecture.md §4, §5.5, §6, §7]

   Loaded BEFORE src/core/boot.js: the boot read and every later publication use the same code for canonical JSON,
   the checksum, the envelope checks and the reading of a slot. Nothing in this file needs the game at load time; the
   coordinator half looks the game up when it is called (window.Voyage, VoyageDays), after every script has loaded.

   ── What exists after this stage, and what does not ─────────────────────────────────────────────────────────────
   One player slot, kept as two recovery generations and a head pointer, in localStorage:

     northlight.save.A / .B   one complete SaveGame V1 envelope each
     northlight.save.head     { voyage_id, current: 'A' | 'B' | null, generation, checksum, save_version, saved_at, writer }
     northlight.save.kept     at most one unusable save, with why and when it was set aside
     northlight.save.probe    written and removed at once by the availability probe; never holds anything

   A save is NOT committed by writing a slot. It is committed by the head naming it (§7.2, K9).
   There is still NO player-facing Save / Continue: no control, no notice, no wording. Stage 4 adds those.

   ── PRODUCTION SAVING IS OFF UNLESS THE PAGE ASKS FOR IT (stage 3 only) ─────────────────────────────────────────
   A page that boots from a save has its Start control off (stage 1): it may only resume. Until stage 4 gives the
   player Continue and New Game, an ordinary player with a save would be left with a page that offers nothing. So in
   this stage the whole mechanism is switched on only by `?save=1` in the address (the stage 3 test harness). Without
   it nothing here reads or writes any key. Stage 4 turns DEFAULT_ON to true together with its interface.
   Never on, whatever the address says (§7.7): the test fixture (?fixture=1), a facilitator shortcut (?start=…), test
   mode, and a formal timed playtest (?playtest=1, kept for the tab in sessionStorage). A participant code is not a switch.

   ── The envelope and the play clock ─────────────────────────────────────────────────────────────────────────────
   Voyage.saveState() (stage 2) returns the game state with `clock: { active_play_ms }`. The approved envelope (§4)
   carries that number in `meta.active_play_ms` and has no `clock` block. There is ONE value, in one place at a time:
     toEnvelope(state)   moves clock.active_play_ms into meta and drops `clock`     (what is stored)
     toRecord(envelope)  gives the restore driver `clock: { active_play_ms: meta.active_play_ms }`, derived, never stored
   An envelope that carries a `clock` block is refused: two clocks could disagree.

   ── Checksum ────────────────────────────────────────────────────────────────────────────────────────────────────
   'sha256:' + SHA-256 (hex) of the UTF-8 bytes of the canonical JSON of the envelope without meta.checksum.
   Canonical JSON: object keys sorted by code unit at every depth, arrays in order, no whitespace, values as
   JSON.stringify writes them. Synchronous (the boot read cannot wait). It detects damage, not tampering. */
(() => {
  'use strict';
  const DEFAULT_ON = false;                 // stage 4 sets this to true, with Continue / New Game
  const K = { A: 'northlight.save.A', B: 'northlight.save.B', HEAD: 'northlight.save.head', KEPT: 'northlight.save.kept', PROBE: 'northlight.save.probe' };
  const SS = { FRESH_ONCE: 'northlight.save.fresh_once', REFUSAL: 'northlight.save.refusal', PLAYTEST: 'northlight.playtest' };
  const SAVE_VERSION = 1, FORMAT = 'northlight.save';
  const WORLD_KEYS = ['hold2', 'roll', 'seed', 'seedFixed', 'source'];
  const STATE_KEYS = ['authority', 'cursor', 'engine', 'persistent', 'world', 'days', 'cards', 'transactions', 'outbox', 'campaign'];
  const ENVELOPE_KEYS = ['format', 'save_version', 'content', 'meta'].concat(STATE_KEYS).sort();
  const META_KEYS = ['voyage_id', 'generation', 'saved_at', 'saved_by', 'play_session', 'active_play_ms', 'lang_at_save', 'checksum'].sort();
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const other = slot => (slot === 'A' ? 'B' : 'A');
  const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.keys(o).forEach(k => freeze(o[k])); } return o; };

  /* ── Storage adapter ─────────────────────────────────────────────────────────────────────────────────────────
     Every access to the slot goes through these three functions and nothing else in the game touches these keys, so a
     test that makes localStorage fail for one key at one moment sees exactly what a full or broken storage would do.
     Each answer says which thing went wrong:
       get    { ok: true, value }  value is a string, or null when the key is absent
              { ok: false, error: 'UNAVAILABLE' }      there is no storage object (or reaching it throws)
              { ok: false, error: 'READ_EXCEPTION' }   getItem threw
       set    { ok: true } | { ok: false, error: 'UNAVAILABLE' | 'WRITE_EXCEPTION' | 'READBACK_MISMATCH', detail }
              READBACK_MISMATCH: setItem returned, but reading the key back does not give what was written
       remove { ok: true } | { ok: false, error }
     A malformed value is not the adapter's business: it returns the string, and readSlot / readHead say what it is. */
  const Store = {
    area() { try { const s = window.localStorage; return s || null; } catch (_) { return null; } },
    get(key) { const s = this.area(); if (!s) return { ok: false, error: 'UNAVAILABLE' }; try { const v = s.getItem(key); return { ok: true, value: v == null ? null : String(v) }; } catch (x) { return { ok: false, error: 'READ_EXCEPTION', detail: String(x && x.name || x) }; } },
    set(key, value) {
      const s = this.area(); if (!s) return { ok: false, error: 'UNAVAILABLE' };
      try { s.setItem(key, value); } catch (x) { return { ok: false, error: 'WRITE_EXCEPTION', detail: String(x && x.name || x) }; }
      const back = this.get(key);
      if (!back.ok) return { ok: false, error: back.error, detail: 'read back' };
      return back.value === value ? { ok: true } : { ok: false, error: 'READBACK_MISMATCH' };
    },
    remove(key) { const s = this.area(); if (!s) return { ok: false, error: 'UNAVAILABLE' }; try { s.removeItem(key); return { ok: true }; } catch (x) { return { ok: false, error: 'WRITE_EXCEPTION', detail: String(x && x.name || x) }; } },
    // Can this browser keep a value at all? Uses its own key only; never looks at a generation, the head or the kept save.
    probe() { const t = 'p' + Date.now(); const w = this.set(K.PROBE, t); const r = this.remove(K.PROBE); return w.ok && r.ok ? { ok: true } : { ok: false, error: (w.ok ? r : w).error }; }
  };

  /* ── Canonical JSON and checksum ─────────────────────────────────────────────────────────────────────────── */
  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  }
  const SHA_K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) { const d = str.charCodeAt(i + 1); if (d >= 0xdc00 && d <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function sha256(str) {
    const b = utf8(str), bits = b.length * 8; b.push(0x80); while (b.length % 64 !== 56) b.push(0);
    for (let i = 7; i >= 0; i--) b.push(i >= 4 ? (Math.floor(bits / 4294967296) >>> ((i - 4) * 8)) & 255 : (bits >>> (i * 8)) & 255);
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Array(64), rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < b.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = ((b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3]) >>> 0;
      for (let i = 16; i < 64; i++) { const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0; }
      let [a, bb, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + SHA_K[i] + w[i]) >>> 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0;
      }
      [a, bb, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
    }
    return H.map(x => ('00000000' + x.toString(16)).slice(-8)).join('');
  }
  // The checksum of an envelope: over everything except meta.checksum itself.
  function checksum(env) { const c = Object.assign({}, env, { meta: Object.assign({}, env.meta) }); delete c.meta.checksum; return 'sha256:' + sha256(canonical(c)); }

  /* ── World, envelope, head: structural checks that need no content ───────────────────────────────────────── */
  function checkWorld(w) {
    if (!isObj(w)) return 'NOT_AN_OBJECT';
    const keys = Object.keys(w).sort();
    if (keys.length !== WORLD_KEYS.length || keys.some((k, i) => k !== WORLD_KEYS[i])) return 'FIELDS';
    if (!Number.isInteger(w.seed) || w.seed < 0 || w.seed > 999999999) return 'SEED';
    if (typeof w.seedFixed !== 'boolean') return 'SEED_FIXED';
    if (typeof w.roll !== 'number' || !Number.isFinite(w.roll) || w.roll < 0 || w.roll > 1 || Math.round(w.roll * 1000) / 1000 !== w.roll) return 'ROLL';
    if (w.hold2 !== 'LATENT_SLACK' && w.hold2 !== 'NOMINAL_TENSION') return 'HOLD2';
    if (w.source !== 'seed' && w.source !== 'manual') return 'SOURCE';
    return null;
  }
  const okVoyage = v => typeof v === 'string' && /^nv-[a-z0-9]{8,40}$/.test(v);
  // null when `env` has the shape of a SaveGame V1 envelope, else what is wrong. No content id is looked at here: the
  // content is not loaded when the boot read runs. The full validation is the restore driver's, before anything is applied.
  function envelopeProblem(env) {
    if (!isObj(env)) return 'NOT_AN_OBJECT';
    if (env.format !== FORMAT) return 'FORMAT';
    if (!Number.isInteger(env.save_version) || env.save_version < 1) return 'SAVE_VERSION';
    const keys = Object.keys(env).sort();
    if ('clock' in env) return 'CLOCK_BLOCK';                       // the play clock lives in meta.active_play_ms and nowhere else
    if (keys.length !== ENVELOPE_KEYS.length || keys.some((k, i) => k !== ENVELOPE_KEYS[i])) return 'BLOCKS';
    if (!isObj(env.content) || typeof env.content.build !== 'string' || !Number.isInteger(env.content.campaign_schema)) return 'CONTENT';
    const m = env.meta;
    if (!isObj(m) || Object.keys(m).sort().join() !== META_KEYS.join()) return 'META';
    if (!okVoyage(m.voyage_id) || !Number.isInteger(m.generation) || m.generation < 1 || typeof m.saved_at !== 'string' || (m.saved_by !== 'auto' && m.saved_by !== 'manual')
      || typeof m.play_session !== 'string' || !Number.isInteger(m.active_play_ms) || m.active_play_ms < 0 || typeof m.lang_at_save !== 'string' || typeof m.checksum !== 'string') return 'META';
    if (env.authority !== 'DAY23' && env.authority !== 'CAMPAIGN') return 'AUTHORITY';
    if ((env.authority === 'CAMPAIGN') !== isObj(env.campaign) || (env.authority === 'DAY23' && env.campaign !== null)) return 'AUTHORITY';
    if (!isObj(env.cursor) || (env.cursor.kind !== 'rest' && env.cursor.kind !== 'marker') || typeof env.cursor.scene !== 'string') return 'CURSOR';
    if (!isObj(env.engine) || !isObj(env.persistent) || !isObj(env.days) || !isObj(env.cards) || !Array.isArray(env.transactions) || !Array.isArray(env.outbox)) return 'BLOCKS';
    return null;
  }
  function headOf(raw) {
    let h; try { h = JSON.parse(raw); } catch (_) { return null; }
    if (!isObj(h) || !okVoyage(h.voyage_id) || !Number.isInteger(h.generation) || h.generation < 0 || !Number.isInteger(h.save_version) || h.save_version < 1 || typeof h.writer !== 'string' || typeof h.saved_at !== 'string') return null;
    if (h.current === null ? (h.generation !== 0 || h.checksum !== null) : ((h.current !== 'A' && h.current !== 'B') || h.generation < 1 || typeof h.checksum !== 'string')) return null;
    return h;
  }
  /* One slot, read and judged:  { status, raw, env, voyage_id, generation }
       MISSING · MALFORMED (not JSON) · TRUNCATED (JSON, but not an envelope with a checksum) · CHECKSUM · OK
     `voyage_id` / `generation` are given whenever the text parses far enough to state them, also when the checksum fails. */
  function readSlot(slot) {
    const g = Store.get(K[slot]); if (!g.ok) throw new Error('storage: ' + g.error);
    if (g.value === null) return { slot, status: 'MISSING', raw: null, env: null, voyage_id: null, generation: null };
    let env; try { env = JSON.parse(g.value); } catch (_) { return { slot, status: 'MALFORMED', raw: g.value, env: null, voyage_id: null, generation: null }; }
    const m = isObj(env) && isObj(env.meta) ? env.meta : null, vid = m && okVoyage(m.voyage_id) ? m.voyage_id : null, gen = m && Number.isInteger(m.generation) ? m.generation : null;
    if (!m || typeof m.checksum !== 'string' || vid === null || gen === null) return { slot, status: 'TRUNCATED', raw: g.value, env: null, voyage_id: vid, generation: gen };
    let sum = null; try { sum = checksum(env); } catch (_) { sum = null; }
    return { slot, status: sum === m.checksum ? 'OK' : 'CHECKSUM', raw: g.value, env: sum === m.checksum ? env : null, voyage_id: vid, generation: gen };
  }
  // Checks of a slot whose bytes are intact: is it something this build may load?  null | { class, reason }
  function usable(env) {
    if (env.save_version > SAVE_VERSION) return { class: 'INCOMPATIBLE', reason: 'SAVE_VERSION_NEWER' };
    if (checkWorld(env.world)) return { class: 'INVALID', reason: 'WORLD_INVALID' };          // first: this block becomes an input of initialization
    const p = envelopeProblem(env); if (p) return { class: 'INVALID', reason: 'ENVELOPE_' + p };
    return null;
  }
  const toEnvelope = (state, meta, content) => {
    const env = { format: FORMAT, save_version: SAVE_VERSION, content, meta: Object.assign({}, meta, { active_play_ms: state.clock.active_play_ms }) };
    STATE_KEYS.forEach(k => { env[k] = state[k]; });
    env.meta.checksum = ''; env.meta.checksum = checksum(env);
    return env;
  };
  // What the restore driver reads (the stage 2 record): the envelope, plus the play clock where that driver looks for
  // it and a mark that it came from the player's slot. Both are derived here, on a copy, and are never stored.
  const toRecord = env => freeze(Object.assign(JSON.parse(JSON.stringify(env)), { clock: { active_play_ms: env.meta.active_play_ms }, origin: 'production' }));

  /* ── May this page use the player's slot at all? (§7.7) ─────────────────────────────────────────────────── */
  function eligibility() {
    let q = null; try { q = new URLSearchParams(location.search); } catch (_) { q = null; }
    const has = k => !!q && q.has(k), is = (k, v) => !!q && q.get(k) === v;
    if (is('fixture', '1')) return { enabled: false, reason: 'FIXTURE' };
    let formal = false;
    try { if (is('playtest', '1')) window.sessionStorage.setItem(SS.PLAYTEST, '1'); formal = window.sessionStorage.getItem(SS.PLAYTEST) === '1'; } catch (_) { formal = is('playtest', '1'); }
    if (formal) return { enabled: false, reason: 'FORMAL_PLAYTEST' };
    if (has('start')) return { enabled: false, reason: 'FACILITATOR_START' };
    let test = location.hash === '#test';
    if (!test) { try { test = !!(JSON.parse(window.localStorage.getItem('voyage.proto.settings') || '{}') || {}).testMode; } catch (_) { test = false; } }
    if (test) return { enabled: false, reason: 'TEST_MODE' };
    if (!DEFAULT_ON && !is('save', '1')) return { enabled: false, reason: 'NOT_ENABLED' };
    return { enabled: true, reason: null };
  }

  /* ── The boot read (called once by boot.js, inside its try) ─────────────────────────────────────────────────
     Reads only. Decides what, if anything, this page may resume, by the classes of §7.3:
       DAMAGE        the bytes are not what was published (missing, not JSON, truncated, checksum, not the head's
                     generation). The other slot may stand in, but only as an EARLIER generation of the SAME voyage.
       INCOMPATIBLE  made by a newer version than this build reads. No fallback.
       INVALID       intact, but not a loadable save (envelope or world). No fallback: the other slot would hide a defect.
       FOREIGN       belongs to another voyage than the head names. Never loaded, in any role.
     A MISSING or UNREADABLE head [stage 3 review, fix 1; a narrow amendment of §7.3]: nothing is recovered. Only the
     head says which generation was published and which voyage is current; the slots alone cannot (an intact higher
     generation may be one that was never published; both slots may hold a voyage that a New Game has replaced). So:
       head and both slots absent          → NO_SAVE, as before
       head absent, something in a slot    → fresh, class DAMAGE, reason HEAD_MISSING
       head present but not a head         → fresh, class DAMAGE, reason HEAD_UNREADABLE
     The slot bytes stay as they are. Only an explicit, confirmed New Game replaces such a head. */
  function bootRead() {
    const el = eligibility();
    const out = { mode: 'fresh', reason: el.enabled ? null : 'NO_SAVE_SOURCE', class: null, save: null, production: false, saving: el, voyage_id: null, generation: null, slot: null, head: null, head_raw: undefined, head_unreadable: false, recovered: false, exists: false, refusal: null };
    if (!el.enabled) return out;
    const pr = Store.probe();
    if (!pr.ok) { out.saving = { enabled: false, reason: 'STORAGE_UNAVAILABLE' }; out.reason = 'STORAGE_UNAVAILABLE'; return out; }
    let once = false;
    try { once = window.sessionStorage.getItem(SS.FRESH_ONCE) === '1'; if (once) window.sessionStorage.removeItem(SS.FRESH_ONCE); const r = window.sessionStorage.getItem(SS.REFUSAL); out.refusal = r ? JSON.parse(r) : null; } catch (_) { /* no tab storage: nothing to honour */ }
    const hg = Store.get(K.HEAD); if (!hg.ok) throw new Error('storage: ' + hg.error);
    out.head_raw = hg.value;                                                                  // exactly what this page saw: the only head a New Game confirmed on this page may replace
    const refuse = (cls, reason) => { out.mode = 'fresh'; out.class = cls; out.reason = reason; out.save = null; out.slot = null; out.generation = null; return out; };
    const take = (s, recovered) => { out.mode = 'resume'; out.reason = null; out.class = null; out.production = true; out.slot = s.slot; out.generation = s.generation; out.voyage_id = s.voyage_id; out.recovered = !!recovered; out.save = toRecord(s.env); return out; };
    const head = hg.value === null ? null : headOf(hg.value);
    if (!head) {
      const a = readSlot('A'), b = readSlot('B');
      if (hg.value === null && a.status === 'MISSING' && b.status === 'MISSING') { out.reason = 'NO_SAVE'; return out; }
      out.exists = true; out.head_unreadable = true;
      return refuse('DAMAGE', hg.value === null ? 'HEAD_MISSING' : 'HEAD_UNREADABLE');          // no generation and no voyage is inferred from the slots
    }
    out.exists = true; out.head = head; out.voyage_id = head.voyage_id;
    if (head.save_version > SAVE_VERSION) return refuse('INCOMPATIBLE', 'SAVE_VERSION_NEWER');
    if (head.current === null) { out.reason = 'NEW_VOYAGE'; return out; }                 // a voyage with no save yet: nothing in either slot is its
    const cur = readSlot(head.current);
    if (cur.status === 'OK' && cur.voyage_id !== head.voyage_id) return refuse('FOREIGN', 'FOREIGN_GENERATION');
    if (cur.status === 'OK' && cur.generation === head.generation && cur.env.meta.checksum === head.checksum) {
      const u = usable(cur.env); if (u) return refuse(u.class, u.reason);
      if (once) return refuse(out.refusal ? out.refusal.class : 'INVALID', 'RESUME_REFUSED');
      return take(cur, false);
    }
    // the published generation is damaged: an earlier generation of this same voyage, if there is an intact one
    const alt = readSlot(other(head.current));
    if (alt.status !== 'OK' || alt.voyage_id !== head.voyage_id || !(alt.generation < head.generation)) return refuse('DAMAGE', 'NO_USABLE_GENERATION');
    const u = usable(alt.env); if (u) return refuse(u.class, u.reason);
    if (once) return refuse(out.refusal ? out.refusal.class : 'INVALID', 'RESUME_REFUSED');
    return take(alt, true);
  }

  /* ══ The coordinator (uses the game; nothing below runs before every script has loaded) ══════════════════════
     One per page. It is this page's WRITER: it knows which voyage the page plays, which generation the head must
     still name for this page to be allowed to write (`base`), and which slot holds the generation that must not be
     overwritten (`keep`). Those come from what the boot read actually loaded, never from a head that was damaged.

     `headRaw` is the exact text of the head this page read at boot or last wrote and verified. A page may publish,
     write an owed record, or replace the voyage only while the head in storage is still that text (read again each
     time: a storage event may not have arrived). localStorage has no compare-and-swap: between that read and the write
     that follows, another page can still write. Two pages that pass the check in the same instant are not prevented
     from both writing; the later head wins and the other page finds out at its next read. That race remains.

     Every head write has one of four outcomes (putHead): VERIFIED, NOT_WRITTEN (the head before it still stands),
     UNCERTAIN (it cannot be read back now) and OTHER (something else is there). An uncertain outcome is settled from
     storage (settle) before this page publishes, flushes an owed record, or replaces a voyage again. */
  const rnd = n => { const a = new Uint8Array(n); try { window.crypto.getRandomValues(a); } catch (_) { for (let i = 0; i < n; i++) a[i] = (Date.now() + i * 7919 + Math.floor(performance.now() * 1000)) & 255; } return Array.from(a).map(x => ('0' + x.toString(36)).slice(-2)).join('').slice(0, n * 2); };
  const W = { writer: 'w-' + rnd(8), attached: false, enabled: false, reason: 'NOT_ATTACHED', voyage: null, base: null, keep: null, headRaw: null, headPending: false, headUncertain: null, ng: null, unpublished: false,
    state: 'DISABLED', why: null, stale: false, uncertain: false, pending: false, timer: null, lastCanon: null, txns: {}, owed: {}, lastFail: null, failWhy: null, failErrors: null, lastSaved: null, resumeUsed: false, newGameUsed: false, busy: false,
    manual: false, modeChange: false, differs: null, qual: false, quota: false, failIntact: false, failQuota: false, said: null, tick: false };   // stage 4 (U1): see "What the interface is told" below
  const V = () => window.Voyage, B = () => window.VoyageBoot || {};
  const log = (type, data) => { try { if (V() && V().state.started) V().log.log(type, data); } catch (_) { /* the log never stops a save */ } };
  const stateCanon = st => canonical(STATE_KEYS.reduce((o, k) => { o[k] = k === 'cursor' ? { kind: st.cursor.kind, scene: st.cursor.scene, list: st.cursor.list || null, checkpoint: st.cursor.checkpoint || null } : st[k]; return o; }, {}));
  /* What the interface is told [Save/Load stage 4 · U1, §8 of the authorization]. Presentation only: nothing below
     decides whether, when or what is published, and none of it is stored or logged.
       voyage:save      a window event, detail { type, state, manual } (frozen; never an envelope):
                          published  a new generation was verified (also when an uncertain publication was reconciled)
                          unchanged  a MANUAL request found the game exactly as published, after storage qualified
                          deferred   a MANUAL request was accepted and waits for the next checkpoint
                          failed · stale · status (the state or its reason changed; sent once things have settled)
       `manual`         a manual request is waiting, or this outcome answers one. The delayed attempt still publishes
                        as 'auto' (kick), so the request is remembered here, not read from `saved_by`.
       `differs`        CURRENT comparison evidence, not a past observation: true / false only while the last thing
                        that happened was publish() comparing the serialized game with the published one; any logged
                        event after that makes it null (unknown) again, whichever value it had, until the next
                        comparison. `pending` is an attempt that waits, not a difference.
       `failIntact`     the failed attempt had just found the protected generation whole and did not write over it.
       `lastSaved`      taken from the envelope that was actually loaded (after a fallback: the earlier one), published
                        or adopted: generation, checkpoint, voyage day, ship time, the real time of the save. */
  const emit = (type, extra) => { try { window.dispatchEvent(new CustomEvent('voyage:save', { detail: Object.freeze(Object.assign({ type, state: W.state, manual: false }, extra || {})) })); } catch (_) { /* a listener never stops a save */ } };
  const savedOf = (rec, generation, recovered) => { const c = rec.cursor || {}; return { generation, checkpoint: c.checkpoint || null, day: Number.isInteger(c.day) ? c.day : null, ship_time: typeof c.ship_time === 'string' ? c.ship_time : null, saved_at: (rec.meta && rec.meta.saved_at) || null, recovered: !!recovered }; };
  const set = (state, why) => {
    W.state = state; W.why = why || null;
    if (!W.tick) { W.tick = true; Promise.resolve().then(() => { W.tick = false; const k = W.state + '|' + W.why; if (k !== W.said) { W.said = k; emit('status'); } }); }
  };
  const fail = (why, extra) => {
    set('FAILED', why); W.failWhy = why; W.failErrors = extra && Array.isArray(extra.errors) ? extra.errors.slice() : null;
    W.failIntact = !!W.qual; W.failQuota = !!W.quota; W.quota = false;
    const key = why + '|' + W.base, manual = W.manual; W.manual = false;
    if (W.lastFail !== key || manual) emit('failed', { manual });
    if (W.lastFail !== key) { W.lastFail = key; log('save_failed', Object.assign({ voyage_id: W.voyage, reason: why, base_generation: W.base }, extra || {})); }
    return W.failErrors ? { ok: false, state: 'FAILED', reason: why, errors: W.failErrors.slice() } : { ok: false, state: 'FAILED', reason: why };   // `errors`: what the validation objected to, owner by owner
  };
  function goStale(why) { W.stale = true; set('STALE', why); const manual = W.manual; W.manual = false; if (W.lastFail !== 'STALE' || manual) emit('stale', { manual }); if (W.lastFail !== 'STALE') { W.lastFail = 'STALE'; log('save_failed', { voyage_id: W.voyage, reason: why, base_generation: W.base, stale_writer: true }); } return { ok: false, state: 'STALE', reason: why }; }
  const usableNow = () => W.attached && W.enabled && !W.stale && !!W.voyage;

  function attach() {
    if (W.attached) return; W.attached = true;
    const b = B(), el = b.saving || { enabled: false, reason: 'NO_BOOT_RECORD' };
    W.enabled = !!el.enabled; W.reason = el.reason;
    if (!W.enabled) { set('DISABLED', el.reason); return; }
    W.headRaw = b.head_raw === undefined ? null : b.head_raw;
    if (b.mode === 'resume' && b.production) {
      W.voyage = b.voyage_id; W.keep = { slot: b.slot, generation: b.generation, checksum: b.save.meta.checksum, earlier: !!b.recovered };   // what was actually loaded: after a fallback, the earlier generation, not the damaged one the head names
      W.base = b.head.generation;
      W.lastCanon = stateCanon(b.save); b.save.transactions.forEach(e => { W.txns[e.id] = true; });
      set('SAVED', null); W.lastSaved = savedOf(b.save, b.generation, b.recovered); W.differs = false;   // the generation actually loaded: after a fallback, the earlier one
    } else if (b.reason === 'NEW_VOYAGE') { W.voyage = b.voyage_id; W.base = 0; W.keep = null; set('UNSAVED', null); }
    else if (b.reason === 'NO_SAVE') { set('UNSAVED', null); }                               // the voyage is created when play starts (begin)
    else { W.enabled = false; W.reason = 'EXISTING_SAVE_UNUSABLE'; set('DISABLED', 'EXISTING_SAVE_UNUSABLE'); }   // a save is there and was refused: it is never replaced without a confirmed New Game
    // [stage 4 · U2 corrections, R2] Four log events are research records only: they are written by the telemetry module
    // about the page or the participant code, they change nothing the serializer reads, and they are never a reason to
    // save. They are passed over here, so that none of them makes an attempt pending, makes the last comparison unknown,
    // re-reads the save keys, retries a publication that failed or publishes anything. (session_checkpoint and
    // participant_set reached this listener before U2 as well; page_hidden and page_visible are new in U2.) Every other
    // event is treated exactly as before, and an attempt that is already pending or waiting is not touched by this.
    const RESEARCH_ONLY = { page_hidden: 1, page_visible: 1, participant_set: 1, session_checkpoint: 1 };
    try { V().onEvent(e => { if (e.type === 'save_published' || e.type === 'save_failed' || RESEARCH_ONLY[e.type] === 1) return; if (V().state.started && usableNow()) { W.pending = true; W.differs = null; kick(350); } }); } catch (_) { /* no engine: nothing to coordinate */ }   // [U1-1] W.differs: what was compared is no longer the current game, so true and false both become unknown until the next comparison
    try { window.addEventListener('storage', e => { if (e.key !== K.HEAD || !usableNow() || W.busy) return; if (e.newValue === W.headRaw || (W.headUncertain && e.newValue === W.headUncertain) || (W.uncertain && e.newValue === W.uncertain.headText)) return; const h = e.newValue == null ? null : headOf(e.newValue); goStale(h && h.voyage_id === W.voyage ? 'ADVANCED_ELSEWHERE' : 'VOYAGE_REPLACED'); }); } catch (_) { /* no storage events: the check before each publication still applies */ }
  }
  /* One write of the head, and what became of it. `before` is the head text that stood until now (null: none).
       VERIFIED     it reads back as written
       NOT_WRITTEN  it reads back as `before`: the earlier head stands, whatever setItem reported
       UNCERTAIN    it cannot be read back now: written or not is unknown until storage reads again
       OTHER        something else is there: another writer's head, or a head this storage did not keep whole */
  function putHead(text, before) {
    const s = Store.area(); if (!s) return { outcome: 'NOT_WRITTEN', threw: true };
    let threw = false; try { s.setItem(K.HEAD, text); } catch (_) { threw = true; }
    const hb = Store.get(K.HEAD);
    if (!hb.ok) return { outcome: 'UNCERTAIN', threw };
    if (hb.value === text) return { outcome: 'VERIFIED', threw };
    if (hb.value === before) return { outcome: 'NOT_WRITTEN', threw };
    return { outcome: 'OTHER', threw, value: hb.value };
  }
  const elsewhere = raw => { const h = raw == null ? null : headOf(raw); return h && h.voyage_id === W.voyage ? 'ADVANCED_ELSEWHERE' : 'VOYAGE_REPLACED'; };
  // Play starts on a page with no voyage: this is New Game from a fresh boot (§6.2, last line). One id, one head.
  function begin() {
    if (W.modeChange) return null;                                                             // [U1-3] no voyage is begun on a page that is about to start again
    if (!W.attached || !W.enabled) return W.voyage;
    if (W.voyage) return W.voyage;
    if (B().reason !== 'NO_SAVE') return null;
    W.voyage = 'nv-' + rnd(8); W.base = 0; W.keep = null;
    const text = JSON.stringify({ voyage_id: W.voyage, current: null, generation: 0, checksum: null, save_version: SAVE_VERSION, saved_at: new Date().toISOString(), writer: W.writer });
    const now = Store.get(K.HEAD);
    if (!now.ok) { W.headPending = true; W.failWhy = 'HEAD_READ_' + now.error; set('FAILED', W.failWhy); return W.voyage; }   // cannot tell what is there: nothing is written now; the first publication reads the head again and decides
    if (now.value !== null) { W.voyage = null; W.enabled = false; set('DISABLED', 'EXISTING_SAVE_APPEARED'); return null; }   // another page made a voyage since this one booted: not ours to replace
    const r = putHead(text, null);
    if (r.outcome === 'VERIFIED') W.headRaw = text;
    else if (r.outcome === 'NOT_WRITTEN') { W.headPending = true; W.failWhy = r.threw ? 'HEAD_WRITE_EXCEPTION' : 'HEAD_READBACK_MISMATCH'; set('FAILED', W.failWhy); }   // there is still no head; play goes on; the first publication writes it
    else if (r.outcome === 'UNCERTAIN') { W.headUncertain = text; W.failWhy = 'HEAD_UNCERTAIN'; set('FAILED', W.failWhy); }   // perhaps written: settled from storage before anything else is written (settle)
    else { W.voyage = null; W.enabled = false; set('DISABLED', 'EXISTING_SAVE_APPEARED'); return null; }
    return W.voyage;
  }

  /* Storage qualification [stage 3, second review: fixes A, B, C]. One reading of storage that every operation which
     relies on "what this page loaded or published is still the save" asks before it acts: a publication (before it
     overwrites the other slot), the answer "nothing changed", and the release of an owed record.
       1 · the head is read, and is to the character the head this page read at boot or last wrote (none, for a page
           that has written none). Otherwise: another voyage or another writer's generation → this page is a stale
           writer; no head, or a head that is not a head → a failure. It never repairs a head.
       2 · the PROTECTED generation (`keep`: slot, generation, checksum) is read from its slot and must be exactly that
           generation: readable, its checksum valid, this voyage, that generation number, THAT checksum (an internally
           valid envelope with the same voyage and number is not it), and loadable by the boot read's own checks.
           Normally it is the generation the head names, and head and `keep` must agree on slot, number and checksum.
           After a fallback at boot, or when an uncertain publication's slot did not hold what was written
           (`keep.earlier`), it is the EARLIER generation in the other slot, and the head names the damaged one.
     Returns { ok: true, env } (env: the protected envelope, or null when there is no generation yet) or
     { ok: false, stale, reason }. It reads; it never writes. Anything that cannot be read is a refusal. */
  function qualify() {
    const hg = Store.get(K.HEAD); if (!hg.ok) return { ok: false, reason: 'HEAD_READ_' + hg.error };
    const before = W.headPending ? null : W.headRaw;
    if (hg.value !== before) {
      if (W.headPending) return { ok: false, stale: true, reason: 'VOYAGE_REPLACED' };         // this page wrote no head: whatever is there is another voyage's
      if (hg.value === null) return { ok: false, reason: 'HEAD_MISSING' };
      if (!headOf(hg.value)) return { ok: false, reason: 'HEAD_UNREADABLE' };
      return { ok: false, stale: true, reason: elsewhere(hg.value) };
    }
    if (!W.keep) return { ok: true, env: null };
    const k = W.keep, h = hg.value === null ? null : headOf(hg.value);
    if (!k.earlier && !(h && h.current === k.slot && h.generation === k.generation && h.checksum === k.checksum)) return { ok: false, reason: 'KEPT_GENERATION_NOT_CURRENT' };
    let sl; try { sl = readSlot(k.slot); } catch (_) { return { ok: false, reason: 'KEPT_SLOT_READ_EXCEPTION' }; }
    if (sl.status !== 'OK') return { ok: false, reason: 'KEPT_GENERATION_DAMAGED', detail: sl.status };
    if (sl.voyage_id !== W.voyage || sl.generation !== k.generation || sl.env.meta.checksum !== k.checksum) return { ok: false, reason: 'KEPT_GENERATION_SUBSTITUTED' };
    if (usable(sl.env)) return { ok: false, reason: 'KEPT_GENERATION_INVALID' };
    return { ok: true, env: sl.env };
  }
  /* Publication of generation n + 1 (§7.2). Synchronous from the state to the head.
     Returns { ok, state, reason }. Never throws, never rolls anything back in the game. */
  // [U1-2] a manual request that was waiting when the page stopped saving is not left waiting for ever: it is dropped, and said so
  const dropManual = () => { if (W.manual) { W.manual = false; emit('disabled', { manual: true }); } };
  function publish(kind) {
    if (!W.attached) return { ok: false, state: 'DISABLED', reason: 'NOT_ATTACHED' };
    if (!W.enabled) { dropManual(); return { ok: false, state: 'DISABLED', reason: W.reason }; }
    if (W.stale) return { ok: false, state: 'STALE', reason: W.why };
    if (!W.voyage) return { ok: false, state: W.state, reason: W.why || 'NO_VOYAGE' };
    if (W.busy) return { ok: false, state: W.state, reason: 'PUBLISHING' };
    if (V().settings.testMode) { dropManual(); return { ok: false, state: 'DISABLED', reason: 'TEST_MODE' }; }   // switched on after boot: this page writes nothing while it is on
    // a New Game of this page whose outcome is unknown: nothing is published until newGame() has settled it [fix D]
    if (W.ng) return fail('NEW_GAME_UNCERTAIN');
    // 0 · a head write whose outcome is still unknown is settled from storage first, whatever the game state is now:
    //     the unchanged-state shortcut below must not answer "saved" over an unsettled publication
    if (W.uncertain || W.headUncertain) { W.busy = true; let sr; try { sr = settle(); } catch (x) { sr = fail('ERROR', { detail: String(x && x.message || x) }); } finally { W.busy = false; } if (sr) return sr; }
    // 1 · a coherent checkpoint state, from the game's own serializer
    const r = V().saveState();
    if (!r.ok) { if (r.reason === 'NOT_AT_CHECKPOINT') { W.pending = true; if (W.failWhy) set('FAILED', W.failWhy); else set('DEFERRED', r.why || r.reason); return { ok: false, state: 'DEFERRED', reason: r.why || r.reason }; } return fail('SERIALIZER_' + r.reason); }   // a publication that failed stays the status until one succeeds: waiting for a checkpoint does not hide it
    const canon = stateCanon(r.state);
    W.differs = canon !== W.lastCanon || W.unpublished;                                        // the one comparison of the game with what is published [U1 §8C]
    W.busy = true; W.qual = false; W.quota = false; const was = W.state; set('PUBLISHING', null);
    try {
      // 3 · storage qualification (qualify above): the head is still this page's, and the generation this page protects
      //     is still, exactly, the one it loaded or published. Before ANY write, and before answering "nothing changed".
      const q = qualify();
      if (!q.ok) return q.stale ? goStale(q.reason) : fail(q.reason, q.detail ? { detail: q.detail } : null);
      const before = W.headPending ? null : W.headRaw;
      W.qual = !!q.env;                                                                        // from here until a head write of unknown outcome, the protected generation is known whole
      // the game is exactly what is published, and what is published has just been found whole: no new generation.
      // Not when the head names a generation that is not in its slot (W.unpublished): then the game is published anew.
      if (canon === W.lastCanon && !W.unpublished) { W.pending = false; W.failWhy = null; W.failErrors = null; W.lastFail = null; set((was === 'DEFERRED' || was === 'UNSAVED' || was === 'FAILED') ? (W.lastSaved ? 'SAVED' : 'UNSAVED') : was, null);
        const manual = kind === 'manual' || W.manual; W.manual = false; if (manual) emit('unchanged', { manual: true });   // a manual request is answered; nothing is written to answer it
        return { ok: true, state: W.state, reason: null, unchanged: true }; }
      // 2 · the complete envelope
      const gen = W.base + 1, st = r.state, sc = (V().content.scenes[st.cursor.scene] || {}), dm = /(\d+)/.exec(String(sc.day || ''));
      st.cursor = Object.assign({}, st.cursor, { day: dm ? Number(dm[1]) : null, ship_time: V().shipTime(), route: st.persistent.route_id || null });
      const env = toEnvelope(st, { voyage_id: W.voyage, generation: gen, saved_at: new Date().toISOString(), saved_by: kind === 'manual' ? 'manual' : 'auto', play_session: V().log.session, lang_at_save: V().settings.lang },
        { build: V().content.meta.build, campaign_schema: (window.VoyageCampaign || {}).VERSION });
      const ep = envelopeProblem(env) || (checkWorld(env.world) ? 'WORLD' : null); if (ep) return fail('ENVELOPE_' + ep);
      // the complete restore validation, read-only, on the candidate as the boot read would hand it over: the engine's
      // part (cursor, checkpoint id, scenes, guidance, authority, clock, the world of this page) and each owner's
      // (days with ledger and outbox, cards, the Campaign State). A valid checksum says the bytes are whole, not
      // that the game could be brought back from them. Nothing is written if anything objects.
      if (typeof V().publishProblems !== 'function') return fail('VALIDATION', { errors: ['no validator'] });
      const vp = V().publishProblems(toRecord(env)); if (vp.length) return fail('VALIDATION', { errors: vp.slice(0, 6) });
      // 4 · into the slot that is NOT the generation being protected (qualified above: it is still there, whole)
      const slot = W.keep ? other(W.keep.slot) : 'A', text = JSON.stringify(env);
      const ws = Store.set(K[slot], text); if (!ws.ok) { W.quota = ws.detail === 'QuotaExceededError'; return fail('SLOT_' + ws.error, { slot }); }   // `quota`: only when the browser itself gave that as the reason
      // 5–6 · read it back and judge it exactly as the boot read would
      let back; try { back = readSlot(slot); } catch (_) { return fail('SLOT_READ_EXCEPTION', { slot }); }
      if (back.status !== 'OK' || back.raw !== text || back.voyage_id !== W.voyage || back.generation !== gen || usable(back.env)) return fail('SLOT_VERIFY_FAILED', { slot });
      // 7 · THE COMMIT: the head names it
      const head = { voyage_id: W.voyage, current: slot, generation: gen, checksum: env.meta.checksum, save_version: SAVE_VERSION, saved_at: env.meta.saved_at, writer: W.writer }, ht = JSON.stringify(head);
      const ph = putHead(ht, before);
      if (ph.outcome === 'VERIFIED') return committed(slot, gen, canon, env, kind, ht);
      if (ph.outcome === 'NOT_WRITTEN') return fail(ph.threw ? 'HEAD_WRITE_EXCEPTION' : 'HEAD_READBACK_MISMATCH');   // the head before it stands: generation n is still the save
      W.qual = false;                                                                          // the head is no longer known to be the one qualified above
      if (ph.outcome === 'UNCERTAIN') { W.uncertain = { slot, gen, checksum: env.meta.checksum, canon, env, text, headText: ht, kind }; return fail('PUBLICATION_UNCERTAIN'); }   // written or not: unknown until storage can be read again
      const h2 = headOf(ph.value);
      if (h2 && (h2.voyage_id !== W.voyage || h2.writer !== W.writer)) return goStale(elsewhere(ph.value));
      return fail(ph.threw ? 'HEAD_WRITE_EXCEPTION' : 'HEAD_READBACK_MISMATCH');
    } catch (x) { return fail('ERROR', { detail: String(x && x.message || x) }); }
    finally { W.busy = false; W.qual = false; W.quota = false; if (W.state === 'PUBLISHING') set(was, null); }
  }
  function committed(slot, gen, canon, env, kind, headText) {
    const fresh = env.transactions.map(e => e.id).filter(id => !W.txns[id]);
    W.base = gen; W.keep = { slot, generation: gen, checksum: env.meta.checksum, earlier: false }; W.headRaw = headText; W.headPending = false; W.headUncertain = null; W.uncertain = false; W.unpublished = false; W.lastCanon = canon; W.pending = false; W.lastFail = null; W.failWhy = null; W.failErrors = null;
    env.transactions.forEach(e => { W.txns[e.id] = true; });
    W.lastSaved = savedOf(env, gen, false); W.differs = false; set('SAVED', null);            // this exact adopted envelope, also after a reconciled publication
    { const manual = kind === 'manual' || W.manual; W.manual = false; emit('published', { manual }); }
    try { window.sessionStorage.removeItem(SS.REFUSAL); } catch (_) { /* ignore */ }
    log('save_published', { voyage_id: W.voyage, generation: gen, slot, saved_by: kind === 'manual' ? 'manual' : 'auto', cursor: { kind: env.cursor.kind, scene: env.cursor.scene, checkpoint: env.cursor.checkpoint || null }, txns: fresh, outbox: env.outbox.map(e => e.txn), active_play_ms: env.meta.active_play_ms });
    // records this generation says are owed may now leave the page (§5.5): the state that owes them is published
    try { if (env.outbox.length && window.VoyageDays && window.VoyageDays.flushDurable) window.VoyageDays.flushDurable(); } catch (_) { /* a record that could not be written stays owed */ }
    return { ok: true, state: 'SAVED', reason: null, generation: gen, slot };
  }
  /* A head write whose outcome is unknown, settled from storage. Returns null when nothing is uncertain any more (the
     caller carries on), else the failure. It never writes.
     · the generation-zero head of begin(): ours if the head is exactly that text; not written if there is no head;
       anything else is another voyage's.
     · a publication (PUBLICATION_UNCERTAIN): generation n + 1 is the save only if the head is exactly the head that
       was being written (voyage, generation, slot, checksum, writer) AND the slot it names still holds exactly the
       envelope that was written (bytes, voyage, generation, checksum, and loadable by the boot read's own checks).
       If the head is ours but the slot is not that envelope, the generation is not adopted and no record it owes is
       authorized: the head stands as written, the generation this page loaded or last published stays untouched in the
       other slot, and the next publication goes into the slot that no longer matches. */
  function settle() {
    if (W.headUncertain) {
      const hg = Store.get(K.HEAD); if (!hg.ok) return fail('HEAD_UNCERTAIN');
      if (hg.value === W.headUncertain) { W.headRaw = hg.value; W.headUncertain = null; W.headPending = false; }
      else if (hg.value === null) { W.headUncertain = null; W.headPending = true; }
      else { W.headUncertain = null; return goStale('VOYAGE_REPLACED'); }
    }
    if (W.uncertain) {
      const u = W.uncertain, hg = Store.get(K.HEAD); if (!hg.ok) return fail('PUBLICATION_UNCERTAIN');
      const before = W.headPending ? null : W.headRaw;
      if (hg.value === u.headText) {
        let s; try { s = readSlot(u.slot); } catch (_) { return fail('PUBLICATION_UNCERTAIN'); }
        if (s.status === 'OK' && s.raw === u.text && s.voyage_id === W.voyage && s.generation === u.gen && s.env.meta.checksum === u.checksum && !usable(s.env)) committed(u.slot, u.gen, u.canon, u.env, u.kind, u.headText);
        else { W.uncertain = false; W.base = u.gen; W.headRaw = u.headText; W.headPending = false; W.unpublished = true; if (W.keep) W.keep.earlier = true; fail('UNCERTAIN_SLOT_MISMATCH', { slot: u.slot, generation: u.gen }); }   // the head names a generation that is not in its slot: what this page protects is the EARLIER one, and the game is not published as it stands
      }
      else if (hg.value === before) W.uncertain = false;                                       // it had not been written: the earlier head stands
      else if (hg.value !== null && !headOf(hg.value)) return fail('HEAD_UNREADABLE');
      else if (hg.value === null) return fail('HEAD_MISSING');
      else { W.uncertain = false; return goStale(elsewhere(hg.value)); }
    }
    return null;
  }
  function kick(ms) { if (W.timer) return; W.timer = setTimeout(() => { W.timer = null; if (!W.pending || !usableNow()) return; const r = publish('auto'); if (!r.ok && r.state === 'DEFERRED') kick(500); else if (!r.ok) W.pending = false; }, ms); }
  // The checkpoint action reports a marker (engine.js). Publishes now, inside that action: the list waits for nothing.
  function atMarker() { if (!usableNow() || !V().state.started) return; W.pending = true; publish('auto'); }
  // An explicit request (the stage 4 Save control will call this). Saves now at a checkpoint; otherwise says why not
  // and the request is honoured at the next checkpoint.
  // A record the published save still owes is tried again here too (its eligibility is established afresh, below).
  // [stage 4 · U1 §8B] A manual request also says which of six things became of it (`outcome`): PUBLISHED (a new
  // generation, verified) · UNCHANGED (nothing to write: the game is the published save, found whole) · DEFERRED
  // (accepted; honoured at the next checkpoint, and remembered as manual until then) · FAILED · STALE · DISABLED.
  function request(kind) {
    const manual = kind === 'manual', r = publish(manual ? 'manual' : 'auto');
    if (!r.ok && r.state === 'DEFERRED') { kick(500); if (manual) { W.manual = true; emit('deferred', { manual: true }); } }
    try { if (usableNow() && window.VoyageDays && window.VoyageDays.outbox().length) window.VoyageDays.flushDurable(); } catch (_) { /* stays owed */ }
    if (manual) r.outcome = r.ok ? (r.unchanged ? 'UNCHANGED' : 'PUBLISHED') : (r.state === 'DEFERRED' ? 'DEFERRED' : r.state === 'STALE' ? 'STALE' : r.state === 'DISABLED' ? 'DISABLED' : 'FAILED');
    return r;
  }

  /* A record owed by the state may be written to its own store only when that state is published (§5.5, K9).
       gating()        does this page publish at all? (if not, the research record is written as it always was)
       durable(entry)  { ok, reason, awaiting }: may THIS obligation leave the page NOW?
     Established afresh at every call, from storage, never from what this page remembers [stage 3 review, fix 3]:
       · nothing about this page's own head writes is unsettled (settle);
       · no New Game of this page is unsettled;
       · storage qualifies (qualify above): the head is still exactly the head this page read or wrote, and the
         generation this page loaded or last published is in its slot as exactly that generation, checksum included;
       · that generation's outbox holds THIS obligation: same kind, same transaction, the same record to the character.
         A new obligation under a transaction id an older save also names is not that obligation.
     Anything that cannot be read is a refusal, not a permission. `awaiting`: only publication is missing. */
  const gating = () => W.attached && W.enabled && !!W.voyage;
  function durable(e) {
    const no = (reason, awaiting) => ({ ok: false, reason, awaiting: !!awaiting });
    try {
      if (!gating()) return no('NOT_GATING');
      if (W.stale) return no('STALE_WRITER');
      if (!isObj(e) || !isObj(e.record) || typeof e.txn !== 'string') return no('NOT_AN_OBLIGATION');
      if (e.record.voyage_id !== W.voyage) return no('VOYAGE_MISMATCH');
      if (W.ng) return no('NEW_GAME_UNCERTAIN');                                                // an unsettled New Game of this page: nothing leaves it [fix D]
      const s = settle(); if (s) return no(s.state === 'STALE' ? 'STALE_WRITER' : s.reason);
      if (!W.keep || W.headPending) return no('NOT_PUBLISHED', true);
      const q = qualify(); if (!q.ok) { if (q.stale) { goStale(q.reason); return no('STALE_WRITER'); } return no(q.reason); }
      const sl = { env: q.env };                                                               // the exact generation this page loaded or published [fix B]
      const same = (sl.env.outbox || []).filter(o => isObj(o) && o.txn === e.txn);
      if (!same.length) return no('NOT_PUBLISHED', true);
      if (!same.some(o => o.kind === e.kind && canonical(o.record) === canonical(e.record))) return no('OBLIGATION_MISMATCH');
      return { ok: true, reason: null, awaiting: false, generation: W.keep.generation };
    } catch (x) { return no('ERROR'); }
  }

  // Continue, internally: the stage 2 restore driver on the record the boot read froze. A refusal leaves the save as
  // it is, notes why for the tab, and reloads once into a fresh page (§6.1 step 6). Nothing loads it again by itself.
  async function resume() {
    const b = B();
    if (!W.attached || !b.production || b.mode !== 'resume') return { ok: false, reason: 'NOT_RESUMING' };
    if (W.resumeUsed) return { ok: false, reason: 'ALREADY_USED' };
    { const op = operation(); if (op) return { ok: false, reason: op }; }                      // [U1-3] not while another start-screen operation of this page is unsettled; nothing is refused-and-reloaded for it
    W.resumeUsed = true;
    const r = await V().resumeFromBoot();
    if (r.ok) return { ok: true, reason: null, voyage_id: W.voyage, generation: b.generation, scene: r.scene, recovered: !!b.recovered };
    const errs = (r.errors || []).join(' | '), cls = /INCOMPATIBLE|unknown (scene|checkpoint|task|crew|card|evidence)|names unknown|not supported/i.test(errs) ? 'INCOMPATIBLE' : 'INVALID';
    W.enabled = false; set('DISABLED', 'RESUME_REFUSED');
    try { window.sessionStorage.setItem(SS.REFUSAL, JSON.stringify({ class: cls, reason: r.reason, errors: (r.errors || []).slice(0, 8), voyage_id: b.voyage_id, generation: b.generation, at: new Date().toISOString() })); window.sessionStorage.setItem(SS.FRESH_ONCE, '1'); } catch (_) { /* no tab storage: the reload offers the save again; nothing loops, a resume is always asked for */ }
    setTimeout(() => { try { location.reload(); } catch (_) { /* stays halted */ } }, 0);
    return { ok: false, reason: r.reason, errors: r.errors || [], class: cls, reloading: true };
  }
  /* New Game, internally (§7.1). ONLY with { confirm: true }: the confirmation itself is stage 4's interface.
     Replaces the head by a new voyage with no generation; from then on nothing in either slot can be loaded (§7.3).
     A save this build refused as incompatible or invalid is first set aside in northlight.save.kept; if that cannot be
     written, nothing is replaced. The page then reloads: it was built around the old voyage's world.

     The confirmation was given for what THIS page showed [stage 3 review, fix 2]. So the head that is replaced must
     still be, to the character, the head this page read at boot or last wrote (`headRaw`; none, for a page that has
     written none). A stale writer is refused; so is a head that another page advanced or replaced, with or without a
     storage event; so is a head that cannot be read (a read error is never permission). The head is read once more
     after a kept copy has been written, immediately before the replacement. (There is no compare-and-swap in
     localStorage: another page can still write between that last read and the write.)
     A replacement whose confirmation could not be read is NEW_GAME_UNCERTAIN, not a failure: the next call reads
     storage first and either confirms that same replacement (same voyage id, nothing written again), writes that same
     head if it is certain it was not written, or refuses because another writer's head is there [fix 4]. */
  function newGame(opts) {
    if (!opts || opts.confirm !== true) return { ok: false, reason: 'NOT_CONFIRMED' };
    const b = B(), el = b.saving || {};
    if (!W.attached || !(el.enabled || b.reason === 'STORAGE_UNAVAILABLE')) return { ok: false, reason: el.reason || 'NOT_ATTACHED' };
    if (b.reason === 'STORAGE_UNAVAILABLE') return { ok: false, reason: 'STORAGE_UNAVAILABLE' };
    if (W.newGameUsed) return { ok: false, reason: 'ALREADY_USED' };
    if (W.modeChange) return { ok: false, reason: 'MODE_CHANGE_PENDING' };                     // [U1-3] the page is about to start again in another mode
    const done = (id, kept) => {
      W.newGameUsed = true; W.ng = null; W.stale = true; set('STALE', 'NEW_GAME_PENDING_RELOAD');
      try { window.sessionStorage.removeItem(SS.REFUSAL); window.sessionStorage.removeItem(SS.FRESH_ONCE); } catch (_) { /* ignore */ }
      if (opts.reload !== false) setTimeout(() => { try { location.reload(); } catch (_) { /* ignore */ } }, 0);
      return { ok: true, reason: null, voyage_id: id, kept, reloading: opts.reload !== false };
    };
    const changed = raw => { const why = W.voyage ? elsewhere(raw) : (raw !== null && headOf(raw) ? 'VOYAGE_REPLACED' : 'HEAD_CHANGED'); if (usableNow()) goStale(why); return { ok: false, reason: why }; };
    if (W.stale) return { ok: false, reason: 'STALE_WRITER', detail: W.why };
    let authorized, text, id, kept = false;
    if (W.ng) {                                                                                // an earlier replacement of this page, outcome unknown
      const hg = Store.get(K.HEAD); if (!hg.ok) return { ok: false, reason: 'NEW_GAME_UNCERTAIN', detail: 'HEAD_READ_' + hg.error };
      if (hg.value === W.ng.text) return done(W.ng.id, W.ng.kept);                             // it had been written: that voyage, no second replacement
      if (hg.value !== W.ng.before) { W.ng = null; return changed(hg.value); }
      authorized = W.ng.before; text = W.ng.text; id = W.ng.id; kept = W.ng.kept;              // certainly not written: the same head, once
    } else {
      if (W.uncertain || W.headUncertain) { const sr = settle(); if (sr) return { ok: false, reason: sr.state === 'STALE' ? 'STALE_WRITER' : sr.reason }; }   // this page's own unsettled head write comes first
      const hg = Store.get(K.HEAD); if (!hg.ok) return { ok: false, reason: 'HEAD_READ_' + hg.error };
      authorized = W.headPending ? null : W.headRaw;
      if (hg.value !== authorized) return changed(hg.value);
      const cls = b.class || (b.refusal && b.refusal.voyage_id === b.voyage_id ? b.refusal.class : null);
      if (cls === 'INCOMPATIBLE' || cls === 'INVALID') {
        const h = hg.value === null ? null : headOf(hg.value), slot = h && h.current ? h.current : null;
        let raw = null; if (slot) { const g = Store.get(K[slot]); if (!g.ok) return { ok: false, reason: 'KEPT_READ_FAILED' }; raw = g.value; }
        const rec = JSON.stringify({ kept_at: new Date().toISOString(), class: cls, reason: (b.refusal && b.refusal.reason) || b.reason, voyage_id: b.voyage_id, head: hg.value, slot, save: raw });
        const w = Store.set(K.KEPT, rec); if (!w.ok) return { ok: false, reason: 'KEPT_WRITE_FAILED', detail: w.error };   // the old save is not given up for a copy that was not made
        kept = true;
        const again = Store.get(K.HEAD); if (!again.ok) return { ok: false, reason: 'HEAD_READ_' + again.error, kept };
        if (again.value !== authorized) return Object.assign(changed(again.value), { kept });   // the head changed while the copy was made: not the head that was confirmed
      }
      id = 'nv-' + rnd(8); text = JSON.stringify({ voyage_id: id, current: null, generation: 0, checksum: null, save_version: SAVE_VERSION, saved_at: new Date().toISOString(), writer: W.writer });
    }
    const r = putHead(text, authorized);
    if (r.outcome === 'VERIFIED') return done(id, kept);
    if (r.outcome === 'NOT_WRITTEN') { W.ng = null; return { ok: false, reason: 'HEAD_WRITE_FAILED', detail: r.threw ? 'WRITE_EXCEPTION' : 'READBACK_MISMATCH', kept }; }
    if (r.outcome === 'UNCERTAIN') { W.ng = { text, id, kept, before: authorized }; return { ok: false, reason: 'NEW_GAME_UNCERTAIN', kept }; }
    W.ng = null; return Object.assign(changed(r.value), { kept });
  }
  /* What is saved, and separately what is still owed outside the save [stage 3 review, fix 6]:
       state / reason   the SaveGame publication (a published save stays published whatever becomes of a run record)
       head             VERIFIED | NOT_WRITTEN | UNCERTAIN: this page's own head writes
       outbox           VoyageDays.outboxStatus(): { state: NONE | PENDING | FAILED | WRITTEN, reason, owed: [{ txn, kind, state, reason }], last } */
  /* [stage 4 · U1 §8] Added for the interface, read-only: `saved` also carries day, ship_time, saved_at and recovered
     (see savedOf); `changed` (true / false / null: see `differs`); `manual_waiting`; `failure` while FAILED:
     { reason, earlier_intact, quota }. `pending` remains what it was: an attempt that waits. */
  const status = () => { let ob = null; try { ob = window.VoyageDays && window.VoyageDays.outboxStatus ? window.VoyageDays.outboxStatus() : null; } catch (_) { ob = null; }
    return { state: W.state, reason: W.why, errors: W.state === 'FAILED' && W.failErrors ? W.failErrors.slice() : null, enabled: W.enabled, voyage_id: W.voyage, generation: W.base, saved: W.lastSaved ? Object.assign({}, W.lastSaved) : null, pending: W.pending, stale: W.stale, writer: W.writer,
      changed: W.differs, manual_waiting: W.manual, failure: W.state === 'FAILED' ? { reason: W.why, earlier_intact: !!W.failIntact, quota: !!W.failQuota } : null,
      head: (W.uncertain || W.headUncertain || W.ng) ? 'UNCERTAIN' : (W.headPending ? 'NOT_WRITTEN' : 'VERIFIED'), outbox: ob }; };

  /* One start-screen operation at a time [stage 4 · U1-3]. What this page has under way before play, from the state it
     already keeps (no second controller, no key): a mode change that is about to reload the page · a confirmed New Game
     whose outcome is unknown (W.ng) · a verified New Game that is about to reload · a restore that has begun. While
     one of them holds, the others are refused here, whatever the interface shows; the engine's Start asks too. */
  const operation = () => W.modeChange ? 'MODE_CHANGE_PENDING' : W.ng ? 'NEW_GAME_UNCERTAIN' : W.newGameUsed ? 'NEW_GAME_RELOADING' : (W.resumeUsed && !(V() && V().state.started)) ? 'RESUMING' : null;

  /* The formal timed playtest, switched by the facilitator [stage 4 · U1-G]. The mode itself is decided at boot
     (eligibility above: the address, or the tab's own flag) and by nothing else; this only sets or clears that flag and
     starts the page again, because a page keeps the eligibility it booted with. Before play starts only, and not while
     another start-screen operation is unsettled (operation()). Turning it off also takes ?playtest=1 out of the
     address (other parameters and the #language stay), or the reload would turn it on again at once.
     Turning it OFF is reported as done only when the flag has been READ BACK as absent: if it is still there
     (TAB_FLAG_NOT_CLEARED) or cannot be read (TAB_FLAG_UNKNOWN) the page is not reloaded and nothing is claimed.
     Turning it ON with no usable tab storage puts ?playtest=1 into the address, which eligibility() reads.
     Reads and writes the tab's flag, never a save key. */
  const playtest = () => ({ on: (B().saving || {}).reason === 'FORMAL_PLAYTEST', started: !!(V() && V().state.started) });
  function setPlaytest(on) {
    if (on !== true && on !== false) return { ok: false, reason: 'NOT_A_CHOICE' };
    try { if (V() && V().state.started) return { ok: false, reason: 'PLAY_STARTED' }; } catch (_) { /* no engine: nothing is being played */ }
    { const op = operation(); if (op) return { ok: false, reason: op }; }
    let u; try { u = new URL(location.href); } catch (_) { return { ok: false, reason: 'NO_ADDRESS' }; }
    if (on) {
      let flag = false; try { const ss = window.sessionStorage; ss.setItem(SS.PLAYTEST, '1'); flag = ss.getItem(SS.PLAYTEST) === '1'; } catch (_) { flag = false; }
      if (!flag) u.searchParams.set('playtest', '1');
    } else {
      let left; try { window.sessionStorage.removeItem(SS.PLAYTEST); } catch (_) { /* judged by the read below */ }
      try { left = window.sessionStorage.getItem(SS.PLAYTEST) === null ? 'CLEAR' : 'SET'; } catch (_) { left = 'UNKNOWN'; }
      if (left !== 'CLEAR') return { ok: false, reason: left === 'SET' ? 'TAB_FLAG_NOT_CLEARED' : 'TAB_FLAG_UNKNOWN' };
      u.searchParams.delete('playtest');
    }
    W.modeChange = true;
    setTimeout(() => { try { if (u.href === location.href) location.reload(); else location.replace(u.href); } catch (_) { /* stays as it is */ } }, 0);
    return { ok: true, on, reloading: true };
  }

  const api = { KEYS: Object.freeze(Object.assign({}, K)), SAVE_VERSION, canonical, sha256, checksum, checkWorld, envelopeProblem, bootRead,
    attach: function () { if (!arguments.length) attach(); }, begin: function () { return arguments.length ? null : begin(); }, atMarker: function () { if (!arguments.length) atMarker(); },
    request, status, resume: function () { return arguments.length ? Promise.resolve({ ok: false, reason: 'NO_ARGUMENTS_ACCEPTED' }) : resume(); }, newGame,
    voyageId: () => W.voyage, gating, durable, playtest, setPlaytest, operation };
  try { Object.defineProperty(window, 'VoyageSave', { value: Object.freeze(api), writable: false, configurable: false, enumerable: true }); } catch (_) { window.VoyageSave = Object.freeze(api); }
})();
