/* JSDOM integration test: mount actual HTML and exercise tabs/buttons.
   This catches runtime errors that syntax/unit tests miss. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const ROOT=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const scripts=[
 'js/legal-consent.js','js/theme.js','js/i18n.js','js/onboarding.js','js/cognitive-memory.js','js/cognitive-context.js','js/engine.js','js/evolution.js','js/progression.js','js/longplay.js','js/locked-billing.js','js/action-economy.js','js/plant-lifecycle.js','js/day-passes.js','js/plant-lifecycle-ui.js','js/fauna-lab.js','js/pet-ai-capabilities.js','js/debug-tools.js','js/memory-integrity.js','js/private-restore.js','js/storage.js','js/presence.js',
 'js/playground.js','js/game-knowledge.js','js/player-guide.js','js/peer.js','js/social.js','js/local-conversations.js','js/encrypted-archive.js','js/shared-shop.js','js/shared-store-ui.js','js/shared-playground.js','js/messages.js','js/shared-playground-art.js','js/shared-scene.js','js/audio.js','js/creature-art.js','js/world.js','js/share.js','js/gif-encoder.js','js/media.js','js/expansion-ui.js','js/play-games.js','js/ai-context.js','js/mnemos-context.js','js/advanced-intelligence.js','js/playground-memory.js','js/playground-dialogue-session.js','js/playground-ai.js','js/pet-chat-ui.js','js/longplay-ui.js','js/action-topup-ui.js','js/day-passes-ui.js','js/resource-hud-ui.js','js/player-guide-ui.js','js/warehouse-inventory.js','js/food-supply-chain.js','js/food-home-ui.js','js/lumi-economy.js','js/commerce-ui.js','js/app.js'
];
function create(){
 const dom=new JSDOM(html,{url:'https://appassets.androidplatform.net/assets/web/index.html',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;
 const noop=()=>{};
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),measureText:()=>({width:70})},{get(target,prop){return target[prop]||noop},set(target,prop,value){target[prop]=value;return true}});
 w.HTMLCanvasElement.prototype.getContext=()=>ctx;
 w.requestAnimationFrame=()=>0;
 w.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(ROOT,String(url)),'utf8'))});
 w.alert=noop;w.confirm=()=>true;w.prompt=()=>null;
 w.TrialumAndroid={betaTesterToolsEnabled:()=>true,ageSignalsAdultEligible:()=>true,
  socialApiUrl:()=>'',socialCredential:()=>'',pushStatus:()=> 'unavailable'};
 for(const file of scripts.slice(0,-1))w.eval(fs.readFileSync(path.join(ROOT,file),'utf8'));
 w.localStorage.setItem('trialum.terms.accepted.v47',JSON.stringify({version:47,acceptedAt:'2026-11-19T00:00:00.000Z'}));
 const E=w.TrialumEngine;
 const world=E.newGame('real');world.settings.language='mk'; // Existing MK assertions remain deterministic; locale auto mode is tested separately.
 world.stage=7;world.lastDay=400;world.createdAt=Date.now()-399*E.DAY_MS;
 world.insight=100000;world.compounds=100000;world.biomass=100000;world.energy=100;world.cells=10000;
 for(const e of E.ELEMENTS)world.elements[e]=1000;
 world.research.level=40;world.research.knowledge=50000;for(const k of Object.keys(world.research.fields))world.research.fields[k]=5000;
 world.labActions=20;
 world.habitats=[{id:'hab-1',name:'Тест аквариум',biome:'lagoon',capacity:80,minerals:{macro:60,micro:55},chem:{ph:7.1,temp:24,oxygen:93,toxins:1},cleanliness:95,flora:[],dayActions:5,bornDay:1,floraSlots:6}];
 world.activeHabitat='hab-1';
 world.logs.push({kind:'milestone',day:10,text:'Создадена пробна клетка'});
 E.ensureLongplay(world);
 const created=E.createPet(world,0);assert(created.ok,'UI fixture pet creation failed: '+created.message);
 const fixturePet=E.currentPet(world);assert.equal(fixturePet.waterStock,3,'New pet must receive the configured starter water reserve');fixturePet.actionsLeft=8;fixturePet.hydration=35;fixturePet.satiety=35;fixturePet.joy=30;fixturePet.clean=30;fixturePet.energy=30;fixturePet.bond=20;
 const compatibleFood=E.foodRecipes.find(f=>E.feedCompatible(E.SPECIES[fixturePet.species],f,fixturePet));
 assert(compatibleFood,'UI fixture has no compatible food');
 world.foodFactory.stock[compatibleFood.id]=3;
 const supplied=w.TrialumWarehouseInventory.transferPet(world,E.foodRecipes,{op:'supply',recipe:compatibleFood.id,petId:fixturePet.id,zone:'rack',amount:2},
  (receiver,f)=>E.feedCompatible(E.SPECIES[receiver.species],f,receiver));
 assert(supplied.ok,'UI fixture personal pantry setup failed: '+supplied.message);
 w.TrialumStorage={load:async()=>world,save:async()=>({ok:true,backend:'TEST'}),clear:async()=>{},parseImport:(s)=>JSON.parse(s)};
 w.TrialumAudio={sync:noop,sfx:noop,speak:noop,setVolume:noop};
 w.eval(fs.readFileSync(path.join(ROOT,'js/app.js'),'utf8'));
 return{w,world,dom,E,fixturePet,compatibleFood};
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Pure renderer lifecycle probe. No loaded world means no RAF. Hidden/off-tab
// canvases must have ZERO queued animation callbacks even with a saved world.
function assertPaintLifecycle(){
 const dom=new JSDOM('<canvas id="world"></canvas>',{url:'https://example.test',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;let requested=0,cancelled=0;
 w.HTMLCanvasElement.prototype.getContext=()=>({});
 w.requestAnimationFrame=()=>++requested;
 w.cancelAnimationFrame=()=>{cancelled++;};
 w.eval(fs.readFileSync(path.join(ROOT,'js/world.js'),'utf8'));
 const W=w.TrialumWorld;
 assert.equal(requested,0,'home renderer must not start before a world exists');
 W.setSceneVisible(false);W.setState({});
 assert.equal(requested,0,'off-tab home scene must never start RAF');
 W.setSceneVisible(true);W.setSceneVisible(true);
 assert.equal(requested,1,'visible home scene must have one scheduled RAF only');
 W.setSceneVisible(false);
 assert.equal(cancelled,1,'leaving home must cancel the queued frame');
 W.setSceneVisible(true);
 assert.equal(requested,2);
 Object.defineProperty(w.document,'hidden',{configurable:true,value:true});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(cancelled,2,'WebView backgrounding must suspend painting');
 Object.defineProperty(w.document,'hidden',{configurable:true,value:false});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(requested,3,'WebView foregrounding resumes painting once');
 W.setState(null);
 assert.equal(cancelled,3,'clearing the world stops background render');
 dom.window.close();
}
function assertPlaygroundPaintLifecycle(){
 const dom=new JSDOM('<canvas id="playgroundScene"></canvas><canvas id="sharedScene"></canvas>',
  {url:'https://example.test',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;let requested=0,cancelled=0;
 w.HTMLCanvasElement.prototype.getContext=()=>({});
 w.requestAnimationFrame=()=>++requested;
 w.cancelAnimationFrame=()=>{cancelled++;};
 w.eval(fs.readFileSync(path.join(ROOT,'js/playground.js'),'utf8'));
 w.eval(fs.readFileSync(path.join(ROOT,'js/shared-scene.js'),'utf8'));
 w.TrialumPlayground.mount({},{});
 assert.equal(requested,1,'local playground must schedule one paint frame');
 Object.defineProperty(w.document,'hidden',{configurable:true,value:true});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(cancelled,1,'local playground must stop painting in Android background');
 Object.defineProperty(w.document,'hidden',{configurable:true,value:false});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(requested,2,'local playground resumes once on foreground');
 w.TrialumPlayground.stop();
 assert.equal(cancelled,2,'local playground must stop on navigation');
 w.TrialumSharedScene.mount();
 assert.equal(requested,3,'shared playground must schedule one paint frame');
 Object.defineProperty(w.document,'hidden',{configurable:true,value:true});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(cancelled,3,'shared playground stops when Android is backgrounded');
 Object.defineProperty(w.document,'hidden',{configurable:true,value:false});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(requested,4,'shared playground resumes once');
 w.TrialumSharedScene.stop();
 assert.equal(cancelled,4,'shared playground stops on navigation');
 dom.window.close();
}
function assertAudioLifecycle(){
 const dom=new JSDOM('<body></body>',{url:'https://example.test',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;let started=0,stopped=0;
 w.setInterval=()=>++started;
 w.clearInterval=()=>{stopped++;};
 w.eval(fs.readFileSync(path.join(ROOT,'js/audio.js'),'utf8'));
 const audio=w.TrialumAudio;
 audio.sync({sound:true,music:true,volume:.5});
 assert.equal(started,1,'ambient music starts after explicit sound+music choice');
 Object.defineProperty(w.document,'hidden',{configurable:true,value:true});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(stopped,1,'hidden Android WebView stops the music timer');
 audio.setMusic(true);
 assert.equal(started,1,'setting music while hidden must never restart playback');
 Object.defineProperty(w.document,'hidden',{configurable:true,value:false});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(started,2,'returning to foreground restores opted-in music once');
 audio.setMusic(false);
 assert.equal(stopped,2,'manual music opt-out cancels the timer');
 Object.defineProperty(w.document,'hidden',{configurable:true,value:true});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 Object.defineProperty(w.document,'hidden',{configurable:true,value:false});
 w.document.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(started,2,'opted-out music must remain silent after resuming WebView');
 dom.window.close();
}
function assertViewportLifecycle(){
 function probe(name,html,source,start,stop){
  const dom=new JSDOM(html,{url:'https://example.test',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window, observers=[];let requested=0,cancelled=0;
  w.HTMLCanvasElement.prototype.getContext=()=>({});
  w.requestAnimationFrame=()=>++requested;
  w.cancelAnimationFrame=()=>{cancelled++;};
  w.IntersectionObserver=class {
   constructor(callback){this.callback=callback;observers.push(this);}
   observe(){}
   disconnect(){this.disconnected=true;}
   emit(visible){if(!this.disconnected)this.callback([{isIntersecting:visible}]);}
  };
  w.eval(fs.readFileSync(path.join(ROOT,source),'utf8'));
  start(w);
  assert.equal(requested,1,name+' schedules one visible frame');
  assert.equal(observers.length,1,name+' watches the viewport');
  observers[0].emit(false);
  assert.equal(cancelled,1,name+' cancels a frame when scrolled out of view');
  observers[0].emit(true);
  assert.equal(requested,2,name+' resumes only once when scrolled back');
  stop(w);
  assert.equal(cancelled,2,name+' cancels pending paint on teardown');
  dom.window.close();
 }
 probe('home','<canvas id="world"></canvas>','js/world.js',
  w=>w.TrialumWorld.setState({}),
  w=>w.TrialumWorld.setState(null));
 probe('local','<canvas id="playgroundScene"></canvas>','js/playground.js',
  w=>w.TrialumPlayground.mount({},{}),
  w=>w.TrialumPlayground.stop());
 probe('shared','<canvas id="sharedScene"></canvas>','js/shared-scene.js',
  w=>w.TrialumSharedScene.mount(),
  w=>w.TrialumSharedScene.stop());
}
async function run(){
 assertPaintLifecycle();
 assertAudioLifecycle();
 assertViewportLifecycle();
 assertPlaygroundPaintLifecycle();
 const {w,world,dom,E,fixturePet,compatibleFood}=create(),errors=[];
 w.addEventListener('error',e=>{errors.push(e.message);e.preventDefault()});
 await delay(120);
 const d=w.document;
 assert(d.getElementById('hudXP'),'XP HUD missing');
 assert(d.getElementById('hudTokens'),'tokens HUD missing');
 assert.equal(d.querySelectorAll('.primary-game-nav>.tab').length,6,'main nav should have 6 tabs');
 // Reflow-only scroll events must not change the scene's user-selected compact state.
 const scene=d.querySelector('.world');assert(scene,'Aquarium missing');
 Object.defineProperty(w,'scrollY',{configurable:true,writable:true,value:0});
 const scrollAt=y=>{w.scrollY=y;w.dispatchEvent(new w.Event('scroll'));};
 const touchAt=(type,y)=>{const event=new w.Event(type,{bubbles:true});Object.defineProperty(event,'touches',{value:type==='touchend'||type==='touchcancel'?[]:[{clientY:y}]});d.dispatchEvent(event);};
 scene.classList.add('scene-compact');
 scrollAt(210);scrollAt(20);scrollAt(0);
 assert(scene.classList.contains('scene-compact'),'Layout-only scroll changes must preserve compact scene state');
 scene.classList.remove('scene-compact');
 scrollAt(215);scrollAt(0);
 assert(!scene.classList.contains('scene-compact'),'Layout-only scroll changes must preserve the expanded scene state');
 console.log('✓ Scroll anchoring does not toggle aquarium layout state');
 const click=tab=>{let t=d.querySelector('[data-tab="'+tab+'"]');if(!t){const more=d.querySelector('.primary-game-nav [data-tab="more"]');assert(more,'missing More navigation');more.click();t=d.querySelector('[data-tab="'+tab+'"]');}assert(t,'missing menu '+tab);t.click();};
 function check(tab,need){
   click(tab);const text=d.getElementById('tabContent').textContent;
   assert(text.includes(need),'tab '+tab+' did not render: '+text.slice(0,350));
   assert(!text.includes('Проблем со мени'),'tab '+tab+' crashed');
   console.log('✓ '+tab+' renders');
 }
 check('habitats','Биохемија');
 assert.equal(scene.hidden,false,'Home/Habitats must display the home canvas');
 assert(d.querySelector('[data-do="habCare"]'),'habitat care buttons missing');
 assert(d.querySelector('[data-do="startBuild"]'),'habitat construction missing');
 assert(d.querySelector('[data-do="longHabUpgrade"]'),'habitat upgrades missing');
 const habitatAction=d.querySelector('[data-do="habCare"]:not([disabled])'),habitatActions=world.habitats[0].dayActions;
 assert(habitatAction,'Habitat care action should be enabled with the fixture resources');habitatAction.click();
 assert(world.habitats[0].dayActions<habitatActions,'Habitat care click did not spend a habitat action');
 console.log('✓ Habitat care action');
 check('more','Повеќе можности');
 check('dna','ДНК');
 assert(d.querySelector('[data-do="transformDNA"]'),'DNA evolution missing');
 check('playgames','Google Play Games');
 assert(d.getElementById('tabContent').textContent.includes('Android'),'Browser-only Play Games must be safely disabled');
 console.log('✓ Google Play Games offline fallback UI');
 fixturePet.evolution.level=20;fixturePet.evolution.lastDay=world.lastDay;world.research.level=4;
 check('playground','МОЈА ИГРОТЕКА');
 assert(scene.hidden,'Local playground must not show the sticky home aquarium');
 const sendPet=d.querySelector('[data-do="pgSend"]');assert(sendPet&&!sendPet.disabled,'Eligible pet needs a working send-to-playground action');
 sendPet.click();assert.equal(w.TrialumPresence.get(world,fixturePet.id).kind,w.TrialumPresence.LOCAL,'UI send did not place the pet in the local playground');
 const returnPet=d.querySelector('[data-do="pgReturn"]');assert(returnPet&&!returnPet.disabled,'A pet in the local playground needs a return action');
 returnPet.click();assert(w.TrialumPresence.atHome(world,fixturePet.id),'UI return did not bring the pet home');
 console.log('✓ Local playground send and return actions');
 check('shared','Пред да ги вклучиш Пријатели и социјалните услуги');
 assert(d.querySelector('#socialConsentCheck'),'Social consent must be explicit before entering shared services');
 assert(d.querySelector('#socialConsentEnable')?.disabled,'Social services must remain disabled until the consent box is checked');
 const consent=w.TrialumSocial.setSocialConsent(true);
  await consent;
  w.TrialumSocial.setAgeSignal({adultEligible:true,status:'adult_signal'});
  await delay(10);
  check('shared','Заедничките пријателства ќе бидат достапни кога ќе се поврзе безбедната HTTPS адреса');
 assert(scene.hidden,'Shared playground must not show the sticky home aquarium');
 assert.equal(d.querySelector('#tabs [data-tab="more"]')?.getAttribute('aria-current'),'page',
  'secondary screens must expose their active More destination to screen readers');
 touchAt('touchstart',400);touchAt('touchmove',250);scrollAt(215);
 assert(!scene.classList.contains('scene-compact'),
  'touch scrolling in shared screen must not manipulate the hidden home scene');
 check('habitats','Биохемија');
 assert(!scene.hidden&&!scene.classList.contains('scene-compact'),
  'returning Home after a shared-screen swipe must restore the expanded aquarium');
 assert.equal(d.querySelector('#tabs [data-tab="habitats"]')?.getAttribute('aria-current'),'page',
  'screen reader must identify Habitats as the active primary destination');
 check('messages','Онлајн серверот не е конфигуриран за оваа верзија');
 assert(w.TrialumMessages?.render,'Message inbox module missing from APK UI');
 assert(!d.querySelector('[data-do="msgSend"]'),'Unauthenticated offline world must NOT show send buttons');
 assert(w.TrialumPlayground?.ensure,'Playground module missing');
 check('friends','Пријатели');
 assert(d.querySelector('[data-do="p2pOffer"]'),'friend invite missing');
 assert(d.querySelector('[data-do="p2pAnswer"]'),'friend answer missing');
 check('diary','Хронолошки дневник');
 const search=d.getElementById('diarySearch');
 search.value='постои нешто непознато';search.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert.equal(d.querySelectorAll('#diaryList .log-entry:not([hidden])').length,0,'diary search failed');
 check('settings','Поставки');
 check('pets','Миленици');
 assert(d.getElementById('selectedPetMount'),'Pet care panel must be scoped to Pets');
 assert(d.getElementById('selectedPanel')?.closest('#tabContent'),'Pet care panel must not be duplicated in global sidebar');
 const panel=d.getElementById('selectedPanel'),homeDetails=panel.querySelector('details[data-details-key="pet-food-home"]');
 assert(homeDetails,'Personal food home accordion missing from selected pet');
 const reserveBefore=w.TrialumWarehouseInventory.petView(world,E.foodRecipes,fixturePet.id).find(r=>r.id===compatibleFood.id).petReserve;
 assert.equal(reserveBefore,2,'Personal food reserve fixture did not reach the pet');
 homeDetails.open=true;
 const careButtons=[...panel.querySelectorAll('[data-do="petCare"]')];
 assert.deepEqual(careButtons.map(b=>b.dataset.kind).sort(),['feed','play','rest','talk','wash'],'All five manual care buttons must render');
 const actions=[['play','joy'],['feed','satiety'],['wash','clean'],['rest','energy'],['talk','bond']];
 for(const [kind,field] of actions){
  const before=Number(fixturePet[field]);
  const button=panel.querySelector('[data-do="petCare"][data-kind="'+kind+'"]');
  assert(button&&!button.disabled,'Manual '+kind+' action should be enabled for an eligible pet');
  button.click();
  assert(Number(fixturePet[field])>before,'Manual '+kind+' click did not change '+field);
  assert(panel.querySelector('details[data-details-key="pet-food-home"]')?.open,'Personal food menu closed after '+kind+' action');
 }
 const water=panel.querySelector('[data-do="petDrink"]');
 assert(water&&!water.disabled,'Manual water action should be enabled below full hydration');
 const hydrationBefore=Number(fixturePet.hydration),waterStockBefore=Number(fixturePet.waterStock);
 water.click();
 assert(Number(fixturePet.hydration)>hydrationBefore,'Manual drinking did not restore hydration. value='+fixturePet.hydration+' before='+hydrationBefore+' stock='+fixturePet.waterStock+' stockBefore='+waterStockBefore+' actions='+fixturePet.actionsLeft+' toast='+d.getElementById('toast')?.textContent);
 assert(panel.querySelector('details[data-details-key="pet-food-home"]')?.open,'Personal food menu closed after drinking');
 const reserveAfter=w.TrialumWarehouseInventory.petView(world,E.foodRecipes,fixturePet.id).find(r=>r.id===compatibleFood.id).petReserve;
 assert.equal(reserveAfter,1,'Manual feed should consume exactly one personal portion');
 console.log('✓ Selected pet, all manual care actions, water, personal food reserve and open-menu persistence');
 const secondCreated=E.createPet(world,0);assert(secondCreated.ok,'Second pet fixture creation failed: '+secondCreated.message);
 const secondPet=E.currentPet(world);secondPet.name='UI selection fixture';
 d.querySelector('[data-tab="pets"]').click();
 const firstOption=d.querySelector('[data-do="selectPet"][data-id="'+fixturePet.id+'"]');
 assert(firstOption,'First pet picker option missing');firstOption.click();
 assert.equal(world.selectedPet,fixturePet.id,'Pet picker did not select the clicked first pet');
 const secondOption=d.querySelector('[data-do="selectPet"][data-id="'+secondPet.id+'"]');
 assert(secondOption,'Second pet picker option missing');secondOption.click();
 assert.equal(world.selectedPet,secondPet.id,'Pet picker did not select the clicked second pet');
 d.querySelector('[data-do="selectPet"][data-id="'+fixturePet.id+'"]').click();
 console.log('✓ Pet picker switches between both pets');
 check('research','Истражувања');
 const study=d.querySelector('[data-do="study"]'),studyActions=world.labActions,knowledgeBefore=world.research.knowledge;
 assert(study&&!study.disabled,'Research study action should be enabled');study.click();
 assert(world.labActions<studyActions,'Research click did not consume a lab action');
 assert(world.research.knowledge>knowledgeBefore,'Research click did not add knowledge');
 console.log('✓ Research action updates knowledge and action count');
 assert(w.TrialumMedia?.open,'Media picker module missing');
 assert(w.TrialumMedia.open(world),'Media chooser failed to open');
 assert(d.querySelectorAll('[data-mediaformat]').length===3,'PNG / GIF / video choices missing');
 assert(d.getElementById('mediaPreview'),'Media preview button missing');
 w.TrialumMedia.close();
 assert(w.TrialumCreatureArt?.draw,'2.5D creature renderer missing');
 assert(w.TrialumWorld?.frameAt,'Animated frame capture missing');
 assert(w.TrialumGif?.encode,'Offline GIF encoding missing');
 const bytes=w.TrialumGif.encode([new Uint8ClampedArray(16*16*4).fill(128)],16,16,8);
 assert.equal(String.fromCharCode(...bytes.slice(0,6)),'GIF89a');
 assert.equal(bytes[bytes.length-1],0x3b);
 console.log('✓ 2.5D renderer and valid GIF container smoke checks');
 check('lab','Жива лабораторија');
 assert.equal(scene.hidden,false,'Initial Lab/Home screen restores the home scene');
 check('food','Лабораторија за храна');
 assert(scene.hidden,'Unrelated labs should not duplicate the full world scene');
 check('plants','Расадник');
 check('notifications','Известувања');
 await w.TrialumI18n.change('en');w.TrialumI18n.translateDOM(d.body);
 assert(d.querySelector('#tabs').textContent.includes('Research'),'English navigation did not translate');
 await w.TrialumI18n.change('mk');w.TrialumI18n.translateDOM(d.body);
 assert(d.querySelector('#tabs').textContent.includes('Истражувања'),'Macedonian did not restore');
 console.log('✓ MK / EN language switching without changing world');

 // Regression: Android backup picker callback must apply a valid world, and
 // a canceled restore or malformed file must never replace the current world.
 check('settings','Јазик / Language');
 assert(d.getElementById('backupFeedback'),'Backup & Restore feedback slot missing');
 assert(d.getElementById('tabContent').textContent.includes('Бекап и враќање'),'Macedonian Backup & Restore label missing');
 const imported=JSON.parse(JSON.stringify(world));
 imported.settings.theme='light';
 imported.profileName='RESTORED_NATIVE_TEST_WORLD';
 w.TrialumTheme.set('dark');
 const originalName=world.profileName;
 w.confirm=()=>false;
 await w.TrialumNativeBackupReceived(JSON.stringify(imported));
 assert.equal(d.documentElement.dataset.theme,'dark','Canceled backup restore changed theme');
 click('friends');
 assert(!d.getElementById('tabContent').textContent.includes('RESTORED_NATIVE_TEST_WORLD'),'Cancel must preserve current world');
 w.confirm=()=>true;
 await w.TrialumNativeBackupReceived(JSON.stringify(imported));
 assert.equal(d.documentElement.dataset.theme,'light','Restored backup theme not applied');
 assert.equal(w.TrialumTheme.mode(),'light','Restored backup theme preference lost');
 click('friends');
 assert(d.getElementById('tabContent').textContent.includes('RESTORED_NATIVE_TEST_WORLD'),'Android native restore must replace world after confirmation');
 click('settings');
 await w.TrialumNativeBackupReceived('{bad json');
 assert(d.getElementById('backupFeedback').textContent.includes('не успеа'),'Malformed JSON must show a visible error');
 assert.equal(w.TrialumNativeBackupEvent({ok:false,message:'Тест: грешка'}),undefined);
 assert(d.getElementById('backupFeedback').textContent.includes('Тест: грешка'),'Native picker errors must be surfaced');
 await w.TrialumI18n.change('en');w.TrialumI18n.translateDOM(d.getElementById('tabContent'));
 assert(d.getElementById('tabContent').textContent.includes('Backup & Restore'),'English Backup & Restore heading missing');
 assert(d.querySelector('[data-do="encryptedExport"]').textContent.includes('Encrypted migration archive'),'English encrypted migration archive button missing');
 assert(d.querySelector('[data-do="export"]').textContent.includes('Plain JSON'),'English plain JSON export button missing');
 assert(d.querySelector('[data-do="import"]').textContent.includes('Restore Backup'),'English restore backup button missing');
 console.log('✓ Native JSON restore, cancel, invalid file feedback and MK/EN Backup & Restore');

 if(process.env.TRIALUM_LOCALE_AUDIT){
  await w.TrialumI18n.change('en');
  for(const page of ['lab','habitats','pets','research','more','about','dna','food','warehouse','plants','playground','shared','friends','messages','achievements','diary','notifications','settings']){
   click(page);w.TrialumI18n.translateDOM(d.getElementById('tabContent'));
   const copy=d.getElementById('tabContent').cloneNode(true);
   copy.querySelectorAll('.log-entry,.chat-message,.pet-option,.user-authored,[data-no-translate],#languagePicker option').forEach(n=>n.remove());
   const words=(copy.textContent.match(/[А-Яа-яЀ-ӿ]{3,}/g)||[]);
   const leftovers=[...new Set(words)];
   console.log('LOCALE_AUDIT',page,words.length,leftovers.slice(0,38).join(' | '));
   assert.equal(leftovers.length,0,'English UI still contains untranslated Cyrillic on '+page+': '+leftovers.join(', '));
  }
  click('about');
  const about=d.getElementById('tabContent').textContent;
  assert(about.includes('Frequently asked questions'),'About & Help must include its FAQ in English');
  assert(about.includes('About the developer'),'About & Help must identify the developer in English');
  assert(about.includes('Tutorial'),'About & Help must explain the replayable tutorial in English');
  assert(about.includes('Beta tester tools'),'Internal beta must include a dedicated tester guide in About & Help');
  assert(about.includes('1, 7 or 30 days'),'Tester guide must explain the available day-skip controls');
 }

 assert.equal(errors.length,0,'Browser runtime errors: '+errors.join('\n'));
 dom.window.close();
 console.log('TRIALUM v1.4.1 UI: 11 menus + debug + diary filtering PASS');
}
run().catch(e=>{console.error(e);process.exit(1)});
