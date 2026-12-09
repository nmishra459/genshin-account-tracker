const {test,expect}=require('@playwright/test');
const path=require('node:path');
test('bundled inventory, tabs, profiles and local import',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/');
 await expect(page.locator('[data-tab="account"]')).toBeVisible({timeout:30000});
 await page.locator('[data-tab="artifacts"]').click();
 await expect(page.locator('#artifacts .metrics').first()).toContainText('2,595');
 await page.locator('#artifacts select[aria-label="Equipped status"]').selectOption('Unequipped');
 await expect(page.locator('#artifacts .pager')).toContainText('2134');
 await page.locator('[data-tab="weapons"]').click();
 await expect(page.locator('#weapons .metrics')).toContainText('299');
 await page.locator('#weapons select[aria-label="Status"]').selectOption('Unequipped');
 await expect(page.locator('#weapons .pager')).toContainText('186');
 await page.locator('[data-tab="investment"]').click();
 await expect(page.locator('#investment .inv-summary')).toContainText('113');
 await page.locator('#investment input[type="search"]').fill('Jean');
 await page.locator('#investment [data-name="Jean"]').click();
 await expect(page.locator('#gi-cv')).toBeVisible();
 await expect(page.locator('#gi-cv')).toContainText('Artifact substat contributions');
 await expect(page).toHaveURL(/character=Jean/);
 await page.reload();
 await expect(page.locator('#gi-cv')).toBeVisible({timeout:30000});
 await page.locator('#gi-cv [data-close="cv"]').first().click();
 await page.locator('[data-tab="account"]').click();
 await Promise.all([page.waitForEvent('load'),page.locator('#account input[type=file]').setInputFiles(path.join(process.cwd(),'data/account-inventory.json'))]);
 await expect(page.locator('#account .metrics').first()).toContainText('2595',{timeout:30000});
 await expect.poll(async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gi-account-v1')||'null')?.snapshots?.length)).toBe(2);
 await expect(page.locator('#account')).toContainText('2595');
 expect(errors).toEqual([]);
});
test('lineup changes preserve unaffected DOM and update graph',async({page})=>{
 await page.goto('http://127.0.0.1:8765/#teams');
 await expect(page.locator('[data-tab="network"]')).toBeVisible({timeout:30000});
 await page.locator('[data-tab="teams"]').click();
 await page.locator('#board .gi-team').first().scrollIntoViewIfNeeded();
 const before=await page.evaluate(()=>{const cards=[...document.querySelectorAll('#board .gi-team')];window.unaffected=cards[1];window.member=cards[0].querySelector('[data-zone="sq"][data-i="1"]');return GI.getLayout()});
 const target=page.locator('#board .gi-team').first().locator('[data-swap]').first();
 await target.click();
 await expect.poll(()=>page.evaluate(()=>GI.getLayout())).not.toEqual(before);
 expect(await page.evaluate(()=>window.unaffected===document.querySelectorAll('#board .gi-team')[1])).toBe(true);
 expect(await page.evaluate(()=>window.member?.isConnected)).toBe(true);
 await page.locator('[data-undo-layout]').click();
 expect(await page.evaluate(()=>GI.getLayout())).toEqual(before);
 await page.locator('[data-redo-layout]').click();
 expect(await page.evaluate(()=>GI.getLayout())).not.toEqual(before);
 await page.locator('[data-tab="network"]').click();
 await expect(page.locator('#network .net-node').first()).toBeVisible();
 await expect(page.locator('#network select[aria-label="First squad"]')).toBeVisible();
});
test('mobile navigation and bounded inventory table',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:8765/#artifacts');
 await expect(page.locator('#artifacts')).toBeVisible({timeout:30000});
 await expect(page.locator('#artifacts .pager')).toContainText('2595');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+3)).toBe(true);
});

test('visual polish controls and investment views',async({page})=>{
 await page.goto('http://127.0.0.1:8765/#investment');
 await expect(page.locator('#investment .inv-card').first()).toBeVisible({timeout:30000});
 await expect(page.locator('#investment .gi-invest-face').first()).toBeVisible();
 await page.locator('#investment .inv-breakdown summary').click();
 await expect(page.locator('#investment .inv-breakdown-grid')).toBeVisible();
 await page.locator('#investment select[aria-label="View"]').selectOption('Table');
 await expect(page.locator('#investment table')).toBeVisible();
 await page.locator('[data-tab="teams"]').click();
 await expect(page.getByRole('button',{name:'Import lineups'})).toBeVisible();
 await expect(page.locator('.gi-layout-tools input[type=file]')).toBeHidden();
 await page.locator('[data-tab="network"]').click();
 await page.getByRole('button',{name:'Fit graph'}).click();
 await expect(page.locator('#network .gi-network-face').first()).toBeVisible();
 await expect(page.locator('#network .net-node').first()).toBeVisible();
});

test('graph character picker searches, selects and closes with keyboard',async({page})=>{
 await page.goto('http://127.0.0.1:8765/#network');
 const picker=page.getByRole('button',{name:'Focus character'});
 await expect(picker).toBeVisible({timeout:30000});
 await picker.click();
 const search=page.getByRole('searchbox',{name:'Find graph character'});
 await expect(search).toBeFocused();
 await search.fill('Albedo');
 await expect(page.locator('.net-picker-option')).toHaveCount(1);
 await search.press('Enter');
 await expect(picker).toContainText('Albedo');
 await expect(page.locator('#net-character-picker')).toBeHidden();
 await picker.click();
 await search.press('Escape');
 await expect(picker).toBeFocused();
 await expect(page.locator('#net-character-picker')).toBeHidden();
});

test('centre promotion preserves squad size and board width',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('http://127.0.0.1:8765/#teams');
 const block=page.locator('#block-1');
 await expect(block).toBeVisible({timeout:30000});
 const before=await page.evaluate(()=>GI.getLayout());
 const width=(await block.boundingBox()).width;
 const member=block.locator('[data-zone="sq"]').first();
 const name=await member.getAttribute('data-who');
 await member.click();
 const after=await page.evaluate(()=>GI.getLayout());
 expect(after.blocks[0].hub).toBe(name);
 expect(after.blocks[0].sq.map(q=>q.length)).toEqual(before.blocks[0].sq.map(q=>q.length));
 expect(after.blocks[0].sq[0][0]).toBe(before.blocks[0].hub);
 expect((await block.boundingBox()).width).toBeGreaterThanOrEqual(width-2);
 expect((await block.boundingBox()).width).toBeGreaterThan(380);
 await page.locator('[data-undo-layout]').click();
 expect(await page.evaluate(()=>GI.getLayout())).toEqual(before);
 const source=block.locator('[data-zone="sq"]').first(),target=block.locator('[data-zone="hub"]');
 await source.scrollIntoViewIfNeeded();
 const a=await source.boundingBox(),b=await target.boundingBox();
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
 await page.mouse.down();
 await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:12});
 await page.mouse.up();
 expect(await page.evaluate(()=>GI.getLayout())).toEqual(after);
});

test('network focus animates and favicon is available',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('http://127.0.0.1:8765/#network');
 const graph=page.locator('.net-graph');
 await expect(graph).toBeVisible({timeout:30000});
 await expect.poll(async()=>graph.getAttribute('viewBox')).not.toBe('0 0 1200 650');
 await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href','favicon.svg');
 const icon=await page.request.get('http://127.0.0.1:8765/site/favicon.svg');expect(icon.ok()).toBe(true);
 await page.waitForTimeout(800);
 const layer=graph.locator(':scope > g');
 const before=await layer.getAttribute('transform');
 await page.getByRole('button',{name:'Focus character'}).click();
 await page.getByRole('searchbox',{name:'Find graph character'}).fill('Albedo');
 await page.getByRole('searchbox',{name:'Find graph character'}).press('Enter');
 await expect.poll(async()=>layer.getAttribute('transform')).not.toBe(before);
 await expect(graph.locator('.net-node.is-selected')).toHaveCount(1);
 await page.waitForTimeout(750);
 expect(await layer.getAttribute('transform')).not.toContain('NaN');
});

test('inventory overview charts render actual counts',async({page})=>{
 await page.goto('http://127.0.0.1:8765/#artifacts');
 await expect(page.locator('#artifacts .inventory-total')).toContainText('2,595',{timeout:30000});
 await expect(page.locator('#artifacts .inventory-bucket')).toHaveCount(6);
 await expect(page.locator('#artifacts .inventory-slot-row')).toHaveCount(5);
 await page.locator('[data-tab="weapons"]').click();
 await expect(page.locator('#weapons .inventory-bucket')).toHaveCount(11);
});

test('account import uses custom drop zone',async({page})=>{
 await page.goto('http://127.0.0.1:8765/#account');
 await expect(page.getByRole('button',{name:'Choose file',exact:true})).toBeVisible({timeout:30000});
 await expect(page.locator('#account input[type=file]')).toBeHidden();
 await expect(page.locator('#account .account-summary-item')).toHaveCount(3);
 await expect(page.locator('#account .account-drop')).toBeVisible();
});
