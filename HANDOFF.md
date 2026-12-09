# Genshin Account Tracker — Engineering Handoff

## Workflow
- Develop on feature branches, never commit directly to main. Current branch: feature/account-profiler.
- Review diffs and run browser regression tests before merging. Do not claim deployment or tests succeeded without evidence.
- Preserve the existing visual identity, responsive layouts, saved lineups and account data.
- Account-wide build optimization is explicitly out of scope.

## Architecture
- Root index.html is the standalone entry point. It loads data JSON, D3, site/index.html, site/gi.css, site/gi.js and site/analytics.js.
- site/gi.js contains roster, builds, wishlist, team editing, profile overlay and rendering helpers.
- site/analytics.js adds investment heatmap, equipment tables and relationship graph.
- data/roster4.json and teams4.json provide roster and initial lineups; builds.json contains equipped builds. scripts/make_builds.py generates builds from account exports but has unresolved local dependencies.
- Local storage key gi-layout stores edited blocks and bench; layout shape is {blocks:[{team,hub,sq:[[],[],[]]}],bench:[]}. gi:layout custom event communicates changes.
- GitHub Pages should deploy main/root. Repository settings and live deployment have not been verified. Public Pages can expose account data.

## Implemented (not browser-validated)
- Keyed reconciliation for unchanged lineup blocks, map cards, bench and pool; changed blocks still rebuild.
- Owned-only pool and duplicate/drop guards.
- Undo/redo (100 steps), keyboard shortcuts within team area, JSON lineup export.
- Investment table with talent/weapon/level/artifact completion and CV.
- Equipped artifact and weapon tables with search and sorting.
- D3 relationship graph from original teams; a separate live relationship table reflects edited lineups. The graph itself is NOT live yet.

## Immediate priorities
1. Validate standalone boot and all tabs in desktop and mobile browsers. Verify actual sprite dimensions, filenames, blob mapping, fonts, CSS variables, D3 load, asset URLs and profile overlays. Remove unresolved environment-specific URLs. Check console and network errors. Verify Pages project-relative paths.
2. Complete incremental rendering inside changed lineup blocks, preserving portrait identity and avoiding unnecessary animation. Test swaps, moves, copy modifiers, touch, invalid drops, undo/redo, reset, reload and duplicate handling. Reset must notify listeners and history must persist appropriately; currently history is session-only. Check roster eligibility and portrait mapping independently. Jean, Tartaglia and Kazuha are explicitly in the original bench data; do not silently remove them.
3. Replace the static network and interim live table with one keyed graph derived from current layout. Preserve zoom and selection across edits, avoid duplicate links, count only populated squads, show shared-support conflicts.
4. Import full GOOD/Irminsul inventory (previous export reported 113 characters, 299 weapons, 2595 artifacts). Inspect actual schema, normalize stable IDs, preserve duplicates and equipped ownership, validate counts and missing fields. Do not publish raw account identifiers or secrets. Make importer reproducible and independent of local files.
5. Expand artifact vault: all inventory, equipped/unused filter, slot/set/main-stat filters, roll efficiency where reliable, character-specific useful stats without optimizer. Expand weapon armory: all copies, refinements, signature status where verified.
6. Enhance universal character profiles: actual level/constellation/talents, weapon, five artifacts, team usage, stable deep links. Compute total stats only with verified released-game metadata; distinguish base and effective talent levels. Integrate Gachabase assets only after verifying endpoint stability and usage permissions. Avoid beta stats for live calculations.
7. Progression snapshots: timestamp imports, compare characters/constellations/talents/equipment, charts from actual history; no invented history.
8. Responsive navigation and tables, mobile touch targets, accessible controls, consistent visual language, lineup import/export validation, keyboard support.
9. Add regression tests for normalization, sprite indexing, layout operations, graph counts and browser smoke tests.

## Acceptance criteria
- No unrelated portrait DOM replacements during a drop; no visual flashing.
- Correct portrait for each character; no unowned characters in available pool.
- All pages load with no console errors or missing assets on Pages.
- Inventory counts reconcile to source; unknown values are labeled, not fabricated.
- Existing user lineups survive updates; destructive reset is explicit.
- No direct main commits; update this handoff as work progresses.

## Known limitations
The initial analytics pages are prototypes. Equipped inventory only, no full import or history yet. Graph remains static; edited relationships appear in a separate table. Asset mapping and browser behavior have not been verified. Do not treat successful commits as successful runtime tests.
