/* Trialum Living World 1.5.6 — local Lumi economy and pet care.
 * Lumi remain fictional, non-transferable, non-redeemable game points.
 * This module never initiates real-money payments.
 */
(function(root){
'use strict';
const E=root.TrialumEngine;
if(!E||E.TRIALUM_LUMI_ECONOMY)return;
E.TRIALUM_LUMI_ECONOMY=true;
const DAY=86400000, cap=(n,min=0,max=1e9)=>Math.max(min,Math.min(max,Math.floor(Number(n)||0)));
const fail=message=>({ok:false,message}), ok=message=>({ok:true,message});
const original={advance:E.advance,transform:E.longplayTransform};
function ensure(s){
 if(!s||!Array.isArray(s.pets))return s;
 const l=E.ensureLongplay(s);
 l.lumi=cap(l.credits,0,10000000);
 l.earned=cap(l.earned,0,100000000);
 l.bankLedger=Array.isArray(l.bankLedger)?l.bankLedger:[];
 l.inventory=l.inventory&&typeof l.inventory==='object'&&!Array.isArray(l.inventory)?l.inventory:{};
 l.inventoryLocations=l.inventoryLocations&&typeof l.inventoryLocations==='object'?l.inventoryLocations:{central:l.inventory,pets:{}};
 l.inventoryLocations.central=l.inventoryLocations.central&&typeof l.inventoryLocations.central==='object'?l.inventoryLocations.central:l.inventory;
 l.inventory=l.inventoryLocations.central;
 l.inventoryLocations.pets=l.inventoryLocations.pets&&typeof l.inventoryLocations.pets==='object'?l.inventoryLocations.pets:{};
 l.storeLedger=Array.isArray(l.storeLedger)?l.storeLedger:[];
 l.customStoreCatalog=Array.isArray(l.customStoreCatalog)?l.customStoreCatalog:[];
 for(const p of s.pets)if(!l.inventoryLocations.pets[p.id]||typeof l.inventoryLocations.pets[p.id]!=='object')l.inventoryLocations.pets[p.id]={};
 l.automation=l.automation&&typeof l.automation==='object'?l.automation:{enabled:true,waterEnabled:true,offlineRate:0.25,emergencyCare:true};
 for(const p of s.pets){
  p.lumiAccount=p.lumiAccount&&typeof p.lumiAccount==='object'?p.lumiAccount:{balance:0,earned:0,spent:0};
  p.lumiAccount.balance=cap(p.lumiAccount.balance,0,10000000);
  p.lumiAccount.earned=cap(p.lumiAccount.earned,0,100000000);
  p.lumiAccount.spent=cap(p.lumiAccount.spent,0,100000000);
  p.carePlan=p.carePlan&&typeof p.carePlan==='object'?p.carePlan:{recipeId:'auto',personalReserve:3,allowShared:true,autoGenerate:true,waterReserve:3,waterAutoGenerate:true};
  if(!Number.isFinite(Number(p.waterStock)))p.waterStock=cap(p.carePlan.waterReserve||3,1,10);
 }
 return s;
}
function writeLedger(s,entry){
 const l=E.ensureLongplay(s);l.bankLedger.push({day:s.lastDay,at:Date.now(),...entry});
 if(l.bankLedger.length>500)l.bankLedger.splice(0,l.bankLedger.length-500);
}
function depositPet(s,p,amount,reason){
 const n=cap(amount,0,100000);if(!n)return 0;
 const share=Math.floor(n*0.3),net=n-share;
 p.lumiAccount.balance=Math.min(10000000,p.lumiAccount.balance+net);
 p.lumiAccount.earned+=net;
 E.longplayCredits(s,share,'Милениче придонесе во централната ризница: '+reason);
 writeLedger(s,{type:'pet-earned',petId:p.id,gross:n,amount:net,centralShare:share,reason:String(reason).slice(0,80)});
 return net;
}
function transfer(s,petId,amount){
 ensure(s);const l=E.ensureLongplay(s),p=s.pets.find(x=>x.id===petId),n=cap(amount,1,1000000);
 if(!p)return fail('Избери милениче.');
 if(p.lumiAccount.balance<n)return fail('Нема доволно Луми на личната сметка на миленичето.');
 if(l.credits+n>10000000)return fail('Централната сметка е близу до максималниот биланс.');
 p.lumiAccount.balance-=n;l.credits+=n;
 l.ledger.push({day:s.lastDay,value:n,reason:'Пренос од сметка на милениче',type:'transfer'});
 writeLedger(s,{type:'pet-to-central',petId,amount:n});return ok('Лумите се префрлени во централната ризница.');
}
function transferCentralToPet(s,petId,amount){
 ensure(s);const l=E.ensureLongplay(s),p=s.pets.find(x=>x.id===petId),n=cap(amount,1,1000000);
 if(!p)return fail('Избери милениче.');
 if(l.credits<n)return fail('Нема доволно Луми во централната сметка.');
 if(p.lumiAccount.balance+n>10000000)return fail('Личната сметка е близу до максималниот биланс.');
 l.credits-=n;p.lumiAccount.balance+=n;
 l.ledger.push({day:s.lastDay,value:-n,reason:'Пренос во личната сметка на милениче',type:'transfer'});
 writeLedger(s,{type:'central-to-pet',petId,amount:n});return ok(n+' Луми се префрлени на личната сметка на '+p.name+'.');
}
function spendPet(s,p,amount,reason){
 if(!p)return false;
 ensure(s);const n=cap(amount,1,1000000);
 if(p.lumiAccount.balance<n)return false;
 p.lumiAccount.balance-=n;p.lumiAccount.spent+=n;
 writeLedger(s,{type:'pet-spent',petId:p.id,amount:n,reason:String(reason||'Трошење за милениче').slice(0,80)});
 return true;
}
function spendPets(s,pets,amount,reason){
 ensure(s);const n=cap(amount,1,1000000),valid=[...new Map((pets||[]).map(p=>[p?.id,p]).filter(([id])=>id)).values()];
 if(!valid.length||valid.reduce((sum,p)=>sum+(Number(p.lumiAccount?.balance)||0),0)<n)return false;
 let remaining=n;
 for(const p of valid){
  const debit=Math.min(remaining,Number(p.lumiAccount?.balance)||0);
  if(!debit)continue;
  p.lumiAccount.balance-=debit;p.lumiAccount.spent=(Number(p.lumiAccount.spent)||0)+debit;
  writeLedger(s,{type:'pet-spent',petId:p.id,amount:debit,reason:String(reason||'Трошење за миленици').slice(0,80)});
  remaining-=debit;if(!remaining)break;
 }
 return remaining===0;
}
function recipeFor(s,p){
 const recipes=E.foodRecipes||[],plan=p.carePlan||{};
 return recipes.find(f=>f.id===plan.recipeId&&E.feedCompatible(E.SPECIES[p.species],f,p))||
  recipes.find(f=>E.feedCompatible(E.SPECIES[p.species],f,p))||null;
}
function dailyCare(s,p,day){
 const l=E.ensureLongplay(s),I=root.TrialumWarehouseInventory;
 if(!l.automation.enabled||!I)return;
 const f=recipeFor(s,p);if(!f)return;
 const plan=p.carePlan||{},need=Math.max(1,Math.min(5,cap(plan.personalReserve,1,5)));
 let view=I.allocation(s,f.id),mine=view.reserves[p.id]||0;
 if(mine<need&&plan.allowShared!==false){
  const take=Math.min(5,need-mine,view.bins.rack+view.bins.cold+view.bins.packing);
  let left=take;
  for(const zone of ['rack','cold','packing'])while(left&&I.allocation(s,f.id).bins[zone]>0){
   const r=I.transferPet(s,E.foodRecipes,{op:'supply',recipe:f.id,petId:p.id,zone,amount:1},
    (pet,formula)=>E.feedCompatible(E.SPECIES[pet.species],formula,pet));
   if(!r.ok)break;left--;
  }
 }
 view=I.allocation(s,f.id);mine=view.reserves[p.id]||0;
 if(mine<1&&plan.autoGenerate!==false&&plan.emergencyCare!==false){
  const rate=Math.max(1,Math.round((f.cost?.biomass||8)*.8+(f.cost?.compounds||4)*1.5));
  if(spendPet(s,p,rate,'Нитно автоматско снабдување со храна')){
   s.foodFactory.stock[f.id]=(s.foodFactory.stock[f.id]||0)+1;
   const current=I.allocation(s,f.id);
   // Move the newly produced canonical portion to this pet's own reserve.
   const zone=current.bins.rack?'rack':current.bins.cold?'cold':current.bins.packing?'packing':null;
   if(zone)I.transferPet(s,E.foodRecipes,{op:'supply',recipe:f.id,petId:p.id,zone,amount:1},
    (pet,formula)=>E.feedCompatible(E.SPECIES[pet.species],formula,pet));
  }
 }
 const habitat=s.habitats.find(h=>h.id===p.habitatId),quality=habitat?E.envScore(habitat):60;
 p.health=Math.max(20,Math.min(100,Number.isFinite(p.health)?p.health:100));
 if(p.satiety<20||p.energy<20||p.clean<25||quality<35)p.health=Math.max(20,p.health-.8);else p.health=Math.min(100,p.health+.25);
 p.illness=p.health<55?'fatigue':null;
 // Offline simulation is intentionally slower and protective. Needs never hit zero.
 const rate=Math.max(.04,Math.min(.3,Number(l.automation.offlineRate)||.25));
 p.satiety=Math.max(12,Math.min(100,(Number(p.satiety)||0)-rate));
 p.energy=Math.max(12,Math.min(100,(Number(p.energy)||0)-rate*.45));
 p.joy=Math.max(10,Math.min(100,(Number(p.joy)||0)-rate*.18));
 p.clean=Math.max(10,Math.min(100,(Number(p.clean)||0)-rate*.2));
 p.hydration=Math.max(15,Math.min(100,Number.isFinite(p.hydration)?p.hydration:100-rate*.45));
 if(l.automation.waterEnabled!==false){
  p.waterStock=cap(p.waterStock,0,100);
  s.sharedWaterStock=cap(s.sharedWaterStock,0,100000);
  const reserve=Math.max(1,Math.min(10,cap(plan.waterReserve||3,1,10)));
  if(p.waterStock<reserve&&s.sharedWaterStock>0){const n=Math.min(reserve-p.waterStock,s.sharedWaterStock);p.waterStock+=n;s.sharedWaterStock-=n;writeLedger(s,{type:'water-transfer',petId:p.id,amount:n});}
  if(p.waterStock<1&&plan.waterAutoGenerate!==false&&spendPet(s,p,2,'Автоматско производство на вода'))p.waterStock++;
  if(p.hydration<50&&p.waterStock>0){p.waterStock--;p.hydration=Math.min(100,p.hydration+35);}
 }else p.hydration=Math.max(15,p.hydration-rate*.45);
 if(mine>0&&p.satiety<48){
  const before=I.allocation(s,f.id);
  if(before.reserves[p.id]>0&&before.stock>0){
   s.foodFactory.stock[f.id]=before.stock-1;
   if(I.consumePetPortion(s,f.id,p.id,before)){
    p.satiety=Math.min(100,p.satiety+24);
    p.bond=Math.min(100,(Number(p.bond)||0)+1);
    root.TrialumCognitiveMemory?.record(p,'feed',{day,food:f.id,quantity:1,source:'automatic-care'});
   }else s.foodFactory.stock[f.id]=before.stock;
  }
 }
 if(day%7===0){
  const level=E.evolutionProgress(p).level;
  const gross=Math.max(1,Math.floor((2+Math.sqrt(level)*1.35)*rate*4));
  depositPet(s,p,gross,'Симулирана работа и помош');
 }
}
function advance(s,now){
 ensure(s);const before=s.lastDay,r=original.advance(s,now),days=Math.min(365,Math.max(0,s.lastDay-before));
 if(days)for(let i=1;i<=days;i++)for(const p of s.pets)dailyCare(s,p,before+i);
 return r;
}
const minParents=target=>target<7?2:target<9?3:4;
function mergeMemory(desc,sources){
 const api=root.TrialumCognitiveMemory;if(!api)return;
 const sourceRows=[];
 for(const p of sources){
  const m=api.ensure(p);
  sourceRows.push({petId:p.id,name:String(p.name||'').slice(0,80),species:p.species,
   birthDay:p.birthDay,version:m.version,
   eventLedger:m.eventLedger.map(e=>({...e,originPetId:e.originPetId||p.id})),
   receiptRuns:JSON.parse(JSON.stringify(m.receiptRuns||[])),
   archivedReceipts:JSON.parse(JSON.stringify(m.archivedReceipts||{})),
   legacyEvolutionMemories:JSON.parse(JSON.stringify(p.evolution?.memories||[])),
   self:JSON.parse(JSON.stringify(m.self)),owner:JSON.parse(JSON.stringify(m.owner)),
   social:JSON.parse(JSON.stringify(m.social)),associations:JSON.parse(JSON.stringify(m.associations)),
   world:JSON.parse(JSON.stringify(m.world||{visited:{}})),graph:JSON.parse(JSON.stringify(m.graph||{nodes:{},edges:{}}))});
 }
 const m=api.ensure(desc);m.ancestralMemories=Array.isArray(m.ancestralMemories)?m.ancestralMemories:[];
 const existing=new Set(m.ancestralMemories.map(x=>x.petId));
 for(const p of sources){
  const sourceMemory=api.ensure(p);
  for(const prior of sourceMemory.ancestralMemories||[])if(prior&&typeof prior.petId==='string'&&!existing.has(prior.petId)){m.ancestralMemories.push(JSON.parse(JSON.stringify(prior)));existing.add(prior.petId);}
 }
 for(const row of sourceRows){
  const prior=m.ancestralMemories.find(x=>x.petId===row.petId);
  if(!prior){m.ancestralMemories.push(row);existing.add(row.petId);continue;}
  const seen=new Set((prior.eventLedger||[]).map(e=>e.originPetId+':'+e.eventId));
  for(const event of row.eventLedger||[])if(!seen.has(event.originPetId+':'+event.eventId)){prior.eventLedger.push(event);seen.add(event.originPetId+':'+event.eventId);}
  prior.receiptRuns=[...(prior.receiptRuns||[]),...(row.receiptRuns||[])];
  prior.legacyEvolutionMemories=[...new Map([...(prior.legacyEvolutionMemories||[]),...(row.legacyEvolutionMemories||[])].map(memory=>[JSON.stringify(memory),memory])).values()];
  prior.archivedReceipts={...(prior.archivedReceipts||{}),...(row.archivedReceipts||{})};
  prior.legacyEvolutionMemories=[...(prior.legacyEvolutionMemories||[]),...(row.legacyEvolutionMemories||[])];
  prior.chatHistory=[...(prior.chatHistory||[]),...(row.chatHistory||[])];
  prior.mind={...(prior.mind||{}),...(row.mind||{})};
 }
 m.ancestralMemories.sort((a,b)=>String(a.petId).localeCompare(String(b.petId)));
 m.migrationMetadata={...m.migrationMetadata,origin:'mutation-merge',mergedFrom:sources.map(x=>x.id),mergedAtDay:desc.birthDay};
}
function mergeParents(s,sourceIds,target){
 if(!Array.isArray(sourceIds))sourceIds=[sourceIds];
 const req=E.longplayLineages?.[target],ids=[...new Set(sourceIds)].filter(Boolean);
 const sources=ids.map(id=>s?.pets?.find(p=>p.id===id)).filter(Boolean);
 if(!req||sources.length<minParents(target))return fail('Оваа еволуција бара најмалку '+minParents(target)+' развиени родители.');
 if(sources.length!==ids.length||sources.some(p=>p.species!==req.source||E.evolutionProgress(p).level<(req.sourceLevel||1)))
  return fail('Избраните миленици мора да бидат од истата претходна линија и да го достигнале потребното ниво.');
 const sourceIdentity=sources.map(p=>({petId:p.id,name:p.name,species:p.species,level:E.evolutionProgress(p).level,birthDay:p.birthDay}));
 const mutationCost=50+Number(target)*25;
 const mergedBalance=sources.reduce((n,p)=>n+(Number(p.lumiAccount?.balance)||0),0);
 if(mergedBalance<mutationCost)return fail('На сметките на избраните миленици им недостигаат '+(mutationCost-mergedBalance)+' Луми за ДНК-мутацијата.');
 ensure(s);
 const primary=sources[0];
 const result=original.transform(s,primary.id,target);if(!result?.ok)return result;
 primary.lumiAccount={balance:Math.max(0,Math.min(10000000,mergedBalance-mutationCost)),earned:sources.reduce((n,p)=>n+(p.lumiAccount?.earned||0),0),spent:sources.reduce((n,p)=>n+(p.lumiAccount?.spent||0),0)+mutationCost};
 primary.ageDays=Math.max(...sources.map(p=>p.ageDays||0));
 for(const k of ['satiety','joy','energy','clean','bond'])primary[k]=Math.round(sources.reduce((n,p)=>n+(Number(p[k])||0),0)/sources.length);
 primary.evolution.xp=sources.reduce((n,p)=>n+(p.evolution?.xp||0),0);
 primary.evolution.earned=sources.reduce((n,p)=>n+(p.evolution?.earned||0),0);
 primary.evolution.trained=sources.reduce((n,p)=>n+(p.evolution?.trained||0),0);
 primary.evolution.socialDays=Object.assign({},...sources.map(p=>p.evolution?.socialDays||{}));
 primary.ancestry=Array.isArray(primary.ancestry)?primary.ancestry:[];
 for(const parent of sourceIdentity)primary.ancestry.push({...parent,mergedAtDay:s.lastDay});
 for(const p of sources)for(const ancestor of p.ancestry||[])primary.ancestry.push({...ancestor});
 primary.ancestry=[...new Map(primary.ancestry.map(a=>[a.petId,a])).values()];
 mergeMemory(primary,sources);
 const I=root.TrialumWarehouseInventory;
 if(I)for(const f of E.foodRecipes||[])for(const p of sources.slice(1)){
  let count=I.allocation(s,f.id).reserves[p.id]||0;
  while(count-->0){
   const zone=['rack','cold','packing'].find(z=>I.allocation(s,f.id).bins[z]>0);if(!zone)break;
   I.transferPet(s,E.foodRecipes,{op:'return',recipe:f.id,petId:p.id,zone,amount:1});
   I.transferPet(s,E.foodRecipes,{op:'supply',recipe:f.id,petId:primary.id,zone,amount:1},
    (pet,formula)=>E.feedCompatible(E.SPECIES[pet.species],formula,pet));
  }
 }
 s.pets=s.pets.filter(p=>p===primary||!ids.includes(p.id));s.selectedPet=primary.id;
 writeLedger(s,{type:'mutation-merge',petId:primary.id,parents:ids,amount:mergedBalance,mutationCost,centralDebit:0});
 return ok('Мутацијата ги спои '+sources.length+' милениња. Историјата и мемориите се зачувани со потекло за секој претходник.');
}
function mergeHabitats(s,ids){
 ensure(s);ids=[...new Set(Array.isArray(ids)?ids:[])];
 if(ids.length!==2)return fail('Избери точно две живеалишта за спојување.');
 const pair=ids.map(id=>s.habitats.find(h=>h.id===id));
 if(pair.some(x=>!x)||pair[0].id===pair[1].id)return fail('Избраните живеалишта не се валидни.');
 const [a,b]=pair;if(a.biome!==b.biome)return fail('За сега може да се спојат само живеалишта од ист биом.');
 const level=Math.max(1,a.evolutionLevel||1,b.evolutionLevel||1),cost=100*level;
 if(s.longplay.credits<cost)return fail('Спојувањето чини '+cost+' Луми.');
 const newLevel=level+1,newId='hab-merge-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
 const merged=JSON.parse(JSON.stringify(a));merged.id=newId;
 merged.name=(a.name+' + '+b.name).slice(0,60);merged.evolutionLevel=newLevel;
 merged.capacity=Math.min(500,Math.max(1,(a.capacity||0)+(b.capacity||0)+Math.ceil((a.capacity||0)*.15)));
 merged.floraSlots=Math.min(150,(a.floraSlots||6)+(b.floraSlots||6));
 merged.dayActions=Math.max(a.dayActions||0,b.dayActions||0);
 const avg=(x,y)=>Math.round(((Number(x)||0)+(Number(y)||0))/2*10)/10;
 merged.chem={ph:avg(a.chem?.ph,b.chem?.ph),temp:avg(a.chem?.temp,b.chem?.temp),oxygen:avg(a.chem?.oxygen,b.chem?.oxygen),toxins:Math.max(0,avg(a.chem?.toxins,b.chem?.toxins)-3)};
 merged.minerals={macro:avg(a.minerals?.macro,b.minerals?.macro),micro:avg(a.minerals?.micro,b.minerals?.micro)};
 merged.cleanliness=Math.max(0,avg(a.cleanliness,b.cleanliness));
 merged.flora=[...(a.flora||[]),...(b.flora||[])].slice(0,merged.floraSlots);
 const occupants=s.pets.filter(p=>ids.includes(p.habitatId));
 if(occupants.reduce((sum,p)=>sum+E.loadOf(p),0)>merged.capacity)return fail('Новиот биосвет нема доволен капацитет за милениците.');
 const paid=E.longplayUseCredits(s,cost,'Спојување живеалишта');if(!paid.ok)return paid;
 for(const pet of occupants)pet.habitatId=newId;
 s.habitats=s.habitats.filter(h=>!ids.includes(h.id));s.habitats.push(merged);
 if(ids.includes(s.activeHabitat))s.activeHabitat=newId;
 writeLedger(s,{type:'habitat-merge',habitatId:newId,parents:ids,amount:cost});
 return ok('Живеалиштата се споија во '+merged.name+' · ниво '+newLevel+'. Милениците и флората се префрлени.');
}
const MEDICINES=Object.freeze([
 {id:'recovery-tonic',name:'Виртуален тоник за закрепнување',cost:35,health:35,clean:0},
 {id:'habitat-care',name:'Пакет за грижа за живеалиште',cost:25,health:10,clean:30},
 {id:'wellness-kit',name:'Пакет за општа благосостојба',cost:60,health:55,clean:15}
]);
function petDrink(s,petId){
 ensure(s);const p=s.pets.find(x=>x.id===petId);if(!p)return fail('Избери милениче.');
 if(p.actionsLeft<=0)return fail(p.name+' ги искористи своите дневни акции.');
 const hydration=Number.isFinite(Number(p.hydration))?Number(p.hydration):100;
 if(hydration>=100)return fail(p.name+' веќе е целосно хидрирано.');
 p.waterStock=cap(p.waterStock,0,100);s.sharedWaterStock=cap(s.sharedWaterStock,0,100000);
 if(p.waterStock<1&&s.sharedWaterStock>0){
  s.sharedWaterStock--;p.waterStock++;writeLedger(s,{type:'water-transfer',petId:p.id,amount:1,source:'manual-drink'});
 }
 if(p.waterStock<1){
  if(!spendPet(s,p,2,'Рачно создавање вода за пиење'))return fail('Нема вода во резервата или доволно Луми на личната сметка за една доза.');
  p.waterStock++;
 }
 p.waterStock--;
 p.hydration=Math.min(100,hydration+45);
 p.actionsLeft--;
 root.TrialumCognitiveMemory?.record(p,'drink',{day:s.lastDay,location:p.habitatId,source:'manual'});
 writeLedger(s,{type:'pet-drank-water',petId:p.id,amount:1,hydration:p.hydration});
 return ok(p.name+' испи вода. Хидратација: '+Math.round(p.hydration)+'%.');
}
function clinicVisit(s,petId){
 ensure(s);const p=s.pets.find(x=>x.id===petId);if(!p)return fail('Избери милениче.');
 const cost=20;if(!spendPet(s,p,cost,'Посета на виртуелна амбуланта'))return fail('Потребни се 20 Луми за преглед.');
 p.health=Math.min(100,(Number(p.health)||100)+25);p.illness=p.health<55?'fatigue':null;
 writeLedger(s,{type:'clinic-visit',petId,amount:cost});
 return ok('Виртуелниот доктор го прегледа миленичето. Здравје: '+Math.round(p.health)+'%.');
}
function pharmacyBuy(s,petId,medicineId){
 ensure(s);const p=s.pets.find(x=>x.id===petId),medicine=MEDICINES.find(x=>x.id===medicineId);
 if(!p||!medicine)return fail('Избери милениче и валиден препарат.');
 if(!spendPet(s,p,medicine.cost,'Аптека: '+medicine.name))return fail('Потребни се '+medicine.cost+' Луми.');
 p.medicineInventory=p.medicineInventory&&typeof p.medicineInventory==='object'?p.medicineInventory:{};
 p.medicineInventory[medicine.id]=(p.medicineInventory[medicine.id]||0)+1;
 writeLedger(s,{type:'medicine-bought',petId,medicineId,amount:medicine.cost});
 return ok(medicine.name+' е ставен во личната аптека на миленичето.');
}
function pharmacyUse(s,petId,medicineId){
 ensure(s);const p=s.pets.find(x=>x.id===petId),medicine=MEDICINES.find(x=>x.id===medicineId);
 if(!p||!medicine||(p.medicineInventory?.[medicineId]||0)<1)return fail('Нема таков препарат во личната аптека.');
 p.medicineInventory[medicineId]--;p.health=Math.min(100,(Number(p.health)||100)+medicine.health);
 p.clean=Math.min(100,(Number(p.clean)||0)+medicine.clean);p.illness=p.health<55?'fatigue':null;
 writeLedger(s,{type:'medicine-used',petId,medicineId,amount:0});
 return ok('Применета е виртуелна грижа. Здравје: '+Math.round(p.health)+'%.');
}
function purchaseDayPass(s,days){
 const cost={1:100,7:500,30:1000}[Number(days)];
 if(!cost)return fail('Избери +1, +7 или +30 дена.');
 const l=E.ensureLongplay(s);if(l.credits<cost)return fail('Потребни се '+cost+' Луми.');
 const r=E.longplayUseCredits(s,cost,'Временски пас '+days+' дена');if(!r.ok)return r;
 l.dayPasses=Math.min(365,(l.dayPasses||0)+Number(days));
 return ok('Купени се '+days+' дена за '+cost+' Луми.');
}
E.ensureLumiEconomy=ensure;
E.transferPetLumi=transfer;
E.transferCentralLumiToPet=transferCentralToPet;
E.longplayUseCredits=(s,value,reason)=>{ensure(s);const l=E.ensureLongplay(s),n=cap(value,1,10000000);if(l.credits<n)return fail('Потребни се '+n+' Луми.');l.credits-=n;l.ledger.push({day:s.lastDay,value:-n,reason:String(reason||'Трошење').slice(0,80),type:'spent'});return ok('Потрошени се '+n+' Луми.');};
E.purchaseDayPass= purchaseDayPass;
E.petClinicVisit=clinicVisit;
E.petDrink=petDrink;
E.petPharmacyBuy=pharmacyBuy;
E.petPharmacyUse=pharmacyUse;
E.petMedicines=MEDICINES;
E.mergeHabitats=mergeHabitats;
E.longplayTransform=(s,ids,target)=>mergeParents(s,ids,target);
E.lumiMutationCost=target=>50+Number(target)*25;
E.advance=advance;
const BASE_STORE=Object.freeze([
 {id:'seed-kit',accountScope:'central',name:'Семиња за градина',nameEn:'Garden seed pack',kind:'garden',category:'garden',cost:35,image:3,storage:'Централен магацин',description:'Семиња за расадникот и активните градинарски леи.',descriptionEn:'Seeds for the nursery and active garden beds.'},
 {id:'fruit-box',accountScope:'pet',name:'Кутија со овошје',nameEn:'Fruit supply box',kind:'food',category:'food',cost:24,image:0,storage:'Стовариште · ладилник',storageEn:'Food warehouse · cold storage',recipeId:'lumen',portions:6,description:'Шест порции овошна формула за канонскиот магацин.',descriptionEn:'Six portions of the fruit recipe, delivered to the canonical warehouse.'},
 {id:'vegetable-box',accountScope:'pet',name:'Кутија со зеленчук',nameEn:'Vegetable supply box',kind:'food',category:'food',cost:24,image:0,storage:'Стовариште · полица',storageEn:'Food warehouse · rack',recipeId:'verdant',portions:6,description:'Шест порции зеленчукова формула за канонскиот магацин.',descriptionEn:'Six portions of the vegetable recipe, delivered to the canonical warehouse.'},
 {id:'pet-toy',accountScope:'pet',name:'Мека играчка',nameEn:'Soft pet toy',kind:'toy',category:'toys',cost:60,image:1,storage:'Централна залиха → лична залиха',storageEn:'Central stock → pet inventory',description:'Играчка што може да се додели на избрано милениче.',descriptionEn:'A toy that can be assigned to the selected pet.'},
 {id:'pet-clothing',accountScope:'pet',name:'Тиркизна јакничка',nameEn:'Turquoise pet jacket',kind:'clothing',category:'clothing',cost:90,image:2,storage:'Централна залиха → лична залиха',storageEn:'Central stock → pet inventory',description:'Облека за колекцијата на избрано милениче.',descriptionEn:'Clothing for the selected pet’s collection.'},
 {id:'care-kit',accountScope:'pet',name:'Пакет за благосостојба',nameEn:'Wellness kit',kind:'care',category:'care',cost:45,image:4,storage:'Централна залиха → лична залиха',storageEn:'Central stock → pet inventory',description:'Залиха за понатамошни виртуелни грижи.',descriptionEn:'Supplies for future in-game care.'},
 {id:'habitat-crystal',accountScope:'central',name:'Кристал за живеалиште',nameEn:'Habitat crystal',kind:'habitat',category:'other',cost:70,image:5,storage:'Централна залиха → лична залиха',storageEn:'Central stock → pet inventory',description:'Декоративен елемент за идните домови на милениците.',descriptionEn:'A decorative item for future pet homes.'}
]);
const STORE_CATEGORIES=new Set(['food','clothing','toys','garden','care','other']);
function storeItems(s){ensure(s);const custom=E.ensureLongplay(s).customStoreCatalog.filter(x=>x&&typeof x==='object');return [...BASE_STORE,...custom.filter(x=>!BASE_STORE.some(b=>b.id===x.id))];}
function registerStoreItem(s,d){
 ensure(s);if(!d||typeof d!=='object')return fail('Производот не е валиден.');
 const id=String(d.id||'').trim(),name=String(d.name||'').trim(),category=String(d.category||'other'),cost=Number(d.cost),image=Number(d.image);
 if(!/^[a-z0-9][a-z0-9_-]{1,48}$/i.test(id)||name.length<2||name.length>64||!STORE_CATEGORIES.has(category)||!Number.isSafeInteger(cost)||cost<1||cost>1000000||!Number.isInteger(image)||image<0||image>5)return fail('Провери ID, име, категорија, цена и слика на производот.');
 if(storeItems(s).some(x=>x.id===id))return fail('Веќе постои производ со ова ID.');
 const accountScope=d.accountScope||(['food','toys','clothing','care'].includes(category)?'pet':'central');if(!['pet','central'].includes(accountScope))return fail('Сметката за плаќање мора да биде pet или central.');
 const item={id,name,nameEn:String(d.nameEn||name).slice(0,64),kind:category,category,accountScope,cost,image,storage:String(d.storage||'Централна залиха').slice(0,80),storageEn:String(d.storageEn||d.storage||'Central stock').slice(0,80),description:String(d.description||'').slice(0,180),descriptionEn:String(d.descriptionEn||d.description||'').slice(0,180)};
 if(category==='food'){const recipeId=String(d.recipeId||''),portions=Number(d.portions||1);if(!(E.foodRecipes||[]).some(x=>x.id===recipeId)||!Number.isInteger(portions)||portions<1||portions>1000)return fail('Храната мора да се врзе со постоечки рецепт и валиден број порции.');item.recipeId=recipeId;item.portions=portions;}
 E.ensureLongplay(s).customStoreCatalog.push(item);return ok(item.name+' е додаден во каталогот.');
}
function storePurchase(s,itemId,quantity=1,petId=null){
 ensure(s);const item=storeItems(s).find(x=>x.id===itemId),qty=Number(quantity);if(!item)return fail('Непознат производ.');if(!Number.isInteger(qty)||qty<1||qty>99)return fail('Количината мора да биде од 1 до 99.');
 const amount=item.cost*qty;if(!Number.isSafeInteger(amount))return fail('Вкупната цена е невалидна.');
 const recipe=item.category==='food'?(E.foodRecipes||[]).find(x=>x.id===item.recipeId):null;
 if(item.category==='food'&&!recipe)return fail('Рецептот за оваа храна повеќе не постои.');
 const l=E.ensureLongplay(s),scope=item.accountScope||(['food','toys','clothing','care'].includes(item.category)?'pet':'central'),p=petId?s.pets.find(x=>x.id===petId):null;
 if(scope==='pet'&&!p)return fail('Избери милениче за личната нарачка.');
 if(scope==='pet'&&p.lumiAccount.balance<amount)return fail('На личната сметка на '+p.name+' му недостигаат '+(amount-p.lumiAccount.balance)+' Луми.');
 if(scope==='central'&&l.credits<amount)return fail('Недоволно Луми во централната сметка.');
 const paid=scope==='pet'?(spendPet(s,p,amount,'Супермаркет: '+item.name+' ×'+qty)?ok('Платено од личната сметка на '+p.name+'.'):fail('Нема доволно Луми на личната сметка.')):E.longplayUseCredits(s,amount,'Супермаркет: '+item.name+' ×'+qty);if(!paid.ok)return paid;
 let location='central',portions=0;
 if(item.category==='food'){
  portions=(Number(item.portions)||1)*qty;
  s.foodFactory=s.foodFactory&&typeof s.foodFactory==='object'?s.foodFactory:{stock:{}};s.foodFactory.stock=s.foodFactory.stock&&typeof s.foodFactory.stock==='object'?s.foodFactory.stock:{};
  s.foodFactory.stock[item.recipeId]=cap(s.foodFactory.stock[item.recipeId],0,100000000)+portions;root.TrialumWarehouseInventory?.reconcileOne?.(s,item.recipeId,true);location=item.recipeId==='lumen'?'food-warehouse:cold':'food-warehouse:rack';
 }else l.inventory[item.id]=cap(l.inventory[item.id],0,100000000)+qty;
 const entry={type:'store-purchase',itemId:item.id,quantity:qty,amount,location,recipeId:item.recipeId||null,portions};l.storeLedger.push({day:s.lastDay,at:Date.now(),...entry});if(l.storeLedger.length>1000)l.storeLedger.splice(0,l.storeLedger.length-1000);writeLedger(s,entry);
 return ok(item.category==='food'?qty+' × '+item.name+' се внесени во магацинот ('+portions+' порции).':qty+' × '+item.name+' е заведено во централната залиха.');
}
function moveStoreItem(s,itemId,petId,quantity=1,direction='assign'){
 ensure(s);const item=storeItems(s).find(x=>x.id===itemId),p=s?.pets?.find(x=>x.id===petId),qty=Number(quantity);if(!item||!p)return fail('Избери валиден производ и милениче.');
 if(item.category==='food')return fail('Храната се движи преку Стовариштето за храна.');if(!Number.isInteger(qty)||qty<1||qty>99)return fail('Количината мора да биде од 1 до 99.');
 const l=E.ensureLongplay(s),personal=l.inventoryLocations.pets[p.id]||(l.inventoryLocations.pets[p.id]={});
 if(direction==='assign'){if((l.inventory[item.id]||0)<qty)return fail('Нема толку производи во централната залиха.');l.inventory[item.id]-=qty;personal[item.id]=cap(personal[item.id],0,100000000)+qty;}
 else if(direction==='return'){if((personal[item.id]||0)<qty)return fail('Нема толку производи во личната залиха на миленичето.');personal[item.id]-=qty;l.inventory[item.id]=cap(l.inventory[item.id],0,100000000)+qty;}
 else return fail('Непознато движење на производ.');
 const entry={type:direction==='assign'?'store-assigned':'store-returned',itemId:item.id,petId:p.id,quantity:qty,from:direction==='assign'?'central':'pet',to:direction==='assign'?'pet':'central'};
 l.storeLedger.push({day:s.lastDay,at:Date.now(),...entry});if(l.storeLedger.length>1000)l.storeLedger.splice(0,l.storeLedger.length-1000);writeLedger(s,entry);
 return ok(direction==='assign'?qty+' × '+item.name+' е префрлено во личната залиха на '+p.name+'.':qty+' × '+item.name+' е вратено во централната залиха.');
}
E.lumiStoreCatalog=BASE_STORE;E.lumiStoreItems=storeItems;E.lumiRegisterStoreItem=registerStoreItem;E.lumiPurchase=storePurchase;
E.lumiPurchaseAccountScope=(s,itemId)=>{const item=storeItems(s).find(x=>x.id===itemId);return item?.accountScope||(['food','toys','clothing','care'].includes(item?.category)?'pet':'central');};E.lumiMoveStoreItem=moveStoreItem;
E.lumiInventoryLocations=s=>{ensure(s);return JSON.parse(JSON.stringify(E.ensureLongplay(s).inventoryLocations));};E.lumiEnsure=ensure;
E.longplayDailyCare=dailyCare;

})(typeof globalThis!=='undefined'?globalThis:this);
