/* TRIALUM 1.3 additional UI, detached from the main game controller. */
(function(root){
'use strict';
const E=root.TrialumEngine;
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const fmt=n=>Math.floor(Number(n)||0).toLocaleString('mk-MK');
let dnaPreviewState=null;
const btn=(text,action,attr='',disabled=false)=>'<button data-do="'+action+'" '+attr+(disabled?' disabled':'')+'>'+text+'</button>';
function research(s){
 const r=E.ensureResearch(s),next=E.researchTiers[r.level],req=next?E.labRequirements(s,next.level):null,p=E.currentPet(s),lv=p?E.evolutionProgress(p).level:0;
 const discipline=E.researchFields.map(f=>'<div class="card"><h3>'+f.icon+' '+esc(f.name)+'</h3><p>Истражувачки поени: <b>'+fmt(r.fields[f.id])+'</b></p>'+btn('🔬 Истражувај','study','data-field="'+f.id+'"',s.labActions<1)+'</div>').join('');
 const needs=req?'<h3>🔓 Наредна лабораторија: '+esc(next.name)+'</h3><div class="lab-requirements">'+req.items.map(a=>'<div class="goal '+(a.ok?'done':'')+'">'+(a.ok?'✓':'○')+' '+esc(a.label)+' <span>'+esc(a.value)+'</span></div>').join('')+'</div>'+btn('⬆ Надгради лабораторија','upgradeLab','class="primary"',!req.ok):'<p class="notice">✨ Отклучено е највисокото лабораториско ниво!</p>';
 const species=E.SPECIES.map((sp,i)=>({sp,i})).filter(x=>x.sp.labTier).map(({sp,i})=>'<div class="card"><h3>'+sp.icon+' '+esc(sp.name)+'</h3><p>'+esc(sp.description)+'</p><p class="price">Ниво '+sp.labTier+' · 18 сознание + 12 молекули</p>'+btn(s.blueprints.includes('species-'+i)?'✓ Отклучено':'🧬 Отклучи вид','unlockSpecies','data-species="'+i+'"',s.blueprints.includes('species-'+i)||r.level<sp.labTier)+'</div>').join('');
 const cognit=[['observe','👁 Набљудувај',2,3],['puzzle','🧩 Загатка',3,6],['teach','📖 Учи симболи',4,10],['dialogue','💬 Разговор',5,16]].map(([id,title,tier,min])=>btn(title,'cognitiveAction','data-kind="'+id+'"',!p||s.research.level<tier||lv<min||p.actionsLeft<1)).join('');
 return '<div class="tab-main"><h2>🏛️ Истражувачки институт · Ниво '+r.level+'/6</h2><p class="desc">Преминување на повисоки нивоа бара стекнати знаења, денови, развиени миленици и контролирана биохемиска средина. Нема прескокнување.</p><div class="notice"><b>'+esc(E.researchTiers[r.level-1].name)+'</b> · Знаење '+fmt(r.knowledge)+' · Акции '+s.labActions+'/'+E.labActionLimit(s)+'</div><h3>Истражувачки области</h3><div class="cards">'+discipline+'</div>'+needs+'<h3>✨ Нови суштества</h3><div class="cards">'+species+'</div><h3>🧠 Комуникација и когниција</h3><p class="desc">Избери суштество во аквариумот. Секоја активност троши една негова лична дневна акција, а учењето гради сопствен симболички речник.</p><div class="btn-line">'+cognit+'</div></div>';
}
function food(s){
 const r=E.ensureResearch(s),p=E.currentPet(s),sp=p&&E.SPECIES[p.species];
 const cards=E.foodRecipes.map(f=>{
 const locked=r.level<f.tier,stock=s.foodFactory.stock[f.id]||0,good=p&&E.feedCompatible(sp,f,p);
 return '<div class="card"><h3>'+f.icon+' '+esc(f.name)+'</h3><p>'+esc(f.desc)+'</p><p class="price">Лабораторија '+f.tier+' · Во магацин '+(root.TrialumWarehouseInventory?.project?.(s,[f])?.[0]?.warehouse??stock)+' · Цена: '+f.cost.biomass+' биомаса и '+f.cost.compounds+' молекули</p><div class="btn-line">'+btn('⚗️ Создај '+f.yield+' порции','craftFood','data-recipe="'+f.id+'"',locked||s.labActions<1)+'</div><p class="small">'+(good?'✅ Оваа формула одговара':'🔒 Специјализирана за друга група')+'</p></div>';
 }).join('');
 return '<div class="tab-main"><h2>🍱 Нутритивна лабораторија</h2><p class="desc">Лабораторијата САМО произведува; порциите веднаш се заведуваат во Стовариштето за храна. Нахрани го миленикот од резервата во неговиот дом. Универзалните порции одговараат на сите; специјалните даваат подобра исхрана и еволутивен бонус за точно определени групи.</p><div class="notice">Миленик: '+(p?esc(p.name)+' · '+p.actionsLeft+'/'+E.petActionLimit(s)+' акции':'нема избрано')+' · Лабораториски акции '+s.labActions+'</div><div class="cards">'+cards+'</div></div>';
}
function dna(s){
 const r=E.ensureResearch(s),p=E.currentPet(s),lv=p?E.evolutionProgress(p).level:0,ok=r.level>=6&&lv>=22;
 dnaPreviewState=p?JSON.parse(JSON.stringify(p)):null;
 const target=p&&Number(p.species)<10?Number(p.species)+1:0,req=target?E.longplayLineages?.[target]:null;
 const gate=target>0&&E.longplayRequirements?E.longplayRequirements(s,target):null;
 const parents=req?(s.pets||[]).filter(x=>x.species===req.source):[];
 const ready=parents.filter(x=>E.evolutionProgress(x).level>=(req.sourceLevel||1));
 const required=target<7?2:target<9?3:4;
 const evolution=gate?'<section class="card dna-evolution"><h3>🧬 Еволуција во '+esc(E.SPECIES[target]?.name||'следен вид')+'</h3><p>'+esc(req.description||'Спои развиени миленици од претходниот вид.')+'</p><p class="notice">Родители: '+ready.length+'/'+required+' на ниво '+req.sourceLevel+' или повисоко. Условите за лабораторија, истражување, ден и живеалиште се проверуваат дополнително.</p><ul>'+gate.items.map(x=>'<li>'+ (x.ok?'✅ ':'🔒 ')+esc(x.label)+' · '+esc(x.value)+'</li>').join('')+'</ul><div class="cards">'+parents.map(x=>'<label class="card"><input type="checkbox" data-dna-parent="'+esc(x.id)+'" '+(E.evolutionProgress(x).level<(req.sourceLevel||1)?'disabled':'')+'> '+esc(x.name)+' · ниво '+E.evolutionProgress(x).level+'</label>').join('')+'</div>'+btn('🧬 Спои родители и еволуирај','dnaEvolve','data-target="'+target+'" class="primary"',!gate.ok||ready.length<required)+'</section>':'';
 return '<div class="tab-main"><h2>🧬 ДНК-архитектура</h2><p class="desc">Само фантастични визуелни гени. Нема вистинска ДНК, биолошки процедури или промени на живи организми.</p><p class="notice">'+(ok?'✅ Дизајнерот е отклучен':'🔒 Потребни се лабораторија ниво 6 и избран миленик ниво 22.')+' · Цена: 25 молекули + 15 сознание + една лабораториска акција.</p>'+evolution+
 (p?'<h3>'+esc(p.name)+'</h3><div class="dna-form"><label for="dnaHue">Боја на суштеството</label><canvas id="dnaCreaturePreview" width="300" height="190" aria-label="Преглед на суштеството"></canvas><output id="dnaHuePreview" class="dna-hue-preview" style="--dna-hue:'+Math.round(p.hue)+'">Избрана боја · hue '+Math.round(p.hue)+'</output><input type="range" min="0" max="359" id="dnaHue" data-dna-hue-preview value="'+Math.round(p.hue)+'"><label for="dnaEyes">Број очи</label><select id="dnaEyes">'+[1,2,3,4,5].map(n=>'<option value="'+n+'"'+(p.eyes===n?' selected':'')+'>'+n+'</option>').join('')+'</select><label for="dnaShape">Форма на тело</label><select id="dnaShape">'+[['jelly','Течна'],['crystal','Кристална'],['leaf','Лисна'],['cloud','Облачна']].map(x=>'<option value="'+x[0]+'"'+(p.shape===x[0]?' selected':'')+'>'+x[1]+'</option>').join('')+'</select>'+btn('🧬 Примени уникатен геном','dnaEdit','class="primary"',!ok||s.labActions<1)+'</div>'+(p.genome?'<p class="small">Генетски потпис: '+esc(p.genome.signature)+'</p>':''):'<p>Избери милениче за дизајн.</p>')+'</div>';
}
function gallery(s){
 const a=E.achievementList(s).earned;
 return '<div class="tab-main"><h2>📸 Галерија и постигнувања</h2><p class="desc">Сликите се создаваат локално во PNG. За споделување на други апликации потребно е да го допреш копчето. Ништо не се испраќа автоматски.</p><div class="btn-line">'+btn('📷 Зачувај PNG','saveScreenshot','class="primary"')+btn('📤 Сподели биосвет','shareScreenshot')+'</div><h3>🏆 Отклучени постигнувања ('+a.length+')</h3><div class="cards">'+(a.length?a.slice().reverse().map(x=>'<div class="card"><h3>🏆 '+esc(x.title)+'</h3><p>'+esc(x.description)+'</p><p class="price">Ден '+fmt(x.day)+'</p>'+btn('📤 Сподели','shareAchievement','data-achievement="'+esc(x.id)+'"')+'</div>').join(''):'<div class="card">Нема постигнувања. Продолжи да истражуваш!</div>')+'</div></div>';
}

function warehouse(s){
 const I=root.TrialumWarehouseInventory;
 if(!I)return '<div class="tab-main"><h2>📦 Стовариште за храна</h2><p class="notice">Модулот за складирање не е вчитан. Залихите не се менуваат.</p></div>';
 const recipes=E.foodRecipes||[],rows=I.project(s,recipes);
 const total=rows.reduce((a,r)=>a+r.stock,0),stored=rows.reduce((a,r)=>a+r.warehouse,0);
 const selected=E.currentPet(s),Presence=root.TrialumPresence;
 const atHome=p=>!!(s.habitats||[]).find(h=>h.id===p.habitatId)&&
   (!Presence||Presence.get(s,p.id)?.kind===Presence.HOME);
 const actionButton=(title,action,id,attr,disabled)=>btn(title,action,'data-recipe="'+esc(id)+'" '+attr,disabled);
 const storage=rows.map(r=>{
  const recipe=recipes.find(f=>f.id===r.id),label=esc(recipe?.icon||'🥣')+' '+esc(r.name);
  const moves=[
   ['rack','📚 Полици'],['cold','❄️ Ладилник'],['packing','📦 Пакување']
  ].map(([zone,name])=>'<div class="settingrow"><span>'+name+': <b>'+fmt(r[zone])+'</b></span><span class="btn-line">'+
    actionButton('Земи 1','warehouseMove',r.id,'data-op="take" data-from="'+zone+'" data-to="hand"',r[zone]<1)+
    actionButton('Остави 1','warehouseMove',r.id,'data-op="put" data-from="hand" data-to="'+zone+'"',r.hand<1)+
   '</span></div>').join('');
  const pets=(s.pets||[]).filter(p=>atHome(p)&&E.feedCompatible(E.SPECIES[p.species],recipe,p));
  const delivery=pets.map(p=>{
   const owned=I.petView(s,[recipe],p.id)[0]?.petReserve||0;
   return '<div class="settingrow"><span>🐾 '+esc(p.name)+' · дома '+fmt(owned)+'</span><span class="btn-line">'+
    ['rack','cold','packing'].map(zone=>actionButton('+1 '+({rack:'📚',cold:'❄️',packing:'📦'}[zone]),'warehousePet',r.id,
      'data-op="supply" data-zone="'+zone+'" data-pet="'+esc(p.id)+'"',r[zone]<1)).join('')+
    actionButton('↩ Врати 1','warehousePet',r.id,'data-op="return" data-zone="rack" data-pet="'+esc(p.id)+'"',owned<1)+
   '</span></div>';
  }).join('');
  return '<details class="card game-accordion"><summary>'+label+' · складиште '+fmt(r.warehouse)+' · вкупно '+fmt(r.stock)+'</summary>'+
   '<p class="small">Лична резерва кај миленици: '+fmt(r.stock-r.warehouse)+' · во рака: '+fmt(r.hand)+'</p>'+
   moves+'<h4>🏠 Достави во домот на милениче</h4>'+
   (delivery||'<p class="small">Нема компатибилно милениче во сопствениот дом.</p>')+'</details>';
 }).join('');
 return '<div class="tab-main"><h2>📦 Стовариште за храна</h2>'+
 '<p class="desc">Лабораторијата ја произведува храната. Тука ги распоредуваш вистинските порции меѓу полици, ладилник и пакување, а потоа ги доставуваш во личните резерви на миленичињата.</p>'+
 '<div class="notice"><b>Вкупно произведени и непотрошени порции: '+fmt(total)+'</b> · Во стовариште: '+fmt(stored)+' · Во лични резерви: '+fmt(total-stored)+'</div>'+
 '<p class="small">Преместување: прво „Земи 1“, потоа „Остави 1“ во посакуваната зона. Секоја успешна операција автоматски се зачувува во оригиналниот свет.</p>'+
 '<div class="cards">'+storage+'</div>'+
 '<div class="btn-line"><button data-tab="food">⚗️ Лабораторија за храна</button><button data-tab="pets">🐾 Миленици</button></div></div>';
}
const pages={research,food,warehouse,dna,achievements:gallery};
const actions=new Set(['study','upgradeLab','unlockSpecies','craftFood','feedFood','warehouseMove','warehousePet','cognitiveAction','dnaEdit','dnaEvolve','saveScreenshot','shareScreenshot','shareAchievement']);
function handle(action,b,s,ctx){
 let r=null,sfx='grow';
 switch(action){
 case 'study':r=E.study(s,b.dataset.field);break;
 case 'upgradeLab':r=E.upgradeLab(s);sfx='build';break;
 case 'unlockSpecies':r=E.unlockSpecies(s,Number(b.dataset.species));break;
 case 'craftFood':r=E.craftFood(s,b.dataset.recipe);break;
 case 'warehouseMove':{
  const I=root.TrialumWarehouseInventory;
  r=I?I.action(s,E.foodRecipes,{op:b.dataset.op,recipe:b.dataset.recipe,
    from:b.dataset.from,to:b.dataset.to}):{ok:false,message:'Нема модул за складирање.'};
  break;
 }
 case 'warehousePet':{
  const I=root.TrialumWarehouseInventory,Presence=root.TrialumPresence;
  const pet=s.pets.find(p=>p.id===b.dataset.pet);
  const home=s.habitats?.some(h=>h.id===pet?.habitatId);
  if(!pet||!home||(Presence&&Presence.get(s,pet.id)?.kind!==Presence.HOME)){
   r={ok:false,message:'Миленичето мора да е во својот дом.'};break;
  }
  r=I?I.transferPet(s,E.foodRecipes,{op:b.dataset.op,recipe:b.dataset.recipe,
    petId:pet.id,zone:b.dataset.zone,amount:1},
    (p,f)=>E.feedCompatible(E.SPECIES[p.species],f,p)):
    {ok:false,message:'Нема модул за складирање.'};
  break;
 }
 case 'feedFood':r=E.feedPrepared(s,s.selectedPet,b.dataset.recipe);sfx='feed';break;
 case 'cognitiveAction':r=E.cognitiveAction(s,s.selectedPet,b.dataset.kind);sfx='select';break;
 case 'dnaEvolve':{
  const ids=[...document.querySelectorAll('[data-dna-parent]:checked')].map(x=>x.dataset.dnaParent);
  r=E.longplayTransform?E.longplayTransform(s,ids,Number(b.dataset.target)):{ok:false,message:'Нема достапен DNA mutation engine.'};break;
 }
 case 'dnaEdit':r=E.editFictionalGenes(s,s.selectedPet,{hue:Number(document.getElementById('dnaHue')?.value),eyes:Number(document.getElementById('dnaEyes')?.value),shape:document.getElementById('dnaShape')?.value});break;
 case 'saveScreenshot':root.TrialumMedia.open(s,{defaultAction:'save'});return;
 case 'shareScreenshot':root.TrialumMedia.open(s,{defaultAction:'share'});return;
 case 'shareAchievement':{const a=E.achievementList(s).earned.find(x=>x.id===b.dataset.achievement);root.TrialumMedia.open(s,{achievement:a,defaultAction:'share'});return;}
 }
 ctx.notice(r,sfx);
}
if(typeof document!=='undefined'&&!root.__trialumDnaHuePreviewBound){root.__trialumDnaHuePreviewBound=true;document.addEventListener('input',event=>{const slider=event.target;if(!slider?.matches?.('[data-dna-hue-preview]'))return;const value=Math.max(0,Math.min(359,Number(slider.value)||0)),preview=document.getElementById('dnaHuePreview');if(preview){preview.style.setProperty('--dna-hue',String(value));preview.textContent='Избрана боја · hue '+value;}const canvas=document.getElementById('dnaCreaturePreview'),art=root.TrialumCreatureArt;if(canvas&&art&&dnaPreviewState){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);const pet={...dnaPreviewState,hue:value};art.draw(ctx,pet,{x:150,y:95,size:.62},Date.now()/1000,true,E.evolutionProgress(pet));}}});}
root.TrialumExpansion={render(page,s){const fn=pages[page];return fn?fn(s):null;},can:action=>actions.has(action),handle};
})(typeof globalThis!=='undefined'?globalThis:this);
