"""Runs one suite file. Started by run.py; not meant to be called by hand.

NORTHLIGHT_FAST=1        the browser reports "prefers reduced motion", so the game shortens its own animations and waits
NORTHLIGHT_AUTOREVEAL=1  a newly shown "Evidence acquired" card is closed after 0.15 s instead of waiting for it to file itself
Neither changes a rule or a result of the game; suites that check motion or the reveal itself are run without them.
"""
import os, pathlib, sys
from playwright.sync_api import Browser, Page

if os.environ.get('NORTHLIGHT_FAST') == '1':
    for name in ('new_context', 'new_page'):
        def patch(orig):
            def call(self, *a, **k): k.setdefault('reduced_motion', 'reduce'); return orig(self, *a, **k)
            return call
        setattr(Browser, name, patch(getattr(Browser, name)))
if os.environ.get('NORTHLIGHT_AUTOREVEAL') == '1':
    AUTO = """setInterval(() => { const d = document.getElementById('evidence-reveal'); if (!d || !d.open) { if (d) d.__t = 0; return; }
      if (!d.__t) { d.__t = Date.now(); return; } if (Date.now() - d.__t > 150) { d.__t = 0; d.dispatchEvent(new MouseEvent('click', { bubbles: true })); } }, 50);"""
    goto = Page.goto
    def fast_goto(self, *a, **k):
        if not getattr(self, '_nl_auto', False): self.add_init_script(AUTO); self._nl_auto = True
        return goto(self, *a, **k)
    Page.goto = fast_goto

f = pathlib.Path(sys.argv[1]).resolve(); sys.argv = [str(f)]
exec(compile(f.read_text(), str(f), 'exec'), {'__file__': str(f), '__name__': '__main__'})
