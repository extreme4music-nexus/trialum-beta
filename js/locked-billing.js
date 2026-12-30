/* Trialum v44 — future Google Play credit packs, deliberately fail-closed in beta. */
(function(root,factory){
 const api=factory(root.TrialumEngine);
 root.TrialumBillingCatalog=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
'use strict';
const PRODUCTS=Object.freeze([
 Object.freeze({id:'trialum.lumi.1000',lumi:1000,displayPrice:'$0.99',usdCents:99}),
 Object.freeze({id:'trialum.lumi.7500',lumi:7500,displayPrice:'$4.99',usdCents:499}),
 Object.freeze({id:'trialum.lumi.30000',lumi:30000,displayPrice:'$10.00',usdCents:1000})
]);
const BETA_LOCKED=true;
const unavailable=()=>({ok:false,code:'payments_disabled_beta',
 message:'Lumi purchases require an adult age signal, Google Play Billing and server-verified purchase receipts. The purchase service is not configured yet.'});
function canPurchase(){return false;}
function attemptPurchase(_s,_id){return unavailable();}
function grantFromClient(_s,_payload){return unavailable();}
function list(){return PRODUCTS.map(p=>({...p,available:false,source:'age-gated-not-configured',localizedPrice:null}));}
const api={PRODUCTS,BETA_LOCKED,list,canPurchase,attemptPurchase,grantFromClient,
 requirements:['Google Play Age Signals must confirm 18+ on this device','Google Play Billing product catalog','trusted backend purchase-token verification',
  'server idempotency and replay prevention','refund and revocation handling',
  'Play policy and family eligibility','locale-specific store pricing and tax']};
if(E){
 E.longplayPayments=Object.freeze({...E.longplayPayments,enabled:false,billingProvider:null,
  verificationRequired:true,products:PRODUCTS,canPurchase,
  purchase:attemptPurchase,grantFromClient});
 E.futureCreditPacks=list;
}
return api;
});
