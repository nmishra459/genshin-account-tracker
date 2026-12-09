// Genshin roster: one script. State lives on window.GI; everything the data decides is drawn in a data-draw element.
(function () {
const SPRITE = '/_blob/4e7ee65dc8e329154501d8e3d125f7cc', COLS = 12, ROWS = 11;
const ELS = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo'];
const STATUS = [
  {k: 'Built', key: 'built', c: 'var(--gold)', note: 'in your lineups'},
  {k: 'Owned, not built', key: 'unbuilt', c: 'var(--hydro)', note: 'waiting for resources'},
  {k: "Don't have", key: 'missing', c: 'var(--pyro)', note: 'still to pull'},
  {k: 'Upcoming', key: 'upcoming', c: 'var(--electro)', note: 'named in your lineups'},
  {k: 'Not listed', key: 'unlisted', c: 'var(--none)', note: 'not in the doc'}
];
const DIMS = {
  element: {f: (r) => r.element, order: ELS},
  region: {f: (r) => r.region, order: ['Mondstadt', 'Liyue', 'Inazuma', 'Sumeru', 'Fontaine', 'Natlan', 'Nod-Krai', 'Snezhnaya', 'Traveler', 'Other']},
  weapon: {f: (r) => r.weapon, order: ['Sword', 'Claymore', 'Polearm', 'Bow', 'Catalyst']},
  rarity: {f: (r) => r.rarity ? r.rarity + '★' : null, order: ['5★', '4★']},
  status: {f: (r) => r.status, order: ['Built', 'Owned, not built', "Don't have", 'Not listed']}
};
const WSHEET = '/_blob/2caba4da3e047f249d3d1a776bdb047f', RSHEET = '/_blob/d547e3e46f0cacee2d4eb33191a5ff33', SROWS = {w: 10, r: 19};
const FKEY = 'gi-focus-seats';
const loadFocus = () => { try { const o = JSON.parse(localStorage.getItem(FKEY)) || {}; Object.keys(o).forEach((k) => { if (!Array.isArray(o[k])) delete o[k]; }); return o; } catch (e) { return {}; } };
const G = window.GI = {mode: 'element', view: 'tiers', q: '', el: '', rar: '', sel: null, fq: '', fi: 0, bel: '', bsort: 'cv', focus: loadFocus()};
const motion = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const seen = new WeakSet(), counted = new WeakMap();
G.swap = new Set();
// true on a drawing's first real draw, and when a control asked for a re-play: only then does it animate
function fresh(name, el) { const first = !seen.has(el); seen.add(el); const asked = G.swap.delete(name); return motion && (first || asked); }
function stagger(kids, go, base) { if (!go) return; kids.forEach((k, i) => { k.style.setProperty('--i', (base || 0) + i); k.classList.add('gi-in'); }); }
function growBar(i, w, go, k) {
  if (!go) { i.style.width = w; return; }
  i.style.width = '0%';
  requestAnimationFrame(() => requestAnimationFrame(() => { i.style.transitionDelay = Math.min((k || 0) * 45, 400) + 'ms'; i.style.width = w; }));
}
function countTo(el, v, fmt, unit) {
  const prev = counted.get(el); counted.set(el, v);
  const f = (x) => fmt(x) + (unit || '');
  if (!motion || prev === v) { el.textContent = f(v); return; }
  const from = prev == null ? 0 : prev;
  d3.select(el).interrupt().transition().duration(prev == null ? 1400 : 600).ease(d3.easeCubicOut)
    .tween('text', () => { const i = d3.interpolateNumber(from, v); return (t) => { el.textContent = f(Math.round(i(t))); }; });
}
const root = document.getElementById('gi');
const elc = (e) => e ? `var(--${String(e).toLowerCase()})` : 'var(--none)';
const stOf = (s) => (STATUS.find((x) => x.k === s) || STATUS[4]);
const groupColor = (dim, g, i) => dim === 'status' ? stOf(g).c : dim === 'element' ? elc(g) : dim === 'rarity' ? (g === '5★' ? 'var(--gold)' : 'var(--electro)') : ['var(--anemo)', 'var(--geo)', 'var(--electro)', 'var(--dendro)', 'var(--hydro)', 'var(--pyro)', 'var(--cryo)', 'var(--gold)', 'var(--none)', 'var(--none)'][i % 10];

// ---------- data helpers ----------
const ok = (id) => { const s = dash.data(id); return s.status === 'ok' ? s.data : null; };
const byName = () => { const R = ok('roster') || []; const m = new Map(); R.forEach((r) => m.set(r.name, r)); return m; };
const usesOf = (r) => r.squads || 0;
const SQ = ['A', 'B', 'C'];
// the lineups, one block per shared character: {team, shared, squads:[[...],[...],[...]]}
function blocksOf() {
  const nm = byName(), T = (ok('teams') || []).filter((t) => t.board === 'Lineups'), out = [];
  d3.groups(T, (t) => t.team).sort((a, b) => a[0] - b[0]).forEach(([n, rows]) => {
    const pick = (s) => rows.filter((t) => t.slot === s).sort((a, b) => a.pick - b.pick).map((t) => nm.get(t.character)).filter(Boolean);
    const bk = {team: n, shared: pick(1)[0], squads: [2, 3, 4].map(pick)};
    (G.focus[n] || []).forEach((seat) => {
      const [i, j] = String(seat).split('-').map(Number), sq = bk.squads[i];
      if (bk.shared && sq && sq[j]) { const f = sq[j]; sq[j] = bk.shared; bk.shared = f; }
    });
    out.push(bk);
  });
  return out;
}
function settle(el, ids) {
  const st = ids.map((i) => dash.data(i).status);
  el.classList.toggle('dash-skeleton', st.includes('loading'));
  return st.every((s) => s === 'ok') ? 'ok' : st.includes('error') ? 'error' : st.includes('loading') ? 'loading' : 'wait';
}
function failNote(el, what) { const p = document.createElement('p'); p.className = 'gi-empty'; p.textContent = `Couldn't load ${what}.`; el.replaceChildren(p); }
function setPic(node, i, card) {
  if (i == null) { node.style.backgroundImage = 'none'; return; }
  node.style.backgroundImage = `url("${SPRITE}")`;
  const c = i % COLS, r = Math.floor(i / COLS);
  // balls show the whole square; cards show it 1.25x so the portrait fills the taller frame
  node.style.backgroundPosition = card ? `${(0.125 + 1.25 * c) / (1.25 * COLS - 1) * 100}% ${(1.25 * r) / (1.25 * ROWS - 1.3333) * 100}%` : `${c / (COLS - 1) * 100}% ${r / (ROWS - 1) * 100}%`;
}
function face(r, cls, tag) {
  const d = document.createElement(tag || 'button');
  if (!tag) d.type = 'button';
  d.className = 'gi-face' + (cls ? ' ' + cls : '');
  d.dataset.name = r.name; d.dataset.st = stOf(r.status).key;
  d.style.setProperty('--c', elc(r.element));
  d.setAttribute('aria-label', `${r.name}, ${r.status}`);
  const p = document.createElement('i'); p.className = 'gi-pic';
  setPic(p, r.pic, true);
  if (r.pic == null) p.textContent = r.name.slice(0, 1);
  d.append(p);
  return d;
}
function eico(e) { const i = document.createElement('i'); i.className = 'gi-eico'; i.dataset.el = e; i.setAttribute('aria-hidden', 'true'); return i; }
function txt(tag, cls, t) { const n = document.createElement(tag); if (cls) n.className = cls; if (t != null) n.textContent = t; return n; }
function mark(n, src, field, where) { n.dataset.source = src; n.dataset.field = field; if (where) n.dataset.where = where; return n; }
const enc = (s) => String(s).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
const stars = (n) => n ? n + '★' : '—';
function matches(r) {
  if (G.el && r.element !== G.el) return false;
  if (G.rar && String(r.rarity) !== G.rar) return false;
  if (G.q) { const q = G.q.toLowerCase(); return [r.name, r.weapon, r.region, r.element, r.status].some((v) => v && String(v).toLowerCase().includes(q)); }
  return true;
}
// Card grids: always as many columns as fit, then the cards are spread evenly over the rows and each row is centred,
// so there is never a lone card on the last row.
function balance(el, minW) {
  if (!el) return;
  const fit = () => {
    const kids = [...el.children].filter((k) => k.nodeType === 1), n = kids.length; if (!n) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 14, W = el.clientWidth;
    const C = Math.max(1, Math.min(n, Math.floor((W + gap) / (minW + gap)))), R = Math.ceil(n / C);
    const base = Math.floor(n / R), extra = n % R; let i = 0;
    el.style.display = 'grid'; el.style.gridTemplateColumns = `repeat(${2 * C}, minmax(0, 1fr))`;
    for (let r = 0; r < R; r++) { const k = base + (r < extra ? 1 : 0); for (let j = 0; j < k; j++) kids[i++].style.gridColumn = `${C - k + 2 * j + 1} / span 2`; }
  };
  fit();
  if (window.ResizeObserver) new ResizeObserver(fit).observe(el);
  new MutationObserver(fit).observe(el, {childList: true});
}
const sortChars = (a, b) => ELS.indexOf(a.element) - ELS.indexOf(b.element) || (b.rarity || 0) - (a.rarity || 0) || a.name.localeCompare(b.name);

// ---------- worked-out values ----------
dash.calc('summary', {
  inputs: ['roster', 'teams'], title: 'Roster totals',
  description: 'Characters by status in your doc, the squads in your lineups and how many characters sit on the bench.',
  fn: (roster, teams) => {
    const count = (s) => roster.filter((r) => r.status === s).length;
    const released = roster.filter((r) => r.released).length;
    const built = count('Built'), unbuilt = count('Owned, not built');
    return [{
      released, owned: built + unbuilt, built, unbuilt,
      ownedPct: Math.round((built + unbuilt) / released * 100),
      missing: count("Don't have"), upcoming: count('Upcoming'),
      squads: new Set(teams.filter((t) => t.board === 'Lineups' && t.slot > 1).map((t) => t.team + '-' + t.slot)).size,
      blocks: new Set(teams.filter((t) => t.board === 'Lineups').map((t) => t.team)).size,
      bench: teams.filter((t) => t.board === 'Bench').length
    }];
  }
});
dash.calc('byGroup', {
  inputs: ['roster'], title: 'Owned and built by group',
  description: 'Released characters in each element, region, weapon and rarity: how many there are, how many you own and how many are built.',
  fn: (roster) => {
    const dims = {element: (r) => r.element, region: (r) => r.region, weapon: (r) => r.weapon, rarity: (r) => r.rarity + '★', status: (r) => r.status};
    const out = [];
    for (const [dim, f] of Object.entries(dims)) {
      const groups = new Map();
      roster.filter((r) => r.released).forEach((r) => {
        const g = f(r); const o = groups.get(g) || {dim, group: g, total: 0, owned: 0, built: 0};
        o.total++; if (r.status === 'Built' || r.status === 'Owned, not built') o.owned++; if (r.status === 'Built') o.built++;
        groups.set(g, o);
      });
      out.push(...groups.values());
    }
    return out;
  }
});
dash.calc('usage', {
  inputs: ['roster', 'teams'], title: 'Squads per character',
  description: 'For each character, how many of your lineup squads they are in (a block\'s shared character counts for all three squads) and how many blocks they are the shared character of.',
  fn: (roster) => roster.map((r) => ({name: r.name, element: r.element, uses: r.squads || 0, shared: r.shared || 0, score: (r.squads || 0) + (r.shared || 0)}))
});

// ---------- plain numbers ----------
dash.draw('num', (el) => {
  const s = dash.data(el.dataset.source);
  const row = s.status === 'ok' && s.data && s.data[+el.dataset.row || 0];
  const v = row ? row[el.dataset.field] : null;
  if (v == null) el.textContent = '—'; else countTo(el, v, d3.format(','), el.dataset.unit);
});

// ---------- character of the day ----------
dash.draw('spotlight', (el) => {
  const st = settle(el, ['roster', 'usage']);
  if (st === 'error') return failNote(el, 'the roster');
  if (st !== 'ok') { el.replaceChildren(); return; }
  const R = ok('roster').filter((r) => r.status === 'Built').sort((a, b) => a.name.localeCompare(b.name));
  if (!R.length) { el.replaceChildren(); return; }
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const r = R[(day * 37) % R.length];
  el.closest('.gi-spot').style.setProperty('--c', elc(r.element));
  const body = txt('div');
  body.append(txt('h3', null, r.name));
  const p1 = txt('p'); p1.append(eico(r.element), ` ${r.element} · ${stars(r.rarity)} · ${r.weapon} · ${r.region}`);
  const p2 = txt('p'); p2.append('In ', mark(txt('b', null, String(usesOf(r))), 'usage', 'uses', 'name=' + enc(r.name)), ' squads across your lineups');
  body.append(p1, p2);
  stagger([body], fresh('spotlight', el), 2);
  el.replaceChildren(face(r), body);
});

// ---------- breakdown: packed portraits ----------
// Same layout and motion as the Bakugan display case: each cluster is packed round (d3.packSiblings + packEnclose),
// the clusters are packed round again, and every ring, ball and label is a persistent element moved with CSS transforms.
dash.draw('pack', {
  mount(el) {
    const m = {mode: null, zoom: null, k: 1, balls: new Map(), gEls: new Map(), lEls: new Map(), p: false, ac: new AbortController()};
    el.replaceChildren();
    m.back = txt('button', 'gi-fback', '← All groups'); m.back.type = 'button'; m.back.hidden = true;
    m.box = txt('div', 'gi-fbox'); m.stage = txt('div', 'gi-fz');
    m.gl = txt('div', 'gi-fgs'); m.bl = txt('div', 'gi-fbs'); m.ll = txt('div', 'gi-fls'); m.nl = txt('div', 'gi-fns');
    m.stage.append(m.gl, m.bl, m.ll, m.nl); m.box.append(m.stage);
    m.tip = txt('div', 'gi-tip'); m.tip.hidden = true;
    el.append(m.back, m.box, m.tip);
    if (motion) m.stage.classList.add('gi-fadein');
    const sig = {signal: m.ac.signal};
    m.back.addEventListener('click', () => m.zoomTo && m.zoomTo(null), sig);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && m.zoom && m.zoomTo) m.zoomTo(null); }, sig);
    m.stage.addEventListener('click', (e) => { if ((e.target === m.stage || e.target === m.gl || e.target === m.bl) && m.zoom) m.zoomTo(null); });
    let cur = null;
    m.bl.addEventListener('pointerover', (e) => {
      const b = e.target.closest('.gi-fb'); if (!b || e.pointerType === 'touch') return;
      if (cur && cur !== b) cur.classList.remove('hot');
      cur = b; b.classList.add('hot');
      const r = byName().get(b.dataset.who); if (!r) return;
      m.tip.replaceChildren(txt('b', null, r.name), txt('i', null, `${r.element} · ${stars(r.rarity)} · ${r.weapon}`), document.createElement('br'), txt('span', null, `${r.status} · ${usesOf(r)} squads`));
      m.tip.hidden = false;
      const box = el.getBoundingClientRect(), fb = b.getBoundingClientRect();
      const x = fb.left - box.left + fb.width / 2, y = fb.top - box.top;
      m.tip.style.left = Math.max(4, Math.min(box.width - m.tip.offsetWidth - 4, x - m.tip.offsetWidth / 2)) + 'px';
      m.tip.style.top = (y - m.tip.offsetHeight - 8 < 0 ? y + fb.height + 8 : y - m.tip.offsetHeight - 8) + 'px';
    });
    m.bl.addEventListener('pointerout', (e) => {
      const b = e.target.closest('.gi-fb'); if (!b || b !== cur || (e.relatedTarget && b.contains(e.relatedTarget))) return;
      b.classList.remove('hot'); cur = null; m.tip.hidden = true;
    });
    m.bl.addEventListener('click', (e) => {
      const b = e.target.closest('.gi-fb'); if (!b) return; e.stopPropagation();
      m.tip.hidden = true; if (cur) { cur.classList.remove('hot'); cur = null; }
      // First click zooms into the ball's cluster; once zoomed, a click opens the character's card.
      if (m.zoom === b.__n.g.key || m.nGroups === 1) openCard(b.dataset.who); else m.zoomTo(b.__n.g.key);
    });
    if (window.ResizeObserver) { let w0 = 0, t; new ResizeObserver(() => { const w = el.clientWidth; if (!w0) { w0 = w; return; } if (Math.abs(w - w0) < 8) return; w0 = w; clearTimeout(t); t = setTimeout(() => dash.draw('pack'), 120); }).observe(el); }
    return m;
  },
  update(el, m) {
    const st = settle(el, ['roster']);
    if (st === 'error') { m.box.replaceChildren(txt('p', 'gi-empty', "Couldn't load the roster.")); return; }
    if (st !== 'ok') return;
    m.tip.hidden = true;
    const dim = DIMS[G.mode], R = ok('roster').filter((r) => r.released);
    const regroup = m.mode !== null && m.mode !== G.mode; m.mode = G.mode;
    if (regroup && m.zoom && m.zoomTo) m.zoomTo(null);
    const present = new Set(R.map(dim.f));
    const names = dim.order.filter((g) => present.has(g)).concat([...present].filter((g) => !dim.order.includes(g)));
    const groups = names.map((g, i) => ({key: g, label: g, color: groupColor(G.mode, g, i), items: R.filter((r) => dim.f(r) === g)})).filter((g) => g.items.length);
    m.nGroups = groups.length;

    // ---- layout: pack each cluster round, then pack the clusters round too ----
    const val = (r) => r.status === 'Built' ? 12 + 2 * usesOf(r) : r.status === 'Owned, not built' ? 8 : r.status === "Don't have" ? 5 : 3;
    const wt = (r) => Math.pow(Math.max(val(r), 3), .85);
    groups.forEach((g) => {
      const ns = g.items.slice().sort((a, b) => wt(b) - wt(a) || a.name.localeCompare(b.name)).map((r) => ({piece: r, r: Math.sqrt(wt(r)) + .45}));
      d3.packSiblings(ns);
      const enc = d3.packEnclose(ns);
      ns.forEach((n) => { n.x -= enc.x; n.y -= enc.y; n.r -= .45; });
      g.nodes = ns; g.R = enc.r + 1;
      g.owned = g.items.filter((r) => r.status === 'Built' || r.status === 'Owned, not built').length;
    });
    const avgR = d3.mean(groups, (g) => g.R) || 10;
    const outer = groups.map((g) => ({g, r: g.R + avgR * .06})).sort((a, b) => b.r - a.r);
    d3.packSiblings(outer);
    const host = el.parentElement, hcs = getComputedStyle(host), two = hcs.gridTemplateColumns.trim().split(/\s+/).length > 1;
    const panel = host.querySelector('.gi-side');
    const avail = Math.max(260, el.clientWidth || 600), narrow = avail < 560;
    const Htgt = two ? Math.round(Math.min(780, Math.max(520, panel ? panel.offsetHeight : 680))) : 0;
    if (two && outer.length > 2) {
      // Squash the round pack toward the box's shape, tuned until the outline's width:height matches.
      const A = (avail - 4) / (Htgt - 24), start = outer.map((o) => [o.x, o.y]);
      const shape = (k) => {
        outer.forEach((o, i) => { o.x = start[i][0]; o.y = start[i][1]; o.vx = o.vy = 0; });
        const sim = d3.forceSimulation(outer).force('x', d3.forceX(0).strength(.04)).force('y', d3.forceY(0).strength(.04 * k)).force('c', d3.forceCollide((o) => o.r).iterations(4)).stop();
        for (let i = 0; i < 260; i++) sim.tick();
        return (d3.max(outer, (o) => o.x + o.r) - d3.min(outer, (o) => o.x - o.r)) / (d3.max(outer, (o) => o.y + o.r) - d3.min(outer, (o) => o.y - o.r));
      };
      let lo = 0, hi = 4, best = null;
      for (let it = 0; it < 9; it++) { const mm = (lo + hi) / 2, a = shape(Math.exp(mm)); if (!best || Math.abs(a - A) < best.d) best = {d: Math.abs(a - A), mm, pos: outer.map((o) => [o.x, o.y])}; if (a < A) lo = mm; else hi = mm; }
      outer.forEach((o, i) => { o.x = best.pos[i][0]; o.y = best.pos[i][1]; });
    }
    const encO = d3.packEnclose(outer);
    const bx0 = d3.min(outer, (o) => o.x - o.g.R), bx1 = d3.max(outer, (o) => o.x + o.g.R), by0 = d3.min(outer, (o) => o.y - o.r), by1 = d3.max(outer, (o) => o.y + o.r);
    const W = avail, H = two ? Htgt : narrow ? Math.round(avail * 1.05) : Math.min(1020, Math.max(560, Math.round(avail * 1.2)));
    const s = Math.min((W - (two ? 2 : 24)) / (bx1 - bx0), (H - 24) / (by1 - by0));
    encO.x = (bx0 + bx1) / 2; encO.y = (by0 + by1) / 2;
    const L = [];
    outer.forEach((o) => {
      const g = o.g; g.cx = W / 2 + (o.x - encO.x) * s; g.cy = H / 2 + (o.y - encO.y) * s; g.rr = g.R * s;
      g.nodes.forEach((q) => L.push({id: q.piece.name, r: q.piece, g, x: g.cx + q.x * s, y: g.cy + q.y * s, rad: Math.max(3.4, q.r * s)}));
    });

    // ---- stage ----
    const stage = m.stage, gl = m.gl, bl = m.bl, nl = m.nl;
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    m.box.style.width = W + 'px'; m.box.style.height = H + 'px';
    const moving = regroup && motion && m.p;
    stage.classList.toggle('moving', moving);
    if (moving) { clearTimeout(m.mt); m.mt = setTimeout(() => stage.classList.remove('moving'), 1200); }
    const raf2 = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));

    // clusters: a ring plus a label pill on its top edge
    const seenG = new Set();
    groups.forEach((g) => {
      seenG.add(g.key);
      let e = m.gEls.get(g.key);
      if (!e) {
        e = txt('div', 'gi-fg'); e.append(document.createElement('i')); gl.append(e); m.gEls.set(g.key, e);
        e.addEventListener('click', (ev) => { ev.stopPropagation(); m.zoomTo(m.zoom === g.key ? null : g.key); });
        if (moving) e.classList.add('enter');
      }
      e.style.setProperty('--c', g.color); e.style.setProperty('--x', g.cx + 'px'); e.style.setProperty('--y', g.cy + 'px'); e.style.setProperty('--d', (2 * g.rr) + 'px');
      let lab = m.lEls.get(g.key);
      if (!lab) { lab = txt('div', 'gi-fl enter'); lab.append(document.createElement('b'), document.createElement('small')); m.ll.append(lab); m.lEls.set(g.key, lab); const L0 = lab; raf2(() => L0.classList.remove('enter')); }
      lab.style.setProperty('--c', g.color); lab.style.setProperty('--x', g.cx + 'px'); lab.style.setProperty('--y', (g.cy - g.rr) + 'px');
      lab.querySelector('b').textContent = g.label; lab.querySelector('small').textContent = g.owned + ' / ' + g.items.length;
      if (e.classList.contains('enter')) raf2(() => e.classList.remove('enter'));
    });
    m.gEls.forEach((e, k) => { if (!seenG.has(k)) { e.classList.add('leave'); m.gEls.delete(k); setTimeout(() => e.remove(), 500); } });
    m.lEls.forEach((e, k) => { if (!seenG.has(k)) { e.classList.add('leave'); m.lEls.delete(k); setTimeout(() => e.remove(), 500); } });

    // balls
    const seen = new Set();
    L.forEach((n) => {
      seen.add(n.id);
      let b = m.balls.get(n.id);
      if (!b) {
        b = txt('i', 'gi-fb'); b.dataset.who = n.r.name; b.style.setProperty('--c', elc(n.r.element));
        const p = txt('i', 'gi-pic'); setPic(p, n.r.pic); if (n.r.pic == null) p.textContent = n.r.name.slice(0, 1);
        b.append(p); bl.append(b); m.balls.set(n.id, b);
        b.style.setProperty('--dl', (Math.random() * 160).toFixed(0) + 'ms');
      }
      b.dataset.st = stOf(n.r.status).key;
      b.__n = n;
      b.style.setProperty('--x', n.x + 'px'); b.style.setProperty('--y', n.y + 'px'); b.style.setProperty('--s', (n.rad / 50).toFixed(4));
      b.style.setProperty('--sh', (n.rad / 50 * Math.min(2.2, 1 + 12 / Math.max(n.rad, 4))).toFixed(4));
    });
    m.balls.forEach((b, id) => { if (!seen.has(id)) { b.remove(); m.balls.delete(id); } });

    // ---- dimming ----
    m.paint = () => {
      const focus = m.zoom;
      m.balls.forEach((b) => b.classList.toggle('dim', !!(focus && b.__n.g.key !== focus)));
      m.gEls.forEach((e, k) => e.classList.toggle('dim', !!(focus && k !== focus)));
      m.lEls.forEach((e, k) => e.classList.toggle('dim', !!(focus && k !== focus)));
    };
    m.paint();

    // ---- zoom: one CSS transform on the whole stage ----
    m.zoomTo = (key) => {
      const g = key ? groups.find((x) => x.key === key) : null;
      m.zoom = g ? g.key : null;
      const k = g ? Math.min(6, Math.min(W, H) / (2 * g.rr * 1.08)) : 1; m.k = k;
      stage.style.transform = g ? `translate(${(W / 2 - g.cx * k).toFixed(1)}px,${(H / 2 - g.cy * k).toFixed(1)}px) scale(${k.toFixed(4)})` : '';
      stage.classList.toggle('zoomed', !!g); el.classList.toggle('zoomed', !!g);
      m.back.hidden = !g;
      nl.replaceChildren();
      if (g) L.filter((n) => n.g === g && n.rad * k >= 26).forEach((n) => {
        const t = txt('span', 'gi-fn', n.r.name);
        t.style.setProperty('--x', n.x + 'px'); t.style.setProperty('--y', (n.y + n.rad * .55) + 'px'); t.style.fontSize = (10.5 / k).toFixed(3) + 'px';
        nl.append(t);
      });
      m.paint();
    };
    if (m.zoom && !groups.some((g) => g.key === m.zoom)) m.zoom = null;
    if (m.zoom) m.zoomTo(m.zoom);
    m.p = true;
  },
  unmount(el, m) { if (m && m.ac) m.ac.abort(); }
});

// ---------- breakdown: side panel ----------
dash.draw('side', (el) => {
  const st = settle(el, ['byGroup', 'summary']);
  if (st === 'error') return failNote(el, 'the breakdown');
  if (st !== 'ok') { el.replaceChildren(); return; }
  const go = fresh('side', el);
  const dim = G.mode, rows = ok('byGroup').filter((r) => r.dim === dim);
  const order = DIMS[dim].order; rows.sort((a, b) => (order.indexOf(a.group) + 1 || 99) - (order.indexOf(b.group) + 1 || 99));
  const parts = [];
  if (dim === 'element') {
    const box = txt('div', 'gi-donut');
    const S = 220, R = S / 2, sw = 22;
    const svg = d3.create('svg').attr('viewBox', `0 0 ${S} ${S}`).attr('role', 'img').attr('aria-label', 'Characters you own, by element');
    const arcs = d3.pie().sort(null).value((d) => d.owned).padAngle(0.02)(rows);
    const arc = d3.arc().innerRadius(R - sw).outerRadius(R - 2).cornerRadius(4);
    const paths = svg.append('g').attr('transform', `translate(${R},${R})`).selectAll('path').data(arcs).join('path')
      .attr('d', arc).style('fill', (d) => elc(d.data.group));
    paths.append('title').text((d) => `${d.data.group}: ${d.data.owned} owned`);
    const draw = go && !G.donutDone;
    if (draw) paths.attr('d', (d) => arc({...d, endAngle: d.startAngle})).transition().duration(900).delay((d, i) => i * 80).ease(d3.easeCubicOut)
      .attrTween('d', (d) => { const i = d3.interpolate(d.startAngle, d.endAngle); return (t) => arc({...d, endAngle: i(t)}); });
    const ctr = txt('div', 'ctr');
    const ob = mark(txt('b', null, String(ok('summary')[0].owned)), 'summary', 'owned'); ob.dataset.row = '0';
    if (draw) countTo(ob, ok('summary')[0].owned, d3.format(','));
    ctr.append(ob, txt('span', null, 'owned'));
    G.donutDone = true;
    box.append(svg.node(), ctr); parts.push(box);
  }
  const list = txt('div', 'gi-rows');
  const max = d3.max(rows, (r) => r.total) || 1;
  rows.forEach((r, i) => {
    const row = txt('div', 'gi-row'); const c = groupColor(dim, r.group, order.indexOf(r.group) >= 0 ? order.indexOf(r.group) : i);
    row.style.setProperty('--c', c);
    const where = `dim=${enc(dim)}&group=${enc(r.group)}`;
    const v = txt('span', 'v');
    if (dim === 'status') v.append(mark(txt('b', null, String(r.total)), 'byGroup', 'total', where), r.total === 1 ? ' character' : ' characters');
    else v.append(mark(txt('b', null, String(r.built)), 'byGroup', 'built', where), ' built · ', mark(txt('span', null, String(r.owned)), 'byGroup', 'owned', where), ' / ', mark(txt('span', null, String(r.total)), 'byGroup', 'total', where));
    const bar = txt('div', 'gi-bar');
    const b = txt('i', 'b'); growBar(b, ((dim === 'status' ? r.total : r.built) / max * 100) + '%', go, i);
    const u = txt('i', 'u'); growBar(u, ((dim === 'status' ? 0 : r.owned - r.built) / max * 100) + '%', go, i);
    bar.append(b, u);
    row.append(dim === 'element' ? eico(r.group) : txt('i', 'dot'), txt('span', 'nm', r.group), v, bar);
    list.append(row);
  });
  stagger([...list.children], go, 2);
  parts.push(list);
  el.replaceChildren(...parts);
});

// ---------- most used per element ----------
dash.draw('champs', (el) => {
  const st = settle(el, ['usage', 'byGroup', 'roster']);
  if (st === 'error') return failNote(el, 'your teams');
  if (st !== 'ok') { el.replaceChildren(); return; }
  const U = ok('usage'), names = byName(), G2 = ok('byGroup').filter((r) => r.dim === 'element');
  const max = d3.max(U, (u) => u.score) || 1, go = fresh('champs', el);
  el.replaceChildren(...ELS.map((e, ei) => {
    const card = txt('article', 'gi-champ'); card.style.setProperty('--c', elc(e)); card.id = 'most-used-' + e.toLowerCase();
    const g = G2.find((x) => x.group === e) || {built: 0, total: 0};
    const hd = document.createElement('header'), ttl = txt('div');
    const tot = txt('div', 'tot'); const where = 'dim=element&group=' + e;
    tot.append(mark(txt('b', null, String(g.built)), 'byGroup', 'built', where), ' built of ', mark(txt('span', null, String(g.total)), 'byGroup', 'total', where));
    ttl.append(txt('h3', null, e), tot); hd.append(eico(e), ttl);
    const ol = document.createElement('ol');
    U.filter((u) => u.element === e && u.score > 0).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, 5).forEach((u) => {
      const r = names.get(u.name); if (!r) return;
      const li = document.createElement('li'); const f = face(r, 'sm'); const w = 'name=' + enc(u.name);
      const pr = txt('span', 'pr'); pr.append(mark(txt('span', null, String(u.uses)), 'usage', 'uses', w), txt('small', null, u.uses === 1 ? ' squad' : ' squads'), ...(u.shared ? [txt('small', null, ' · '), mark(txt('span', null, String(u.shared)), 'usage', 'shared', w), txt('small', null, ' hub')] : []));
      const bar = txt('div', 'gi-bar'); const b = txt('i', 'b'); growBar(b, (u.score / max * 100) + '%', go, ol.children.length); bar.append(b);
      li.append(f, txt('span', 'nm', u.name), pr, bar); ol.append(li);
    });
    if (!ol.children.length) ol.append(txt('li', 'gi-empty', 'Not in any squad yet'));
    card.append(hd, ol);
    if (go) { card.style.setProperty('--i', ei * 2); card.classList.add('gi-in'); }
    return card;
  }));
});

// ---------- roster by status ----------
dash.draw('tiers', (el) => {
  const st = settle(el, ['roster']);
  if (st === 'error') return failNote(el, 'the roster');
  if (st !== 'ok') { el.replaceChildren(); return; }
  const R = ok('roster').filter(matches), go = fresh('tiers', el);
  const tiers = STATUS.map((s, ti) => {
    const rs = R.filter((r) => r.status === s.k).sort(sortChars);
    if (!rs.length) return null;
    const t = txt('div', 'gi-tier'); t.style.setProperty('--t', s.c); t.id = 'status-' + s.key;
    const lab = txt('div', 'lab'); lab.append(txt('b', null, s.k), txt('span', null, `${rs.length} · ${s.note}`));
    const fs = txt('div', 'fs'); rs.forEach((r) => fs.append(face(r)));
    stagger([...fs.children], go, ti * 3); stagger([t], go, ti * 2);
    t.append(lab, fs); return t;
  }).filter(Boolean);
  el.replaceChildren(...(tiers.length ? tiers : [txt('p', 'gi-empty', 'No characters match these filters.')]));
});

dash.draw('table', (tb) => {
  const s = dash.data('roster');
  if (s.status === 'error') { const tr = document.createElement('tr'); const td = txt('td', 'gi-empty', "Couldn't load the roster."); td.colSpan = 7; tr.append(td); tb.replaceChildren(tr); return; }
  if (s.status !== 'ok') { tb.replaceChildren(); return; }
  const R = s.data.filter(matches).sort((a, b) => STATUS.findIndex((x) => x.k === a.status) - STATUS.findIndex((x) => x.k === b.status) || sortChars(a, b));
  const go = fresh('table', tb);
  tb.replaceChildren(...R.map((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.name;
    const who = txt('td'); const w = txt('div', 'who'); w.append(face(r), txt('span', null, r.name)); who.append(w);
    const el = txt('td'); if (r.element) el.append(eico(r.element), ' ', r.element);
    const chip = txt('span', 'gi-chip', r.status); chip.style.setProperty('--t', stOf(r.status).c);
    const stc = txt('td'); stc.append(chip);
    tr.append(who, el, txt('td', 'stars', stars(r.rarity)), txt('td', null, r.weapon || '—'), txt('td', null, r.region || '—'), stc, txt('td', 'num', String(usesOf(r))));
    return tr;
  }));
  stagger([...tb.children], go);
});


// ---------- builds: weapon and artifact icons come from two sprite sheets ----------
function sicon(kind, i, px) {
  const n = txt('i', 'gi-bi'); n.style.setProperty('--s', px + 'px'); n.style.setProperty('--cx', i % 10); n.style.setProperty('--cy', Math.floor(i / 10)); n.style.setProperty('--r', SROWS[kind]);
  n.style.backgroundImage = `url("${kind === 'w' ? WSHEET : RSHEET}")`; return n;
}
const PCTS = new Set(['HP%', 'ATK%', 'DEF%', 'ER', 'CRIT Rate', 'CRIT DMG', 'Healing']);
const fmtStat = (k, v) => (PCTS.has(k) || k.endsWith(' DMG')) ? v.toFixed(1) + '%' : String(Math.round(v));
const shortMain = (m) => m.replace(/^(Pyro|Hydro|Electro|Cryo|Dendro|Anemo|Geo|Physical) DMG$/, '$1');
const SLOT_ORDER = ['flower', 'plume', 'sands', 'goblet', 'circlet'];
// the store hands nested lists over as JSON text, so parse them once per load
const J = (v) => { if (typeof v !== 'string') return v || []; try { return JSON.parse(v); } catch (e) { return []; } };
let bsrc = null, bnorm = [];
function builds() { const s = ok('builds'); if (!s) return []; if (s !== bsrc) { bsrc = s; bnorm = s.map((b) => Object.assign({}, b, {arts: J(b.arts), sets: J(b.sets)})); bnorm.forEach((b) => b.arts.forEach((a) => { a.subs = J(a.subs); })); } return bnorm; }
const buildOf = (name) => builds().find((b) => b.name === name);
function artTitle(a) { return `${a.set} · ${a.main} +${a.level}\n` + a.subs.map(([k, v]) => `${k} ${fmtStat(k, v)}`).join('\n'); }
function artIcon(a, px) { const i = sicon('r', a.icon, px); i.dataset.rar = a.rarity; i.title = artTitle(a); return i; }
function weaponIcon(b, px) { const i = sicon('w', b.weaponIcon, px); i.dataset.rar = b.weaponRarity; return i; }
const setChips = (b) => b.sets.filter((s) => s.n >= 2).map((s) => { const c = txt('span', 'gi-sc'); c.append(sicon('r', s.icon, 22), txt('span', null, `${s.n >= 4 ? 4 : 2}× ${s.name}`)); return c; });

dash.calc('buildStats', {
  inputs: ['builds'], title: 'Account builds',
  description: 'How many characters are on your account, how many wear a full five-piece artifact set, how many are level 90 and your average crit value.',
  fn: (b) => [{chars: b.length, full: b.filter((x) => x.pieces === 5).length, maxed: b.filter((x) => x.level >= 90).length, avgCv: Math.round(d3.mean(b.filter((x) => x.pieces === 5), (x) => x.cv) || 0)}]
});

dash.draw('builds', (el) => {
  const st = settle(el, ['builds', 'roster']);
  if (st === 'error') return failNote(el, 'your builds');
  if (st !== 'ok') { el.replaceChildren(); return; }
  const names = byName(), go = fresh('builds', el), all = builds();
  let B = all.filter((b) => names.has(b.name));
  if (G.bel) B = B.filter((b) => names.get(b.name).element === G.bel);
  const by = {cv: (b) => b.cv, level: (b) => b.level * 10 + b.ascension, cons: (b) => b.constellation * 1000 + b.level}[G.bsort];
  B.sort((a, b) => by(b) - by(a) || a.name.localeCompare(b.name));
  const maxCv = d3.max(all, (b) => b.cv) || 1;
  el.replaceChildren(...B.map((b) => {
    const r = names.get(b.name), c = txt('article', 'gi-bc'); c.style.setProperty('--c', elc(r.element)); c.dataset.name = r.name; c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `Open ${r.name}`);
    const f = face(r); f.removeAttribute('data-name');
    const who = txt('div', 'who'), lv = txt('div', 'lv'), cons = txt('span', 'gi-cons');
    for (let i = 0; i < 6; i++) cons.append(txt('i', i < b.constellation ? 'on' : null));
    lv.append(txt('span', null, 'Lv ' + b.level), cons); who.append(txt('b', null, r.name), lv);
    const tal = txt('div', 'gi-tal'); [b.auto, b.skill, b.burst].forEach((t) => tal.append(txt('span', t >= 10 ? 'max' : null, String(t))));
    const hd = txt('div', 'gi-bc-hd'); hd.append(f, who, tal);
    const parts = [hd];
    if (b.weapon) {
      const wr = txt('div', 'gi-wr'), wt = txt('div'); wt.append(txt('b', null, b.weapon), txt('small', null, `R${b.weaponRefine} · Lv ${b.weaponLevel}`));
      wr.append(weaponIcon(b, 48), wt); parts.push(wr);
    }
    const arts = txt('div', 'gi-arts');
    SLOT_ORDER.forEach((s) => {
      const a = b.arts.find((x) => x.slot === s), cell = txt('div', 'gi-art');
      if (a) cell.append(artIcon(a, 40), txt('small', null, shortMain(a.main))); else { cell.classList.add('empty'); cell.append(txt('i', 'ph')); }
      arts.append(cell);
    });
    parts.push(arts);
    if (b.pieces) {
      const ft = txt('div', 'gi-bc-ft'), chips = txt('div', 'gi-scs'); chips.append(...setChips(b));
      const cv = txt('div', 'gi-cvm'), bar = txt('div', 'gi-bar'), bi = txt('i', 'b'); growBar(bi, (b.cv / maxCv * 100) + '%', go, 0); bar.append(bi);
      cv.append(txt('b', null, String(Math.round(b.cv))), bar); ft.append(chips, cv); parts.push(ft);
    }
    c.append(...parts); return c;
  }));
  stagger([...el.children], go);
});

function buildDetail(b) {
  const box = txt('div', 'gi-bd');
  if (b.weapon) { const wr = txt('div', 'gi-wr'), wt = txt('div'); wt.append(txt('b', null, b.weapon), txt('small', null, `R${b.weaponRefine} · Lv ${b.weaponLevel}`)); wr.append(weaponIcon(b, 56), wt); box.append(wr); }
  b.arts.forEach((a) => {
    const row = txt('div', 'gi-ar'), tx = txt('div', 'tx'), subs = txt('div', 'subs');
    a.subs.forEach(([k, v]) => { const s = txt('span', /CRIT/.test(k) ? 'crit' : null); s.append(txt('em', null, k), ' ', fmtStat(k, v)); subs.append(s); });
    tx.append(txt('b', null, `${a.main} · +${a.level}`), txt('small', null, a.set), subs);
    row.append(artIcon(a, 46), tx); box.append(row);
  });
  if (b.pieces) { const cvr = txt('div', 'gi-bcv'); cvr.append(txt('b', null, String(Math.round(b.cv))), txt('small', null, `${b.critRate.toFixed(1)}% · ${b.critDmg.toFixed(1)}%`)); box.append(cvr); }
  return box;
}

// ---------- teams ----------
// Make a squad member the focused (centre) character of their block; the old focus takes their seat.
// Only the two portraits change: their content is swapped in place and glides between the two spots.
function retarget(f, r, hub, team, seat) {
  f.dataset.st = stOf(r.status).key; f.style.setProperty('--c', elc(r.element)); f.setAttribute('aria-label', `${r.name}, ${r.status}`);
  const p = f.querySelector('.gi-pic'); p.textContent = ''; setPic(p, r.pic, true); if (r.pic == null) p.textContent = r.name.slice(0, 1);
  if (hub) { delete f.dataset.swap; delete f.dataset.seat; f.dataset.name = r.name; f.dataset.k = team + ':' + r.name; }
  else { swapable(f, team, r.name); f.dataset.seat = seat; }
}
function swapFocus(team, seat) {
  const nm = byName(), pair = [];
  const board = root.querySelector(`#block-${team}`), map = root.querySelector(`#squad-map .gi-tc[data-blk="${team}"]`);
  const bk = blocksOf().find((x) => String(x.team) === String(team)); if (!bk) return;
  const [si, sj] = seat.split('-').map(Number), other = bk.squads[si] && bk.squads[si][sj]; if (!other) return;
  const newHub = other, newMem = bk.shared;
  G.focus[team] = (G.focus[team] || []).concat(seat).slice(-40);
  try { localStorage.setItem(FKEY, JSON.stringify(G.focus)); } catch (e) { /* storage may be blocked */ }
  const spots = [];
  if (board) {
    const hubF = board.querySelector('.gi-slot.hub .gi-face'), memF = board.querySelector(`.gi-face[data-seat="${seat}"]`);
    if (hubF && memF) spots.push({hubF, memF, hubN: hubF.parentElement.querySelector('.nm'), memN: memF.parentElement.querySelector('.nm'), box: board});
  }
  if (map) {
    const hubT = map.querySelector('.gi-tn.hubn'), memT = map.querySelector(`.gi-tn .gi-face[data-seat="${seat}"]`);
    if (hubT && memT) spots.push({hubF: hubT.querySelector('.gi-face'), memF: memT, hubTn: hubT, memTn: memT.parentElement, cap: map.querySelector('.gi-tcap b'), box: map});
  }
  const firsts = spots.map((s) => [s.hubF.getBoundingClientRect(), s.memF.getBoundingClientRect()]);
  spots.forEach((s) => {
    retarget(s.hubF, newHub, true, team, seat); retarget(s.memF, newMem, false, team, seat);
    if (s.hubN) s.hubN.textContent = newHub.name; if (s.memN) s.memN.textContent = newMem.name;
    if (s.hubTn) { s.hubTn.dataset.who = newHub.name; s.memTn.dataset.who = newMem.name; }
    if (s.cap) s.cap.textContent = newHub.name;
    s.box.style.setProperty('--c', elc(newHub.element));
  });
  if (!motion) return;
  spots.forEach((s, k) => {
    const [h0, m0] = firsts[k];
    [[s.hubF, m0], [s.memF, h0]].forEach(([f, from]) => {
      const to = f.getBoundingClientRect(); if (!to.width) return;
      f.style.zIndex = 5;
      const an = f.animate([{transformOrigin: '0 0', transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`}, {transformOrigin: '0 0', transform: 'none'}], {duration: 600, easing: 'cubic-bezier(.6,.05,.25,1)'});
      an.onfinish = an.oncancel = () => { f.style.zIndex = ''; };
    });
  });
}
function swapable(f, team, who) { f.removeAttribute('data-name'); f.dataset.swap = team; f.dataset.who = who; f.dataset.k = team + ':' + who; f.title = ''; }
// Lineups board: each block is one shared character plus three squads of up to three.
dash.draw('board', (el) => {
  const st = settle(el, ['teams', 'roster']);
  if (st === 'error') return failNote(el, 'your teams');
  if (st !== 'ok') { el.replaceChildren(); return; }
  const go = fresh('board', el);
  el.replaceChildren(...blocksOf().map((bk) => {
    const card = txt('article', 'gi-team'); card.id = `block-${bk.team}`;
    card.style.setProperty('--c', elc(bk.shared && bk.shared.element));
    const hd = document.createElement('header'), els = txt('div', 'els');
    [...new Set([bk.shared, ...bk.squads.flat()].filter(Boolean).map((p) => p.element))].forEach((e) => els.append(eico(e)));
    hd.append(txt('h3', null, `Block ${bk.team}`), els);
    const grid = txt('div', 'gi-slots');
    const hub = txt('div', 'gi-slot hub');
    if (bk.shared) { const hf = face(bk.shared); hf.dataset.k = bk.team + ':' + bk.shared.name; hub.append(hf, txt('span', 'nm', bk.shared.name)); }
    grid.append(hub);
    bk.squads.forEach((sq, i) => {
      const sl = txt('div', 'gi-slot');
      if (!sq.length) { sl.classList.add('blank'); grid.append(sl); return; }
      sq.forEach((p, j) => { const row = txt('div', 'mem'); const f = face(p, 'sm'); swapable(f, bk.team, p.name); f.dataset.seat = i + '-' + j; row.append(f, txt('span', 'nm', p.name)); sl.append(row); });
      grid.append(sl);
    });
    card.append(hd, grid);
    return card;
  }));
  stagger([...el.children], go);
});

// Squad map: every block as a trefoil. The shared character sits in the middle; each squad is a petal around it.
// Point at anyone to light them up everywhere else they appear.
dash.draw('trefoil', {
  mount(el) {
    const m = {line: txt('p', 'gi-trl'), grid: txt('div', 'gi-tgrid')};
    el.append(m.line, m.grid);
    const dflt = '\u00a0';
    m.line.textContent = dflt;
    balance(m.grid, 250);
    const light = (who) => {
      el.classList.toggle('hl', !!who);
      m.grid.querySelectorAll('.gi-tn').forEach((n) => n.classList.toggle('on', !!who && n.dataset.who === who));
      if (!who) { m.line.textContent = dflt; return; }
      const ns = [...m.grid.querySelectorAll('.gi-tn')].filter((n) => n.dataset.who === who);
      const blocks = new Set(ns.map((n) => n.dataset.blk)), squads = new Set();
      ns.forEach((n) => {
        if (n.dataset.sq) squads.add(n.dataset.blk + n.dataset.sq);
        else m.grid.querySelectorAll(`.gi-tn[data-blk="${n.dataset.blk}"][data-sq]`).forEach((q) => squads.add(q.dataset.blk + q.dataset.sq));
      });
      const hubs = ns.filter((n) => n.classList.contains('hubn')).length, sq = squads.size;
      m.line.textContent = `${who} · in ${sq} squad${sq === 1 ? '' : 's'} across ${blocks.size} block${blocks.size === 1 ? '' : 's'}${hubs ? ' · the shared centre of ' + hubs : ''}`;
    };
    m.grid.addEventListener('pointerover', (e) => { const n = e.target.closest('.gi-tn'); if (n) light(n.dataset.who); });
    m.grid.addEventListener('pointerleave', () => light(null));
    m.grid.addEventListener('focusin', (e) => { const n = e.target.closest('.gi-tn'); if (n) light(n.dataset.who); });
    m.grid.addEventListener('focusout', () => light(null));
    return m;
  },
  update(el, m) {
    const st = settle(el, ['teams', 'roster']);
    if (st === 'error') { m.grid.replaceChildren(txt('p', 'gi-empty', "Couldn't load your teams.")); return; }
    if (st !== 'ok') return;
    const go = fresh('trefoil', el);
    const PETAL = [-90, 30, 150], CX = 50, CY = 50, DIST = 31, MR = 9.8, HUB = 19, MEM = 10.6;
    const rad = (d) => d * Math.PI / 180, ns = 'http://www.w3.org/2000/svg';
    const cards = blocksOf().map((bk, bi) => {
      const card = txt('article', 'gi-tc'); card.style.setProperty('--c', elc(bk.shared && bk.shared.element)); card.dataset.blk = bk.team;
      const stage = txt('div', 'gi-tstage');
      const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('aria-hidden', 'true');
      const place = (p, x, y, w, cls, extra) => {
        const n = txt('span', 'gi-tn' + (cls ? ' ' + cls : '')); n.dataset.who = p.name; n.dataset.blk = bk.team;
        n.style.left = x + '%'; n.style.top = y + '%'; n.style.setProperty('--w', w + '%');
        n.style.setProperty('--dx', (CX - x) + '%'); n.style.setProperty('--dy', (CY - y) + '%');
        if (extra) Object.assign(n.dataset, extra);
        const f = face(p); if (!cls) { swapable(f, bk.team, p.name); f.dataset.seat = extra.seat; } else f.dataset.k = bk.team + ':' + p.name; n.append(f); return n;
      };
      const nodes = [];
      bk.squads.forEach((sq, i) => {
        if (!sq.length) return;
        const a = rad(PETAL[i]), px = CX + DIST * Math.cos(a), py = CY + DIST * Math.sin(a);
        const g = document.createElementNS(ns, 'g'); g.setAttribute('class', 'pet'); g.style.setProperty('--k', i);
        const c = document.createElementNS(ns, 'circle'); c.setAttribute('cx', px); c.setAttribute('cy', py); c.setAttribute('r', MR + MEM * 0.75 + 1.4); c.setAttribute('class', 'bg');
        const ln = document.createElementNS(ns, 'path'); ln.setAttribute('pathLength', '1');
        const bend = 7 * (i === 1 ? 1 : i === 2 ? -1 : 1);
        ln.setAttribute('d', `M${CX} ${CY} Q ${CX + (px - CX) / 2 - Math.sin(a) * bend} ${CY + (py - CY) / 2 + Math.cos(a) * bend} ${px} ${py}`);
        ln.setAttribute('class', 'ln');
        g.append(ln, c); svg.append(g);
        sq.forEach((p, j) => {
          const ang = sq.length === 1 ? a : sq.length === 2 ? a + rad(90) + rad(180) * j : a + rad(120) * j;
          const r = sq.length === 1 ? 0 : MR;
          const n = place(p, px + r * Math.cos(ang), py + r * Math.sin(ang), MEM, '', {sq: SQ[i], seat: i + '-' + j});
          n.style.setProperty('--k', i * 3 + j + 1); nodes.push(n);
        });
      });
      stage.append(svg);
      if (bk.shared) { const h = place(bk.shared, CX, CY, HUB, 'hubn'); h.style.setProperty('--k', 0); stage.append(h); }
      nodes.forEach((n) => stage.append(n));
      stage.querySelectorAll('.gi-tn .gi-face').forEach((f) => { f.tabIndex = 0; });
      const cap = txt('div', 'gi-tcap'); cap.append(txt('b', null, bk.shared ? bk.shared.name : `Block ${bk.team}`), txt('small', null, String(bk.team)));
      card.append(stage, cap);
      if (go) { card.style.setProperty('--i', bi); card.classList.add('gi-tgo'); }
      return card;
    });
    m.grid.replaceChildren(...cards);
  }
});

dash.draw('bench', (el) => {
  const st = settle(el, ['roster', 'teams']);
  if (st === 'error') return failNote(el, 'the roster');
  if (st !== 'ok') { el.replaceChildren(); return; }
  const nm = byName();
  const R = ok('teams').filter((t) => t.board === 'Bench').sort((a, b) => a.pick - b.pick).map((t) => nm.get(t.character)).filter(Boolean);
  const fs = R.map((r) => face(r)); stagger(fs, fresh('bench', el));
  el.replaceChildren(...(R.length ? fs : [txt('p', 'gi-empty', 'Nobody is on the bench.')]));
});

// ---------- wishlist ----------
dash.draw('wish', (el) => {
  const st = settle(el, ['roster']);
  if (st === 'error') return failNote(el, 'the roster');
  if (st !== 'ok') { el.replaceChildren(); return; }
  const want = el.dataset.kind === 'build' ? ['Owned, not built'] : ["Don't have", 'Upcoming'];
  const R = ok('roster').filter((r) => want.includes(r.status)).sort((a, b) => usesOf(b) - usesOf(a) || sortChars(a, b));
  const go = fresh('wish', el);
  el.replaceChildren(...R.map((r, i) => {
    const c = txt('div', 'gi-wcard'); c.dataset.name = r.name; c.style.setProperty('--fd', -((i * 0.45) % 3.6) + 's'); c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `Open ${r.name}`);
    c.style.setProperty('--c', elc(r.element));
    const f = face(r, null, 'span'); f.removeAttribute('data-name');
    c.append(f, txt('b', null, r.name), txt('span', null, r.status === 'Upcoming' ? `${r.element} · upcoming` : `${r.element} · ${stars(r.rarity)} · ${r.weapon}`));
    if (usesOf(r) > 0) c.append(txt('span', 'gi-chip', 'In your lineups'));
    return c;
  }));
  stagger([...el.children], go);
});

// ---------- character card ----------
dash.draw('cardview', (el) => {
  const r = G.sel && byName().get(G.sel);
  if (!r) { el.replaceChildren(); return; }
  el.style.setProperty('--c', elc(r.element));
  el.parentElement.style.setProperty('--c', elc(r.element));
  const x = txt('button', 'gi-cv-x'); x.type = 'button'; x.dataset.close = 'cv'; x.setAttribute('aria-label', 'Close');
  x.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
  const top = txt('div', 'gi-cv-top'); const f = face(r, null, 'span'); f.removeAttribute('data-name');
  top.append(f, txt('h3', null, r.name), txt('div', 'stars', r.rarity ? '★'.repeat(r.rarity) : 'Upcoming'));
  const dl = txt('dl', 'gi-facts');
  const fact = (k, v, pre) => { const d = txt('div'); const dd = txt('dd'); if (pre) dd.append(pre); dd.append(v); d.append(txt('dt', null, k), dd); dl.append(d); };
  fact('Element', r.element || '—', r.element ? eico(r.element) : null);
  fact('Weapon', r.weapon || '—'); fact('Region', r.region || '—');
  fact('Released', r.released ? d3.utcFormat('%b %-d, %Y')(new Date(r.released)) : 'Not yet');
  const chip = txt('span', 'gi-chip', r.status); chip.style.setProperty('--t', stOf(r.status).c);
  fact('Status', chip); fact('Teams', String(usesOf(r)));
  const parts = [x, top, dl];
  const bld = buildOf(r.name); if (bld) { parts.push(txt('h4', null, 'Build')); parts.push(buildDetail(bld)); }
  const benched = (ok('teams') || []).some((t) => t.board === 'Bench' && t.character === r.name);
  if (benched) parts.push(txt('p', 'gi-note', 'On your bench.'));
  const mine = blocksOf().flatMap((bk) => bk.squads.map((sq, i) => ({bk, sq, i})).filter((o) => o.sq.length && (bk.shared === undefined ? false : (bk.shared.name === r.name || o.sq.some((m) => m.name === r.name)))));
  if (mine.length) {
    parts.push(txt('h4', null, 'Squads'));
    const list = txt('div', 'gi-cv-teams');
    mine.forEach(({bk, sq, i}) => {
      const row = txt('div', 'gi-cv-team'); row.append(txt('span', null, `Block ${bk.team}`));
      const fs = txt('div', 'fs'); [bk.shared, ...sq].forEach((p) => p && fs.append(face(p, 'sm')));
      row.append(fs); list.append(row);
    });
    parts.push(list);
  } else if (!benched) parts.push(txt('p', 'gi-note', 'Not in any of your lineup squads yet.'));
  el.replaceChildren(...parts);
  x.focus({preventScroll: true});
});

// ---------- find ----------
dash.draw('finder', (el) => {
  const R = ok('roster');
  if (!R) { el.replaceChildren(); return; }
  const q = G.fq.trim().toLowerCase();
  const hits = R.filter((r) => !q || r.name.toLowerCase().includes(q) || (r.element || '').toLowerCase().startsWith(q)).sort((a, b) => {
    const sa = a.name.toLowerCase().startsWith(q) ? 0 : 1, sb = b.name.toLowerCase().startsWith(q) ? 0 : 1; return sa - sb || a.name.localeCompare(b.name);
  }).slice(0, 40);
  G.fi = Math.min(G.fi, Math.max(0, hits.length - 1));
  el.replaceChildren(...(hits.length ? hits.map((r, i) => {
    const b = txt('button', 'gi-find-item'); b.type = 'button'; b.dataset.name = r.name; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(i === G.fi));
    const f = face(r, null, 'span'); f.removeAttribute('data-name');
    b.append(f, txt('b', null, r.name), txt('span', null, `${r.element || ''} · ${r.status}`));
    return b;
  }) : [txt('p', 'gi-empty', 'No character by that name.')]));
  const cur = el.querySelector('[aria-selected="true"]'); if (cur) cur.scrollIntoView({block: 'nearest'});
});

// ---------- listening ----------
if (!root) return;
const cv = document.getElementById('gi-cv'), find = document.getElementById('gi-find'), fq = document.getElementById('gi-find-q');
const placeAt = (box) => { const top = Math.max(12, -root.getBoundingClientRect().top + 40); box.style.top = top + 'px'; };
let lastFocus = null;
function openCard(name) {
  lastFocus = document.activeElement;
  G.sel = name; closeFind(true);
  const card = cv && cv.querySelector('.gi-cv-card'); if (!card) return;
  placeAt(card); cv.hidden = false; dash.draw('cardview');
}
function closeCard() { if (!cv || cv.hidden) return; cv.hidden = true; G.sel = null; if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll: true}); }
function openFind() {
  if (!find) return; lastFocus = document.activeElement;
  const box = find.querySelector('.gi-find-box'); if (box) placeAt(box);
  find.hidden = false; G.fq = ''; G.fi = 0; if (fq) { fq.value = ''; fq.focus({preventScroll: true}); }
  dash.draw('finder');
}
function closeFind(silent) { if (!find || find.hidden) return; find.hidden = true; if (!silent && lastFocus && lastFocus.focus) lastFocus.focus({preventScroll: true}); }

root.addEventListener('click', (e) => {
  const sw = e.target.closest('[data-swap]');
  if (sw) { e.stopPropagation(); swapFocus(sw.dataset.swap, sw.dataset.seat); return; }
  const c = e.target.closest('[data-close]');
  if (c) { if (c.dataset.close === 'cv') closeCard(); else closeFind(); return; }
  const n = e.target.closest('[data-name]');
  if (n) openCard(n.dataset.name);
});
root.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && (e.target.classList.contains('gi-wcard') || e.target.classList.contains('gi-bc'))) { e.preventDefault(); openCard(e.target.dataset.name); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (find && !find.hidden) closeFind(); else closeCard(); return; }
  const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable);
  if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && root.isConnected) { e.preventDefault(); openFind(); }
});
const fb = document.getElementById('gi-findbtn'); if (fb) fb.addEventListener('click', openFind);
if (fq) {
  fq.addEventListener('input', () => { G.fq = fq.value; G.fi = 0; dash.draw('finder'); });
  fq.addEventListener('keydown', (e) => {
    const items = find.querySelectorAll('.gi-find-item');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); G.fi = Math.max(0, Math.min(items.length - 1, G.fi + (e.key === 'ArrowDown' ? 1 : -1))); items.forEach((b, i) => b.setAttribute('aria-selected', String(i === G.fi))); if (items[G.fi]) items[G.fi].scrollIntoView({block: 'nearest'}); }
    if (e.key === 'Enter' && items[G.fi]) { e.preventDefault(); openCard(items[G.fi].dataset.name); }
  });
}

// each section fades and rises in once, as it scrolls into view
if (motion && 'IntersectionObserver' in window) {
  root.classList.add('gi-rv');
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {root: document, rootMargin: '0px 0px -6% 0px', threshold: 0.04});
  const secs = root.querySelectorAll('.gi-sec');
  secs.forEach((n) => io.observe(n));
  setTimeout(() => secs.forEach((n) => { const b = n.getBoundingClientRect(); if (b.top < innerHeight && b.bottom > 0) n.classList.add('in'); }), 2500);
}

// tabs
const tabs = root.querySelectorAll('.gi-tab'), pages = root.querySelectorAll('.gi-page');
function show(id, link) {
  if (![...pages].some((p) => p.id === id)) return;
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === id)));
  pages.forEach((p) => { p.hidden = p.id !== id; });
  if (link) dash.setLink(id);
}
tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab, true)));
const h = (location.hash || '').slice(1);
if (h) { if ([...pages].some((p) => p.id === h)) show(h); else { const pg = document.getElementById(h); const host = pg && pg.closest('.gi-page'); if (host) show(host.id); } }

// toggles
const seg = (id, attr, key, redraw) => {
  const g = document.getElementById(id); if (!g) return;
  g.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    G[key] = b.dataset[attr];
    g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    redraw(b.dataset[attr]);
  }));
};
seg('gi-mode', 'mode', 'mode', () => { G.swap.add('side'); dash.draw('pack'); dash.draw('side'); });
seg('gi-view', 'view', 'view', (v) => root.querySelectorAll('.gi-pv').forEach((p) => { p.hidden = p.dataset.pv !== v; }));
root.querySelectorAll('.gi-efs:not(.bf)').forEach((grp) => grp.querySelectorAll('.gi-ef').forEach((b) => b.addEventListener('click', () => {
  if ('el' in b.dataset) G.el = b.dataset.el; else G.rar = b.dataset.rar;
  grp.querySelectorAll('.gi-ef').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  G.swap.add('tiers'); G.swap.add('table'); dash.draw('tiers'); dash.draw('table');
})));
seg('gi-bsort', 'bsort', 'bsort', () => { G.swap.add('builds'); dash.draw('builds'); });
root.querySelectorAll('.gi-efs.bf').forEach((grp) => grp.querySelectorAll('.gi-ef').forEach((b) => b.addEventListener('click', () => {
  G.bel = b.dataset.el; grp.querySelectorAll('.gi-ef').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  G.swap.add('builds'); dash.draw('builds');
})));
const q = document.getElementById('gi-q');
if (q) q.addEventListener('input', () => { G.q = q.value.trim(); dash.draw('tiers'); dash.draw('table'); });

// light / dark, remembered on this browser
const tb = document.getElementById('gi-theme');
const setTheme = (on, keep) => {
  root.classList.toggle('light', on);
  if (tb) { tb.setAttribute('aria-pressed', String(on)); tb.setAttribute('aria-label', on ? 'Dark mode' : 'Light mode'); }
  if (keep) { try { localStorage.setItem('gi-theme', on ? 'light' : 'dark'); } catch (e) {} }
};
if (tb) tb.addEventListener('click', () => {
  const on = !root.classList.contains('light');
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => setTheme(on, true)); else setTheme(on, true);
});
try { if (localStorage.getItem('gi-theme') === 'light') setTheme(true); } catch (e) {}

// print every page
let printed = null;
window.addEventListener('beforeprint', () => { if (printed) return; printed = [...pages].map((p) => p.hidden); pages.forEach((p) => { p.hidden = false; }); });
window.addEventListener('afterprint', () => { if (!printed) return; pages.forEach((p, i) => { p.hidden = printed[i]; }); printed = null; });
balance(root.querySelector('.gi-board'), 400); balance(root.querySelector('.gi-champs'), 250); root.querySelectorAll('.gi-wgal').forEach((g) => balance(g, 150));
balance(root.querySelector('.gi-bgal'), 300);
})();
