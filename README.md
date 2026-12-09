# Genshin account tracker

A dashboard for my Genshin Impact account: roster status, team lineups, and per-character builds.

- `site/` – the dashboard page (HTML, CSS, JS, d3)
- `data/` – roster, lineups and builds as JSON, plus icon sprite sheets
- `scripts/` – scripts that turn a GOOD-format export (e.g. from Irminsul) into `data/builds.json`

Builds are generated from a GOOD export; the raw export is not tracked.

Hosted dashboard: run `python3 scripts/bundle_dashboard.py` to produce dist/gi.js and dist/index.html, the two files the dashboard loads.
