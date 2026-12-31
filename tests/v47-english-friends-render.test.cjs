'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const englishLocale=JSON.parse(fs.readFileSync(require.resolve('../locales/en.json'),'utf8'));
const translate=value=>englishLocale.strings?.[value]||englishLocale.words?.[value]||value;

test('v47 English Friends profile screen contains no untranslated Macedonian UI',async()=>{
 const dom=new JSDOM('<!doctype html><body></body>',{
  url:'https://appassets.androidplatform.net',runScripts:'outside-only'
 });
 const w=dom.window;
 w.TrialumI18n={language:()=> 'en',t:translate};
 w.TrialumLegal={socialAccepted:()=>true};
 w.TrialumAndroid={socialApiUrl:()=> 'https://friends.example',socialCredential:()=> 'A'.repeat(43),
  ageSignalsAdultEligible:()=>true,socialForegroundActive:()=>true,
  requestSocialIntegrity:id=>{w.queueMicrotask(()=>w.TrialumSocialIntegrityEvent({requestId:id,status:'ok',token:'integrity-token'}));return true;}};
 w.TrialumSocialIntegrityEvent=event=>w.TrialumSocialEligibilityController.onIntegrityResult(event);
 w.TrialumMessages={deactivate(){}};
 w.TrialumShared={deactivate(){}};
 w.TrialumPeer={clear(){}};
 w.fetch=async url=>{const u=String(url);let payload={};
  if(u.endsWith('/challenge'))payload={challengeId:'challenge-1',nonce:'nonce-1',requestHash:'hash-1',consentVersion:'trialum-social-v47'};
  else if(u.endsWith('/verify'))payload={eligible:true,eligibilityToken:'Y'.repeat(43),expiresAt:new Date(Date.now()+3600000).toISOString()};
  else if(u.endsWith('/status'))payload={ready:true,accountRecoveryEnabled:true,recoveryVersion:1};
  else if(u.endsWith('/me'))payload={id:'123e4567-e89b-42d3-a456-426614174000',nickname:'TestPet'};
  else payload={friends:[]};
  return{ok:true,json:async()=>payload};
 };
 w.eval(fs.readFileSync(require.resolve('../js/social.js'),'utf8'));
 await w.TrialumSocial.init();
 const host=w.document.createElement('div');
 host.innerHTML=w.TrialumSocial.render();
 const text=host.textContent;
 assert.match(text,/Invite a friend/);
 assert.match(text,/Accept an invitation/);
 assert.match(text,/Delete profile and server data/);
 assert.doesNotMatch(text,/[\u0400-\u04ff]{2,}/,'English Friends UI must not contain Macedonian text');
 dom.window.close();
});

test('English Age Signals status gives a useful Play ownership reason',async()=>{
 const dom=new JSDOM('<!doctype html><body></body>',{
  url:'https://appassets.androidplatform.net',runScripts:'outside-only'
 });
 const w=dom.window;
 w.TrialumI18n={language:()=> 'en',t:value=>value};
 w.TrialumLegal={socialAccepted:()=>true};
 w.TrialumAndroid={socialApiUrl:()=> 'https://friends.example',socialCredential:()=> '',
  ageSignalsAdultEligible:()=>false,socialForegroundActive:()=>true};
 w.fetch=async()=>{throw Error('age-unavailable flow must stay local')};
 w.eval(fs.readFileSync(require.resolve('../js/social.js'),'utf8'));
 await w.TrialumSocial.init();
 w.TrialumSocial.setAgeSignal({status:'unavailable',adultEligible:false,errorCode:-9});
 const host=w.document.createElement('div');
 host.innerHTML=w.TrialumSocial.render();
 assert.match(host.textContent,/Status: This app install is not recognized as Google Play-owned/);
 assert.match(host.textContent,/install it from a Play test track or use a Play Console license tester account/i);
 assert.doesNotMatch(host.textContent,/[\\u0400-\\u04ff]{2,}/);
 dom.window.close();
});

test('English locale contains translations for all built-in pet species names',()=>{
 const locale=JSON.parse(fs.readFileSync(require.resolve('../locales/en.json'),'utf8'));
 for(const name of ['Лумира','Кристел','Нубела','Флорикс']){
  assert.ok(locale.words?.[name],`missing English pet species name: ${name}`);
 }
});
