'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');

test('v47 English Friends profile screen contains no untranslated Macedonian UI',async()=>{
 const dom=new JSDOM('<!doctype html><body></body>',{
  url:'https://appassets.androidplatform.net',runScripts:'outside-only'
 });
 const w=dom.window;
 w.TrialumI18n={language:()=> 'en',t:value=>value};
 w.TrialumLegal={socialAccepted:()=>true};
 w.TrialumAndroid={socialApiUrl:()=> 'https://friends.example',socialCredential:()=> 'A'.repeat(43)};
 w.TrialumMessages={deactivate(){}};
 w.TrialumShared={deactivate(){}};
 w.TrialumPeer={clear(){}};
 w.fetch=async url=>({ok:true,json:async()=>String(url).endsWith('/status')
  ?{ready:true,accountRecoveryEnabled:true,recoveryVersion:1}
  :String(url).endsWith('/me')
   ?{id:'123e4567-e89b-42d3-a456-426614174000',nickname:'TestPet'}
   :{friends:[]}});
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
