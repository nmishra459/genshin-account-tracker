#!/usr/bin/env python3
"""Bundle the site for the hosted dashboard, where only gi.js and index.html are loaded.

Writes dist/gi.js (account-model.js + gi.js + scripts/dashboard/boot.js with analytics.js inlined)
and dist/index.html (site/index.html without its script tag). The blob ids in boot.js point at the
uploaded inventory, metadata and baseline data; update them if those files are re-uploaded.
"""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(R, p)).read()
marker = "    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'analytics.js'; s.onload = res; s.onerror = rej; document.body.append(s); });"
analytics = rd('site/analytics.js').replace("builds=data('builds'), roster=data('roster')", "builds=(window.GIAccount.model?window.GIAccount.model.builds:data('builds')), roster=data('roster')")
analytics = analytics.replace("url(../data/'+(type==='w'?'weapons':'relics')+'.webp)", "url('+(type==='w'?'/_blob/2caba4da3e047f249d3d1a776bdb047f':'/_blob/d547e3e46f0cacee2d4eb33191a5ff33')+')")
boot = rd('scripts/dashboard/boot.js')
assert marker in boot
bundle = rd('site/account-model.js') + "\n;\n" + rd('site/gi.js') + "\n;\n" + boot.replace(marker, "    // ---- account pages ----\n" + analytics)
os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
open(os.path.join(R, 'dist/gi.js'), 'w').write(bundle)
open(os.path.join(R, 'dist/index.html'), 'w').write(rd('site/index.html').replace('<script src="gi.js"></script>', '').rstrip() + '\n\n<script src="gi.js"></script>\n')
print('wrote dist/gi.js and dist/index.html')
