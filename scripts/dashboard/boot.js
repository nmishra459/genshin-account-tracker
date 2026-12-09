(async () => {
  'use strict';
  const B = {inv: '17a1f86c7f973792e37d6b157aaa8758', meta: 'a029c772ca44e16fb930bee385ad9cdf', builds: 'd3656b3b1a85251b9abbb84ae7f16a9a', roster: '282a10bccde73205eef3317998d91772'};
  const get = async (id) => { const r = await fetch('/_blob/' + id, {cache: 'no-cache'}); if (!r.ok) throw Error(id + ' ' + r.status); return r.json(); };
  try {
    const [roster, builds, metadata, seedRaw] = await Promise.all([get(B.roster), get(B.builds), get(B.meta), get(B.inv)]);
    const baseline = {roster, builds};
    const seedModel = GIModel.normalize(seedRaw, roster, builds, metadata);
    let saved = null, model = null;
    try { saved = JSON.parse(localStorage.getItem('gi-account-v1')); if (saved && saved.raw) model = GIModel.normalize(saved.raw, roster, builds, metadata); else saved = null; } catch (e) { saved = null; }
    model = model || seedModel;
    const snapshots = (saved && saved.snapshots) || [GIModel.snapshot(seedModel, seedRaw.captureDate || '2026-12-07')];
    window.GIAccount = {baseline, saved, model, snapshots, seedModel, metadata};
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'analytics.js'; s.onload = res; s.onerror = rej; document.body.append(s); });
  } catch (e) { console.error('Account pages could not load', e); }
})();
