const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const site=path.join(__dirname,'../site');
const read=f=>fs.readFileSync(path.join(site,f),'utf8');
const js=['gi.js','analytics.js','account-model.js'].map(f=>[f,read(f)]);
test('no browser dialogs; every confirmation is drawn in the page',()=>{
 for(const [f,t] of js)assert.doesNotMatch(t,/(^|[^.\w])(alert|confirm|prompt)\s*\(|beforeunload|showOpenFilePicker|showSaveFilePicker/,f);
});
test('names are never cut off with an ellipsis',()=>{
 assert.doesNotMatch(read('gi.css'),/text-overflow\s*:\s*ellipsis|line-clamp/);
});
test('no backdrop blur; surfaces stay flat',()=>{
 assert.doesNotMatch(read('gi.css'),/backdrop-filter/);
});
test('page backgrounds and the title are flat colour',()=>{
 const css=read('gi.css');
 assert.doesNotMatch(css,/\n\s*background:radial-gradient\([^\n]*var\(--bg\)/);
 assert.doesNotMatch(css,/\.gi\.light \.gi-title\{[^}]*gradient/);
});
