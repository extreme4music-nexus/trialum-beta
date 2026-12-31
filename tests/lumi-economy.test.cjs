'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../js/engine.js');
require('../js/evolution.js');
require('../js/progression.js');
require('../js/longplay.js');
require('../js/cognitive-memory.js');
require('../js/warehouse-inventory.js');
E.longplayTransform=(s,id,target)=>{const p=s.pets.find(x=>x.id===id);if(!p)return{ok:false,message:'missing'};p.species=target;return{ok:true,message:'transformed'};};
require('../js/lumi-economy.js');
function makeWorld(){
 const s=E.newGame('real');
 s.longplay.credits=900;
 s.habitats=[{id:'hab-a',biome:'crystal',capacity:20,flora:[],minerals:{macro:80,micro:80},chem:{ph:7.1,temp:24,oxygen:90,toxins:0},cleanliness:90,dayActions:4,floraSlots:6,bornDay:1}];
 s.foodFactory={stock:{}};
 const make=(id,name,balance,events)=>{
  const p={id,name,species:3,birthDay:1,ageDays:80,growth:50,satiety:40,joy:60,energy:70,clean:80,bond:30,habitatId:'hab-a',actionsLeft:4,
   evolution:{level:24,xp:3,earned:12,trained:2,memories:[{day:1,event:'first'}],socialDays:{}}};
  p.lumiAccount={balance,earned:balance,spent:0};
  E.ensureEvolution(p);
  for(const [kind,day] of events)global.TrialumCognitiveMemory.record(p,kind,{day,at:day*1000,source:'test'});
  return p;
 };
 s.pets=[make('pet-a','A',100,[['birth',1],['play',2]]),make('pet-b','B',250,[['birth',1],['feed',3]])];
 s.selectedPet='pet-a';
 E.ensureLumiEconomy(s);
 return s;
}
test('mutation merges two wallets and records per-parent memory provenance',()=>{
 const s=makeWorld();
 const r=E.longplayTransform(s,['pet-a','pet-b'],4);
 assert.equal(r.ok,true);
 assert.equal(s.pets.length,1);
 const p=s.pets[0];
 assert.equal(p.id,'pet-a');
 assert.equal(p.lumiAccount.balance,200);
 assert.equal(p.lumiAccount.spent,150);
 assert.equal(s.longplay.credits,900);
 assert.deepEqual(new Set(p.ancestry.map(x=>x.petId)),new Set(['pet-a','pet-b']));
 assert.equal(p.cognitiveMemory.ancestralMemories.length,2);
 assert.deepEqual(new Set(p.cognitiveMemory.ancestralMemories.map(x=>x.petId)),new Set(['pet-a','pet-b']));
 assert.ok(p.cognitiveMemory.ancestralMemories.find(x=>x.petId==='pet-b').eventLedger.some(x=>x.kind==='feed'));
 assert.deepEqual(p.cognitiveMemory.ancestralMemories.find(x=>x.petId==='pet-b').legacyEvolutionMemories,[{day:1,event:'first'}]);
});
test('mutation rejects too few parents without changing the world',()=>{
 const s=makeWorld(),before=JSON.stringify(s);
 const r=E.longplayTransform(s,['pet-a'],4);
 assert.equal(r.ok,false);assert.equal(JSON.stringify(s),before);
});
test('mutation with insufficient parent Lumi is rejected before world changes',()=>{
 const s=makeWorld();s.pets.forEach(p=>p.lumiAccount.balance=0);s.longplay.credits=900;const before=JSON.stringify(s);
 const r=E.longplayTransform(s,['pet-a','pet-b'],4);
 assert.equal(r.ok,false);assert.equal(JSON.stringify(s),before);
});

test('Lumi day-pass prices are exactly 100, 500 and 1000',()=>{
 for(const [days,cost] of [[1,100],[7,500],[30,1000]]){
  const s=makeWorld();s.longplay.credits=cost;
  const r=E.purchaseDayPass(s,days);
  assert.equal(r.ok,true);assert.equal(s.longplay.credits,0);assert.equal(s.longplay.dayPasses,days);
 }
});
test('automatic care never lets needs reach zero and never borrows central Lumi',()=>{
 const s=makeWorld(),p=s.pets[0],recipe=E.foodRecipes.find(f=>E.feedCompatible(E.SPECIES[p.species],f,p));
 assert.ok(recipe);p.satiety=0;p.energy=0;p.joy=0;p.clean=0;p.lumiAccount.balance=0;
 s.longplay.credits=500;s.foodFactory.stock[recipe.id]=0;
 E.longplayDailyCare(s,p,2);
 assert.ok(p.satiety>=12&&p.energy>=12&&p.joy>=10&&p.clean>=10);
 assert.ok(s.foodFactory.stock[recipe.id]>=0);
 assert.equal(s.longplay.credits,500);
 assert.equal(p.lumiAccount.balance,0);
});

test('same-biome habitat merge preserves pets and charges the Lumi treasury',()=>{
 const s=makeWorld();s.habitats.push({id:'hab-b',biome:'crystal',capacity:10,minerals:{macro:50,micro:50},chem:{ph:7,temp:24,oxygen:80,toxins:4},cleanliness:80,flora:[],dayActions:2});
 const r=E.mergeHabitats(s,['hab-a','hab-b']);
 assert.equal(r.ok,true);assert.equal(s.habitats.length,1);
 assert.equal(s.longplay.credits,800);
 assert.equal(s.pets.every(p=>p.habitatId===s.habitats[0].id),true);
});
test('clinic and pharmacy spend only available Lumi and apply inventory once',()=>{
 const s=makeWorld(),p=s.pets[0];
 const r=E.petPharmacyBuy(s,p.id,'recovery-tonic');
 assert.equal(r.ok,true);assert.equal(p.lumiAccount.balance,65);
 assert.equal(E.petPharmacyUse(s,p.id,'recovery-tonic').ok,true);
 assert.equal(p.medicineInventory['recovery-tonic'],0);
});
console.log('TRIALUM LUMI ECONOMY TESTS PASSED');

test('supermarket purchases food into canonical warehouse and records its location',()=>{
 const s=makeWorld();s.foodFactory={stock:{}};
 assert.equal(E.lumiPurchase(s,'fruit-box',2,'pet-a').ok,true);
 assert.equal(s.pets[0].lumiAccount.balance,52);
 assert.equal(s.longplay.credits,900);assert.equal(s.foodFactory.stock.lumen,12);
 const a=global.TrialumWarehouseInventory.allocation(s,'lumen');
 assert.equal(a.stock,12);assert.equal(a.bins.rack+a.bins.cold+a.bins.packing,12);
 assert.equal(s.longplay.storeLedger.at(-1).location,'food-warehouse:cold');
});
test('store items move between central and pet inventory without duplication',()=>{
 const s=makeWorld();s.longplay.credits=1000;s.pets[0].lumiAccount.balance=200;
 assert.equal(E.lumiPurchase(s,'pet-toy',2,'pet-a').ok,true);
 assert.equal(s.pets[0].lumiAccount.balance,40);
 assert.equal(s.longplay.credits,1000);
 assert.equal(E.lumiMoveStoreItem(s,'pet-toy','pet-a',1,'assign').ok,true);
 assert.equal(s.longplay.inventory['pet-toy'],1);assert.equal(s.longplay.inventoryLocations.pets['pet-a']['pet-toy'],1);
 assert.equal(E.lumiMoveStoreItem(s,'pet-toy','pet-a',1,'return').ok,true);
 assert.equal(s.longplay.inventory['pet-toy'],2);assert.equal(s.longplay.inventoryLocations.pets['pet-a']['pet-toy'],0);
 assert.equal(s.longplay.storeLedger.filter(x=>x.itemId==='pet-toy').length,3);
});
test('catalog accepts validated future products and blocks duplicate IDs',()=>{
 const s=makeWorld(),item={id:'moon-pillow',name:'Moon pillow',category:'other',cost:80,image:5,storage:'Central stock'};
 assert.equal(E.lumiRegisterStoreItem(s,item).ok,true);assert.equal(E.lumiStoreItems(s).some(x=>x.id===item.id),true);
 assert.equal(E.lumiRegisterStoreItem(s,item).ok,false);
});

test('pet earnings split 30 percent to central treasury and 70 percent to the pet',()=>{
 const s=makeWorld(),p=s.pets[0],level=E.evolutionProgress(p).level,rate=0.25;
 p.carePlan={recipeId:'auto',personalReserve:3,allowShared:true,autoGenerate:false,emergencyCare:false,waterAutoGenerate:false};
 p.waterStock=3;
 const gross=Math.max(1,Math.floor((2+Math.sqrt(level)*1.35)*rate*4)),central=Math.floor(gross*0.3),pet=gross-central;
 const beforeCentral=s.longplay.credits,beforePet=p.lumiAccount.balance;
 E.longplayDailyCare(s,p,7);
 assert.equal(s.longplay.credits-beforeCentral,central);
 assert.equal(p.lumiAccount.balance-beforePet,pet);
});
test('central and pet wallet transfers move the exact amount without minting Lumi',()=>{
 const s=makeWorld(),p=s.pets[0];
 assert.equal(E.transferCentralLumiToPet(s,p.id,50).ok,true);
 assert.equal(s.longplay.credits,850);assert.equal(p.lumiAccount.balance,150);
 assert.equal(E.transferPetLumi(s,p.id,40).ok,true);
 assert.equal(s.longplay.credits,890);assert.equal(p.lumiAccount.balance,110);
});
test('pet-scoped purchase requires a pet wallet while general stock uses the central wallet',()=>{
 const s=makeWorld();s.longplay.credits=500;
 assert.equal(E.lumiPurchase(s,'pet-toy',1).ok,false);
 assert.equal(s.longplay.credits,500);
 assert.equal(E.lumiPurchase(s,'seed-kit',1).ok,true);
 assert.equal(s.longplay.credits,465);
});

test('corrupt food catalog entry does not debit either wallet',()=>{
 const s=makeWorld(),beforeCentral=s.longplay.credits,beforePet=s.pets[0].lumiAccount.balance;
 s.longplay.customStoreCatalog=[{id:'broken-food',accountScope:'pet',name:'Broken food',category:'food',cost:17,recipeId:'missing-recipe',portions:1}];
 const r=E.lumiPurchase(s,'broken-food',1,'pet-a');
 assert.equal(r.ok,false);
 assert.equal(s.longplay.credits,beforeCentral);
 assert.equal(s.pets[0].lumiAccount.balance,beforePet);
});

test('manual drinking reduces thirst and charges only the selected pet when water must be generated',()=>{
 const s=makeWorld(),p=s.pets[0];p.hydration=30;p.waterStock=0;p.lumiAccount.balance=10;s.sharedWaterStock=0;
 const r=E.petDrink(s,p.id);
 assert.equal(r.ok,true);assert.equal(p.hydration,75);assert.equal(p.waterStock,0);
 assert.equal(p.lumiAccount.balance,8);assert.equal(p.actionsLeft,3);assert.equal(s.longplay.credits,900);
});
test('manual drinking uses stored water without charging Lumi and rejects a full pet',()=>{
 const s=makeWorld(),p=s.pets[0];p.hydration=60;p.waterStock=1;p.lumiAccount.balance=10;
 assert.equal(E.petDrink(s,p.id).ok,true);assert.equal(p.hydration,100);assert.equal(p.waterStock,0);
 assert.equal(p.lumiAccount.balance,10);assert.equal(p.actionsLeft,3);
 E.ensureLumiEconomy(s);const before=JSON.stringify(s);assert.equal(E.petDrink(s,p.id).ok,false);assert.equal(JSON.stringify(s),before);
});
test('manual drinking cannot borrow central Lumi when personal wallet is short',()=>{
 const s=makeWorld(),p=s.pets[0];p.hydration=30;p.waterStock=0;p.lumiAccount.balance=1;s.sharedWaterStock=0;s.longplay.credits=900;
 E.ensureLumiEconomy(s);const before=JSON.stringify(s);assert.equal(E.petDrink(s,p.id).ok,false);assert.equal(JSON.stringify(s),before);
});

test('pet picker selects the clicked pet and its habitat',()=>{
 const s=makeWorld(),p=s.pets[1];p.habitatId='hab-b';s.habitats.push({id:'hab-b',biome:'crystal',capacity:20,flora:[]});
 const r=E.selectPet(s,p.id);
 assert.equal(r.ok,true);assert.equal(s.selectedPet,p.id);assert.equal(s.activeHabitat,'hab-b');
});
test('manual feed, wash, play, rest and talk actions remain available',()=>{
 const s=makeWorld(),p=s.pets[0];p.actionsLeft=5;
 for(const action of ['feed','wash','play','rest','talk'])assert.equal(E.petCare(s,p.id,action).ok,true,action);
 assert.equal(p.actionsLeft,0);
});
