/* content/pack.js */
/* content/pack.js */
/*
 * Voyage Game — content packer (load this before any content file).
 *
 * Lets the prologue, Day 22 and Day 23 content files run in one engine without changing how
 * they are written: each file still does `window.VOYAGE_CONTENT = { ... }` and
 * `window.VOYAGE_I18N.zh = { ... }`. This file catches every one of those writes and merges
 * them in load order. content/meta.js (loaded last) sets the combined start card and chapters.
 *
 *   merged keys      characters, scenes, dialogues, notes, inspects, prompts, audioFiles, days, galley (v0.9.1), photos
 *   legacy key       `day23` (Day 23 content) becomes days.d23 (and stays readable as day23)
 *   Chinese          scenes, dialogues, notes, inspects, art, ui, prompts, chapters, days (+ day23), galley
 *
 * Two files using the same scene, dialogue or note ID is a mistake; it is reported in the console.
 */
(function () {
  'use strict';
  const parts = [], zhParts = [];
  let merged = null, mergedZh = null, meta = null, metaZh = null;

  const KEYS = ['characters', 'scenes', 'dialogues', 'notes', 'inspects', 'prompts', 'audioFiles', 'days', 'galley', 'photos'];   // photos: photography opportunities (Schema 5), owned by their route's file
  const ZH_KEYS = ['scenes', 'dialogues', 'notes', 'inspects', 'art', 'ui', 'prompts', 'chapters', 'days', 'galley'];

  function union(list, key, check) {
    const out = {};
    list.forEach((p, i) => {
      const v = p && p[key];
      if (!v) return;
      Object.keys(v).forEach(k => {
        if (check && k in out && out[k] !== v[k]) console.warn(`[pack] ${key}.${k} is defined in more than one content file (part ${i + 1} wins)`);
        out[k] = v[k];
      });
    });
    return out;
  }

  function build() {
    const out = {};
    KEYS.forEach(k => { out[k] = union(parts, k, k !== 'characters' && k !== 'audioFiles'); });
    parts.forEach(p => { if (p.day23) out.days.d23 = p.day23; });
    if (out.days.d23) out.day23 = out.days.d23;
    const metas = parts.map(p => p.meta || {}).concat(meta ? [meta] : []);
    out.meta = Object.assign({}, ...metas);
    out.meta.ui = Object.assign({}, ...metas.map(m => m.ui || {}));
    out.meta.config = Object.assign({}, ...metas.map(m => m.config || {}));
    return out;
  }

  function buildZh() {
    const list = zhParts.concat(metaZh ? [metaZh] : []);
    const out = { label: (list.find(p => p.label) || {}).label || '简体中文' };
    ZH_KEYS.forEach(k => { out[k] = union(list, k, false); });
    list.forEach(p => { if (p.day23) out.days.d23 = p.day23; });
    if (out.days.d23) out.day23 = out.days.d23;
    return out;
  }

  Object.defineProperty(window, 'VOYAGE_CONTENT', {
    configurable: true,
    get() { if (!merged) merged = build(); return merged; },
    set(v) { if (v && v !== merged) { parts.push(v); merged = null; } }
  });

  const i18n = {};
  Object.defineProperty(i18n, 'zh', {
    configurable: true, enumerable: true,
    get() { if (!zhParts.length && !metaZh) return undefined; if (!mergedZh) mergedZh = buildZh(); return mergedZh; },
    set(v) { if (v && v !== mergedZh) { zhParts.push(v); mergedZh = null; } }
  });
  Object.defineProperty(window, 'VOYAGE_I18N', {
    configurable: true,
    get() { return i18n; },
    set(v) { if (v && v !== i18n && v.zh) i18n.zh = v.zh; }
  });

  window.VoyagePack = {
    // content/meta.js: the combined build's meta (English) and its Chinese UI overrides.
    meta(m, mz) { meta = m || null; metaZh = mz || null; merged = null; mergedZh = null; },
    parts: () => parts.slice()
  };
})();
