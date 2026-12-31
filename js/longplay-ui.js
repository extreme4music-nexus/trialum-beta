/* TRIALUM 1.4 v44 UI: every feature clearly explains its unlock criteria. */
(function(root){
'use strict';
const E=root.TrialumEngine,previous=root.TrialumExpansion;
const esc=x=>String(x??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[a]));
const b=(text,act,attr='',disabled=false)=>'<button data-do="'+act+'" '+attr+(disabled?' disabled':'')+'>'+text+'</button>';
root.TrialumCrashExportEvent=event=>{
 const target=document.getElementById('crashReportFeedback');if(!target)return;
 const message=event?.message||'Краш-логот не е извезен.';
 target.textContent=root.TrialumI18n?.t?.(message)||message;
 target.classList.toggle('allgood',Boolean(event?.ok));
};
const fmt=x=>Math.floor(Number(x)||0).toLocaleString('mk-MK');
const crit=(items)=>'<div class="unlock-checks">'+items.map(k=>'<div class="goal '+(k.ok?'done':'')+'"><span>'+(k.ok?'✓':'🔒')+' '+esc(k.label)+'</span><small>'+esc(k.value)+'</small></div>').join('')+'</div>';
const lock=(conditions)=>'<div class="lock-hint">🔒 '+esc(conditions)+'</div>';
function catalog(s){
 const stage=s.stage,hab=E.currentHabitat(s);
 const animals=E.SPECIES.map((p,i)=>{
 const g=E.longplayRequirements(s,i),isAdvanced=i>=4,ready=g.ok,
 pet=s.pets.find(x=>x.species===g.source?.species&&g.source&&x.id===g.source.id);
 const stats=isAdvanced?'🧬 ДНК-трансформација':'⚗️ Создавање од основни компоненти';
 const requirements=g.items.filter(x=>!x.ok),existing=s.pets.some(x=>x.species===i);
 return '<div class="card species-card '+(ready?'':'locked-card')+'"><div class="mini-row"><h3>'+p.icon+' '+esc(p.name)+'</h3><span class="pill">'+(ready?'✓ УСЛОВИ ИСПОЛНЕТИ':'🔒 ЗАКЛУЧЕНО')+'</span></div>'+
 '<p>'+esc(p.description||g.description)+'</p><p class="price">'+stats+' · Лаб '+g.lab+'</p>'+
 '<p class="small">'+(i>=4?'Израснато претходно милениче го наследува идентитетот, меморијата и искуството.':'Нов вид во соодветно живеалиште.')+'</p>'+
 crit(g.items)+
 (isAdvanced?b('🧬 Преобрази избрано милениче','transformDNA','data-species="'+i+'"',!ready||!g.source):
 b('🐣 Создај '+esc(p.name),'createPet','data-species="'+i+'"',!ready||!hab||hab.biome!==g.items.find(x=>x.label==='Соодветно живеалиште')?.value?.split(' ')[0]))+
 '</div>';
 }).join('');
 const gate=E.longplayStageGate(s),req=E.PHASE_REQ[s.stage],need=req?
 'Наредна фаза: '+esc(E.PHASES[s.stage+1])+'. Време: '+(gate.ready?'✓ поминато':Math.ceil((gate.requiredMs-gate.elapsedMs)/60000)+' мин. преостанати')+
 ' · Сознание '+s.insight+'/'+req.insight+' · Молекули '+s.compounds+'/'+req.compounds+
 (req.cells?' · Клетки '+s.cells+'/'+req.cells:''):'Сите први еволутивни фази се отклучени.';
 return '<div class="tab-main"><h2>⚗️ Жива лабораторија</h2>'+
 '<p class="desc">Стартот до првите клетки трае минути, потоа времето и потребните услови постепено растат. Дневните лабораториски акции се обновуваат и со локално поминување на време.</p>'+
 '<div class="notice">'+need+'</div>'+
 '<div class="btn-line">'+[['synthesize','⚛️ Синтеза'],['analyze','🔬 Анализа'],['harvest','🪨 Суровини'],['grow','🧫 Размножи клетки']].map(([id,label])=>b(label,'lab','data-kind="'+id+'"',s.labActions<1||(id==='grow'&&stage<2))).join('')+
 b('✨ Следна фаза','evolve','class="primary"',s.stage>=7||!gate.ready)+'</div>'+
 '<p class="small">Лабораториски акции: '+s.labActions+'/'+E.labActionLimit(s)+' · Протоклетка по 4-та минута; самоодржувачки клетки по 11-та минута ако се собрани ресурсите.</p>'+
 '<details class="game-accordion"><summary>🐾 Каталог — 11 постепени видови</summary><p class="desc">Секој вид ги покажува сите предуслови. Од Синапсо нагоре миленичиња не се произведуваат од нула; само зрели претходни форми минуваат низ ДНК-трансформација.</p>'+
 '<div class="cards">'+animals+'</div></details></div>';
}
function research(s){
 const r=E.ensureResearch(s),tier=E.longplayTier(r.level+1),req=E.labRequirements(s,tier.level);
 const field=E.researchFields.map(f=>'<div class="card"><h3>'+f.icon+' '+esc(f.name)+'</h3><p>Знаење: '+fmt(r.fields[f.id])+'</p>'+b('🔬 Истражувај','study','data-field="'+f.id+'"',s.labActions<1)+'</div>').join('');
 const general=E.longplayMaterials.map(m=>{
 const yes=!!s.longplay.materials[m.id];
 return '<div class="card '+(yes?'':'locked-card')+'"><h3>🪨 '+esc(m.name)+'</h3><p>Лаб '+m.lab+' · Знаење '+m.knowledge+' · '+esc(m.field)+' '+m.fieldPoints+'</p>'+
 (yes?'<p>Резерва: '+(s.longplay.materials[m.id]||0)+'</p>'+b('⚗️ Произведи +2','longCraftMaterial','data-material="'+m.id+'"',s.labActions<1):
 lock('Откриј преку „Нови материјали“ по исполнување на предусловите.'))+'</div>';
 }).join('');
 return '<div class="tab-main"><h2>🏛️ Истражувања · Лабораторија '+r.level+'</h2>'+
 '<p class="desc">Лабораториите продолжуваат со нови нивоа и по завршувањето на основната кампања. Нема финална победа.</p>'+
 '<div class="notice">Знаење: '+fmt(r.knowledge)+' · '+s.labActions+'/'+E.labActionLimit(s)+' акции · '+s.longplay.credits+' бесплатни истражувачки Луми.</div>'+
 '<h3>Научни области</h3><div class="cards">'+field+'</div>'+
 '<h3>⬆ Нареден технолошки центар</h3><div class="notice">'+esc(tier.name)+' · Ниво '+tier.level+'</div>'+crit(req.items)+b('⬆ Надгради лабораторија','upgradeLab','class="primary"',!req.ok||s.labActions<1)+
 '<h3>✨ Откривај нов жив и нежив свет</h3><p class="desc">Секоја успешна експедиција отвора нова виртуелна формула, ново растение или материјал за биосветови.</p>'+
 '<div class="btn-line">'+b('🥣 Нова храна','longInvent','data-kind="food"',r.level<2)+b('🌿 Нова флора','longInvent','data-kind="flora"',r.level<2)+b('🪨 Нов материјал','longInvent','data-kind="material"',r.level<2)+b('🐉 Нова фауна','longInvent','data-kind="fauna"',r.level<12||!E.currentPet(s)||E.evolutionProgress(E.currentPet(s)).level<75)+'</div>'+
 '<p class="small">🔒 Истражувањето нова фауна бара лабораторија ниво 12 и избран Ноетриум или наследник со ниво најмалку 75. Секоја следна форма се развива само преку ДНК.</p><details class="game-accordion"><summary>🧱 Истражувачки материјали</summary><div class="cards">'+general+'</div></details>'+ 
 '<details class="game-accordion"><summary>✨ Последни откритија ('+s.longplay.invented.length+')</summary>'+
 (s.longplay.invented.length?s.longplay.invented.slice(-12).reverse().map(x=>'<div class="friend-item">✨ '+esc(x.name)+' · '+esc(x.kind)+' · ден '+fmt(x.day)+'</div>').join(''):'<p>Нема регистрирани изуми. Истражувај за да создадеш прва формула.</p>')+'</details></div>';
}
function habitat(s){
 const h=E.currentHabitat(s),build=s.construction,biomes=E.BIOMES||[];
 const selection='<h3>🏝️ Моите биосветови ('+s.habitats.length+')</h3><div class="cards">'+
 (s.habitats.length?s.habitats.map(x=>'<div class="card '+(x.id===s.activeHabitat?'activated':'')+'"><h3>'+esc(x.name)+'</h3>'+
 '<p>🌡 '+esc(biomes.find(z=>z.id===x.biome)?.name||x.biome)+' · Квалитет '+E.envScore(x)+'% · Биотовар '+E.occupancy(s,x.id)+'/'+x.capacity+
 ' · Флора '+x.flora.length+'/'+(x.floraSlots||6)+'</p>'+
 '<div class="progress"><div style="width:'+E.envScore(x)+'%"></div></div>'+
 b(x.id===s.activeHabitat?'✓ Активен биосвет':'🔎 Избери','selectHabitat','data-id="'+esc(x.id)+'"',x.id===s.activeHabitat)+'</div>').join(''):
 '<div class="card"><h3>Уште нема живеалишта</h3><p>Прво достигни еволутивна фаза 7, а потоа започни изградба од основни елементи.</p></div>')+'</div>';
 const care=h?'<section class="hab-care"><h3>🧪 Биохемија: '+esc(h.name)+'</h3><div class="hab-summary"><div>Квалитет <b>'+E.envScore(h)+'%</b></div><div>Акции <b>'+h.dayActions+'/'+(E.HAB_ACTIONS+Math.floor(s.research.level/3))+'</b></div><div>Биотовар <b>'+E.occupancy(s,h.id)+'/'+h.capacity+'</b></div><div>Флора <b>'+h.flora.length+'/'+h.floraSlots+'</b></div></div>'+
 '<div class="hab-metrics"><span>pH: '+esc(h.chem.ph)+'</span><span>Температура: '+esc(h.chem.temp)+'°</span><span>O₂: '+esc(h.chem.oxygen)+'%</span><span>Чистота: '+esc(h.cleanliness)+'%</span><span>Токсини: '+esc(h.chem.toxins)+'%</span><span>Макро: '+esc(h.minerals.macro)+'</span><span>Микро: '+esc(h.minerals.micro)+'</span></div>'+
 '<div class="cards">'+[['macro','🧂 Макроелементи','Ca · Mg · K'],['micro','🔹 Микроелементи','Fe · Zn · Cu'],['oxygen','💨 Оксигенација','Одржувај кислород'],['balance','🌡 pH и температура','Стабилна средина'],['clean','🫧 Чистење','Намали токсини']].map(([kind,title,note])=>'<div class="card"><h3>'+title+'</h3><p>'+note+'</p>'+b('Примени','habCare','data-kind="'+kind+'"',h.dayActions<1)+'</div>').join('')+'</div></section>':
 '<div class="notice">🔒 За биохемиска грижа најпрво изгради и избери биосвет.</div>';
 const construction=build?'<div class="progress-build"><h3>🏗️ Изградба во тек: '+esc(build.biome)+'</h3>'+
 '<p>Чекор '+build.step+'/5 · '+esc(E.BUILD_TASKS[build.step]?.name||'Завршување')+'</p>'+
 '<div class="progress"><div style="width:'+Math.min(100,build.step*20)+'%"></div></div>'+
 b('🔨 Следен градежен чекор','buildStep','class="primary"',build.lastStepDay===s.lastDay)+'</div>':
 '<div class="cards">'+biomes.map(x=>'<div class="card"><h3>🏞 '+esc(x.name)+'</h3><p>Почетен биокапацитет: '+x.capacity+'. Пет градежни чекори, со посебни ресурси и време.</p>'+
 b('🏗️ Започни','startBuild','data-biome="'+x.id+'"',s.stage<6)+'</div>').join('')+'</div>';
 const mergeCards=s.habitats.map(x=>'<label class="settingrow"><input type="checkbox" data-habitat-merge value="'+esc(x.id)+'"> '+esc(x.name)+' · '+esc(x.biome)+' · ниво '+(x.evolutionLevel||1)+'</label>').join('');
 const mergeBox='<details class="game-accordion"><summary>🧬 Спој живеалишта</summary><p class="small">Избери точно два живеалишта од ист биом. Капацитетот, растенијата и жителите се пренесуваат во ново живеалиште. Цена: 100 Луми по тековно ниво.</p>'+mergeCards+b('🧬 Спои избрани','mergeHabitats')+'</details>';
 const upgrades=E.longplayTech.map(t=>{
 const m=E.longplayMaterials.find(x=>x.id===t.material),qty=s.longplay.materials[t.material]||0,ready=!!h&&s.research.level>=t.lab&&qty>=t.cost;
 return '<div class="card '+(ready?'':'locked-card')+'"><h3>'+esc(t.title)+'</h3><p>Лабораторија '+t.lab+
 ' · Материјал: '+esc(m?.name||t.material)+' ('+qty+'/'+t.cost+') · 10 сознание · 1 акција на биосветот.</p>'+
 b('⬆ Надгради','longHabUpgrade','data-upgrade="'+t.id+'"',!ready||h.dayActions<1)+'</div>';
 }).join('');
 return '<div class="tab-main"><div class="section-heading"><h2>🏝️ Живеалишта и биохемија</h2><p>Управувај со квалитет, растенија, капацитет и изградба. Секоја промена веднаш го ажурира избраниот биосвет.</p></div>'+
 selection+care+mergeBox+'<h3>🏗️ Изгради нов биосвет</h3><p class="desc">Потребна е еволутивна фаза 7. Изградбата не е моментална.</p>'+construction+
 '<details class="game-accordion"><summary>🧱 Истражувачки проширувања</summary><p class="desc">Новите материјали од Истражувања го зголемуваат капацитетот и бројот растенија.</p><div class="cards">'+upgrades+'</div></details></div>';
}
function food(s){
 const r=E.ensureResearch(s),p=E.currentPet(s),sp=p&&E.SPECIES[p.species];
 return '<div class="tab-main"><h2>🍱 Лабораторија за храна</h2><p class="desc">Формулите и специјализираните хранливи состојки се отклучуваат преку истражување. Фабриката не троши акции на другите миленици.</p><div class="notice">Избран миленик: '+(p?esc(p.name)+' · '+p.actionsLeft+'/'+E.petActionLimit(s):'нема')+'</div><div class="cards">'+E.foodRecipes.map(f=>{
 const unlocked=r.level>=f.tier,stock=s.foodFactory.stock[f.id]||0,good=p&&E.feedCompatible(sp,f,p);
 return '<div class="card '+(unlocked?'':'locked-card')+'"><h3>'+f.icon+' '+esc(f.name)+'</h3>'+
 '<p>'+esc(f.desc)+'</p><p class="price">🔒 Лаб '+f.tier+(f.id.startsWith('research-')?' · прво пронајди преку истражувања':'')+' · '+f.cost.biomass+' биомаса + '+f.cost.compounds+' молекули</p>'+
 '<p>Вкупно произведени: '+stock+' · Во склад: '+(root.TrialumWarehouseInventory?.project?.(s,[f])?.[0]?.warehouse??stock)+' · '+(good?'✓ Соодветна за избраниот вид':'Специјализирана за друга група')+'</p>'+
 b('⚗️ Произведи','craftFood','data-recipe="'+f.id+'"',!unlocked||s.labActions<1)+
 '</div>';
 }).join('')+'</div></div>';
}
function dna(s){
 const p=E.currentPet(s),base=previous.render('dna',s);
 const lineage=[...E.longplayLineages.filter(x=>x.id>=4),...E.longplayFaunaList(s).map(x=>({id:x.speciesIndex,description:'Истражена уникатна фауна, наследство на еден организам.'}))].map(x=>{
 const g=E.longplayRequirements(s,x.id),need=x.id<7?2:x.id<9?3:4;
 const parents=s.pets.filter(q=>q.species===x.source&&E.evolutionProgress(q).level>=x.sourceLevel);
 const cost=E.lumiMutationCost?.(x.id)||0,walletTotal=parents.reduce((sum,q)=>sum+(Number(q.lumiAccount?.balance)||0),0),ready=g.ok&&parents.length>=need&&walletTotal>=cost;
 const choices=parents.length?'<fieldset><legend>Избери '+need+' или повеќе развиени родители</legend>'+parents.map(q=>
 '<label class="settingrow"><input type="checkbox" data-mutation-parent="'+esc(q.id)+'" data-mutation-species="'+x.id+'"> '+esc(q.name)+' · ниво '+E.evolutionProgress(q).level+' · мемории '+(q.cognitiveMemory?.eventLedger?.length||0)+'</label>').join('')+'</fieldset>':'<p class="small subtle">Нема доволно развиени миленици во оваа линија. Потребни се '+need+'.</p>';
 return '<div class="card '+(ready?'':'locked-card')+'"><h3>🧬 '+esc(E.SPECIES[x.id].name)+'</h3><p>'+esc(x.description)+'</p><p>Цена на мутација: '+cost+' Луми од збирната лична сметка на избраните родители · достапно кај сите соодветни родители: '+walletTotal+'.</p>'+crit(g.items)+choices+
 b('🧬 Спои родители и мутирај','transformDNA','data-species="'+x.id+'"',!ready)+'</div>';
 }).join('');
 return base+'<div class="tab-main"><h3>🧬 Еволутивни линии и наследство</h3><p class="desc">Избери два или повеќе развиени родители. Новото милениче ги наследува сметките и достапните мемории. Секоја меморија ја задржува ознаката за миленичето од кое потекнува, заедно со целата претходна лоза.</p><div class="cards">'+lineage+'</div></div>';
}
function pets(s){
 const p=E.currentPet(s),skill=[
 ['wave','👋 Мавтање',3,1],['spin','🌀 Вртење',8,3],['leap','🐾 Скокање',15,4],
 ['symbols','🔤 Знаци',22,6],['logic','🧩 Логика',35,8],['dialogue','💬 Дијалог',50,10]];
 const lv=p?E.evolutionProgress(p).level:0,r=s.research.level;
 const training=skill.map(([id,label,level,lab])=>'<div class="card '+(p&&lv>=level&&r>=lab?'':'locked-card')+'"><h3>'+label+'</h3><p>🔒 Миленик ниво '+level+' и лабораторија '+lab+' · научено '+(p?.skills?.[id]||0)+'</p>'+b('🎓 Тренирај','longTrain','data-skill="'+id+'"',!p||lv<level||r<lab||p.actionsLeft<1)+(p?.skills?.[id]?b('▶ Покажи трик','performTrick','data-skill="'+id+'"'):'' )+'</div>').join('');
 const list=s.pets.map(q=>'<button data-do="selectPet" data-id="'+esc(q.id)+'" class="pet-option '+(s.selectedPet===q.id?'active':'')+'"><span class="emoji">'+E.SPECIES[q.species].icon+'</span><span><b>'+esc(q.name)+'</b><small>'+
 esc(E.SPECIES[q.species].name)+' · ниво '+E.evolutionProgress(q).level+' · '+q.actionsLeft+'/'+E.petActionLimit(s)+' акции · '+(q.lineage?.length||1)+' генерации</small></span></button>').join('');
 const lumi=E.ensureLumiEconomy(s),care=p?.carePlan||{},wallet=p?.lumiAccount||{balance:0},ancestors=p?(root.TrialumCognitiveMemory?.ensure(p)?.ancestralMemories||[]):[];
 return '<div class="tab-main"><h2>🐾 Миленици · независна еволуција</h2><p class="desc">Секое милениче има меморија, лоза, лична сметка и сопствен план за грижа.</p><div class="pet-list">'+(list||'<p>Прво одгледај ќелија и изгради живеалиште.</p>')+'</div>'+
 (p?'<section class="card pet-economy"><h3>✨ Лична сметка · '+esc(p.name)+'</h3><p><b>'+fmt(wallet.balance)+' Луми</b> · заработено '+fmt(wallet.earned)+' · централна ризница '+fmt(s.longplay.credits)+'</p>'+
 b('↗ Префрли ги Лумите во централната ризница','petLumiTransfer','',wallet.balance<1)+
 b('↙ Префрли 50 од центарот кај миленичето','centralLumiTransfer','data-amount="50"',s.longplay.credits<50)+
 b('↙ Префрли 100 од центарот кај миленичето','centralLumiTransfer','data-amount="100"',s.longplay.credits<100)+
 b('↙ Префрли 250 од центарот кај миленичето','centralLumiTransfer','data-amount="250"',s.longplay.credits<250)+
 '<h3>🥣 Храна и вода</h3><p>Наситеност '+Math.round(p.satiety||0)+'% · хидратација '+Math.round(p.hydration??100)+'% · резерви '+(care.personalReserve||3)+' порции и '+(care.waterReserve||3)+' дози вода.</p>'+
 b(care.allowShared===false?'Вклучи заедничка залиха':'Исклучи заедничка залиха','careSharedToggle')+
 b(care.autoGenerate===false?'Вклучи нитно снабдување':'Исклучи нитно снабдување','careAutoToggle')+b(s.longplay.automation?.waterEnabled===false?'Вклучи автоматска вода':'Исклучи автоматска вода','careWaterToggle')+
 b('Резерва 1 порција','careReserve','data-reserve="1"')+b('Резерва 3 порции','careReserve','data-reserve="3"')+b('Резерва 5 порции','careReserve','data-reserve="5"')+
 '<details class="game-accordion"><summary>🧬 Лоза и мемории на претходниците ('+ancestors.length+')</summary>'+
 (ancestors.length?'<div class="cards">'+ancestors.map(a=>'<article class="card"><b>'+esc(a.name||a.petId)+'</b><p>'+esc(E.SPECIES[a.species]?.name||'Претходен вид')+' · ID '+esc(a.petId)+'</p><p>'+((a.eventLedger||[]).length)+' настани · '+((a.receiptRuns||[]).reduce((n,x)=>n+(x.hashes?.length||0)/16,0))+' архивирани записи · '+((a.chatHistory||[]).length)+' разговорни записи</p></article>').join('')+'</div>':'<p class="small subtle">Сè уште нема споени претходници.</p>')+'</details>'+
 '<h3>🩺 Виртуелен доктор и аптека</h3><p>Отвори ги посебните екрани за преглед и лични препарати.</p>'+b('👩‍⚕️ Доктор','commerceNavigate','data-page="clinic"')+b('💊 Аптека','commerceNavigate','data-page="pharmacy"')+
 '</section>':'')+'<div id="selectedPetMount"></div><details class="game-accordion"><summary>🎓 Обука за избраниот миленик</summary><p class="desc">Вештините се отклучуваат постепено — поради сè потешките епохи, високите тренинзи бараат месеци развој.</p><div class="cards">'+training+'</div></details>'+
 (p?(root.TrialumPetChat?.render?.(s,p)||''):'')+
 '<h3>🚚 Преселба меѓу биосветови</h3><div class="btn-line">'+s.habitats.map(h=>b('↔ '+esc(h.name),'transfer','data-id="'+esc(h.id)+'"',!p||p.habitatId===h.id)).join('')+'</div>'+
 b('✏️ Преименувај','renamePet','',!p)+'</div>';
}
// The 135M GGUF model is installed once per app, NOT per species.
// Reuse a single gate for the UI and for outgoing messages.
function miniGate(s,p){
 const lv=p?E.evolutionProgress(p).level:0,lab=Number(s?.research?.level)||0;
 const rule=root.TrialumPetAI?.capability?.(s,p,'mini')||null;
 return {ok:root.TrialumPetAI?.unlocked?.(s,p,'mini')===true,
  lv,lab,evolved:!!rule,rule};
}
function chatPanel(s,p){
 const gate=miniGate(s,p),lv=gate.lv,advanced=gate.ok;
 let status='not-available';
 try{status=root.TrialumAndroid?.modelStatus?.()||'not-available'}catch(_){}
 const state={installed:'✓ Инсталиран · ист мини модел за сите еволуирани миленичиња',
 downloading:'⏳ Преземање…',generating:'🧠 Моделот одговара на претходна порака…',
 'resume-available':'⏸ Делумно преземен · продолжи',
 'not-installed':'🔒 Моделот не е преземен','not-available':'Само во Android верзијата'}[status]||status;
 const history=(Array.isArray(p.chatHistory)?p.chatHistory:[]).slice(-12).map(x=>
 '<div class="chat-message '+(x.role==='user'?'human':'creature')+'"><b>'+(x.role==='user'?'Ти':esc(p.name))+'</b><p>'+esc(x.text)+'</p></div>').join('');
 return '<section class="llm-panel"><h3>🧠 Вистински локален LLM разговор</h3>'+
 '<p class="desc">Секое милениче памети од раѓање. Кога видот ќе отклучи AI комуникација, може да разговара преку избраниот локален LLM. Моделот е одделен од меморијата.</p>'+
 (!advanced?'<div class="lock-hint">🔒 AI разговорот бара способност отклучена со еволуција и истражување. Меморијата е независна од AI. Сега: вид '+esc(E.SPECIES[p.species]?.name)+', ниво '+lv+', лабораторија '+gate.lab+'.</div>':
 '<div class="notice">SmolLM2-135M-Instruct · GGUF ~94 MB · '+esc(state)+'<p class="small">Мини модел, претежно англиски. Разговорите се локални, без сервер и без генерација во заднина.</p></div>'+
 (status!=='installed'&&status!=='generating'&&status!=='downloading'?b(status==='resume-available'?'⬇ Продолжи преземање':'⬇ Преземи вистински LLM пакет','llmDownload','class="primary"',!['not-installed','resume-available'].includes(status)):'')+
 '<div class="chat-log" id="llmTranscript">'+(history||'<p class="subtle small">Започни разговор со својот еволуиран миленик.</p>')+'</div>'+
 '<div class="chat-compose"><textarea id="llmPrompt" rows="2" maxlength="360" placeholder="Кратка порака до миленикот…" aria-label="Порака до миленикот"></textarea>'+
 b('💬 Испрати','llmAsk','class="primary"',status!=='installed'||!!root.TrialumLocalChat?.busy?.())+'</div>'+
  '<p class="small">Локалните AI разговори не трошат дневни акции или Луми.</p>'+
 '<p class="small subtle">Нема дневен лимит за локални AI разговори. Телефонот генерира по еден одговор во исто време.</p>')+'</section>';
}
function settings(s){
 const on=!!s.settings.debugEnabled;
 const beta=root.TrialumAndroid?.betaTesterToolsEnabled?.()===true,en=root.TrialumI18n?.language?.()==='en';
 return '<div class="tab-main"><h2>⚙️ Поставки</h2><p class="desc">Тука се звукот, резервните копии, известувањата и програмерските алатки. Дневникот е во сопственото мени.</p>'+
 '<div class="settings-group"><h3>🌐 Јазик / Language</h3><p class="small subtle">Избери автоматски системски јазик или еден од 17-те достапни јазици. Непреведените постари текстови се прикажуваат на англиски; личните имиња и дневникот не се менуваат.</p>'+
 '<label for="languagePicker">🌍 Избери јазик</label><select id="languagePicker" class="preference-select" aria-label="Избери јазик">'+
 '<option value="auto"'+((s.settings.language||'auto')==='auto'?' selected':'')+'>🌐 Автоматски (системски јазик)</option>'+
 (root.TrialumI18n?.catalog||[{code:'mk',name:'Македонски',flag:'🇲🇰'},{code:'en',name:'English',flag:'🇬🇧'}]).map(l=>'<option value="'+l.code+'"'+(s.settings.language===l.code?' selected':'')+'>'+l.flag+' '+esc(l.name)+'</option>').join('')+'</select></div>'+
 '<div class="settings-group"><h3>🌓 Тема</h3><label for="themePicker">Изглед на играта</label>'+
 '<select id="themePicker" class="preference-select" aria-label="Избери тема">'+
 [['system','Системска тема'],['light','Светла тема'],['dark','Темна тема']].map(([v,label])=>'<option value="'+v+'"'+(root.TrialumTheme?.mode?.()===v?' selected':'')+'>'+label+'</option>').join('')+'</select></div>'+
 '<div class="settings-group"><h3>🎓 Вовед и туторијал</h3><p class="small subtle">Можеш повторно да ги прочиташ упатствата во секое време. Нема промена на напредокот.</p><div class="btn-line">'+
 b('✺ Повтори вовед','onboardingIntro')+b('📖 Повтори туторијал','onboardingTutorial')+'</div></div>'+
 '<div class="settings-group"><h3>🔊 Аудио</h3><div class="btn-line">'+b(s.settings.sound?'🔊 Звук: вклучен':'🔇 Звук: исклучен','toggleSound','id="soundBtn"')+
 b(s.settings.music?'♫ Музика: вклучена':'♫ Музика: исклучена','toggleMusic','id="musicBtn"')+'</div>'+
 '<div class="settingrow"><label for="volume">Јачина на звук</label><input id="volume" type="range" min="0" max="100" value="'+Math.round(s.settings.volume*100)+'"></div></div>'+
 '<div class="settings-group"><h3>🎮 Google Play Games</h3><p class="small subtle">Опционално поврзување и Cloud Save. Без Google профил играта работи локално.</p><div class="btn-line">'+b('🎮 Отвори Google Play Games','pgsOpen')+'</div></div>'+
 '<div class="settings-group"><h3>💾 '+(en?'Backup & restore':'Бекап и враќање')+'</h3><div class="btn-line">'+b(en?'🔐 Encrypted migration archive':'🔐 Шифрирана архива за пренос','encryptedExport','class="primary"')+
 b(en?'🔓 Restore Backup':'🔓 Врати бекап','import')+b(en?'⬇ Plain JSON (no private chats)':'⬇ JSON без приватни разговори','export')+b(en?'🛟 Rescue copies':'🛟 Спасувачки копии','rescueList')+'</div>'+
 '<div id="backupVaultList" class="backup-vault-list" role="status" aria-live="polite"></div>'+
 '<p class="small subtle">'+(en?'The encrypted archive includes the complete world, AI memory and locally saved friend conversations. It is encrypted on-device with a recovery code shown only once. Without that code, nobody can decrypt it. Trialum’s server does not receive it. This archive code is DIFFERENT from the separate one-time Friends profile recovery key.':'Шифрираната архива го содржи целиот свет, AI-меморијата и локалната историја со пријателите. Се шифрира на уредот со recovery-код што се прикажува само еднаш. Без тој код никој не може да ја дешифрира. Серверот на Trialum не ја прима. Овој код е РАЗЛИЧЕН од посебниот recovery-клуч за серверскиот профил „Пријатели“.')+'</p>'+
 '<p class="small subtle">'+(en?'Plain JSON includes the world and development history but excludes private AI memories and conversations. Restore replaces local data after confirmation. Store the encrypted archive off-device before uninstalling.':'Обичниот JSON содржи свет и развојна историја, но ги изоставува приватните AI-мемории и разговорите. Враќањето заменува локални податоци по потврда. Зачувај ја шифрираната архива надвор од телефонот пред деинсталација.')+'</p>'+
 '<p id="backupFeedback" class="small" role="status" aria-live="polite"></p>'+
 '<p class="small">Состојба: <span id="saveStatus">Локално автоматско зачувување</span></p></div>'+
 '<div class="settings-group"><h3>🔔 Android известувања</h3>'+
 b('🔔 Управувај со дозволата','notification')+'<p class="small subtle">Звучните сигнали и бројот на иконата зависат од Android и launcher поставките.</p></div>'+
 '<div class="settings-group"><h3>✨ Луми</h3><p>Заработени: '+fmt(s.longplay.earned)+' · Расположиви: '+fmt(s.longplay.credits)+'</p>'+
 '<div class="btn-line">'+b('⚡ Лаб +1 акција · 12','longBoost','data-boost="lab"',s.longplay.credits<12)+
 b('🐾 Миленик +1 акција · 8','longBoost','data-boost="pet"',s.longplay.credits<8)+
 b('🏝️ Биосвет +1 акција · 8','longBoost','data-boost="habitat"',s.longplay.credits<8)+
 b('🧬 Скратување на ран период · 20','longBoost','data-boost="phase"',s.longplay.credits<20||s.stage>=7)+'</div>'+
 '<p class="small subtle">Нема наплата, реклами ниту активна продавница.</p></div>'+
 '<div class="settings-group future-credit-store" aria-label="Future Lumi packs - beta locked">'+
 '<h3>🔒 '+(en?'Future Lumi packs (not available)':'Идни пакети Луми (сè уште недостапни)')+'</h3>'+
 '<p class="small subtle">'+(en?'Planned packages only. No payment service or Lumi grant is active. Prices may vary by country in Google Play. Purchases require an adult age signal and server verification.':'Само планирани пакети. Нема активна наплата ниту доделување Луми. Пакетите бараат потврден 18+ сигнал, Google Play Billing и серверска потврда.')+'</p>'+
 '<div class="future-credit-packs">'+(root.TrialumBillingCatalog?.list?.()||[]).map(item=>
 '<div class="card future-credit-pack"><b>💠 '+fmt(item.lumi)+' '+(en?'Lumi':'Луми')+'</b><strong>'+esc(item.displayPrice)+'</strong><button disabled aria-disabled="true" type="button">'+(en?'Unavailable in beta':'Недостапно во бета')+'</button></div>').join('')+'</div>'+
 '<p class="small subtle">'+(en?'All Lumi currently used in the game are earned through gameplay.':'Сите Луми што сега се користат во играта се заработуваат преку играње.')+'</p></div>'+
 '<div class="settings-group lumi-wallet"><h3>✨ Луми · валута на Trialum</h3><p>Централна ризница: <b>'+fmt(s.longplay.credits)+' Луми</b> · заработани во играта: '+fmt(s.longplay.earned)+'. Луми се виртуелни, не се криптовалута и не се откупуваат за пари.</p>'+
 '<div class="btn-line">'+b('⏩ +1 ден · 100 Луми','lumiDayPass','data-days="1"',s.longplay.credits<100)+b('⏩ +7 дена · 500 Луми','lumiDayPass','data-days="7"',s.longplay.credits<500)+b('⏩ +30 дена · 1.000 Луми','lumiDayPass','data-days="30"',s.longplay.credits<1000)+'</div>'+
 '<h3>🛒 Супермаркет</h3><p>Каталог, категории, локации на залиха и лични предмети.</p>'+b('Отвори супермаркет','commerceNavigate','data-page="market"',false,'primary')+
 '<p class="small subtle">Купените производи се ставаат во локалната залиха. Купување за вистински пари е посебно и останува недостапно додека не се интегрираат Google Play Billing, проверката на возраст и серверската потврда.</p></div>'+
 (beta?'<details class="game-accordion"><summary>🧰 '+(en?'Debugging':'Дебагирање')+'</summary><div class="settings-group debug-zone">'+
 '<p class="small">'+(en?'Developer diagnostics are available only in the internal QA build. Time advances use Lumi. Resource and level grants are test-only.':'Дијагностиката е достапна само во интерниот QA-билд. Скоковите на денови трошат Луми. Додавањето ресурси и нивоа е само за тестирање.')+'</p>'+
 '<div class="btn-line">'+b(on?(en?'🔓 Disable test tools':'🔓 Исклучи тест-алатки'):(en?'🔒 Enable test tools':'🔒 Вклучи тест-алатки'),'debugToggle','class="'+(on?'button-gold':'')+'"')+
 (on?'<div class="notice">⚠ '+(en?'Testing changes affect this local save. Export JSON first.':'Тестните измени влијаат врз ова локално зачувување. Прво извези JSON.')+'</div>'+
 '<div class="btn-line">'+b('+1 day · 100 Lumi','debugDays','data-days="1"',s.longplay.credits<100)+b('+7 days · 500 Lumi','debugDays','data-days="7"',s.longplay.credits<500)+b('+30 days · 1,000 Lumi','debugDays','data-days="30"',s.longplay.credits<1000)+'</div>'+
 '<div class="btn-line">'+b(en?'Test resources':'Тестни ресурси','debugResources')+b(en?'Pet +5 levels':'Миленик +5 нивоа','debugPet','data-levels="5"')+b(en?'Pet +20 levels':'Миленик +20 нивоа','debugPet','data-levels="20"')+'</div>':'')+'</div></details>':'')+
 '<div class="settings-group"><h3>⚠ Управување со светот</h3>'+b('↻ Нов свет — избриши напредок','newGame','class="danger"')+'</div></div>';
}
function notifications(s){
 const al=E.alerts(s);
 return '<div class="tab-main"><h2>🔔 Известувања</h2><p>Android известувањата работат со системска дозвола, звучен канал и badge број што зависи од поддршката на launcher-от.</p>'+
 b('🔔 Побарај Android дозвола','notification','class="primary"')+
 '<h3>Моментални сигнали ('+al.length+')</h3>'+
 (al.length?al.map(x=>'<div class="alert">⚠ '+esc(x.text)+'</div>').join(''):'<div class="allgood">✓ Нема критични потреби.</div>')+
 '<p class="small">Android периодично ги проверува информациите преку WorkManager. Доцнења се можни поради батеријата.</p></div>';
}
function plants(s){
 const h=E.currentHabitat(s),level=s.research.level,stage=s.stage;
 const cards=E.PLANTS.map(f=>{
 const known=s.blueprints.includes(f.id),ready=stage>=5&&level>=(f.labTier||1);
 const inHab=h?.flora?.filter(x=>x.species===f.id).length||0;
 return '<div class="card '+(ready?'':'locked-card')+'"><h3>'+f.icon+' '+esc(f.name)+'</h3><p>'+esc(f.kind)+'</p>'+
 '<p class="price">'+(known?'✓ Научен модел':'🔒 Неоткриен модел')+' · '+(f.labTier?'Лабораторија '+f.labTier:'Еволутивна фаза 6')+' · 12 сознание + 7 молекули</p>'+
 '<p>Засадени во активниот биосвет: '+inHab+' · флора '+(h?h.flora.length+'/'+h.floraSlots:'нема живеалиште')+'</p>'+
 b(known?'✓ Отклучено':'🧪 Проучи растение','inventPlant','data-plant="'+f.id+'"',known||!ready)+
 b('🌱 Засади','plant','data-plant="'+f.id+'"',!known||!h||h.flora.length>=h.floraSlots||h.dayActions<1)+'</div>';
 }).join('');
 return '<div class="tab-main"><h2>🌿 Ботаничка истражувачка лабораторија</h2>'+
 '<p class="desc">Новата флора се открива преку истражувања и се создава во погоден биосвет. За поголем број растенија надгради го биосветот со откриени минерали и материјали.</p>'+
 '<div class="notice">Активно живеалиште: '+(h?esc(h.name)+' · '+h.flora.length+'/'+h.floraSlots+' растенија':'не е изградено')+'</div>'+
 '<div class="cards">'+cards+'</div></div>';
}
function help(){
 const en=root.TrialumI18n?.language?.()==='en';
 const sections=en?[
  ['About Trialum','Trialum — Living World is an offline-first, long-form creature and ecosystem game. 1.4 v44 tests the LW-C feature set. Later Living World phases are still in development.'],
  ['What’s new in 1.4 v44','One unified scrollable English pet chat, a single LLM model dropdown, optional offline Android voice recognition and TTS, safer shared pet dialogue, lifelong memory, and updated offline legal documents.'],
  ['How to play','Explore the Lab, discover materials and research, create life, grow plants, build habitats, and care for your pets. Actions and resources recover over time. Use the journal and menus to follow discoveries and pet needs.'],
  ['A fictional world','The chemistry, organisms, evolution and ecosystems in Trialum are fictional game systems. They are not a scientific model, medical advice, or instructions for creating real life.'],
  ['Play offline and protect your save','Core play is local and works offline. Use the encrypted migration archive in Settings to move the full world, private AI memories and local friend-message history. Keep its recovery code separately. Plain JSON and Google Play Games Cloud Save exclude private conversations and AI memories.'],
  ['Google Play Games','Google Play Games is optional. Google handles profile sign-in, achievements and leaderboards; Trialum never asks for your Google password. Cloud Save uses Google Play Games only after you enable it.'],
  ['Friends, messages and pet conversations','Friends, invitations, private phrases and shared-room activity use Trialum’s separate social service when you choose those features. Pet conversation context is a limited session memory; it is not kept as a transcript on the Trialum server. AI participation is optional per pet.'],
  ['Tutorial',['The guided introduction explains the first steps. You can skip it without losing progress. To replay it, open Settings and choose “Replay tutorial.”']],
  ['Frequently asked questions',[
   ['Can I play offline?','Yes. Core progress is stored locally. Friends, messages, Google Play Games and optional cloud features need an internet connection.'],
   ['Do I need a Google account?','No. Google Play Games is optional. Trialum never asks for your Google password.'],
   ['How do Friends work?','Friends use the separate Trialum HTTPS service after you choose to connect. Invites require the other player’s approval.'],
   ['What are push notifications?','Android push notifications are optional and require your consent. If you turn them off, you can still check messages in the game.'],
   ['How do I protect my save?','Create an encrypted migration archive in Settings before changing devices or reinstalling. Store the archive in a location you control and keep its one-time recovery code separately. Google Play Games Cloud Save is separate and does not contain private AI memories or friend conversations.'],
   ['Is the biology real?','No. Trialum’s chemistry, organisms and ecosystems are fictional game systems, not scientific or medical guidance.'],
   ['Can I buy Lumi in 1.5.6?','No. Real-money Lumi purchases are not available yet; Lumi is earned through play.']
  ]],
  ['About the developer','Developer: eXtreme4 (Toni Cvetkovski). Feedback and support: toniadrenalin@gmail.com.'],
  ['Beta and payments','This is a beta. Some systems may change after testing; report reproducible issues with the screen and steps. Real-money Lumi purchases are not available yet; Lumi is earned through play.']
 ]:[
  ['За Trialum','Trialum — Living World е долгорочна игра за суштества и екосистеми, со играње што работи и офлајн. 1.4 v44 ги тестира функциите од LW-C. Подоцнежните Living World фази сè уште се развиваат.'],
  ['Што е ново во 1.4 v44','Единствен скролувачки чат на англиски, dropdown за локалниот LLM, изборен Android офлајн микрофон и TTS, заштитена јавна комуникација, доживотна меморија и ажурирани локални правни документи.'],
  ['Како се игра','Истражувај ја Лабораторијата, откривај материјали и сознанија, создавај живот, одгледувај растенија, гради биосветови и грижи се за милениците. Акциите и ресурсите се обновуваат со време. Дневникот и менијата ги следат откритијата и потребите на милениците.'],
  ['Измислен свет','Хемијата, организмите, еволуцијата и екосистемите во Trialum се измислени системи за игра. Тие не се научен модел, медицински совет или упатство за создавање вистински живот.'],
  ['Офлајн игра и зачувување','Основната игра се чува локално и работи офлајн. За пренос на целиот свет, приватните AI-мемории и локалната историја со пријателите користи шифрирана архива од Поставки. Recovery-кодот чувај го одделно. Обичниот JSON и Google Play Games Cloud Save ги изоставуваат приватните разговори и AI-мемориите.'],
  ['Google Play Games','Google Play Games е опционален. Google ја обработува најавата на профилот, достигнувањата и рангирањата; Trialum никогаш не ја бара твојата Google лозинка. Cloud Save користи Google Play Games само откако ќе го вклучиш.'],
  ['Пријатели, пораки и разговори на милениците','Пријателствата, поканите, приватните фрази и активноста во заедничките простории го користат посебниот Trialum социјален сервис кога ќе ги избереш тие функции. Контекстот на разговорите меѓу милениците е ограничена меморија за тековната сесија и не се чува како транскрипт на Trialum серверот. Учество на AI се вклучува по миленик.'],
  ['Туторијал',['Водениот вовед ги објаснува првите чекори. Можеш да го прескокнеш без да изгубиш напредок. За да го повториш, отвори Поставки и избери „Повтори туторијал“.']],
  ['Често поставувани прашања',[
   ['Можам ли да играм офлајн?','Да. Главниот напредок се чува локално. Пријателите, пораките, Google Play Games и опционалните облачни функции бараат интернет-врска.'],
   ['Дали ми треба Google сметка?','Не. Google Play Games е опционален. Trialum никогаш не ја бара твојата Google лозинка.'],
   ['Како функционираат Пријателите?','Пријателите го користат посебниот Trialum HTTPS сервис откако ќе избереш да се поврзеш. За поканата е потребно одобрување од другиот играч.'],
   ['Што се push известувања?','Android push известувањата се опционални и бараат твоја согласност. Ако ги исклучиш, сè уште можеш да ги провериш пораките во играта.'],
   ['Како да го заштитам зачуваниот напредок?','Пред промена на телефон или деинсталација, направи шифрирана архива од Поставки. Зачувај ја на локација што ја контролираш, а recovery-кодот чувај го одделно. Google Play Games Cloud Save не ги содржи приватните AI-мемории или разговорите со пријателите.'],
   ['Дали биологијата е вистинска?','Не. Хемијата, организмите и екосистемите во Trialum се измислени системи за игра, а не научни или медицински упатства.'],
   ['Можам ли да купам Луми во 1.5.6?','Не. Купување Луми со вистински пари сè уште не е достапно; Луми се заработуваат со играње.']
  ]],
  ['За развивачот','Развивач: eXtreme4 (Тони Цветковски). Повратни информации и поддршка: toniadrenalin@gmail.com.'],
  ['Бета и плаќања','Ова е бета-верзија. Дел од системите може да се менуваат по тестирањето; пријави проблем со чекорите за повторување и екранот. Купување Луми со вистински пари сè уште не е достапно; Луми се заработуваат со играње.']
 ];
 if(root.TrialumAndroid?.betaTesterToolsEnabled?.()===true)sections.splice(sections.length-1,0,[
  en?'Beta tester tools':'Алатки за бета тестери',
  en?'These controls are available only in the internal beta. Open Settings → Beta Tester Center → Progression test tools, enable test mode, then simulate 1, 7 or 30 days, add test resources, or raise a pet’s test level. This changes the local save and permanently excludes it from Play Games achievements and leaderboards. Export a JSON backup first. Report bugs with the steps and screen where they occurred.':
     'Овие контроли се достапни само во интерната бета. Отвори Поставки → Бета-тестерски центар → Алатки за тест на напредокот, вклучи тест режим, па симулирај 1, 7 или 30 дена, додај тестни ресурси или тест-нивоа на миленик. Ова го менува локалното зачувување и трајно го исклучува од Play Games достигнувања и рангирања. Прво извези JSON бекап. Пријави баг со чекорите и екранот каде што се случил.'
 ]);
 const cards=sections.map(([title,body])=>'<section class="card"><h3>'+esc(title)+'</h3>'+
  (Array.isArray(body)?body.map(item=>Array.isArray(item)?'<p><b>'+esc(item[0])+'</b> '+esc(item[1])+'</p>':'<p>'+esc(item)+'</p>').join(''):'<p>'+esc(body)+'</p>')+'</section>').join('');
 const contact=en?'Feedback and support':'Повратни информации и поддршка';
 const note=en?'Tell us what you did and what happened.':'Напиши што направи и што се случи.';
 const link=en?'Email Trialum support':'Испрати е-пошта до поддршката';
 return '<div class="tab-main"><h2>ℹ️ '+(en?'About & Help':'За играта и помош')+'</h2><p class="desc">'+(en?'A quick guide to the beta, gameplay and optional online features.':'Краток водич за бетата, играњето и опционалните онлајн функции.')+'</p>'+cards+
 '<section class="card"><h3>'+(en?'User Agreement':'Услови за користење')+'</h3><p>'+(en?'Read and accept the complete Trialum 1.4 v44 agreement on this device.':'Прегледај го целосниот User Agreement Trialum 1.4 v44 што се прикажува при стартување.')+'</p><button data-do="legalViewTerms">'+(en?'Open full User Agreement':'Отвори го целиот User Agreement')+'</button></section>'+
 '<section class="card"><h3>'+(en?'Privacy Policy':'Политика за приватност')+'</h3><p>'+(en?'Read the complete privacy policy included in the app. It is available offline.':'Прочитај ја целосната политика за приватност вградена во апликацијата. Достапна е и без интернет.')+'</p><button data-do="legalViewPrivacy">'+(en?'Open Privacy Policy':'Отвори ја политиката за приватност')+'</button></section>'+
 '<section class="card"><h3>'+(en?'Delete account':'Бришење на акаунт')+'</h3><p>'+(en?'Open the secure online page to request deletion of your Trialum social profile and associated server data.':'Отвори ја безбедната онлајн страница за барање бришење на социјалниот профил и поврзаните податоци на серверот.')+'</p><button data-do="legalDeleteAccount">'+(en?'Open account deletion page':'Отвори ја страницата за бришење')+'</button></section>'+
 '<section class="card"><h3>'+contact+'</h3><p>'+note+'</p><a href="mailto:toniadrenalin@gmail.com?subject=Trialum%20Beta%20Feedback">'+link+' · toniadrenalin@gmail.com</a></section>'+
 '<section class="card"><h3>'+(en?'Licenses & Notices':'Лиценци и известувања')+'</h3><p>'+(en?'Read the third-party software notices included with this app. Optional model downloads have separate license terms.':'Прочитај ги известувањата за софтвер од трети страни што се вклучени во апликацијата. Преземливите модели имаат посебни услови.')+'</p><button data-do="showLicenses">'+(en?'Open offline license notices':'Отвори офлајн лиценци')+'</button></section></div>';
}
function more(){
 const en=root.TrialumI18n?.language?.()==='en';
 const items=[
 ['🧬','ДНК лабораторија','dna','Еволутивни трансформации'],
 ['🌿','Флора','plants','Растенија и откритија'],
 ['🍱','Храна','food','Рецепти и исхрана'],
 ['📦','Стовариште за храна','warehouse','Полици, ладилник, пакување и домашни резерви'],
 ['🤝','Пријатели','friends','Покани и приватна дружба'],
 ['💌','Пораки','messages','Приватни фрази и известувања, без јавен чет'],
 ['🎠','Игротека','playground','Анимирани игри, вештини и заработени надградби'],
 ['🌳','Заедничка игротека','shared','Приватни групи, посети со дозвола и синхронизација'],
 ['🎮','Google Play Games','playgames','Профил, достигнувања, рангирања и Cloud Save'],
 ['🏆','Галерија','achievements','Слики и постигнувања'],
 ['📖','Дневник','diary','Целата хронологија'],
 ['🔔','Известувања','notifications','Потребите на милениците'],
 ['⚙️','Поставки','settings','Звук, бекап, дебаг'],
 ['ℹ️',en?'About & Help':'За играта','about',en?'Help, beta and privacy':'Помош, бета и приватност']
 ];
 return '<div class="tab-main"><h2>☰ Повеќе можности</h2><p class="desc">Брзо најди го вистинскиот дел од играта. Заклучените функции ги објаснуваат условите.</p>'+
 '<div class="more-grid">'+items.map(([ico,name,id,note])=>'<button class="more-item" data-tab="'+id+'"><span class="more-icon">'+ico+'</span>'+
 '<span><b>'+name+'</b><small>'+note+'</small></span><span aria-hidden="true">›</span></button>').join('')+'</div></div>';
}
const views={more,about:help,lab:catalog,research,habitats:habitat,food,dna,pets,plants:s=>root.TrialumPlantUI?.render(s)||plants(s),settings,notifications,playground:s=>root.TrialumPlayground?.render(s)||'<p>Игротеката не е достапна.</p>',shared:s=>root.TrialumShared?.render(s)||'<p>Заедничката игротека не е достапна.</p>',messages:s=>root.TrialumMessages?.render(s)||'<p>Пораките не се достапни.</p>',playgames:()=>root.TrialumPlayGames?.render()||'<p>Play Games не е достапен.</p>'};
const actions=new Set(['petChatAsk','petChatConsent','petChatDownload','petChatImport','petChatMic','petChatSpeak','mindToggle','mindTier','mindDownload','mindAsk','performTrick','llmDownload','llmAsk','debugToggle','debugDays','debugResources','debugPet','exportCrashLog','longInvent','longCraftMaterial','longHabUpgrade','longTrain','transformDNA','longBoost','petLumiTransfer','centralLumiTransfer','careSharedToggle','careWaterToggle','careAutoToggle','clinicVisit','pharmacyBuy','pharmacyUse','careReserve','lumiDayPass','lumiBuy','mergeHabitats']);
root.TrialumExpansion={
 render(page,s){if(!s)return '';E.ensureLongplay(s);if(views[page])return (['lab','habitats','pets','research','more'].includes(page)?'':'<button class="section-back" data-tab="more">‹ Повеќе</button>')+views[page](s);return previous.render(page,s);},
 can(action){return actions.has(action)||previous.can(action);},
 handle(action,b,s,ctx){
 if(!actions.has(action))return previous.handle(action,b,s,ctx);
 const pet=E.currentPet(s);
 if(action==='petChatAsk'&&root.TrialumPetChat?.handle?.('petChatAsk',s,pet,ctx))return;
 if(action==='petChatAsk')action=root.TrialumPetChat?.tier?.(pet)==='mini'?'llmAsk':'mindAsk';
 if(root.TrialumPetChat?.handle?.(action,s,pet,ctx))return;
 if(root.TrialumMind?.handle(action,b,s,ctx))return;
 let result=null;
 switch(action){
 case 'exportCrashLog':{
  if(!root.TrialumAndroid?.exportCrashLog){ctx.toast('Извозот е достапен само во Android апликацијата.');return;}
  root.TrialumAndroid.exportCrashLog();return;
 }
 case 'performTrick':{
  const p=E.currentPet(s);if(!p||!root.TrialumWorld?.playTrick(p.id,b.dataset.skill)){ctx.toast('Прво научи го овој трик.');return;}
  ctx.toast('✨ '+p.name+' го покажува научениот трик!');return;
 }
 case 'llmDownload':{
   if(!root.TrialumAndroid?.downloadModel){ctx.toast('Преземањето е достапно само во Android.');return;}
   root.TrialumAndroid.downloadModel();ctx.toast('Почна преземање на мини моделот.');return;
 }
 case 'llmAsk':{
   const p=E.currentPet(s),prompt=(document.getElementById('petChatPrompt')?.value||document.getElementById('llmPrompt')?.value||'').trim().slice(0,340);
  if(p?.localAiConsent!==true){ctx.toast('Enable AI conversations first.');return;}
   if(!miniGate(s,p).ok){ctx.toast('AI разговорот сè уште не е отклучен за овој вид. Меморијата останува активна.');return;}
   if(!root.TrialumAndroid?.askPet){ctx.toast('Локалниот LLM е достапен само во Android апликацијата.');return;}
    const modelState=root.TrialumAndroid?.modelStatus?.();
    if(modelState==='generating'){ctx.toast('Малиот LLM веќе создава одговор. Почекај пред разговор со следното милениче.');return;}
    if(modelState!=='installed'){ctx.toast('Прво преземи или доврши го локалниот мини модел.');return;}
   if(!prompt){ctx.toast('Enter a message.');return;}
  if(!root.TrialumPetChat?.validEnglish?.(prompt)){ctx.toast('English-only chat in Trialum 1.4 v44. Direct translation is planned for a later version.');return;}
   if(root.TrialumLocalChat?.busy?.()){ctx.toast('Локалниот AI веќе размислува. Пробај по одговорот.');return;}
   let context;
   try{
    context=root.TrialumAIContext.assemble(p,s,prompt,{
     scope:'private',tier:'mini',maxChars:700,
     language:'en',
     history:Array.isArray(p.chatHistory)?p.chatHistory.slice(-4):[]
    });
   }catch(_){ctx.toast('Не може безбедно да се состави AI контекст.');return;}
   if(root.TrialumLocalChat&&!root.TrialumLocalChat.begin(p.id)){
    ctx.toast('AI веќе создава одговор.');return;
   }
   p.chatHistory=Array.isArray(p.chatHistory)?p.chatHistory:[];
   p.chatHistory.push({role:'user',text:prompt});p.chatHistory=p.chatHistory.slice(-12);
   try{
    if(root.TrialumAndroid.askPetWithContext)
     root.TrialumAndroid.askPetWithContext(p.id,p.name,prompt,context);
    else root.TrialumAndroid.askPet(p.id,p.name,prompt);
   }catch(_){
    root.TrialumLocalChat?.finish?.(p.id);
    ctx.toast('Неуспешно стартување на локалниот LLM.');return;
   }
   ctx.scheduleSave();ctx.render();ctx.toast('Миленикот размислува локално…');return;
 }
 case 'debugToggle':result=E.debugToggle(s);break;
 case 'debugDays':result=E.debugAdvanceDays(s,Number(b.dataset.days));break;
 case 'debugResources':result=E.debugGrantResources(s);break;
 case 'debugPet':result=E.debugPetLevels(s,Number(b.dataset.levels));break;
 case 'longInvent':result=E.longplayInvent(s,b.dataset.kind);break;
 case 'longCraftMaterial':result=E.longplayBuildMaterial(s,b.dataset.material);break;
 case 'longHabUpgrade':result=E.longplayUpgradeHabitat(s,b.dataset.upgrade);break;
 case 'longTrain':{
  result=E.longplayTrain(s,s.selectedPet,b.dataset.skill);
  if(result?.ok){root.TrialumWorld?.playTrick(s.selectedPet,b.dataset.skill);root.TrialumPlayground?.trainingDemo(s,s.selectedPet,b.dataset.skill);}
  break;
 }
 case 'transformDNA':{const target=Number(b.dataset.species),picked=[...document.querySelectorAll('[data-mutation-parent][data-mutation-species=\"'+target+'\"]:checked')].map(x=>x.dataset.mutationParent);result=E.longplayTransform(s,picked,target);break;}
 case 'lumiDayPass':result=E.purchaseDayPass(s,Number(b.dataset.days));break;
 case 'lumiBuy':result=E.lumiPurchase(s,b.dataset.item);break;
 case 'mergeHabitats':{const ids=[...document.querySelectorAll('[data-habitat-merge]:checked')].map(x=>x.value);result=E.mergeHabitats(s,ids);break;}
 case 'petLumiTransfer':{const p=E.currentPet(s);result=p?E.transferPetLumi(s,p.id,p.lumiAccount?.balance||0):{ok:false,message:'Избери милениче.'};break;}
 case 'centralLumiTransfer':{const p=E.currentPet(s);result=p?E.transferCentralLumiToPet(s,p.id,Number(b.dataset.amount)):{ok:false,message:'Избери милениче.'};break;}
 case 'careSharedToggle':{const p=E.currentPet(s);if(!p)result={ok:false,message:'Избери милениче.'};else{p.carePlan.allowShared=p.carePlan.allowShared===false;result={ok:true,message:'Поставките за заедничка храна се зачувани.'};}break;}
 case 'careWaterToggle':{const l=E.ensureLongplay(s);l.automation=l.automation||{};l.automation.waterEnabled=l.automation.waterEnabled===false;result={ok:true,message:'Глобалната автоматизација на вода е зачувана.'};break;}
 case 'careAutoToggle':{const p=E.currentPet(s);if(!p)result={ok:false,message:'Избери милениче.'};else{p.carePlan.autoGenerate=p.carePlan.autoGenerate===false;result={ok:true,message:'Поставките за автоматско снабдување се зачувани.'};}break;}
 case 'clinicVisit':{const p=E.currentPet(s);result=E.petClinicVisit(s,p?.id);break;}
 case 'pharmacyBuy':{const p=E.currentPet(s);result=E.petPharmacyBuy(s,p?.id,b.dataset.medicine);break;}
 case 'pharmacyUse':{const p=E.currentPet(s);result=E.petPharmacyUse(s,p?.id,b.dataset.medicine);break;}
 case 'careReserve':{const p=E.currentPet(s),n=Number(b.dataset.reserve);if(!p||![1,3,5].includes(n))result={ok:false,message:'Невалидна резерва.'};else{p.carePlan.personalReserve=n;result={ok:true,message:'Резервата е поставена на '+n+' порции.'};}break;}
 case 'debugDays':result=E.debugAdvanceDays(s,Number(b.dataset.days));break;
 case 'debugToggle':result=E.debugToggle(s);break;
 case 'debugResources':result=E.debugGrantResources(s);break;
 case 'debugPet':result=E.debugPetLevels(s,Number(b.dataset.levels));break;
 case 'longBoost':result=E.longplayBoost(s,b.dataset.boost,s.selectedPet);break;
 }
 ctx.notice(result,'grow');
 }
};
})(typeof globalThis!=='undefined'?globalThis:this);
