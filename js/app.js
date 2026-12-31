/* TRIALUM 1.4 v44: working navigation, debug days and resource HUD */
(()=>{'use strict';
const E=TrialumEngine,S=TrialumStorage,A=TrialumAudio,W=TrialumWorld,P=globalThis.TrialumPeer,X=globalThis.TrialumExpansion,G=globalThis.TrialumPlayGames,M=globalThis.TrialumMind,O=globalThis.TrialumOnboarding,Theme=globalThis.TrialumTheme,Social=globalThis.TrialumSocial,PG=globalThis.TrialumPlayground,Shared=globalThis.TrialumShared,Messages=globalThis.TrialumMessages,Presence=globalThis.TrialumPresence,TopUp=globalThis.TrialumActionTopUp,DayPassUI=globalThis.TrialumDayPassUI,ResourceHUD=globalThis.TrialumResourceHUD,GuideUI=globalThis.TrialumGuideUI,el=id=>document.getElementById(id);
let s=null,tab='lab',renderedTab=null,toastTimer,saveTimer,alertsSeen=new Set(),saving=false,restoring=false,restoreRecoveryBlocked=false,peerOutgoing='',peerIncoming='',peerMode='internet',pendingPetDetails=[];
// Scroll-intent state belongs to the home scene only, not other screens.
let compact=false,scrollIntent=0,gesturePixels=0,lastFingerY=null;
 let lastBackupFeedback=null,lastAutoRescueAt=0,rescueWarningShown=false;
 if(!globalThis.__trialumCrashHooksInstalled){
  globalThis.__trialumCrashHooksInstalled=true;
  const record=(category,message,stack)=>{
   try{globalThis.TrialumAndroid?.recordDiagnostic?.(category,String(message||'').slice(0,1200),String(stack||'').slice(0,1200));}catch(_){}
  };
  window.addEventListener('error',event=>record('web.error',event.message||event.error?.message||'JavaScript error',event.error?.stack||''));
  window.addEventListener('unhandledrejection',event=>{
   const reason=event.reason;
   record('web.unhandled_rejection',reason?.message||String(reason||'Unhandled promise rejection'),reason?.stack||'');
  });
 }
 function rescueSnapshot(pinned=false){
  if(!s||!globalThis.TrialumAndroid?.saveSafetySnapshot)return true;
  const now=Date.now();
  if(!pinned&&now-lastAutoRescueAt<120000)return true;
  try{
   const payload=JSON.stringify({backupFormat:'trialum',exportedAt:new Date(now).toISOString(),...s});
   const ok=globalThis.TrialumAndroid.saveSafetySnapshot(payload,Boolean(pinned))===true;
   if(ok){lastAutoRescueAt=now;rescueWarningShown=false;}
   else if(!rescueWarningShown){rescueWarningShown=true;toast('⚠ Не може да се направи внатрешна спасувачка копија. Провери слободен простор.');}
   return ok;
  }catch(_){
   if(!rescueWarningShown){rescueWarningShown=true;toast('⚠ Автоматската спасувачка копија не успеа.');}
   return false;
  }
 }
 const en=()=>globalThis.TrialumI18n?.language?.()==='en';
 function restoreError(error){
  const code=error?.message||'';
  const archiveErrors={
   secure_crypto_unavailable:en()?'Secure encryption is unavailable on this device.':'На овој уред не е достапно безбедно шифрирање.',
   invalid_recovery_code:en()?'The recovery code must contain 64 hexadecimal characters.':'Recovery-кодот мора да содржи 64 хексадецимални знаци.',
   wrong_key_or_damaged_archive:en()?'The recovery code is wrong or the archive is damaged.':'Recovery-кодот е погрешен или архивата е оштетена.',
   unsupported_archive:en()?'This encrypted archive version is not supported.':'Оваа верзија на шифрираната архива не е поддржана.',
   invalid_archive:en()?'The encrypted archive is invalid or incomplete.':'Шифрираната архива е невалидна или нецелосна.',
   invalid_conversation_archive:en()?'The friend conversation history is invalid or incomplete.':'Историјата со пријателите е невалидна или нецелосна.',
   archive_too_large:en()?'The encrypted archive exceeds its safe size limit.':'Шифрираната архива го надминува безбедниот лимит.',
   archive_codec_unavailable:en()?'This device cannot decompress the archive.':'Овој уред не може да ја декомпресира архивата.',
   INVALID_PRIVATE_MEMORY:en()?'Private pet memories failed validation. Existing data was not replaced.':'Приватната меморија не помина проверка. Постојните податоци не се заменети.',
   restore_failed_rolled_back:en()?'Restore failed, but earlier world and conversations were restored.':'Враќањето не успеа, но претходниот свет и разговори се вратени.',
   restore_rollback_failed:en()?'Restore rollback failed. Recovery will retry on next launch.':'Враќањето на претходните податоци не успеа. Ќе се проба повторно при следното стартување.',
   restore_recovery_incomplete:en()?'Interrupted restore needs recovery; changes are blocked.':'Недовршено враќање бара поправка; измените се блокирани.',
   restore_recovery_corrupt:en()?'The restore journal is damaged. Changes are blocked to protect existing data.':'Дневникот за враќање е оштетен. Измените се блокирани.',
   restore_journal_unavailable:en()?'A reliable recovery journal is unavailable. Private restore was not started.':'Недостапен е сигурен дневник за враќање. Приватниот пренос не започна.'
  };
  if(archiveErrors[code])return archiveErrors[code];
  if(en()){
   if(error?.code==='INVALID_JSON'||error instanceof SyntaxError)return 'The selected file does not contain valid JSON.';
   if(error?.code==='BACKUP_TOO_LARGE')return 'The backup contains too many entries.';
   if(error?.code==='UNSUPPORTED_BACKUP')return 'This file is not a compatible TRIALUM backup.';
   return error?.message||'Could not restore this backup.';
  }
  return error?.message||'Невалиден бекап.';
 }

 function backupFeedback(message,ok=false){
  lastBackupFeedback={message,ok};
  const node=el('backupFeedback');if(node){node.textContent=(ok?'✓ ':'⚠ ')+message;node.style.color=ok?'#91f7d8':'#ffc2b5';}
  toast(message);
 }

const safe=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const nf=n=>Math.floor(Number(n)||0).toLocaleString('mk-MK');
const short=(v)=>Math.round(Number(v)||0);
function toast(msg){const box=el('toast');box.textContent=globalThis.TrialumI18n?.t(msg)||msg;box.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.classList.remove('show'),3300);}
function notice(result,sound='tap'){if(!result)return;if(result.ok){A.sfx(sound);scheduleSave();render();}else A.sfx('error');toast(result.message);}
function scheduleSave(){if(!s||restoring||restoreRecoveryBlocked)return;if(el('saveStatus'))el('saveStatus').textContent='● Зачувување…';clearTimeout(saveTimer);saveTimer=setTimeout(forceSave,150);}
async function forceSave(){if(!s||restoring||restoreRecoveryBlocked)return;saving=true;const result=await S.save(s);saving=false;if(el('saveStatus'))el('saveStatus').textContent=result.ok?'● Зачувано · '+result.backend:'⚠ Извези JSON бекап';if(el('saveStatus'))el('saveStatus').style.color=result.ok?'#79efcf':'#ff9eae';sendNative();if(result.ok){rescueSnapshot(false);G?.afterLocalSave(s);}}
function sendNative(){if(!s)return;try{if(globalThis.TrialumAndroid&&typeof globalThis.TrialumAndroid.updateState==='function'){globalThis.TrialumAndroid.updateState(JSON.stringify({version:E.VERSION,day:s.lastDay,updatedAt:Date.now(),alerts:E.alerts(s),pets:s.pets.map(p=>({id:p.id,name:p.name,satiety:p.satiety,joy:p.joy,clean:p.clean,habitatId:p.habitatId})),habitats:s.habitats.map(h=>({id:h.id,name:h.name,quality:E.envScore(h)}))}));}}catch(_){}}
// LW-B: show the full home biome only in Lab (initial home) and Habitats.
 // All other tabs own their screens; the home animation must not run behind them.
 function syncHomeScene(){
  const home=tab==='lab'||tab==='habitats';
  const panel=document.querySelector('.world');
  if(panel){
   // A swipe in a different screen must never collapse the aquarium later.
   const wasHidden=panel.hidden;
   panel.hidden=!home;
   if(wasHidden!==panel.hidden){
    compact=false;scrollIntent=0;gesturePixels=0;lastFingerY=null;
    panel.classList.remove('scene-compact');
   }
  }
  W.setSceneVisible?.(home);
 }
function chooseTab(which){if(['messages','shared'].includes(which)&&!Social?.isSocialAllowed?.()){toast('🔒 Прво прифати ги условите за социјални услуги и заврши ја проверката во Пријатели.');which='friends';}else if(['messages','shared'].includes(which)&&!Social?.isSocialProfileActive?.()){toast('🔒 Пораките и заедничката игротека бараат активен социјален профил. Создај или поврзи профил во Пријатели.');which='friends';}globalThis.TrialumPlaygroundAI?.setTab?.(which);if(which!=='playground')PG?.stop();if(which!=='shared')Shared?.deactivate();if(which!=='messages')Messages?.deactivate();tab=which;if(which==='messages')Messages?.activate();if(which==='shared')Shared?.activate();document.querySelector('.shell')?.setAttribute('data-active-tab',which);const primary=['lab','habitats','pets','research','more'];document.querySelectorAll('[data-tab]').forEach(n=>{
  const target=n.dataset.tab,active=target===which||(target==='more'&&!primary.includes(which));
  n.classList.toggle('active',active);
  if(n.closest('#tabs')){
   if(active)n.setAttribute('aria-current','page');
   else n.removeAttribute('aria-current');
  }
 });syncHomeScene();renderTab();}
const btn=(txt,action,extra='',attr='',disabled=false)=>`<button ${extra} data-do="${action}" ${attr} ${disabled?'disabled':''}>${txt}</button>`;
const fill=(v,color)=>`<div class="progress"><div style="width:${E.clamp(v,0,100)}%;${color?'background:'+color:''}"></div></div>`;
const meter=(title,value)=>`<div class="meter"><span>${title}</span>${fill(value)}<strong>${Math.round(value)}%</strong></div>`;
function goalText(){const stage=s.stage,goals=[];let hint='';if(stage===0){hint='Започни од неживи атоми: синтетизирај молекули и анализирај ги реакциите.';goals.push(['Молекули',s.compounds>=4,`${s.compounds} / 4`]);}
 else if(stage===1){hint='Овозможи да се организираат молекулите во прва протоклетка.';goals.push(['Молекули',s.compounds>=9,`${s.compounds} / 9`]);}
 else if(stage<5){hint='Размножувај клетки, собирај сознание и активирај ја наредната еволутивна фаза.';const target=E.PHASE_REQ[stage].cells||4;goals.push(['Клетки',s.cells>=target,`${nf(s.cells)} / ${target}`]);}
 else if(stage===5){hint='Заврши ја повеќеклеточната организација. Потоа изгради прво вистинско живеалиште.';goals.push(['Клеточна популација',s.cells>=40,nf(s.cells)]);}
 else if(stage===6){hint='Гради живеалишта од атоми, одржувај микро- и макроелементи, создавај флора и миленици.';goals.push(['Изградени живеалишта',s.habitats.length>0,String(s.habitats.length)]);goals.push(['Најмалку две миленици',s.pets.length>=2,`${s.pets.length} / 2`]);}
 else{hint='Негувај самостојни биосветови. Преселувај миленици кога ќе пораснат и одгледувај свои растенија.';goals.push(['Повеќе различни видови',new Set(s.pets.map(p=>p.species)).size>=3,`${new Set(s.pets.map(p=>p.species)).size} / 3`]);goals.push(['60 дена живот',s.lastDay>=60,`${s.lastDay} / 60`]);}
 const r=E.PHASE_REQ[s.stage];if(r){goals.push(['Време до нова фаза',s.lastDay>=r.day,`${s.lastDay} / ${r.day} дена`]);goals.push(['Научни сознанија',s.insight>=r.insight,`${s.insight} / ${r.insight}`]);goals.push(['Органски молекули',s.compounds>=r.compounds,`${s.compounds} / ${r.compounds}`]);}
 return {hint,goals};}
function labTab(){const req=E.PHASE_REQ[s.stage],canEvolution=s.stage<7;
 const needed=req?`Ден ≥ ${req.day} · сознание ${req.insight} · молекули ${req.compounds}${req.cells?' · клетки '+req.cells:''}${req.pets?' · миленици '+req.pets:''}`:'Сите еволутивни етапи се отворени.';
 return `<div class="tab-main"><h2>⚗️ Виртуелна хемиска лабораторија</h2><p class="desc">Молекуларната синтеза, клетките и биосветовите користат намерно измислени правила. Лабораториски акции: <b>${s.labActions}/${E.labActionLimit(s)}</b> денес.</p>
 <div class="cards">
 <div class="card"><h3>⚛️ Синтетизирај молекули</h3><p>Создава 8 молекуларни единици од C, H, O, N и P.</p><div class="price">+8 молекули · +2 сознание · 1 акција</div>${btn('Синтетизирај','lab','class="primary"','data-kind="synthesize"',s.labActions<1)}</div>
 <div class="card"><h3>🔬 Научно набљудување</h3><p>Истражувај како се поврзуваат структурите.</p><div class="price">+7 сознание · 1 акција</div>${btn('Истражувај','lab','','data-kind="analyze"',s.labActions<1)}</div>
 <div class="card"><h3>🪨 Геолошка експедиција</h3><p>Собира нови резерви за клетките и сите живеалишта.</p><div class="price">14 елементи · 1 акција</div>${btn('Собери елементи','lab','','data-kind="harvest"',s.labActions<1)}</div>
 <div class="card"><h3>🧫 Поттикни клеточен раст</h3><p>Од молекуларни компоненти создај дополнителни клетки.</p><div class="price">5 молекули · 1 акција</div>${btn('Размножи клетки','lab','','data-kind="grow"',s.stage<2||s.labActions<1)}</div>
 </div>
 <div class="notice"><b>Следна еволутивна фаза:</b> ${canEvolution?E.PHASES[s.stage+1]:'Зрел екосистем'}<br><span class="subtle">${needed}</span><div style="margin-top:8px">${btn(canEvolution?'✨ Активирај еволуција':'✓ Зрел екосистем','evolve','class="primary"','',!canEvolution)}</div></div>
 <h3>Резерви од хемиски елементи</h3><div class="element-grid">${E.ELEMENTS.map(k=>`<div class="element"><b>${k}</b><span>${nf(s.elements[k])}</span></div>`).join('')}</div>
 <h3 style="margin-top:18px">✨ Создавање фантастични суштества</h3><p class="desc">Секое суштество чини 22 биомаса и 8 молекули. За него мора да имаш слободно место во избраниот биосвет.</p>
 <div class="cards">${E.SPECIES.map((sp,i)=>`<div class="card"><div class="mini-row"><h3>${sp.icon} ${sp.name}</h3><span class="pill">Товар ${sp.weight}</span></div><p>Неисториски животински вид · ${['медузеста','кристална','облачеста','лисната'][i]} морфологија.</p>${btn('Создај '+sp.name,'createPet','','data-species="'+i+'"',s.stage<6||!E.currentHabitat(s))}</div>`).join('')}</div>
 </div>`;}
function petsTab(){const ps=s.pets;return `<div class="tab-main"><h2>🐾 Твои оригинални миленици</h2><p class="desc">Секое животно има <b>сопствени акции и растечки лимити</b>. Акциите на едно не ги трошат акциите на останатите.</p>${ps.length?`<div class="pet-list">${ps.map(p=>{const sp=E.SPECIES[p.species],h=s.habitats.find(x=>x.id===p.habitatId),petName=globalThis.TrialumI18n?.displayPetName?.(p)||p.name,speciesName=globalThis.TrialumI18n?.t?.(sp.name)||sp.name;return `<button data-do="selectPet" data-id="${p.id}" class="pet-option ${s.selectedPet===p.id?'active':''}"><span class="emoji">${sp.icon}</span><span><b>${safe(petName)}</b><small>${safe(speciesName)} · ${h?safe(h.name):'Без дом'} · ниво ${E.evolutionProgress(p).level} · ${p.actionsLeft}/${E.petActionLimit(s)} акции · биотовар ${E.loadOf(p)}</small></span></button>`}).join('')}</div>`:`<div class="notice">Миленичињата стануваат достапни откако ќе создадеш сложен организам и ќе изградиш живеалиште.</div>`}
 ${ps.length?`<h3>Преселба и именување</h3><p class="desc">Избери миленик од списокот или директно во аквариумот.</p>${btn('✏️ Преименувај избрано','renamePet')}<p class="desc">Префрли во друго завршено живеалиште, само ако има слободен биокапацитет:</p><div class="btn-line">${s.habitats.map(h=>`<button data-do="transfer" data-id="${h.id}">🚚 ${safe(h.name)} (${E.occupancy(s,h.id)}/${h.capacity})</button>`).join('')}</div>`:''}</div>`;}
function habitatsTab(){const h=E.currentHabitat(s),b=s.construction;return `<div class="tab-main"><h2>🏝 Биосветови и биохемија</h2><p class="desc">Секое живеалиште има сопствено pH, кислород, температура, микро/макроелементи и ограничен капацитет. Милениците зафаќаат повеќе простор како растат.</p>
 ${s.habitats.length?`<div class="cards">${s.habitats.map(a=>`<div class="card ${a.id===s.activeHabitat?'activated':''}"><div class="mini-row"><h3>${safe(a.name)}</h3><span class="pill">${E.occupancy(s,a.id)}/${a.capacity}</span></div><p>${E.BIOMES.find(b=>b.id===a.biome)?.name} · квалитет ${E.envScore(a)}% · ${a.flora.length} растенија</p>${fill(E.envScore(a))}${btn('Избери биосвет','selectHabitat','','data-id="'+a.id+'"')}</div>`).join('')}</div>`:''}
 ${h?`<div class="hab-card"><h3>${safe(h.name)} · секојдневна хемиска грижа</h3><div class="area-stats"><div><strong>${h.dayActions}/${E.HAB_ACTIONS}</strong><span>Акции</span></div><div><strong>${E.envScore(h)}%</strong><span>Квалитет</span></div><div><strong>${E.occupancy(s,h.id)}/${h.capacity}</strong><span>Биотовар</span></div></div>
 <div class="cards"><div class="card"><div class="hab-meter">pH <strong>${h.chem.ph}</strong></div>${meter('Кислород',h.chem.oxygen)}${meter('Чистота',h.cleanliness)}${meter('Токсини',h.chem.toxins)}<div class="small subtle">Температура ${h.chem.temp}° (симулирана)</div></div><div class="card">${meter('Макро',h.minerals.macro)}${meter('Микро',h.minerals.micro)}<p>Макро: Ca / Mg / K · Микро: Fe / Zn / Cu</p><p>Снабдувањето се троши дневно.</p></div></div>
 <div class="cards">${[['macro','🧂 Додај макроелементи','Ca · Mg · K'],['micro','🔹 Додај микроелементи','Fe · Zn · Cu'],['oxygen','💨 Оксигенирај','O · H'],['balance','🌡 Балансирај pH / температура','Na · Ca'],['clean','🫧 Исчисти биосвет','намали токсини']].map(([id,title,price])=>`<div class="card"><h3>${title}</h3><p>${price}</p>${btn('Примени','habCare','','data-kind="'+id+'"',h.dayActions<1)}</div>`).join('')}</div></div>`:''}
 <h3 style="margin-top:20px">🏗️ Изгради ново живеалиште — од нула</h3><p class="desc">Пет последователни чекори со посебни материјали, најмногу еден дневно. Не можеш да создадеш живеалиште со еден клик.</p>
 ${b?`<div class="progress-build"><b>Изградба ${b.step}/5</b>${fill(b.step*20)}<p class="small">${E.BUILD_TASKS[b.step]?.name||'Завршено'} · ${E.BUILD_TASKS[b.step]?.label||''}</p>${btn('🔨 Следен градежен чекор','buildStep','class="primary"','',b.lastStepDay===s.lastDay)}</div>`:
 `<div class="cards">${E.BIOMES.map(b=>`<div class="card"><h3>🏝 ${b.name}</h3><p>Капацитет ${b.capacity} биотоварни единици. Секој биосвет има независна биохемија.</p>${btn('Започни изградба','startBuild','','data-biome="'+b.id+'"',s.stage<6)}</div>`).join('')}</div>`}
 </div>`;}
function plantsTab(){const h=E.currentHabitat(s);return `<div class="tab-main"><h2>🌿 Ботаничка лабораторија</h2><p class="desc">Растенијата не се готови декорации. Прво треба да го откриеш секој модел, па да го создадеш во посебно живеалиште од C, N, P и O.</p>
 <div class="cards">${E.PLANTS.map(f=>{const known=s.blueprints.includes(f.id);return `<div class="card ${known?'activated':''}"><h3>${f.icon} ${f.name}</h3><p>${f.kind}</p><p>Придонес за кислород: +${f.oxygen} / ден на зрел раст.</p><span class="pill">${known?'✓ Создаден растителен модел':'🔒 Неоткриен модел'}</span>${known?btn('Засади во избраниот биосвет','plant','','data-plant="'+f.id+'"',!h||h.dayActions<1):btn('Измисли растителен вид','inventPlant','','data-plant="'+f.id+'"',s.stage<5)}</div>`}).join('')}</div>
 ${h?`<h3>Растенија во ${safe(h.name)}</h3><div class="cards">${h.flora.map(f=>{const species=E.PLANTS.find(p=>p.id===f.species);return `<div class="card"><h3>${species?.icon||'🌱'} ${species?.name||'Примитивна флора'}</h3>${meter('Раст',f.growth)}</div>`}).join('')||'<div class="notice">Нема растенија во овој биосвет.</div>'}</div>`:''}</div>`;}
function diaryTab(){
 const list=[...s.logs].reverse().slice(0,400);
 const tr=value=>globalThis.TrialumI18n?.t?.(value)||value;
 const format=(template,values)=>Object.entries(values).reduce((text,[key,value])=>text.replaceAll('{'+key+'}',String(value)),template);
 const diaryText=value=>{
  const names=[...(s.pets||[]).map(p=>p.name),...(s.habitats||[]).map(h=>h.name)].filter(name=>typeof name==='string'&&name.trim()).sort((a,b)=>b.length-a.length);
  const protectedNames=[];
  let source=String(value||'');
  for(const name of names){
   const token='TRIALUMPROTECTEDNAME'+protectedNames.length+'TOKEN';
   source=source.split(name).join(token);
   if(source.includes(token))protectedNames.push([token,name]);
  }
  let result=tr(source);
  for(const [token,name] of protectedNames)result=result.split(token).join(name);
  return result;
 };
 const types=[['all','Сите настани'],['milestone','Еволуција и успеси'],['care','Грижа'],['habitat','Живеалишта'],['research','Истражување'],['debug','Дебагирање']];
 const description=format(tr('Ова е единственото место со целата хронологија. Прикажани се последните {shown} од {total} зачувани настани. Целосната архива е во JSON бекапот.'),{shown:list.length,total:nf(s.logs.length)});
 return '<div class="tab-main"><h2>📖 '+safe(tr('Хронолошки дневник'))+'</h2><p class="desc">'+safe(description)+'</p>'+
 '<div class="diary-controls"><input id="diarySearch" type="search" placeholder="'+safe(tr('Пребарај настани…'))+'" aria-label="'+safe(tr('Пребарај дневник'))+'">'+
 '<select id="diaryFilter" aria-label="'+safe(tr('Филтрирај по вид'))+'">'+types.map(([v,t])=>'<option value="'+v+'">'+safe(tr(t))+'</option>').join('')+'</select></div>'+
 '<div class="log-list" id="diaryList">'+(list.length?list.map(e=>{const original=String(e.text||''),translated=diaryText(original);return '<div class="log-entry" data-kind="'+safe(e.kind||'info')+'" data-search="'+safe((original+' '+translated).toLocaleLowerCase())+'"><time>'+safe(format(tr('Ден {day}'),{day:Number(e.day)||1}))+'</time><p>'+safe(translated)+'</p></div>';}).join(''):'<p>'+safe(tr('Уште нема настани. Започни со синтеза на молекули.'))+'</p>')+'</div>'+
 '<p id="diaryEmpty" class="subtle" hidden>'+safe(tr('Нема резултати за избраниот филтер.'))+'</p></div>';
}
function filterDiary(){
 const needle=(el('diarySearch')?.value||'').toLocaleLowerCase().trim(),kind=el('diaryFilter')?.value||'all';let visible=0;
 document.querySelectorAll('#diaryList .log-entry').forEach(row=>{const ok=(kind==='all'||row.dataset.kind===kind||kind==='milestone'&&['milestone','evolution'].includes(row.dataset.kind))&&row.dataset.search.includes(needle);row.hidden=!ok;if(ok)visible++;});
 if(el('diaryEmpty'))el('diaryEmpty').hidden=visible>0;
}
function friendsTab(){const guest=P?.remote(),connected=P?.connected(),ps=s.friends||[],p=E.currentPet(s);
 if(!Social?.isSocialAllowed?.())return Social?.render()||'<div class="notice">Социјалните функции се заклучени.</div>';
 const oldP2P='<div class="tab-main"><h2>🤝 Стар директен P2P режим</h2>'+
 '<p class="desc">Без регистрација, без наши сервери, реклами или плаќање. Двата телефона мора да имаат отворена апликација. Понекогаш NAT/firewall спречува поврзување без TURN relay.</p>'+
 '<div class="notice"><b>Состојба: '+safe(P?.status()||'Неподдржано')+'</b><br>'+ (guest?'👋 '+safe(guest.name)+' · '+safe(guest.pet.name)+' (ниво '+guest.pet.level+')':'Нема активен гостин.')+'</div>'+
 '<div class="cards"><div class="card"><h3>1 · Испрати покана</h3><p>На твојот телефон притисни „Создај покана“ и испрати го кодот преку порака.</p>'+btn('🪄 Создај покана','p2pOffer','class="primary"')+'</div>'+
 '<div class="card"><h3>2 · Одговори на покана</h3><p>Пријателот го внесува кодот и притиска „Прифати“. Одговорот го праќа назад.</p>'+btn('🧩 Прифати покана','p2pAnswer')+'</div></div>'+
 '<div class="settingrow"><label for="peerMode">Мрежа</label><select id="peerMode"><option value="internet"'+(peerMode==='internet'?' selected':'')+'>Интернет · бесплатен јавен STUN</option><option value="local"'+(peerMode==='local'?' selected':'')+'>Иста Wi-Fi мрежа · без STUN</option></select></div>'+
 '<label class="small" for="peerCodeIn">Примена покана или одговор од пријател</label><textarea class="signal-box" id="peerCodeIn" placeholder="Залепи го добиениот код тука…" spellcheck="false">'+safe(peerIncoming)+'</textarea>'+
 '<div class="btn-line">'+btn('✅ Заврши поврзување','p2pFinish')+btn('✖ Прекини','p2pDisconnect')+'</div>'+
 '<label class="small" for="peerCodeOut">Код што го испраќаш на пријателот</label><textarea class="signal-box" id="peerCodeOut" readonly placeholder="Тука ќе се создаде твојата покана или одговор…">'+safe(peerOutgoing)+'</textarea>'+
 '<div class="btn-line">'+btn('📋 Копирај код','p2pCopy','', '',!peerOutgoing)+btn('📤 Испрати код','p2pShare','', '',!peerOutgoing)+'</div>'+
 '<h3>🐾 Дружба на милениците</h3><p class="desc">Допрете ги милениците во аквариумот; кога сте поврзани, можете да си испратите поздрав. Најмногу едно наградено дружење дневно по пријател и миленик.</p>'+
 '<div class="btn-line">'+btn('💫 Испрати милениче на дружба','p2pVisit','class="primary"','',!connected||!p||!guest)+btn('⭐ Додај во пријатели','p2pAddFriend','','',!connected||!guest)+btn('✏️ Мое P2P име','p2pRename')+'</div>'+
 '<p class="small subtle">Мој профил: '+safe(s.profileName||'Чувар на искра')+' · Не испраќаме лични податоци или целата зачувана игра. Кодот за покана не е лозинка; испраќај го само на лица на кои им веруваш. Дружбата нема проверен идентитет.</p>'+
 '<h3>Мои пријатели ('+ps.length+')</h3>'+(ps.length?ps.map(f=>'<div class="friend-item">💠 '+safe(f.name)+' <span class="small subtle">· последно поврзување '+new Date(f.lastSeen).toLocaleDateString('mk-MK')+'</span></div>').join(''):'<p class="subtle">Сѐ уште немаш зачувани пријатели. Поврзи се и допри „Додај“.</p>')+'</div>';
 return (Social?.render()||'')+'<details class="card"><summary>Напредно: стар рачен P2P режим (непотврден идентитет)</summary><p class="small subtle">Овој режим е само за тестирање; не го користи за приватни информации или заработка на награди.</p>'+oldP2P+'</details>';
}
function detailSnapshot(container){
 if(!container)return[];
 const counts=new Map(),open=[];
 for(const [position,item] of [...container.querySelectorAll('details')].entries()){
  const label=(item.querySelector(':scope > summary')?.textContent||'').replace(/\s+/g,' ').trim();
  const key=item.dataset.detailsKey||'';
  if(!label&&!key)continue;
  const index=counts.get(label)||0;counts.set(label,index+1);
  if(item.open)open.push({key,label,index,position});
 }
 return open;
}
function restoreDetails(container,snapshot){
 if(!container||!snapshot?.length)return;
 const details=[...container.querySelectorAll('details')],counts=new Map(),lookup=new Map();
 for(const item of details){
  const label=(item.querySelector(':scope > summary')?.textContent||'').replace(/\s+/g,' ').trim();
  if(!label)continue;
  const index=counts.get(label)||0;counts.set(label,index+1);lookup.set(label+'\\u0000'+index,item);
 }
 for(const state of snapshot){
  let match=state.key?details.find(item=>item.dataset.detailsKey===state.key):null;
  if(!match&&state.label)match=lookup.get(state.label+'\\u0000'+state.index);
  if(!match)match=details[state.position];
  if(match)match.open=true;
 }
}
function renderTab(){
 if(!s)return;
 const tabContent=el('tabContent');
 const openDetails=renderedTab===tab?detailSnapshot(tabContent):[];
 const openPetDetails=tab==='pets'?pendingPetDetails:[];pendingPetDetails=[];
 // Care UI has only one owner: the Pets screen. Move it out before repainting.
 const panel=el('selectedPanel'),aside=document.querySelector('aside.right-col');
 if(panel&&aside&&panel.parentElement!==aside)aside.appendChild(panel);
 try{
  const commerce=globalThis.TrialumCommerceUI?.render(tab,s);
  if(commerce!==null&&commerce!==undefined)el('tabContent').innerHTML=commerce;
  else{
   const newer=X?.render(tab,s);
   if(newer!==null&&newer!==undefined)el('tabContent').innerHTML=newer;
   else el('tabContent').innerHTML=tab==='lab'?labTab():tab==='pets'?petsTab():tab==='habitats'?habitatsTab():tab==='plants'?plantsTab():tab==='friends'?friendsTab():diaryTab();
  }
 }catch(error){
  console.error('Trialum tab:',tab,error);
  el('tabContent').innerHTML='<div class="tab-main"><h2>⚠️ Проблем со мени</h2><p>Грешката е пријавена во конзолата. Другите менија остануваат достапни.</p><button data-tab="more">‹ Назад кон мени</button></div>';
 }
 if(tab==='settings'&&lastBackupFeedback){const feedback=el('backupFeedback');if(feedback){feedback.textContent=(lastBackupFeedback.ok?'✓ ':'⚠ ')+lastBackupFeedback.message;feedback.style.color=lastBackupFeedback.ok?'#91f7d8':'#ffc2b5';}}
 const mount=el('selectedPetMount');
 if(tab==='pets'&&mount&&panel)mount.appendChild(panel);
 globalThis.TrialumI18n?.translateDOM?.(el('tabContent'));
 restoreDetails(el('tabContent'),openDetails);
 if(tab==='pets')restoreDetails(panel,openPetDetails);
 renderedTab=tab;
 if(tab==='pets')globalThis.TrialumPetChat?.scroll?.();
 if(tab==='playground')PG?.mount(s,{onSelect:id=>{const r=PG.replay(s,id);if(r.ok)toast(r.message);},onNotice:toast,onRender:renderTab});
 if(tab==='shared')globalThis.TrialumSharedScene?.mount?.();
 TopUp?.decorate?.(el('tabContent'),s);
}
function render(){if(!s)return;pendingPetDetails=tab==='pets'?detailSnapshot(el('selectedPanel')):[];Presence?.ensure(s);E.ensureResearch(s);W.setState(s);
 el('dayPill').textContent='📅 Ден '+s.lastDay;if(el('modePill'))el('modePill').textContent='🕰 Долгорочна еволуција';
  const xp=s.pets.reduce((sum,p)=>sum+(Number(p.evolution?.earned)||0),0);if(el('hudXP'))el('hudXP').textContent=nf(xp);if(el('hudTokens'))el('hudTokens').textContent=nf(s.longplay?.credits);if(el('hudMolecules'))el('hudMolecules').textContent=nf(s.compounds);if(el('hudBiomass'))el('hudBiomass').textContent=nf(s.biomass);if(el('hudInsight'))el('hudInsight').textContent=nf(s.insight);if(el('nextDay'))el('nextDay').hidden=true;el('cellsStat').textContent=nf(s.cells);el('molsStat').textContent=nf(s.compounds);el('insightStat').textContent=nf(s.insight);el('biomassStat').textContent=nf(s.biomass);el('phaseFill').style.width=((s.stage+1)/E.PHASES.length*100)+'%';el('phaseCaption').textContent=`Фаза ${s.stage+1}/8 · ${E.PHASES[s.stage]}`;el('sceneStage').textContent=E.PHASES[s.stage].toUpperCase();
 const current=E.currentHabitat(s);el('sceneBottom').textContent=current?`Биосвет ${E.envScore(current)}% квалитет · ${E.occupancy(s,current.id)}/${current.capacity} капацитет`:`Од неживи елементи кон ${E.PHASES[Math.min(7,s.stage+1)].toLowerCase()}`;
 const switcher=el('habitatSwitch');switcher.innerHTML=s.habitats.length?s.habitats.map(h=>`<option value="${h.id}" ${h.id===s.activeHabitat?'selected':''}>${safe(h.name)}</option>`).join(''):'<option value="">Нема живеалишта</option>';switcher.disabled=!s.habitats.length;
 const g=goalText();el('guideText').textContent=g.hint;el('goals').innerHTML=g.goals.map(([name,done,note])=>`<div class="goal ${done?'done':''}"><span class="dot">${done?'✓':'○'}</span><span>${safe(name)}</span><span class="small subtle" style="margin-left:auto">${safe(note)}</span></div>`).join('');
 if(el('soundBtn'))el('soundBtn').textContent=s.settings.sound?'🔊 Звук: вклучен':'🔇 Звук: исклучен';if(el('musicBtn'))el('musicBtn').textContent=s.settings.music?'♫ Музика: вклучена':'♫ Музика: исклучена';if(el('volume'))el('volume').value=Math.round(s.settings.volume*100);
 const p=E.currentPet(s);if(p){const sp=E.SPECIES[p.species],h=s.habitats.find(x=>x.id===p.habitatId);
 const where=Presence?.get(s,p.id),away=where?.kind!==Presence?.HOME;
 const reserveTotal=(globalThis.TrialumWarehouseInventory?.petView?.(s,E.foodRecipes,p.id)||[]).reduce((n,r)=>n+r.petReserve,0);
 const whereText=p.pendingRemoteReturn?.sessionId===where?.sessionId&&where?.kind===Presence?.SHARED?
   '⏳ Привремено прикажано дома · се чека серверска потврда':
  away?(where?.status==='pending'?'⏳ Се потврдува заминувањето':where?.kind===Presence?.LOCAL?'🎠 Во локалната игротека':where?.kind===Presence?.SHARED?'🌳 Во заедничката игротека':'🤝 На посета'):'🏠 Дома';el('careBadge').textContent=`${p.actionsLeft}/${E.petActionLimit(s)} акции`;el('petDetails').innerHTML=`<div class="pet-head"><div class="pet-avatar">${sp.icon}</div><div><h3>${safe(globalThis.TrialumI18n?.displayPetName?.(p)||p.name)}</h3><p>${safe(globalThis.TrialumI18n?.t?.(sp.name)||sp.name)} · ${safe(h?.name||'')} · ${p.ageDays} дена · раст ${Math.round(p.growth)}%</p><p>🗣 <i>${safe(p.language)}…</i> · ${safe(p.mood)}</p><p>📍 ${whereText}</p></div></div>
 <div class="evo-panel"><div class="mini-row"><b>🧬 ${safe(E.evolutionProgress(p).epoch)} · Ниво ${E.evolutionProgress(p).level}</b><span class="pill">🧠 ${E.evolutionProgress(p).trained} учења</span></div>
 <p class="small subtle">${safe(E.evolutionProgress(p).description)} · ${E.evolutionProgress(p).limbs} екстремитети · ${E.evolutionProgress(p).feelers} сензори</p>
 ${fill(100*E.evolutionProgress(p).xp/E.evolutionProgress(p).next)}<p class="small subtle">XP ${E.evolutionProgress(p).xp}/${E.evolutionProgress(p).next} · наредно ниво најрано на возраст ${E.evolutionProgress(p).ageGate} дена · самостојно: ${safe(E.evolutionProgress(p).intent)}</p></div>
 ${(()=>{const friend=globalThis.TrialumCognitiveMemory?.suggestion(p);return friend?'<p class="small subtle">💬 '+safe(en()?'I would like to play with '+friend.name+' again.':'Би сакал повторно да си играм со '+friend.name+'.')+'</p>':'';})()}${meter('Ситост',p.satiety)}${meter('Радост',p.joy)}${meter('Енергија',p.energy)}${meter(globalThis.TrialumI18n?.t?.('Хидратација / жед')||'Хидратација / жед',p.hydration??100)}${meter('Чистота',p.clean)}${meter('Блискост',p.bond)}<div class="btn-grid">${[['feed','🍽 Нахрани'],['play','🎾 Играј'],['wash','🫧 Измиј'],['rest','🌙 Одмори'],['talk','🗣 Разговарај']].map(([kind,title])=>btn(title,'petCare','','data-kind="'+kind+'"',(p.actionsLeft===0||away||(kind==='feed'&&reserveTotal<1)))).join('')}${btn('💧 '+(globalThis.TrialumI18n?.t?.('Пиј вода')||'Пиј вода'),'petDrink','',(p.actionsLeft===0||away||Number(p.hydration??100)>=100))}</div><button class="smallbtn" data-do="renamePet">✏️ Именувај</button>${globalThis.TrialumFoodHomeUI?.render?.(s,p,away,E)||''}`;
 }else{el('careBadge').textContent='0/4 акции';el('petDetails').innerHTML='<p class="subtle">Нема избрано суштество во овој биосвет. Создај прво милениче во лабораторијата.</p>'}
 const msgs=E.alerts(s);if(el('alertsCount'))el('alertsCount').textContent=msgs.length;if(el('alerts'))el('alerts').innerHTML=msgs.length?msgs.slice(0,7).map(a=>`<div class="alert ${a.level==='high'?'high':''}">⚠ ${safe(a.text)}</div>`).join(''):'<div class="allgood">✓ Во моментов нема критични потреби.</div>';
 renderTab();globalThis.TrialumI18n?.translateDOM?.(document.querySelector('.shell'));}
function selectHabitat(id){const h=s.habitats.find(x=>x.id===id);if(!h)return;s.activeHabitat=h.id;if(!s.pets.some(p=>p.id===s.selectedPet&&p.habitatId===h.id))s.selectedPet=s.pets.find(p=>p.habitatId===h.id)?.id||null;A.sfx('select');render();scheduleSave();}
function exportBackup(){
 const portable=S.portableSnapshot(s);
 if(!portable){toast('Не можам да подготвам пренослив бекап.');return;}
 const contents=JSON.stringify({backupFormat:'trialum',exportedAt:new Date().toISOString(),...portable},null,2);
 const base='TRIALUM_1.4-v44_day_'+s.lastDay;
 if(globalThis.TrialumAndroid?.saveBackup){
  globalThis.TrialumAndroid.saveBackup(contents,base+'.json');
  toast('Се зачувува нов проверен бекап. Резултатот ќе се прикаже по проверката.');
  return;
 }
 const blob=new Blob([contents],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;
 a.download=base+'_'+new Date().toISOString().replace(/[:.]/g,'-')+'_'+Math.random().toString(36).slice(2,10)+'.json';
 a.click();
 setTimeout(()=>URL.revokeObjectURL(url),3000);
 toast('Преземањето е побарано. Провери ја датотеката пред да го избришеш светот.');
}
 function vaultModal(title,body,buttons){
  document.getElementById('trialumVaultModal')?.remove();
  const box=document.createElement('div');box.id='trialumVaultModal';
  box.style.cssText='position:fixed;inset:0;z-index:10000;background:#061321dd;display:grid;place-items:center;padding:18px;';
  box.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="trialumVaultTitle" style="max-width:520px;width:100%;max-height:90vh;overflow:auto;background:#102a40;color:#eaf8ff;border:1px solid #5b8798;border-radius:18px;padding:22px;box-shadow:0 16px 60px #0009"><h2 id="trialumVaultTitle">'+safe(title)+'</h2><div>'+body+'</div><div class="btn-line" style="margin-top:18px">'+buttons+'</div></section>';
  document.body.appendChild(box);return box;
 }
 function downloadArchive(contents,name){
  if(globalThis.TrialumAndroid?.saveEncryptedBackupToProvider){globalThis.TrialumAndroid.saveEncryptedBackupToProvider(contents,name);return 'pending';}
  if(globalThis.TrialumAndroid?.saveEncryptedBackup){globalThis.TrialumAndroid.saveEncryptedBackup(contents,name);return true;}
  try{const blob=new Blob([contents],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);return true;}catch(_){return false;}
 }
 async function createEncryptedArchive(){
  try{
   if(restoreRecoveryBlocked)throw Error('restore_recovery_incomplete');
   if(!s)throw Error(en()?'Start a world before creating an archive.':'Прво започни го светот.');
   globalThis.TrialumPlaygroundAI?.syncBackgroundMemory?.(s);
   const saved=await S.save(s);
   if(!saved.ok)throw Error('private_memory_save_failed');
   const payload={archiveType:'trialum-private-migration',version:1,createdAt:new Date().toISOString(),
    world:globalThis.TrialumMemoryIntegrity.prepare(s).world,friendConversations:await globalThis.TrialumLocalConversations?.exportAll?.()||[]};
   const recovery=globalThis.TrialumEncryptedArchive.randomRecoveryCode();
   const contents=await globalThis.TrialumEncryptedArchive.encrypt(payload,recovery);
   const body='<p>'+safe(en()?'This archive contains your complete world, private AI memories and this device’s locally saved friend-message history. Encryption happens on this device. Trialum’s server does not receive the archive.':'Оваа архива ги содржи целиот свет, приватната AI-меморија и локално зачуваната историја со пријателите. Шифрирањето се врши на овој уред. Серверот на Trialum не ја прима архивата.')+'</p><p><b>'+safe(en()?'Save this recovery code separately from the archive. It is shown only now. If it is lost, nobody can decrypt the archive.':'Зачувај го recovery-кодот одделно од архивата. Се прикажува само сега. Ако се изгуби, никој нема да може да ја дешифрира архивата.')+'</b></p><pre style="white-space:normal;overflow-wrap:anywhere;background:#071725;padding:14px;border-radius:10px;font-size:1.05rem;user-select:all">'+recovery+'</pre><label style="display:flex;gap:10px;align-items:flex-start"><input id="vaultKeySaved" type="checkbox" style="margin-top:5px">'+safe(en()?'I have saved the recovery code outside this phone.':'Го зачував recovery-кодот надвор од овој телефон.')+'</label>';
   const box=vaultModal(en()?'Encrypted migration archive':'Шифрирана архива за пренос',body,'<button id="vaultCancel">'+safe(en()?'Cancel':'Откажи')+'</button><button id="vaultSave" disabled class="primary">'+safe(en()?'Save encrypted archive':'Зачувај шифрирана архива')+'</button>');
   const check=box.querySelector('#vaultKeySaved'),save=box.querySelector('#vaultSave');
   check.addEventListener('change',()=>save.disabled=!check.checked);box.querySelector('#vaultCancel').addEventListener('click',()=>box.remove());
   save.addEventListener('click',()=>{if(!check.checked)return;const filename='TRIALUM_secure_migration_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';const result=downloadArchive(contents,filename);box.remove();if(result==='pending'){backupFeedback(en()?'Choose a destination in the system picker. The archive is not confirmed saved until Android reports success.':'Избери локација во системскиот прозорец. Архивата не е потврдена како зачувана додека Android не пријави успех.',true);return;}const ok=Boolean(result);backupFeedback(ok?(en()?'Encrypted archive saved. Keep the recovery code separate and store a copy off-device.':'Шифрираната архива е зачувана. Чувај го recovery-кодот одделно и направи копија надвор од телефонот.'):(en()?'Could not save the encrypted archive.':'Не успеав да ја зачувам шифрираната архива.'),ok);});
  }catch(error){backupFeedback((en()?'Encrypted archive failed: ':'Не успеа шифрираната архива: ')+restoreError(error));}
 }
 async function openEncryptedArchive(text){
  const body='<p>'+safe(en()?'Enter the recovery code saved when this archive was created. Decryption happens locally. The archive will replace this device’s world and saved friend conversations after confirmation.':'Внеси го recovery-кодот зачуван при создавањето на архивата. Дешифрирањето се врши локално. По потврда, архивата ќе ги замени светот и историјата со пријателите на овој уред.')+'</p><label for="vaultRecoveryInput">'+safe(en()?'Recovery code':'Recovery-код')+'</label><input id="vaultRecoveryInput" type="password" autocomplete="off" autocapitalize="characters" spellcheck="false" style="width:100%;padding:12px;margin-top:8px"><p class="small">'+safe(en()?'The code is used only in memory and is not saved or sent.':'Кодот се користи само во меморија и не се зачувува или испраќа.')+'</p>';
  const box=vaultModal(en()?'Unlock archive':'Отклучи архива',body,'<button id="vaultCancel">'+safe(en()?'Cancel':'Откажи')+'</button><button id="vaultUnlock" class="primary">'+safe(en()?'Decrypt and restore':'Дешифрирај и врати')+'</button>');
  const input=box.querySelector('#vaultRecoveryInput');box.querySelector('#vaultCancel').addEventListener('click',()=>box.remove());input.focus();
  box.querySelector('#vaultUnlock').addEventListener('click',async()=>{
   const key=input.value;input.value='';
   try{
    const payload=await globalThis.TrialumEncryptedArchive.decrypt(text,key);
    if(payload?.archiveType!=='trialum-private-migration'||payload.version!==1||!E.validate(payload.world))throw Error('invalid_archive');
    const prepared=globalThis.TrialumMemoryIntegrity.prepare(payload.world);
    const archive=globalThis.TrialumLocalConversations.validateArchive(payload.friendConversations||[]);
    const restored=await restoreEncryptedArchive(prepared.world,archive);
    if(restored)box.remove();
   }
   catch(error){backupFeedback((en()?'Archive could not be opened: ':'Архивата не може да се отвори: ')+restoreError(error));input.value='';if(document.body.contains(box))input.focus();}
  });
 }
 async function processBackupFile(text){
  if(globalThis.TrialumEncryptedArchive?.isArchive(text)){await openEncryptedArchive(text);return;}
  const backup=S.parseImport(String(text).replace(/^\uFEFF/,''));await importBackupState(backup);
 }
 async function restoreEncryptedArchive(world,archive){
  if(restoring)return false;
  const prepared=globalThis.TrialumMemoryIntegrity.prepare(world);
  const approve=confirm(en()?'Restore the encrypted archive? It will replace the world, AI memories and local friend conversation history on this device. Save an encrypted backup of the current device first if needed.':'Да ја вратам шифрираната архива? Таа ќе ги замени светот, AI-меморијата и локалната историја со пријателите на овој уред. Ако ти требаат тековните податоци, прво зачувај шифрирана архива.');
  if(!approve)return false;
  try{
  await globalThis.TrialumPrivateRestore.run({
   world:prepared.world,prepare:()=>prepared,
   snapshotWorld:async()=>s?JSON.parse(JSON.stringify(s)):null,
   snapshotConversations:()=>globalThis.TrialumLocalConversations.exportAll(),
   applyWorld:w=>importBackupState(w,{confirmed:true,preservePrivate:false}),
   applyConversations:()=>globalThis.TrialumLocalConversations.replaceAll(archive),
   rollbackWorld:async oldWorld=>{
    const saved=oldWorld?await S.save(oldWorld):await S.clear();
    if(!saved?.ok)return false;
    s=oldWorld;Shared?.bindWorld?.(s);W.setState(s);
    if(el('welcome'))el('welcome').hidden=!!s;
    render();sendNative();
    return true;
   },
   rollbackConversations:old=>globalThis.TrialumLocalConversations.replaceAll(old),
   beginJournal:(oldWorld,oldConversations)=>S.beginPrivateRestore(oldWorld,oldConversations),
   clearJournal:()=>S.clearPrivateRestore()
  });
  }catch(error){
   if(error?.message==='restore_rollback_failed'||error?.message==='restore_recovery_incomplete'){
    restoreRecoveryBlocked=true;
    globalThis.TrialumPlaygroundAI?.stop?.();
   }
   throw error;
  }
  backupFeedback(en()?'Encrypted archive restored, including local friend history and AI memories.':'Шифрираната архива е вратена, вклучувајќи ја локалната историја со пријателите и AI-меморијата.',true);
  return true;
 }
 function activeSignals(){if(!s?.settings.alerts)return;const msgs=E.alerts(s),active=new Set(msgs.map(x=>x.type+'|'+(x.petId||x.habitatId||x.plantId)));
 for(const a of msgs){const id=a.type+'|'+(a.petId||a.habitatId||a.plantId);if(alertsSeen.has(id))continue;alertsSeen.add(id);if('Notification' in window&&Notification.permission==='granted'&&document.visibilityState==='visible'){try{new Notification('ТРИАЛУМ · Потребна грижа',{body:a.text,tag:id,icon:'assets/icon.svg'})}catch(_){}}}
 alertsSeen=new Set([...alertsSeen].filter(x=>active.has(x)));}
function doAction(button){if(restoring||restoreRecoveryBlocked)return;const action=button.dataset.do,kind=button.dataset.kind;if(button.disabled)return;
 if(action==='actionRefillOpen'){TopUp?.open?.(s,button.dataset.scope,button.dataset.id||null,{notice,toast,scheduleSave,render});return;}
 if(action==='dayPassOpen'){DayPassUI?.open?.(s,{notice,toast,scheduleSave,render});return;}
 if(action==='hudDetails'){ResourceHUD?.open?.(s,button.dataset.hud,{toast,chooseTab});return;}
 if(action==='guideOpen'){GuideUI?.open?.(s,tab,{toast,chooseTab});return;}
 const depleted=s&&TopUp?.depletedFor?.(s,button);
 if(depleted){TopUp.open(s,depleted.scope,depleted.id,{notice,toast,scheduleSave,render});return;}
 if(action?.startsWith('agro'))button.disabled=true;
 if(['debugToggle','debugDays','debugResources','debugPet','betaNotify','betaPgsRefresh','betaSocialRefresh'].includes(action)&&globalThis.TrialumAndroid?.betaTesterToolsEnabled?.()!==true){toast('Овие алатки се достапни само во интерното бета издание.');return;}
 if(action==='socialAgeCheck'){Social?.requestAgeCheck?.();return;}
 if(['socialRegister','socialRestoreStart','socialRecoveryIssue','socialInvite','socialShare','socialCopy','socialRevoke','socialPreview','socialAccept','socialDecline','socialRefresh','socialRemove','socialBlock','socialDelete','socialNearbyHost','socialNearbyScan','socialNearbyStop','p2pOffer','p2pAnswer','p2pFinish','p2pVisit','p2pAddFriend','p2pRename','p2pCopy','p2pShare','shRefresh','shCreate','shInvite','shDecision','shRemove','shDelete','shUpgrade','shEnter','shPlay','shVisit','shVisitDecision','msgRefresh','msgSend','msgCustomSend','msgRead','msgDelete','msgClearConversation','msgReport','msgEventRead','msgEventDelete','msgMute','msgPushOn','msgPushOff','msgPushTest'].includes(action)&&!Social?.isSocialAllowed?.()){chooseTab('friends');toast('🔒 Оваа социјална функција бара претходна согласност и дозвола за оваа верзија.');return;}
 if(['shRefresh','shCreate','shInvite','shDecision','shRemove','shDelete','shUpgrade','shEnter','shPlay','shVisit','shVisitDecision','msgRefresh','msgSend','msgCustomSend','msgRead','msgDelete','msgClearConversation','msgReport','msgEventRead','msgEventDelete','msgMute','msgPushOn','msgPushOff','msgPushTest'].includes(action)&&!Social?.isSocialProfileActive?.()){chooseTab('friends');toast('🔒 Пораките и заедничката игротека бараат активен социјален профил.');return;}
 if(action==='socialConsentAccept'){if(!el('socialConsentCheck')?.checked){toast('Прво означи дека ги разбираш условите.');return;}Social?.setSocialConsent?.(true).then(ok=>{if(ok){renderTab();if(Social?.isSocialAllowed?.())toast('Социјалната согласност е вклучена на овој уред.');}});return;}
 if(action==='socialConsentLater'){chooseTab('lab');toast('Социјалните услуги остануваат исклучени. Офлајн играта е достапна.');return;}
 if(action==='socialConsentDisable'){if(confirm('Да ги исклучам социјалните услуги на овој уред? Нема повеќе да се поврзува преку овој уред. Серверскиот профил нема да се избрише; избриши го посебно во Пријатели ако го сакаш тоа.'))Social?.setSocialConsent?.(false).then(ok=>{if(ok){chooseTab('friends');toast('Социјалните услуги се исклучени на овој уред.');}else toast('Не успеав да ја зачувам промената на уредот.');});return;}
 if(action==='legalViewTerms'){globalThis.TrialumLegal?.openTerms?.();return;}
 if(action==='legalViewPrivacy'){globalThis.TrialumLegal?.openPrivacyPolicy?.();return;}
 if(action==='legalDeleteAccount'){globalThis.TrialumAndroid?.openDeleteAccount?.();return;}
 if(action==='showLicenses'){const dlg=el('licensesDialog'),pre=dlg?.querySelector('[data-license-content]');if(dlg&&pre){let notices='';try{notices=globalThis.TrialumLicenses?.getNotices?.()||'';}catch(_){}pre.textContent=notices||'Third-party license notices are included with the app. Optional model license and source information is available in the Trialum repository documentation.';dlg.showModal();}return;}
 if(action==='betaNotify'){const result=globalThis.TrialumAndroid?.pushTestLocalNotification?.()||'unavailable';toast(result==='scheduled'?'Пробното известување е закажано.':('Известувањето: '+result));return;}
 if(action==='betaPgsRefresh'){globalThis.TrialumAndroid?.pgsRefresh?.();toast('Барањето за освежување на Play Games е испратено.');return;}
 if(action==='betaSocialRefresh'){Social?.refresh?.();return;}
 if(action==='onboardingIntro'){O?.open('intro');return;}
 if(action==='onboardingTutorial'){O?.open('tutorial');return;}
 if(action==='pgsOpen'){chooseTab('playgames');return;}if(G?.action(action,button))return;if(!s)return;
 if(action==='pgAiToggle'){globalThis.TrialumPlaygroundAI?.toggle?.(s,button.dataset.scope,toast,scheduleSave,render);return;}
 if(action==='pgAiBackgroundToggle'){globalThis.TrialumPlaygroundAI?.toggleBackground?.(s,toast,scheduleSave,render);return;}
 if(action==='pgAiForget'){globalThis.TrialumPlaygroundAI?.forget?.(s,toast,scheduleSave,render);return;}
 let result=null,sound='tap';
 if(globalThis.TrialumCommerceUI?.can?.(action)){globalThis.TrialumCommerceUI.handle(action,button,s,{notice,toast,scheduleSave,render,chooseTab});return;}
 if(X?.can(action)){
  if(['debugToggle','debugDays','debugResources','debugPet'].includes(action)){
   // Locally modified test worlds can never rank on Google Play Games.
   s.settings.debugEverUsed=true;
  }
  X.handle(action,button,s,{notice,toast,scheduleSave,render});return;
 }
 switch(action){case 'setLanguage':{
   const next=globalThis.TrialumI18n?.languages?.includes(button.dataset.language)?button.dataset.language:'auto';s.settings.language=next;
   globalThis.TrialumI18n?.change(next).then(()=>{render();globalThis.TrialumI18n?.translateDOM?.(document.body);scheduleSave();toast(next==='en'?'Language changed to English.':'Јазикот е поставен на македонски.');});return;
  }
  case 'toggleSound':s.settings.sound=!s.settings.sound;if(!s.settings.sound)s.settings.music=false;A.sync(s.settings);if(s.settings.sound)A.sfx('select');scheduleSave();render();return;
 case 'toggleMusic':s.settings.music=!s.settings.music;if(s.settings.music)s.settings.sound=true;A.sync(s.settings);scheduleSave();render();return;

 case 'shRefresh':Shared?.refresh();return;
 case 'shSelect':Shared?.select(button.dataset.id);return;
 case 'shCreate':Shared?.create(el('sharedTitle')?.value||'',s).then(v=>{if(v)toast('🌳 Заедничкиот простор е создаден.');});return;
 case 'shInvite':{
  const id=el('sharedInviteFriend')?.value;
  if(id)Shared?.invite(id).then(v=>{if(v)toast('📩 Поканата е испратена.');});
  return;
 }
 case 'shDecision':Shared?.decision(button.dataset.id,button.dataset.accept==='yes').then(v=>{if(v)toast('Поканата е обработена.');});return;
 case 'shRemove':{
  if(confirm('Да го отстраниме членот или да ја напуштиме игротеката?'))Shared?.remove(button.dataset.id);
  return;
 }
 case 'shDelete':{
  if(confirm('Трајно да го избришеме овој заеднички простор и групните податоци?'))Shared?.drop();
  return;
 }
 case 'shShopToggle':Shared?.toggleStore();return;
 case 'shToySelect':Shared?.selectToy(button.dataset.toy);return;
 case 'shShopBuy':Shared?.purchaseToy(button.dataset.toy).then(v=>{
  if(v)toast('💠 Справата е купена со заеднички Луми и зачувана во игротеката.');
 });return;
 case 'shToyPlace':Shared?.placement(button.dataset.toy,true).then(v=>{
  if(v)toast('✅ Справата е поставена без повторно плаќање.');
 });return;
 case 'shToyRemove':{
  if(confirm(globalThis.TrialumI18n?.language?.()==='mk'?
    'Да ја вратиме справата во складиште? Останува купена и не се враќаат кредити.':
    'Put this toy into storage? You keep ownership; no Lumi are refunded.')){
   Shared?.placement(button.dataset.toy,false).then(v=>{
    if(v)toast('↩ Справата е зачувана во складиштето.');
   });
  }return;
 }
 case 'shUpgrade':Shared?.upgrade(button.dataset.kind,button.dataset.toy).then(v=>{
  if(v)toast('🌳 Надградбата е потврдена од серверот.');
 });return;
 case 'shEnter':Shared?.enterRoom(s).then(v=>{if(v){render();scheduleSave();toast('🐾 Миленичето е во заедничката игротека.');}});return;
 case 'shReturn':Shared?.leaveRoom(s).then(v=>{if(v?.ok)notice(v,'select');else if(v?.queued){render();scheduleSave();toast(v.message);}});return;
 case 'shPlay':Shared?.play(button.dataset.toy,s).then(v=>{if(v)toast(v.duplicate?'Активноста веќе е регистрирана.' :'🐾 +1 Луми');});return;
 case 'shVisit':{
  const target=el('sharedFriendToVisit')?.value,dest=el('sharedDestination')?.value;
  if(target&&dest)Shared?.sendVisit(target,dest,s).then(v=>{if(v)toast('Посетата е испратена на одобрување.');});
  return;
 }
 case 'shVisitDecision':Shared?.changeVisit(button.dataset.id,button.dataset.kind).then(v=>{if(v)toast('Посетата е обработена.');});return;
 case 'pgSend':notice(PG?.send(s),'select');return;
 case 'pgReturn':notice(PG?.returnPet(s),'select');return;
 case 'pgUnlock':notice(PG?.unlock(s,button.dataset.toy),'build');return;
 case 'pgExpand':notice(PG?.expand(s),'build');return;
 case 'pgPlay':notice(PG?.start(s,button.dataset.toy),'play');return;
 case 'pgAnswer':notice(PG?.answer(s,button.dataset.answer),'play');return;
 case 'pgTalk':notice(PG?.talk(s,button.dataset.topic),'select');return;
 case 'pgReplay':{const r=PG?.replay(s,button.dataset.toy);if(r)toast(r.message);return;}
 case 'msgRefresh':Messages?.refresh();return;
 case 'msgSend':{
  const receiverId=el('msgFriend')?.value||Messages?.getState().selected;
  Messages?.send(receiverId,button.dataset.preset).then(v=>{if(v)toast('Пораката е испратена.');});return;
 }
 case 'msgCustomSend':{
  const receiverId=el('msgFriend')?.value||Messages?.getState().selected;
  const text=el('msgCustom')?.value||'';
  Messages?.send(receiverId,null,text).then(v=>{if(v)toast('Пораката е испратена.');});return;
 }
 case 'msgRead':Messages?.mark(button.dataset.id).then(v=>{if(v)toast('Прочитано.');});return;
 case 'msgDelete':Messages?.remove(button.dataset.id).then(v=>{if(v)toast('Пораката е избришана за тебе.');});return;
 case 'msgClearConversation':if(confirm('Да ја избришам локалната историја со овој пријател од овој уред? Неговиот уред не се менува.'))Messages?.clearConversation().then(v=>{if(v)toast('Локалната историја е избришана.');});return;
 case 'msgReport':{
  if(confirm('Пријави ја пораката како спам?'))Messages?.report(button.dataset.id,'spam').then(v=>{if(v)toast('Пријавата е примена.');});
  return;
 }
 case 'msgEventRead':Messages?.mark(button.dataset.id,'event');return;
 case 'msgEventDelete':Messages?.remove(button.dataset.id,'event');return;
 case 'msgMute':{
  const id=button.dataset.id,mutes=Messages?.getState().mutes||[];
  Messages?.mute(id,!mutes.includes(id));return;
 }
 case 'msgPushOn':Messages?.pushToggle(true);return;
 case 'msgPushOff':Messages?.pushToggle(false);return;
 case 'msgPushTest':{
  const code=globalThis.TrialumAndroid?.pushTestLocalNotification?.();
  const msg={posted:'Android го прифати тестното известување. Провери го панелот со нотификации.',
   blocked:'Android го блокира каналот за пораки. Провери Settings → Apps → Trialum → Notifications → ТРИАЛУМ пријатели.',
   off:'Прво вклучи ги известувањата за пораки.',
   unavailable:'Firebase не е конфигуриран во оваа апликација.',
   error:'Android не успеа да го прикаже тестното известување.'};
  toast(msg[code]||'Тестот е достапен само во Android апликацијата.');return;
 }
 case 'socialRegister':{
  const nickname=el('socialNick')?.value.trim()||s.profileName||'Чувар на искра';
  Social?.register(nickname).then(v=>{if(v)toast('🔐 Профилот е создаден. Зачувај го ID-то и recovery-клучот од заштитениот прозорец!');});
  return;
 }
 case 'socialRestoreStart':{
  const id=String(el('socialRestoreId')?.value||'').trim();
  const secret=String(el('socialRestoreSecret')?.value||'').trim();
  if(el('socialRestoreSecret'))el('socialRestoreSecret').value='';
  Social?.startRecovery?.(id,secret);
  return;
 }
 case 'socialRecoveryIssue':{
  Social?.issueRecoveryKit?.().then(ok=>{
   if(ok)toast('🔐 Зачувај го новиот recovery-клуч од заштитениот прозорец.');
  });
  return;
 }
 case 'socialInvite':{
  Social?.invite().then(code=>{if(code){toast('Поканата е подготвена.');Social.share();}});
  return;
 }
 case 'socialShare':Social?.share();return;
 case 'socialCopyId':{
  const id=String(Social?.getState?.()?.identity?.id||'');
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return toast('ID-то не е достапно. Освежи го профилот.');
  const native=globalThis.TrialumAndroid;
  if(native?.copyText){native.copyText(id);toast('ID-то е копирано. Зачувај го на безбедно место.');return;}
  const copy=navigator.clipboard?.writeText(id);
  if(copy)copy.then(()=>toast('ID-то е копирано. Зачувај го на безбедно место.')).catch(()=>toast('Копирај го ID-то од прикажаното поле.'));
  else toast('Копирај го ID-то од прикажаното поле.');
  return;
 }
 case 'socialNearbyHost':{
  if(!globalThis.TrialumAndroid?.nearbyHost)return toast('Nearby поврзувањето работи само во Android апликацијата.');
  Social?.invite().then(code=>{if(code){globalThis.TrialumAndroid.nearbyHost(code);toast('Потврди го истиот код на двата уреди.');}});
  return;
 }
 case 'socialNearbyScan':{
  if(!globalThis.TrialumAndroid?.nearbyScan)return toast('Nearby поврзувањето работи само во Android апликацијата.');
  globalThis.TrialumAndroid.nearbyScan();return;
 }
 case 'socialNearbyStop':globalThis.TrialumAndroid?.nearbyStop?.();return;
 case 'socialRevoke':Social?.revokeInvite().then(v=>{if(v)toast('Поканата е поништена.');});return;
 case 'socialCopy':{
  const link=Social?.inviteLink();
  if(!link)return;
  if(globalThis.TrialumAndroid?.copyText){globalThis.TrialumAndroid.copyText(link);toast('Линкот е копиран.');return;}
  navigator.clipboard?.writeText(link).then(()=>toast('Линкот е копиран.')).catch(()=>toast('Копирањето не успеа.'));
  return;
 }
 case 'socialPreview':{
  const code=el('socialCode')?.value||'';
  Social?.setPending(code);
  Social?.preview().then(v=>{if(v)toast('Провери го името пред прифаќање.');});
  return;
 }
 case 'socialAccept':Social?.accept().then(v=>{if(v)toast('Пријателството е потврдено!');});return;
 case 'socialDecline':Social?.clearPreview();return;
 case 'socialRefresh':Social?.refresh();return;
 case 'socialRemove':{
  if(confirm('Да го отстраниме овој пријател?'))Social?.remove(button.dataset.id).then(v=>{if(v)toast('Пријателот е отстранет.');});
  return;
 }
 case 'socialBlock':{
  if(confirm('Да го блокираме овој пријател? Нема да може да ти испрати покана.'))Social?.remove(button.dataset.id,true).then(v=>{if(v)toast('Пријателот е блокиран.');});
  return;
 }
 case 'socialDelete':{
  if(confirm('Трајно ќе се избришат серверскиот Friends профил, пријателствата, поканите, пораките, push-регистрацијата и поврзаните заеднички простори/посети. Локалниот свет и зачувувањата остануваат на уредот. Ова не може да се врати. Продолжи?'))Social?.deleteAccount().then(v=>{if(v)toast('Серверскиот Friends профил и поврзаните податоци се избришани.');});
  return;
 }
 case 'p2pOffer':{if(!P)return toast('WebRTC модулот не е достапен.');P.offer(peerMode==='local').then(code=>{peerOutgoing=code;renderTab();toast('Поканата е подготвена за копирање.');}).catch(e=>toast(e.message));return;}
 case 'p2pAnswer':{if(!P)return;peerIncoming=el('peerCodeIn')?.value||'';P.answer(peerIncoming,peerMode==='local').then(code=>{peerOutgoing=code;renderTab();toast('Испрати го одговорот на пријателот.');}).catch(e=>toast(e.message));return;}
 case 'p2pFinish':{peerIncoming=el('peerCodeIn')?.value||'';P?.finish(peerIncoming).then(()=>toast('Потврден код; се чека директно поврзување.')).catch(e=>toast(e.message));return;}
 case 'p2pCopy':{const t=el('peerCodeOut');if(!t||!peerOutgoing)return;if(globalThis.TrialumAndroid?.copyText){globalThis.TrialumAndroid.copyText(peerOutgoing);toast('Кодот е копиран.');return;}t.select();const promise=navigator.clipboard?.writeText(peerOutgoing);if(promise)promise.then(()=>toast('Кодот е копиран.')).catch(()=>toast('Означи и копирај го кодот рачно.'));else toast('Копирај го означениот код.');return;}
 case 'p2pDisconnect':P?.clear();peerIncoming='';peerOutgoing='';renderTab();return;
 case 'p2pShare':{if(!peerOutgoing)return toast('Прво создај покана или одговор.');if(globalThis.TrialumAndroid?.shareText){globalThis.TrialumAndroid.shareText(peerOutgoing);return;}if(navigator.share){navigator.share({title:'ТРИАЛУМ P2P',text:peerOutgoing}).catch(()=>{});return;}toast('Користи Копирај код.');return;}
 case 'p2pRename':{const value=prompt('Твоето P2P име (до 32 знаци):',s.profileName||'Чувар на искра');if(value===null)return;s.profileName=String(value).trim().slice(0,32)||'Чувар на искра';render();scheduleSave();return;}
 case 'p2pAddFriend':{const guest=P?.remote();if(!guest)return toast('Прво поврзи се со пријател.');if(E.addFriend(s,guest.id,guest.name)){render();scheduleSave();toast('Пријателот е зачуван на овој уред.');}return;}
 case 'p2pVisit':{const guest=P?.remote(),pet=E.currentPet(s);if(!P?.connected()||!pet||!guest)return toast('Избери миленик и поврзи се.');if(P.visit(pet.id)){result=E.socialize(s,pet.id,guest.id);sound='play';}else toast('Нема активна P2P врска.');break;}
 case 'nextDay':result=E.demoNext(s);sound='day';break;
 case 'lab':result=E.basicResearch(s,kind);sound='grow';break;
 case 'evolve':result=E.evolve(s);sound='grow';break;
 case 'startBuild':result=E.startBuilding(s,button.dataset.biome);sound='build';break;
 case 'buildStep':result=E.buildStep(s);sound='build';break;
 case 'createPet':result=E.createPet(s,Number(button.dataset.species));sound='grow';break;
 case 'petCare':result=E.petCare(s,s.selectedPet,kind);sound=kind==='wash'?'wash':kind==='play'?'play':kind==='feed'?'feed':'select';break;
 case 'petFoodSupply':case 'petFoodReturn':case 'petFeedPrepared':{
  const pet=E.currentPet(s),id=button.dataset.id,recipe=button.dataset.recipe;
  const location=Presence?.get(s,pet?.id);
  if(!pet||pet.id!==id||location?.kind!==Presence?.HOME){result={ok:false,message:'Избери миленик што е дома.'};break;}
  if(!E.foodRecipes.some(f=>f.id===recipe)){result={ok:false,message:'Рецептот не е достапен.'};break;}
  if(action==='petFeedPrepared'){result=E.feedPrepared(s,pet.id,recipe);sound='feed';}
  else{
   const I=globalThis.TrialumWarehouseInventory,zone=action==='petFoodSupply'?button.dataset.zone:'rack';
   result=I?.transferPet?.(s,E.foodRecipes,{op:action==='petFoodSupply'?'supply':'return',recipe,petId:pet.id,zone,amount:1},
    (receiver,f)=>E.feedCompatible(E.SPECIES[receiver.species],f,receiver))||{ok:false,message:'Инвентарот не е достапен.'};
   sound='select';
  }
  break;
 }
 case 'selectPet':result=E.selectPet(s,button.dataset.id);sound='select';if(result.ok){const p=E.currentPet(s);A.speak(p)}break;
 case 'selectHabitat':selectHabitat(button.dataset.id);return;
 case 'habCare':result=E.habitatCare(s,kind);sound='wash';break;
 case 'inventPlant':result=E.inventPlant(s,button.dataset.plant);sound='grow';break;
 case 'plant':result=E.plant(s,button.dataset.plant);sound='grow';break;
 case 'agroSeed':result=E.produceSeedling(s,button.dataset.plant);sound='grow';break;
 case 'agroPlant':result=E.plantInGarden(s,button.dataset.plant,button.dataset.bed);sound='grow';break;
 case 'agroWater':result=E.waterPlant(s,button.dataset.id);sound='wash';break;
 case 'agroTransplant':result=E.transplantPlant(s,button.dataset.id,button.dataset.hab);sound='build';break;
 case 'agroCraft':result=E.craftAdditive(s,button.dataset.additive);sound='grow';break;
 case 'agroTreat':result=E.applyAdditive(s,button.dataset.id,button.dataset.additive);sound='wash';break;
 case 'agroRemove':result=E.removeDeadPlant(s,button.dataset.id);sound='select';break;
 case 'transfer':result=E.transfer(s,s.selectedPet,button.dataset.id);sound='select';break;
 case 'renamePet':{const p=E.currentPet(s);if(!p)return toast('Прво одбери миленик.');const name=prompt('Ново име на миленикот (до 32 знаци):',p.name);if(name===null)return;result=E.rename(s,'pet',p.id,name);break;}
 case 'inspect':{const current=E.currentHabitat(s);toast(current?`${current.name}: квалитет ${E.envScore(current)}%, простор ${E.occupancy(s,current.id)}/${current.capacity}`:`Фаза ${s.stage+1}: ${E.PHASES[s.stage]}`);return;}
 case 'export':exportBackup();return;
 case 'encryptedExport':createEncryptedArchive();return;
 case 'rescueList':{
  if(globalThis.TrialumAndroid?.listRescueBackups)globalThis.TrialumAndroid.listRescueBackups();
  else toast('Спасувачката архива е достапна само во Android.');
  return;
 }
 case 'rescueRestore':{
  const id=String(button.dataset.id||'');
  if(!/^rescue_(keep_)?[0-9_]+_[a-f0-9]{8}_[a-f0-9]{16}\.json$/.test(id))return;
  globalThis.TrialumAndroid?.restoreRescueBackup?.(id);return;
 }
 case 'import':if(globalThis.TrialumAndroid?.chooseBackup){globalThis.TrialumAndroid.chooseBackup();toast(en()?'Choose the backup file to restore.':'Избери ја датотеката за враќање.');return;}el('importFile').click();return;
 case 'notification':{if(globalThis.TrialumAndroid?.requestNotifications){globalThis.TrialumAndroid.requestNotifications();toast('Провери ја Android дозволата за известувања.');return;}if(!('Notification' in window)){toast('Прелистувачот не поддржува известувања во HTML. Android верзијата ќе има системски сигнали.');return}if(!isSecureContext){toast('За системски нотификации отвори ја играта преку HTTPS или како Android апликација.');return}Notification.requestPermission().then(res=>toast(res==='granted'?'Дозволени се известувања додека играта е активна.':'Известувањата не се дозволени.'));return;}
 case 'newGame':{
  if(!confirm('Со нов свет го губиш тековниот напредок на уредот. Дали направи JSON бекап?'))return;
  if(!confirm('Последна потврда: навистина да започнеме од нула?'))return;
   if(!rescueSnapshot(true)){toast('Новиот свет е блокиран: не успеа спасувачката копија.');return;}
  clearTimeout(saveTimer);
  const prior=s;
  s=null; // Blocks all pending debounce callbacks from re-saving a deleted world.
  S.clear().then(result=>{
    if(!result?.ok){s=prior;render();toast('Не успеа бришењето на светот. Твојот напредок е зачуван.');return;}
    el('welcome').hidden=false;W.setState(null);toast('Локалниот свет е избришан.');
  }).catch(()=>{s=prior;render();toast('Не успеа бришењето. Твојот напредок е зачуван.');});
  return;
 }
 default:return;
 }
 notice(result,sound);if(!result?.ok&&action?.startsWith('agro'))button.disabled=false;if(result?.ok&&action==='petCare'&&(kind==='talk'||kind==='play'||kind==='feed'))A.speak(E.currentPet(s));if(result?.ok)activeSignals();}
async function importBackupState(backup,{confirmed=false,preservePrivate=true}={}){
 if(restoreRecoveryBlocked)throw Error('restore_recovery_incomplete');
 if(restoring)throw Error('Враќањето на бекап е веќе во тек.');
 if(!E.validate(backup))throw Error(en()?'This is not a compatible TRIALUM backup.':'Ова не е компатибилен ТРИАЛУМ бекап.');
 const message=en()?
  'Restore this backup? Your current local world will be replaced. Export a backup of your current progress first.':
  'Да го вратам овој бекап? Тековниот свет ќе биде заменет. Прво направи бекап на сегашниот напредок.';
 if(!confirmed&&!confirm(message)){backupFeedback(en()?'Restore canceled. Your world was not changed.':'Враќањето е откажано. Тековниот свет не е изменет.',true);return false;}
 if(!rescueSnapshot(true))throw Error(en()?'Cannot protect the current world. Restore blocked.':'Не успеа заштитната копија од тековниот свет. Враќањето е блокирано.');
 restoring=true;
 clearTimeout(saveTimer);
 try {
  const candidate=JSON.parse(JSON.stringify(backup));
  if(preservePrivate&&s){
   const localPets=new Map((s.pets||[]).map(p=>[p.id,p]));
   for(const pet of candidate.pets||[]){
    const prior=localPets.get(pet.id);if(!prior)continue;
    if(!pet.cognitiveMemory&&prior.cognitiveMemory)pet.cognitiveMemory=JSON.parse(JSON.stringify(prior.cognitiveMemory));
     if(!Array.isArray(pet.chatHistory)&&Array.isArray(prior.chatHistory))pet.chatHistory=JSON.parse(JSON.stringify(prior.chatHistory));
    if(prior.mind&&typeof prior.mind==='object'){
     pet.mind=pet.mind&&typeof pet.mind==='object'?pet.mind:{};
     if(!Array.isArray(pet.mind.memories)&&Array.isArray(prior.mind.memories))pet.mind.memories=JSON.parse(JSON.stringify(prior.mind.memories));
     if(!Number.isFinite(Number(pet.mind.turns))&&Number.isFinite(Number(prior.mind.turns)))pet.mind.turns=prior.mind.turns;
    }
    for(const key of ['playgroundAiMemories','playgroundAiBackgroundSeen','playgroundAiBackgroundStreamId','playgroundAiBackgroundRevision']){
     if(pet[key]===undefined&&prior[key]!==undefined)pet[key]=JSON.parse(JSON.stringify(prior[key]));
    }
   }
  }
  E.ensureLongplay(candidate);
  Presence?.ensure(candidate);
  // Settle only explicitly recorded LW-C sessions BEFORE LW-A local expiry.
  // Legacy away saves have no autonomy record and never receive retroactive XP.
  PG?.reconcile?.(candidate);
  Presence?.expireLocal?.(candidate); // Old offline sessions cannot resurrect on Restore.
  E.advance(candidate);
  const saved=await S.save(candidate);
  if(!saved?.ok)throw Error(en()?'Could not store the restored world. Your current game remains unchanged.':'Не успеав да го зачувам вратениот свет. Тековната игра останува непроменета.');
  // Switch only AFTER all earlier queued saves and this restore commit.
  globalThis.TrialumPlaygroundAI?.stop?.();s=candidate;Shared?.bindWorld?.(s);el('welcome').hidden=true;
  await globalThis.TrialumI18n?.change(s.settings?.language||'en');
  // Theme is UI metadata only. Keep the LW-A pinned rescue + safe restore path unchanged.
  if(['system','light','dark'].includes(s.settings?.theme))Theme?.set(s.settings.theme);
  W.setState(s);A.sync(s.settings);render();sendNative();
  backupFeedback(en()?'Backup restored successfully — all pets and game history are available.':'Бекапот е успешно вратен — зачувани се милениците и историјата.',true);
 } finally {
  restoring=false;
 }
 Shared?.reconcileAway?.().catch(()=>{});
 return true;
}
async function start(mode){if(restoreRecoveryBlocked){toast('⚠ Недовршено враќање на податоци. Нов свет е блокиран за да се заштити меморијата.');return;}globalThis.TrialumPlaygroundAI?.stop?.();s=E.newGame('real');Shared?.bindWorld?.(s);s.settings.language=globalThis.TrialumI18n?.preference?.()||'auto';s.settings.theme=Theme?.mode?.()||'dark';el('welcome').hidden=true;E.advance(s);A.sync(s.settings);W.setState(s);render();await forceSave();toast('✺ Првата искра започна од неживи елементи!');O?.maybeTutorial();}
globalThis.TrialumLLMEvent=(event)=>{
 if(!s||!event)return;
 if(globalThis.TrialumPlaygroundAI?.onModelEvent?.(event))return;
 const kind=String(event.kind||''),text=String(event.text||'').slice(0,1100);
 if(kind==='reply'||kind==='advancedReply'){
    globalThis.TrialumLocalChat?.finish?.(event.petId);
   const p=s.pets.find(x=>x.id===event.petId);if(!p)return;
   p.chatHistory=Array.isArray(p.chatHistory)?p.chatHistory:[];
   const previousUser=p.chatHistory.slice().reverse().find(x=>x.role==='user');
   if(previousUser&&text)globalThis.TrialumCognitiveMemory?.summarize(p,previousUser.text,text);
   p.chatHistory.push({role:'pet',text:text||'...'});
   p.chatHistory=p.chatHistory.slice(-12);if(kind==='advancedReply')M?.onReply(s,p,text);scheduleSave();if(tab==='pets'){renderTab();globalThis.TrialumPetChat?.scroll?.();}toast('🧠 '+p.name+' одговори локално.');
 }else if(kind==='error'){
   globalThis.TrialumLocalChat?.finish?.(event.petId);
  M?.downloadEvent?.(kind,event.petId,text);
  if(tab==='pets')renderTab();
  toast('⚠ '+text);
 }else if(kind==='status'){
   if(text==='Model is already generating.')globalThis.TrialumLocalChat?.finish?.(event.petId);
  M?.downloadEvent?.(kind,event.petId,text);
  if(tab==='pets')renderTab();
  toast(text);
 }else if(kind==='progress'){
  M?.downloadEvent?.(kind,event.petId,text);
  const badge=el('llmDownloadStatus');if(badge)badge.textContent=text;
  const advanced=el('mindDownloadStatus');if(advanced)advanced.textContent=text;
 }
};
async function init(){await globalThis.TrialumLegal?.requireTerms?.();globalThis.TrialumPlaygroundAI?.setSave?.(scheduleSave);try{s=await S.load()}catch(e){restoreRecoveryBlocked=true;console.warn('Save read/recovery error',e);backupFeedback(en()?'Recovery of an interrupted private restore was blocked. Existing data has not been overwritten.':'Прекинатото враќање на приватните податоци не може безбедно да се доврши. Постојните податоци не се пребришани.');}
 const prefer=s?.settings?.language||'auto';await globalThis.TrialumI18n?.change(prefer);
 if(s?.settings?.theme==='system'&&!Theme?.hasExplicitPreference?.())s.settings.theme='dark';if(['system','light','dark'].includes(s?.settings?.theme))Theme?.set(s.settings.theme);globalThis.TrialumI18n?.translateDOM(document.body);
 if(s&&E.validate(s)){Shared?.bindWorld?.(s);Presence?.ensure(s);PG?.reconcile?.(s);Presence?.expireLocal?.(s);E.ensureResearch(s);const elapsed=E.advance(s);globalThis.TrialumPlaygroundAI?.syncBackgroundMemory?.(s);A.sync(s.settings);W.setState(s);render();await forceSave();if(elapsed)toast(`Поминуваа ${elapsed} дена додека светот беше затворен.`);}else{el('welcome').hidden=false;}
 G?.init({
  getWorld:()=>s,
  restore:async cloudWorld=>{
   const parsed=S.parseImport(JSON.stringify(cloudWorld));
   return await importBackupState(parsed);
  },
  notify:toast,
  refreshUI:()=>{if(tab==='playgames'&&s)renderTab();}
 });
 document.addEventListener('keydown',ev=>{
  if(ev.target?.id==='petChatPrompt'&&ev.key==='Enter'&&!ev.shiftKey&&!ev.isComposing){
   ev.preventDefault();const send=document.querySelector('[data-do="petChatAsk"]');
   if(send&&!send.disabled)doAction(send);
  }
 });
 document.addEventListener('click',ev=>{const startBtn=ev.target.closest('[data-start]');if(startBtn){start(startBtn.dataset.start);return}const tabBtn=ev.target.closest('[data-tab]');if(tabBtn){chooseTab(tabBtn.dataset.tab);return}const btn=ev.target.closest('[data-do]');if(btn)doAction(btn);});
 el('habitatSwitch').addEventListener('change',ev=>selectHabitat(ev.target.value));
 document.addEventListener('change',ev=>{if(ev.target?.id==='msgFriend')Messages?.select(ev.target.value);if(ev.target?.id==='socialConsentCheck'){const button=el('socialConsentEnable');if(button)button.disabled=!ev.target.checked;}});
 Social?.onChange(()=>{if(s&&tab==='friends')renderTab();});
 Shared?.onChange(()=>{if(s&&tab==='shared')renderTab();});
 Shared?.onPresenceChange(()=>{if(s){render();scheduleSave();}});
 Messages?.onChange(()=>{if(s&&tab==='messages')renderTab();});
 globalThis.TrialumPushEvent=event=>{Messages?.pushEvent(event);};
 globalThis.TrialumAgeSignalsEvent=event=>{
  Promise.resolve(Social?.setAgeSignal?.(event)).then(()=>{
   if(s&&Social?.isAdultAllowed?.())Shared?.reconcileAway?.().catch(()=>{});
   if(s)renderTab();
   toast(Social?.isAdultAllowed?.()?'Google Play сподели возрастна група 18+; Friends може доброволно да се активираат.':'Социјалните функции остануваат заклучени; основната игра работи офлајн.');
  });
 };
 globalThis.TrialumSocialIntegrityEvent=event=>globalThis.TrialumSocialEligibilityController?.onIntegrityResult?.(event);
 globalThis.TrialumSocialLifecycle=active=>globalThis.TrialumSocialEligibilityController?.onForeground?.(active===true);
 globalThis.TrialumNearbyEvent=event=>{Social?.nearbyEvent(event);if(event?.kind==='invite' && s)chooseTab('friends');};
 globalThis.TrialumSocialInvite=function(code){
  if(Social?.receive(code)){if(s)chooseTab('friends');else toast('Примена е покана за пријателство. Прво започни го светот.');}
 };
 Social?.init().then(()=>{if(s&&tab==='friends')renderTab();if(s)Shared?.reconcileAway?.().catch(()=>{});}).catch(()=>{});
 P?.setProfile(()=>{if(!s)return null;const p=E.currentPet(s)||s.pets[0];return{id:s.peerId,name:s.profileName||'Чувар на искра',pet:p?{id:p.id,name:p.name,species:p.species,hue:p.hue,growth:p.growth,level:E.evolutionProgress(p).level}:{id:'none',name:'Нема миленик',species:0,hue:175,growth:2,level:1}};});
 P?.onChange(info=>{if(!s)return;W.setGuest?.(info.guest?.pet||null);if(tab==='friends')renderTab();});
 P?.onVisit((guest,data)=>{if(!s)return;const p=E.currentPet(s)||s.pets[0];if(p){const r=E.socialize(s,p.id,guest.id);if(r.ok){A.sfx('play');scheduleSave();render();toast('🤝 '+p.name+' се дружеше со '+guest.pet.name);}}});
 document.addEventListener('input',ev=>{if(ev.target?.id==='peerCodeIn')peerIncoming=ev.target.value;if(ev.target?.id==='diarySearch')filterDiary();});
 document.addEventListener('change',ev=>{
  if(ev.target?.id==='petChatModel'){
   const p=E.currentPet(s);
   if(globalThis.TrialumPetChat?.choose?.(s,p,ev.target.value)){
    scheduleSave();renderTab();globalThis.TrialumPetChat?.scroll?.();
   }return;
  }
  if(ev.target?.id==='languagePicker'){
    const next=ev.target.value,valid=['auto',...(globalThis.TrialumI18n?.languages||[])];
    if(!s||!valid.includes(next))return;
    s.settings.language=next;
    globalThis.TrialumI18n?.change(next).then(()=>{
      render();globalThis.TrialumI18n?.translateDOM?.(document.body);
      scheduleSave();toast('🌍 '+(globalThis.TrialumI18n?.language?.()||next));
    });return;
  }
  if(ev.target?.id==='themePicker'){
    if(!s||!Theme?.set(ev.target.value))return;
    s.settings.theme=Theme.mode();scheduleSave();renderTab();return;
  }
  if(ev.target?.id==='peerMode')peerMode=ev.target.value==='local'?'local':'internet';
  if(ev.target?.id==='diaryFilter')filterDiary();
 });
 document.addEventListener('input',ev=>{if(!s||ev.target?.id!=='volume')return;s.settings.volume=Number(ev.target.value)/100;A.setVolume(s.settings.volume);scheduleSave()});
 el('importFile').addEventListener('change',async event=>{
  const file=event.target.files[0];event.target.value='';if(!file)return;
  try{
   const secureLimit=globalThis.TrialumEncryptedArchive?.MAX_ARCHIVE_BYTES||96*1024*1024;
   if(file.size>secureLimit)throw Error('archive_too_large');
   const contents=await file.text();
   if(!globalThis.TrialumEncryptedArchive?.isArchive(contents)&&file.size>20*1024*1024)
    throw Error(en()?'Plain backup exceeds 20 MB.':'Обичниот бекап е поголем од 20 MB.');
   await processBackupFile(contents);
  }catch(error){backupFeedback((en()?'Restore failed: ':'Враќањето не успеа: ')+restoreError(error));}
 });
 globalThis.TrialumPetVoiceEvent=event=>globalThis.TrialumPetChat?.voiceEvent?.(event,s);
 globalThis.TrialumNativeBackupReceived=async function(json){
  try{await processBackupFile(String(json));}
  catch(error){backupFeedback((en()?'Restore failed: ':'Враќањето не успеа: ')+restoreError(error));}
 };
 globalThis.TrialumNativeBackupVaultList=function(entries){
  const mount=el('backupVaultList');
  if(!mount)return;
  const list=Array.isArray(entries)?entries:[];
  mount.innerHTML=list.length?list.map(x=>
   '<div class="settingrow"><span>🛟 '+(x.pinned?'★ ':'')+'Ден '+nf(x.day)+' · '+nf(x.pets)+' миленичиња'+
   ' · '+new Date(Number(x.savedAt)||0).toLocaleString()+'</span>'+
   '<button data-do="rescueRestore" data-id="'+safe(x.id)+'">Врати</button></div>').join(''):
   '<p class="small">Нема исправни спасувачки копии во оваа инсталација.</p>';
 };
 globalThis.TrialumNativeBackupEvent=function(event){
  if(!event)return;
  const translations={
    saved:'Backup saved successfully.',
    tooLarge:'The backup file exceeds 20 MB.',
    invalidJson:'This is not a valid JSON backup.',
    write:'Could not save the backup file.',
    read:'Could not read or validate the selected backup file.',
    pickerSave:'Could not open the backup file picker.',
    pickerRestore:'Could not open the restore file picker.'
  };
  const text=en()?(
    translations[event.code]||(event.ok?'Backup saved.':'Backup operation failed.')
  ):(event.message||(event.ok?'Бекапот е успешно зачуван.':'Грешка при работа со бекап.'));
  backupFeedback(text,Boolean(event.ok));
 };
 // Changing aquarium height changes document height and scrollY. Switching
 // based only on scrollY made the sticky world bounce between expanded/compact.
 // A genuine user scroll gesture (not browser scroll anchoring) must toggle it.
 const scrollHeightOffset=()=>{
  const mast=document.querySelector('.mast');
  if(mast)document.documentElement.style.setProperty('--trialum-header-height',
   Math.ceil(mast.getBoundingClientRect().height+8)+'px');
 };
 const updateSceneScroll=()=>{
  const world=document.querySelector('.world');
  if(!world||world.hidden)return;
  const y=window.scrollY||document.documentElement.scrollTop||0;
  if(!compact&&scrollIntent>0&&gesturePixels>=16&&y>170){
   compact=true;world.classList.add('scene-compact');gesturePixels=0;
  }else if(compact&&scrollIntent<0&&gesturePixels>=52&&y<65){
   compact=false;world.classList.remove('scene-compact');gesturePixels=0;
  }
 };
 const userScrollDelta=delta=>{
  if(!Number.isFinite(delta)||Math.abs(delta)<2)return;
  const next=delta>0?1:-1;
  if(next!==scrollIntent){scrollIntent=next;gesturePixels=0;}
  gesturePixels=Math.min(1200,gesturePixels+Math.abs(delta));
  updateSceneScroll();
 };
 window.addEventListener('wheel',e=>userScrollDelta(e.deltaY),{passive:true});
 window.addEventListener('touchstart',e=>{
  lastFingerY=e.touches?.[0]?.clientY??null;scrollIntent=0;gesturePixels=0;
 },{passive:true});
 window.addEventListener('touchmove',e=>{
  const y=e.touches?.[0]?.clientY;
  if(typeof y!=='number')return;
  if(lastFingerY!==null)userScrollDelta(lastFingerY-y);
  lastFingerY=y;
 },{passive:true});
 window.addEventListener('touchend',()=>{lastFingerY=null;},{passive:true});
 window.addEventListener('touchcancel',()=>{lastFingerY=null;},{passive:true});
 window.addEventListener('keydown',e=>{
  const down=['ArrowDown','PageDown',' '],up=['ArrowUp','PageUp','Home'];
  if(down.includes(e.key))userScrollDelta(85);
  else if(up.includes(e.key))userScrollDelta(-85);
 });
 window.addEventListener('scroll',updateSceneScroll,{passive:true});
 window.addEventListener('resize',()=>{scrollHeightOffset();updateSceneScroll();},{passive:true});
 scrollHeightOffset();updateSceneScroll();
 document.addEventListener('visibilitychange',()=>{if(s&&document.visibilityState==='visible'){const before=s.labActions;const autonomy=PG?.reconcile?.(s)?.changed;const expired=Presence?.expireLocal?.(s)?.changed;const days=E.advance(s);if(autonomy||expired||days||before!==s.labActions){render();scheduleSave();activeSignals()}Shared?.reconcileAway?.().catch(()=>{});}else if(s)forceSave();});
 window.addEventListener('pagehide',()=>{if(s)forceSave()});
 // LW-B: elapsed simulation time is reconciled on foreground/restore above;
 // never run periodic world mutation/DOM repaint while WebView is hidden.
 setInterval(()=>{if(!s||document.hidden||document.visibilityState==='hidden')return;const before=s.labActions;const autonomy=PG?.reconcile?.(s)?.changed;const expired=Presence?.expireLocal?.(s)?.changed;const days=E.advance(s);if(autonomy||expired||days||before!==s.labActions){render();scheduleSave();activeSignals();}else PG?.refreshProgress?.(s);},20000);
 // True real-time local autonomy: the first interaction is at +4 seconds,
 // not after a 20-minute checkpoint. No hidden WebView work or fake server XP.
 setInterval(()=>{
  if(!s||document.hidden||document.visibilityState==='hidden')return;
  const progressed=PG?.reconcile?.(s);
  if(progressed?.changed){render();scheduleSave();activeSignals();}
  else PG?.refreshProgress?.(s);
  globalThis.TrialumPlaygroundAI?.tick?.(s,tab);
  if(tab==='shared')globalThis.TrialumSharedScene?.refreshCaption?.(Shared?.getState?.()?.snapshot);
 },3000);
 // Only opted-in pets away on the server need a lightweight visible-window check.
 setInterval(()=>{if(s&&document.visibilityState!=='hidden')Shared?.reconcileAway?.().catch(()=>{});},120000);
 if('serviceWorker'in navigator&&location.protocol==='https:'){navigator.serviceWorker.register('./sw.js').catch(()=>{})}
 if(!s)O?.maybeIntro();
 W.onPick(id=>{if(!s)return;const result=E.selectPet(s,id);if(result.ok){chooseTab('pets');A.sfx('select');A.speak(E.currentPet(s));render();scheduleSave();toast(`🐾 Избрано ${E.currentPet(s).name} · ${E.currentPet(s).actionsLeft}/${E.petActionLimit(s)} акции`);}});
}
init();
})();
