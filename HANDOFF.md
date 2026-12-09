# Genshin Account Tracker - Engineering Handoff

## Branch and workflow
- Work on feature branches; never commit directly to main. Current branch: feature/account-profiler.
- Keep the production site unchanged until review and merge. The account-wide optimizer is explicitly out of scope.
- Run regression tests before merging. Update this document with actual results and outstanding gaps.
- Local preview: from repository root, run python3 -m http.server 8765 and open http://localhost:8765/. GitHub Pages should use main/root when approved. The connector cannot enable Pages settings.
- Test commands: node tests/account-model.test.cjs; node --check site/gi.js; node --check site/analytics.js; npm install --no-save @playwright/test; npx playwright install chromium; npx playwright test tests/browser.spec.cjs --reporter=line (with local server running).

## Architecture
- Root index.html is the standalone bootstrap: loads D3, local account-model.js, bundled roster/teams/builds, optional game metadata, full bundled inventory, and local user imports; then mounts site/index.html, gi.css, gi.js, analytics.js.
- site/account-model.js: pure GOOD normalization, layout validation, relationship aggregation, snapshots, source-backed base-stat calculation. GOOD character keys are canonical in imported data; item IDs identify copies within a snapshot, not stable cross-export IDs.
- site/gi.js: roster, wishlist, build gallery, profile overlay, drag/drop, layout editing and keyed DOM reconciliation.
- site/analytics.js: investment, complete artifact vault, complete armory, live team network, squad overlap, account import/backup, progression charts.
- data/account-inventory.json: sanitized December 7, 2026 snapshot, 113 characters, 299 weapons, 2,595 artifacts (113 weapons and 461 artifacts equipped). Does not retain materials or unrelated export fields. This is repository data, not private browser storage; public deployment would expose it. Repository is currently private; do not merge or publish without review.
- data/game-metadata.json: derived names, rarity, artwork links and growth parameters from https://github.com/theBowja/genshin-db (English index, image, stats and curve datasets). All 153 unique weapon keys and 43 unique set keys match; 112/113 character keys match; TravelerCryo lacks exact external metadata. Use local sprite sheets first and remote image links only as fallback; failed images get placeholders. Metadata source is not Gachabase; do not claim otherwise.
- data/sprite256c.webp verified header dimensions 3072x2816 (12x11 square 256px cells); weapons.webp 1280x1280 (10x10); relics.webp 1280x2432 (10x19). Roster portrait indices unique and in bounds. Visual identity of each individual sprite remains to be inspected.
- Browser storage gi-layout contains edited lineups. gi:layout dispatches validated changes. Browser storage gi-account-v1 contains later sanitized imports and up to 30 snapshots; clearing restores bundled baseline. No raw materials or account credentials retained. Exports and backups download locally.

## Implemented
- Full account snapshot loaded by default, counts reconciled against original export. Searchable/sortable/paginated artifact and weapon inventories; equipped/unequipped, slot, set, main stat, rarity, useful substat and estimated roll efficiency filters. Artifact CV is substats only; estimated roll efficiency is not an optimizer.
- Character investment heatmap, searchable character links, profiles with level/ascension/constellation/base talents, weapon, artifact details, artifact substat totals and source-backed base HP/ATK/DEF/weapon ATK. Deep links by GOOD key or legacy name; copied profile URLs reflect the account data available in recipient browser.
- Live D3 graph keyed by node/link with zoom and selection preserved; weighted teammate relationships and explicit comparison of overlapping squads.
- Keyed board and map reconciliation: unchanged blocks avoid construction, nested nodes retained within edited blocks; bench/pool retained; invalid drops do not redraw. Explicit background-size fixes adjacent-cell bleed risk, correct asset path mapping and unknown artwork fallback. Cross-block moves can recreate moved portraits; unchanged DOM identity tested.
- Layout undo/redo (100 session steps), keyboard shortcuts, JSON export and validated import, explicit reset, owned-only pool, known planned characters allowed on preexisting/imported lineups, duplicate and capacity guards, transactional rollback.
- Account import, local backup restore, actual baseline and subsequent snapshot charts, character/talent/constellation/weapon/CV and equipped artifact deltas.
- Responsive navigation, scroll-contained inventory tables, keyboard tab navigation, reduced-motion support, focus indicators, local font path mapping.
- Automated GitHub Actions quality workflow on feature branches and PRs; account-model tests and Chromium smoke suite.

## Verification
- Original export inspected and normalized: 113 characters, 299 weapons, 2,595 artifacts, no duplicate equipped weapon or slot assignments. All 111 legacy builds match computed artifact CV; two additional characters previously absent are now preserved.
- Latest direct execution of committed account-model assertions against repository files: 251 assertions passed. Syntax compilation passed for model, bootstrap, analytics, main UI and test sources. Metadata resolves rarity and an available local/remote artwork reference for all 299 weapons and 2,595 artifacts; base growth stats available for 112 characters. Remote URL availability is not individually verified.
- GitHub Actions run 48216647211 initially passed model checks and 2/3 Chromium tests; import test hit a navigation race. Fixed the import reload and synchronized the test. Run 48216807756 on commit 2d93b47 passed all model and Chromium tests. Later metadata work needs latest CI confirmation.
- Tests cover inventory counts, unused filters, deep links, import/history, unchanged block/member identity, undo/redo, live graph presence, and mobile overflow. Additional manual drag/touch and portrait visual checks remain important.

## Remaining work / limitations (do not silently mark complete)
1. Gachabase-specific API/asset integration: public pages and asset hosts exist, but observed image URLs are signed/hash-based and no stable catalog/API contract was verified. Current sourced fallback is genshin-db; obtain a documented/authorized Gachabase catalog before replacing it. Do not invent asset URLs or use beta stats as release stats.
2. Full in-game character stat totals: currently accurate base growth and artifact substat contributions only, not full stat sheet. Need verified artifact main-stat level tables, weapon secondary growth, ascension secondary stats, relevant unconditional set/passive effects, and explicit conditional buff handling. Effective talent levels, talent/constellation text and icons, and reliable signature weapon mapping are not implemented. Keep unknown values labeled.
3. Confirm latest CI, test project-subpath deployment, inspect visual portraits, real touch drag/drop and mobile navigation. Test actual pointer drag across blocks and across bench/pool, not just centre promotion. Verify remote image URLs and update stale metadata as needed.
4. Stable inventory item IDs across exports are not possible with current GOOD data alone. Character keys are stable for exact forms but Traveler element changes need explicit mapping. Imported snapshots are local, capped at 30 and subject to browser quota; no server-side cross-device sync. Export/restore backups work locally.
5. Existing historical roster usage counters on original overview may still reflect initial lineup sheet; live network/profile usage reflects current edited lineups. Consider deriving all counters from current layout. Unknown/new roster metadata and release dates need a verified source.
6. Original scripts/make_builds.py expects unavailable local files; standalone importer now bypasses it. Replace the legacy script with a reproducible metadata-generation pipeline and pin metadata source revision in follow-up.
7. Production deployment remains unmodified; do not merge until latest CI and user review. No optimizer.

## Acceptance criteria
- Every source item is present; unknown metadata never misrepresented.
- Unchanged portraits remain mounted, no unrelated animation; invalid actions do not lose data.
- All tabs and profile URLs work at project subpath on desktop/mobile.
- Source data, imported snapshots and saved lineups remain intact; reset/import actions explicit.
- Feature branches only, handoff updated, no direct production changes.


## Visual polish branch (fix/visual-polish)

Implemented: portrait-led Investment cards with element accents, crowned talent styling, weapon art, upgraded artifact indicators, progression summary, filters and optional table; shared lineup controls, explicitly hidden file input, normalized squad grid and simpler bench portraits; theme-aware reference links; network centering forces and fit-to-content on selection and simulation completion. Existing lineup reconciliation remains intact.

Verification: browser regression coverage updated; live rendering and CI results must be checked before merging. Check desktop/mobile card widths, actual portrait alignment, dark/light theme contrast, graph readability with all 97 characters and focused neighborhoods, and preserve drag/drop DOM stability. Missing character artwork still needs source/metadata inspection and reliable replacement assets; do not substitute arbitrary character art. Follow-up: consider portrait nodes, talent artwork, element/region/rarity summaries, and broader page-by-page visual consistency. No production merge or deployment performed by this branch work.

### Continued visual fixes on feature/account-profiler
All previous visual-polish commits were fast-forwarded into this existing feature branch per owner request. Subsequent commits add graph portrait nodes with square sprite positioning, expandable level-90 progress breakdowns by element/region/rarity, metadata artwork preservation and distinguishable missing-art fallbacks. Browser assertions added. Actual missing asset URLs still need live verification; talent art is not bundled. Do not treat fallback initials as resolved artwork. No new branch required for this work. Check latest CI before merge.
