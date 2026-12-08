// Prints { src id: { en, zh, who } } for every catalogue line of the corrected Outer route files (dialogues; en and zh are
// positional). Run from the repository root: node tools/route-inner/outer_src.js
const fs = require('fs'), w = { VOYAGE_I18N: {} };
new Function('window', fs.readFileSync('content/route-outer.js', 'utf8'))(w); const en = w.VOYAGE_CONTENT;
new Function('window', fs.readFileSync('content/route-outer.zh.js', 'utf8'))(w); const zh = w.VOYAGE_I18N.zh;
const out = {};
const walk = (E, Z) => { (E || []).forEach((l, i) => { const z = (Z || [])[i] || {};
  if (l.src) out[l.src] = out[l.src] || { en: l.text, zh: z.text, who: l.who || null };
  if (l.choice) l.choice.forEach(c => { const zc = (z.choice || {})[c.id] || {}; if (c.src) out[c.src] = out[c.src] || { en: c.text, zh: zc.text, who: null }; walk(c.then, zc.then); }); }); };
Object.keys(en.dialogues).forEach(k => walk(en.dialogues[k], zh.dialogues[k]));
process.stdout.write(JSON.stringify(out));
