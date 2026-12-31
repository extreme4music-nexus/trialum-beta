'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

function loadHud(){
 const created=[];
 global.TrialumBillingCatalog={list(){return[{id:'demo-pack'}]}};
 global.TrialumEngine={
  PHASE_REQ:[],PHASES:[],
  ensureLongplay(s){s.longplay ||= {credits:321,earned:400,ledger:[]};},
  currentPet(){return null;}
 };
 global.document={
  createElement(tag){
   assert.equal(tag,'dialog');
   const attributes={};
   const dialog={
    style:{},className:'',innerHTML:'',removed:false,
    setAttribute(name,value){attributes[name]=value;},
    addEventListener(){},
    querySelector(){return{focus(){}};},
    showModal(){throw Error('simulated WebView dialog failure');},
    remove(){this.removed=true;},
    get attributes(){return attributes;}
   };
   created.push(dialog);return dialog;
  },
  body:{appendChild(node){this.lastChild=node;}}
 };
 delete require.cache[require.resolve('../js/resource-hud-ui.js')];
 return{api:require('../js/resource-hud-ui.js'),created};
}

test('Lumi HUD has current currency name and opens through fallback when dialog API fails',()=>{
 const {api,created}=loadHud(),world={longplay:{credits:321,earned:400,ledger:[]}};
 world.pets=[{name:'Testling',lumiAccount:{balance:73}}];
 const details=api.describe(world,'credits');
 assert.equal(details.title,'Earned Lumi');
 assert.equal(api.open(world,'credits'),true);
 assert.equal(created.length,1);
 assert.equal(created[0].attributes.open,'');
 assert.equal(created[0].style.position,'fixed');
 assert.match(created[0].innerHTML,/Lumi packs/);
 assert.match(created[0].innerHTML,/personal account/);
 assert.match(created[0].innerHTML,/73/);
 api.close();
 assert.equal(created[0].removed,true);
});
