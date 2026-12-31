'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('DNA laboratory exposes lineage gate, eligible parent selection and engine action',()=>{
 const ui=read('js/expansion-ui.js');
 assert.match(ui,/E\.longplayRequirements\(s,target\)/);
 assert.match(ui,/data-dna-parent/);\n assert.match(ui,/target>0&&E\\.longplayRequirements/);
 assert.match(ui,/case 'dnaEvolve'/);
 assert.match(ui,/E\.longplayTransform\(s,ids,Number\(b\.dataset\.target\)\)/);
});

test('creature renderer has distinct animal-inspired anatomy for all lineage ids',()=>{
 const art=read('js/creature-art.js');
 assert.match(art,/function speciesBlueprint/);
 assert.match(art,/soft-amphibian/);
 assert.match(art,/reef-swimmer/);
 assert.match(art,/canopy-glider/);
 assert.match(art,/crystal-climber/);
 assert.match(art,/form\.maturity>=2/);
 assert.match(art,/form\.maturity>=3/);
});

test('DNA hue slider updates its swatch live',()=>{
 const ui=read('js/expansion-ui.js'),css=read('assets/style.css');
 assert.match(ui,/data-dna-hue-preview/);
 assert.match(ui,/addEventListener\('input'/);
 assert.match(ui,/dnaHuePreview/);\n assert.match(ui,/dnaCreaturePreview/);\n assert.match(ui,/art\\.draw\\(ctx,pet/);
 assert.match(css,/\.dna-hue-preview/);
});

test('Lumi HUD is connected to popup and shows pet account balances',()=>{
 const html=read('index.html'),app=read('js/app.js'),hud=read('js/resource-hud-ui.js');
 assert.match(html,/data-do="hudDetails" data-hud="credits"/);
 assert.match(app,/ResourceHUD\?\.open\?\.\(s,button\.dataset\.hud/);
 assert.match(hud,/personal account/);
});
