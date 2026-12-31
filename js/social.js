/* TRIALUM 1.4 v44 opt-in friends. No tracking, no Google requirement.
 * Account credentials are kept only in native Android Keystore-backed storage,
 * NEVER in local game saves, localStorage, backup JSON or shared URLs. */
(function(root){
'use strict';
const native=()=>root.TrialumAndroid||null;
const betaTestBuild=()=>native()?.betaTesterToolsEnabled?.()===true;
const socialAccessAllowed=()=>state.ageAllowed===true&&native()?.ageSignalsAdultEligible?.()===true;
const safe=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const CODE=/^[A-Za-z0-9_-]{43}$/;
const PROFILE_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const state={enabled:false,online:false,ready:false,busy:false,recoveryEnabled:false,identity:null,friends:[],code:'',pending:'',preview:null,nearbyStatus:'',error:'',expiresAt:'',server:'',ageAllowed:false,ageStatus:'unchecked',ageErrorCode:null,socialConsented:false,integrityStatus:'unchecked',eligibilityStatus:'unchecked',foreground:true};
let credential='',changed=()=>{},pendingRecovery=null,eligibilityToken='',eligibilityExpiresAt=0,eligibilityPromise=null,eligibilityGeneration=0,integrityRequestId=0,eligibilityRenewTimer=null;
const integrityWaiters=new Map();
const emit=()=>changed();
function parseCode(text, base=state.server){
  if(typeof text!=='string'||text.length>1024)return '';
  const x=text.trim();
  if(CODE.test(x))return x;
  const rootUrl=String(base||'').trim().replace(/\/$/,'');
  if(rootUrl && /^https:\/\/[a-z0-9.-]+(?::443)?$/i.test(rootUrl)){
    const urls=x.match(/https:\/\/[^\s<>"']+\/invite#[A-Za-z0-9_-]{43}/ig)||[];
    for(const url of urls){try{const u=new URL(url);if(u.origin===rootUrl && u.pathname==='/invite' && CODE.test(u.hash.slice(1)))return u.hash.slice(1);}catch(_){}}
  }
  // Accept only own explicitly registered deep-link scheme; never follow arbitrary URLs.
  const match=/trialum:\/\/invite\/([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/i.exec(x);
  if(match)return match[1];
  const labeled=/(?:^|\n)(?:Код|Code):?\s*([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/i.exec(x);
  return labeled?labeled[1]:'';
}
function setError(e){
  const map={
    invite_invalid_or_expired:'Поканата истекла или веќе е искористена.',
    blocked:'Пријателството не е дозволено.',
    self_invitation:'Ова е твојата сопствена покана.',
    authentication_required:'Профилот не е активен. Потребно е повторно поврзување.',
    rate_limited:'Премногу обиди. Пробај подоцна.',
    social_service_disabled:'Серверот за пријатели сè уште не е активиран.',
    personal_data_blocked:'Не користи вистинско име или контактни податоци. Избери измислен прекар.',
    recovery_unavailable:'Враќањето не е овозможено на серверот. Профилот не е променет.',
    recovery_unavailable_or_invalid:'ID-то или recovery-клучот се невалидни, профилот е избришан или привремено е заклучен.',
    recovery_kit_required:'Не може безбедно да се создаде профил без серверска recovery-функција.',
    secure_storage_unavailable:'Android не успеа безбедно да го зачува токенот на уредот.'
    ,integrity_unavailable:'Play Integrity не е достапен. Провери дека апликацијата е инсталирана преку Play тестирањето и пробај повторно.'
    ,integrity_timeout:'Play Integrity не одговори навреме. Провери ја врската и пробај повторно.'
    ,server_eligibility_unavailable:'Серверот привремено не може да ја потврди дозволата. Профилот не е изменет; пробај повторно.'
    ,server_eligibility_expired:'Серверската дозвола истече. Освежи ја проверката за повторно да се поврзеш.'
    ,server_eligibility_required:'Серверот бара нова проверка на социјалната дозвола.'
    ,eligibility_background:'Социјалните функции се паузирани додека Trialum не се врати во преден план.'
    ,eligibility_stale:'Проверката беше заменета со понова. Пробај повторно.'
    ,eligibility_invalid:'Серверот врати невалидна дозвола. Социјалните функции остануваат исклучени.'
  };
  state.error=map[e?.message]||'Не успеа поврзувањето. Провери интернет и сервер.';
  emit();
}
async function request(path,method='GET',body=null,key=credential,{allowErase=false}={}){
  if(!allowErase&&!state.socialConsented)throw Error('social_consent_required');
  if(!allowErase&&!socialAccessAllowed())throw Error('age_gate_required');
  if(!allowErase&&(!state.foreground||native()?.socialForegroundActive?.()===false))throw Error('eligibility_background');
  if(!state.server)throw Error('social_service_disabled');
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),7000);
  try{
    const res=await fetch(state.server+'/v1/social/'+path,{
      method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(key?{Authorization:'Bearer '+key}:{}),...(!allowErase&&eligibilityToken?{'X-Trialum-Eligibility':eligibilityToken}:{})},
      ...(body?{body:JSON.stringify(body)}:{}),signal:ctrl.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'
    });
    const payload=await res.json().catch(()=>({}));
    if(!res.ok)throw Error(payload.error||'server_unavailable');
    return payload;
  }finally{clearTimeout(timeout);}
}
async function ensureServerEligibility(force=false){
  if(!state.foreground||native()?.socialForegroundActive?.()===false)throw Error('eligibility_background');
  if(!state.socialConsented)throw Error('social_consent_required');
  if(!socialAccessAllowed())throw Error('age_gate_required');
  if(!state.server)throw Error('social_service_disabled');
  if(!force&&eligibilityToken&&eligibilityExpiresAt>Date.now()+60000){state.eligibilityStatus='active';return eligibilityToken;}
  if(eligibilityPromise)return eligibilityPromise;
  const generation=++eligibilityGeneration;
  eligibilityPromise=(async()=>{
    state.eligibilityStatus='checking';state.integrityStatus='checking';emit();
    const endpoint=state.server+'/v1/social/eligibility/';
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
    let challenge;
    try{
      const r=await fetch(endpoint+'challenge',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'social_enable',consentVersion:'trialum-social-v47',packageName:'com.trialum.ziivaiskra',versionCode:47}),
        signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
      challenge=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(challenge.error||'server_eligibility_unavailable');
    }finally{clearTimeout(timeout);}
    if(generation!==eligibilityGeneration||!state.foreground)throw Error('eligibility_stale');
    if(typeof challenge?.challengeId!=='string'||typeof challenge?.nonce!=='string'||
       typeof challenge?.requestHash!=='string'||challenge.consentVersion!=='trialum-social-v47')throw Error('server_eligibility_invalid');
    const nativeBridge=native();
    if(typeof nativeBridge?.requestSocialIntegrity!=='function')throw Error('integrity_unavailable');
    const requestId=++integrityRequestId;
    const tokenPromise=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{integrityWaiters.delete(requestId);reject(Error('integrity_timeout'));},20000);
      integrityWaiters.set(requestId,{resolve,reject,timer,generation});
    });
    if(nativeBridge.requestSocialIntegrity(requestId,challenge.requestHash)!==true){
      const pending=integrityWaiters.get(requestId);if(pending){clearTimeout(pending.timer);integrityWaiters.delete(requestId);}
      throw Error('integrity_unavailable');
    }
    const integrity=await tokenPromise;
    if(generation!==eligibilityGeneration||!state.foreground)throw Error('eligibility_stale');
    state.integrityStatus='passed';
    const verifyController=new AbortController(),verifyTimeout=setTimeout(()=>verifyController.abort(),12000);
    try{
      const r=await fetch(endpoint+'verify',{method:'POST',headers:{'Content-Type':'application/json',...(credential?{Authorization:'Bearer '+credential}:{})},
        body:JSON.stringify({challengeId:challenge.challengeId,nonce:challenge.nonce,integrityToken:integrity.token,consentVersion:'trialum-social-v47'}),
        signal:verifyController.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
      const result=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(result.error||'server_eligibility_unavailable');
      if(result.eligible!==true||!CODE.test(result.eligibilityToken)||!Number.isFinite(Date.parse(result.expiresAt)))throw Error('server_eligibility_invalid');
      if(generation!==eligibilityGeneration||!state.foreground)throw Error('eligibility_stale');
      eligibilityToken=result.eligibilityToken;eligibilityExpiresAt=Date.parse(result.expiresAt);
      state.eligibilityStatus='active';state.error='';scheduleEligibilityRenewal();return eligibilityToken;
    }finally{clearTimeout(verifyTimeout);}
  })().catch(error=>{
    if(generation===eligibilityGeneration){eligibilityToken='';eligibilityExpiresAt=0;state.integrityStatus=error.message.startsWith('integrity')?'unavailable':state.integrityStatus;state.eligibilityStatus=error.message==='server_eligibility_expired'?'expired':'unavailable';}
    throw error;
  }).finally(()=>{if(generation===eligibilityGeneration){eligibilityPromise=null;emit();}});
  return eligibilityPromise;
}
function scheduleEligibilityRenewal(){
  clearTimeout(eligibilityRenewTimer);eligibilityRenewTimer=null;
  if(!eligibilityToken||!state.identity||!state.foreground)return;
  const wait=Math.max(1000,eligibilityExpiresAt-Date.now()-60000);
  eligibilityRenewTimer=setTimeout(()=>{
    eligibilityRenewTimer=null;
    if(!state.foreground||!state.identity)return;
    ensureServerEligibility(true).catch(error=>{
      state.ready=false;state.online=false;
      root.TrialumMessages?.deactivate?.();root.TrialumShared?.deactivate?.();
      setError(error);
    });
  },wait);
}
function setIntegrityResult(result){
  const id=Number(result?.requestId),pending=integrityWaiters.get(id);
  if(!pending||pending.generation!==eligibilityGeneration)return;
  clearTimeout(pending.timer);integrityWaiters.delete(id);
  if(result?.status==='ok'&&typeof result.token==='string'&&result.token.length>0){state.integrityStatus='passed';pending.resolve({token:result.token});}
  else{state.integrityStatus='unavailable';pending.reject(Error('integrity_unavailable'));}
  emit();
}
async function run(fn){
  if(state.busy)return null;
  if(!state.socialConsented){state.error='Прво прочитај и прифати ги условите за социјалните услуги.';emit();return null;}
  if(!socialAccessAllowed()){state.error='Социјалните функции бараат потврден Google Play 18+ сигнал и согласност.';emit();return null;}
  state.busy=true;state.error='';emit();
  try{await ensureServerEligibility();return await fn();}catch(e){setError(e);return null;}
  finally{state.busy=false;emit();}
}
async function init(){
  state.socialConsented=root.TrialumLegal?.socialAccepted?.()===true;
  state.server=String(native()?.socialApiUrl?.()||'').trim().replace(/\/$/,'');
  state.enabled=/^https:\/\/[a-z0-9.-]+(?::443)?$/i.test(state.server);
  state.foreground=native()?.socialForegroundActive?.()!==false;
  state.ageAllowed=native()?.ageSignalsAdultEligible?.()===true;
  state.ageStatus=state.ageAllowed?'adult_signal':'unchecked';
  if(!state.socialConsented){state.online=false;state.ready=false;state.eligibilityStatus='consent_required';emit();return;}
  if(!socialAccessAllowed()){state.online=false;state.ready=false;state.eligibilityStatus='age_required';emit();return;}
  if(!state.foreground){state.online=false;state.ready=false;state.eligibilityStatus='background';emit();return;}
  credential=String(native()?.socialCredential?.()||'');
  if(!CODE.test(credential))credential='';
  const deep=native()?.socialPendingInvite?.();
  if(deep)state.pending=parseCode(deep);
  if(!state.enabled){state.error='Онлајн пријателите ќе се активираат кога серверот ќе добие јавна HTTPS адреса.';emit();return;}
  state.recoveryEnabled=!!(native()?.socialStoreCredential&&native()?.socialShowRecoveryKit&&
    native()?.socialGenerateRecoveryKey&&native()?.socialConfirmPreparedRecovery);
  // The server grants a short lease only after Age Signals + consent + Play Integrity.
  // A fresh install receives an unbound lease which register() binds atomically.
  try{await ensureServerEligibility();const status=await request('status','GET',null,'');
    state.online=status.ready===true;
    state.recoveryEnabled=status.accountRecoveryEnabled===true&&status.recoveryVersion===1;
  }catch(e){state.online=false;state.ready=false;state.recoveryEnabled=false;setError(e);}
  if(state.online)await refresh();
  emit();
}
async function refresh(){
  return run(async()=>{
    if(!credential){state.identity=null;state.friends=[];state.ready=false;return;}
    const me=await request('me');
    const list=await request('friends');
    state.identity=me;state.friends=list.friends||[];state.ready=true;state.online=true;
  });
}
async function register(name){
  return run(async()=>{
    if(!socialAccessAllowed())throw Error('age_gate_required');
    if(!state.enabled||!native()?.socialStoreCredential)throw Error('social_service_disabled');
    const nickname=String(name||'').trim();
    const privacy=root.TrialumPrivacyGuard?.inspect?.(nickname)||{};
    if(privacy.blocked)throw Error('personal_data_blocked');
    const source='Користи само измислен прекар. Прекарот и имињата на милениците може да се испратат до социјалниот сервер на Trialum и да им се прикажат на прифатените пријатели. Не внесувај вистинско име, контактни податоци, училиште или локација. Автоматската проверка не може да го препознае секое вистинско име. Продолжи?';
    const warning=root.TrialumI18n?.t?.(source)||source;
    if(!root.confirm?.(warning))return null;
    // Fail closed with older servers: profile registration without recovery
    // would leave users permanently locked out after an uninstall.
    const support=await request('status','GET',null,'');
    if(support.accountRecoveryEnabled!==true||support.recoveryVersion!==1||
       !native()?.socialShowRecoveryKit)throw Error('recovery_kit_required');
    const response=await request('register','POST',{nickname,nicknamePrivacyConfirmed:true});
    const secret=response.credential;
    if(!CODE.test(secret)||!PROFILE_ID.test(response.id)||!CODE.test(response.recoveryKey))
      throw Error('recovery_kit_required');
    if(!native().socialStoreCredential(secret)){
      await request('account','DELETE',null,secret).catch(()=>{});
      throw Error('secure_storage_unavailable');
    }
    credential=secret;state.identity={id:response.id,nickname:response.nickname};
    state.ready=true;state.online=true;state.recoveryEnabled=true;
    // Native Dialog is screenshot-protected, not part of the HTML world.
    // The code is never persisted in the encrypted game archive or web storage.
    native().socialShowRecoveryKit(response.id,response.recoveryKey);
    const list=await request('friends');state.friends=list.friends||[];
    return state.identity;
  });
}
// A currently authenticated owner can rotate/reissue a lost kit. Pre-v44
// accounts must use this on their existing device before uninstalling.
async function issueRecoveryKit(){
 return run(async()=>{
  if(!state.identity||!credential||!state.recoveryEnabled||
     !native()?.socialShowRecoveryKit)throw Error('recovery_unavailable');
  const en=root.TrialumI18n?.language?.()==='en';
  if(!root.confirm?.(en?
   'Generate a NEW recovery key? Your previous recovery key will immediately stop working. Save the new key in the protected screen.':
   'Да создадеме НОВ recovery-клуч? Претходниот веднаш ќе престане да важи. Зачувај го новиот клуч од заштитениот прозорец.'))return null;
  const kit=await request('recovery/issue','POST',{confirm:true});
  if(!PROFILE_ID.test(kit.id)||!CODE.test(kit.recoveryKey)||kit.id!==state.identity.id)
    throw Error('recovery_unavailable');
  native().socialShowRecoveryKit(kit.id,kit.recoveryKey);
  return true;
 });
}
// Phase 1: display a NEW 256-bit key in native secure UI BEFORE changing
// anything on the server. The user confirms that it is saved.
function startRecovery(id,key){
 if(state.busy||!state.socialConsented||!socialAccessAllowed())return false;
 if(!state.recoveryEnabled||!native()?.socialGenerateRecoveryKey||
   !native()?.socialConfirmPreparedRecovery||!native()?.socialStoreCredential){
  state.error='Безбедното враќање не е достапно во оваа верзија на Android.';
  emit();return false;
 }
 if(!PROFILE_ID.test(id)||!CODE.test(key)){
  state.error='Внеси валиден профил ID и целосен таен recovery-клуч.';
  emit();return false;
 }
 if(state.identity){
  state.error='Прво исклучи го постојниот активен профил на овој уред.';
  emit();return false;
 }
 const en=root.TrialumI18n?.language?.()==='en';
 if(!root.confirm?.(en?
  'Restore this server profile? The previous device will be signed out. Your local world will NOT be replaced.':
  'Да го вратиш овој серверски профил? Претходниот уред ќе биде одјавен. Локалниот свет НЕ се заменува.'))return false;
 const next=String(native().socialGenerateRecoveryKey()||'');
 if(!CODE.test(next)||next===key)return false;
 pendingRecovery={id,oldKey:key,nextKey:next,expires:Date.now()+300000};
 state.error='';emit();
 native().socialConfirmPreparedRecovery(id,next);
 return true;
}
// Called ONLY after the user acknowledges the newly displayed kit. This is
// an additional safety step, not a claim of independent server-side MFA.
async function acceptPreparedRecovery(id,newKey){
 const pending=pendingRecovery;
 pendingRecovery=null;
 if(!pending||Date.now()>pending.expires||pending.id!==id||
   pending.nextKey!==newKey)return null;
 return run(async()=>{
  const restored=await request('recovery/restore','POST',{
   id:pending.id,recoveryKey:pending.oldKey,nextRecoveryKey:pending.nextKey
  },'');
  if(restored.id!==pending.id||!CODE.test(restored.credential)||!restored.recoveryKitRotated)
    throw Error('recovery_unavailable');
  if(!native().socialStoreCredential(restored.credential)){
   // Old and new recovery keys were already shown before the transaction;
   // the user can retry. Never pretend credentials were saved.
   throw Error('secure_storage_unavailable');
  }
  credential=restored.credential;
  state.identity={id:restored.id,nickname:restored.nickname};
  state.online=true;state.ready=true;
  const friends=await request('friends');state.friends=friends.friends||[];
  return state.identity;
 });
}
root.TrialumRecoveryKitAccepted=(id,key)=>{acceptPreparedRecovery(id,key);};

function requestAgeCheck(){
  
  if(!state.socialConsented){state.error='Прво прочитај и прифати ги условите за социјалните услуги.';emit();return false;}
  if(!native()?.requestAgeSignals){state.ageStatus='unavailable';state.error='За безбедна потврда е потребна официјалната Android апликација од Google Play.';emit();return false;}
  state.ageAllowed=false;state.online=false;state.ready=false;state.identity=null;state.friends=[];
  root.TrialumMessages?.deactivate?.();root.TrialumShared?.deactivate?.();root.TrialumPeer?.clear?.();native()?.nearbyStop?.();
  state.error='';state.ageStatus='checking';emit();native().requestAgeSignals();return true;
}
function setAgeSignal(result){
  
  if(!state.socialConsented){state.ageAllowed=false;state.ageStatus='social_consent_required';state.online=false;state.ready=false;emit();return;}
  const eligible=result?.status==='adult_signal'&&result?.adultEligible===true&&native()?.ageSignalsAdultEligible?.()===true;
  state.ageAllowed=eligible;state.ageStatus=eligible?'adult_signal':String(result?.status||'unavailable');
  state.ageErrorCode=Number.isInteger(Number(result?.errorCode))?Number(result.errorCode):null;
  if(!eligible){state.online=false;state.ready=false;state.identity=null;state.friends=[];root.TrialumMessages?.deactivate?.();root.TrialumShared?.deactivate?.();root.TrialumPeer?.clear?.();native()?.nearbyStop?.();state.error='Социјалните функции остануваат заклучени: не е споделен сигнал за возрастна група 18+.';emit();return;}
  state.ageErrorCode=null;state.error='';emit();return init();
}
function setForeground(active){
  const wasForeground=state.foreground;
  state.foreground=active===true;
  if(!state.foreground){
    eligibilityGeneration++;eligibilityToken='';eligibilityExpiresAt=0;eligibilityPromise=null;
    clearTimeout(eligibilityRenewTimer);eligibilityRenewTimer=null;
    for(const [id,pending] of integrityWaiters){clearTimeout(pending.timer);integrityWaiters.delete(id);pending.reject(Error('eligibility_background'));}
    state.online=false;state.ready=false;state.eligibilityStatus='background';
    root.TrialumMessages?.deactivate?.();root.TrialumShared?.deactivate?.();root.TrialumPeer?.clear?.();native()?.nearbyStop?.();emit();return;
  }
  if(wasForeground)return;
  state.eligibilityStatus='checking';emit();
  if(state.socialConsented&&socialAccessAllowed())init();
}
function eligibilityHeaders(){
  if(!state.foreground||!eligibilityToken||eligibilityExpiresAt<=Date.now())return {};
  return {'X-Trialum-Eligibility':eligibilityToken};
}
const SocialEligibilityController=Object.freeze({
  isAllowed:()=>state.foreground&&socialAccessAllowed()&&state.socialConsented&&
    state.eligibilityStatus==='active'&&eligibilityExpiresAt>Date.now(),
  isReady:()=>state.foreground&&socialAccessAllowed()&&state.socialConsented&&
    state.eligibilityStatus==='active'&&eligibilityExpiresAt>Date.now()&&state.ready&&!!state.identity,
  headers:eligibilityHeaders,
  onForeground:setForeground,
  onAgeSignal:setAgeSignal,
  onIntegrityResult:setIntegrityResult,
  renew:async()=>{eligibilityToken='';eligibilityExpiresAt=0;return init();},
  snapshot:()=>({foreground:state.foreground,consent:state.socialConsented,
    age:state.ageStatus,integrity:state.integrityStatus,eligibility:state.eligibilityStatus,
    ready:state.ready})
});
root.TrialumSocialEligibilityController=SocialEligibilityController;
async function invite(){
  return run(async()=>{
    if(!credential)throw Error('authentication_required');
    const data=await request('invites','POST');
    state.code=data.code;state.expiresAt=data.expiresAt;
    return data.code;
  });
}
async function revokeInvite(){
  return run(async()=>{await request('invites','DELETE');state.code='';state.expiresAt='';return true;});
}
async function preview(raw=state.pending){
  return run(async()=>{
    const code=parseCode(raw);
    if(!code)throw Error('invalid_invite');
    if(!credential)throw Error('authentication_required');
    state.pending=code;
    const v=await request('invites/preview','POST',{code});
    state.preview=v.inviter;
    return v;
  });
}
async function accept(){
  return run(async()=>{
    if(!state.preview||!CODE.test(state.pending))throw Error('invalid_invite');
    const reply=await request('invites/accept','POST',{code:state.pending});
    state.pending='';state.preview=null;state.code='';
    const list=await request('friends');state.friends=list.friends||[];
    return reply;
  });
}
async function remove(id,block=false){
  return run(async()=>{
    if(!/^[0-9a-f-]{36}$/i.test(id))throw Error('invalid_friend');
    await request('friends/'+id+(block?'/block':''),block?'POST':'DELETE');
    const list=await request('friends');state.friends=list.friends||[];
    return true;
  });
}
async function deleteAccount(){
  return run(async()=>{
    await request('account','DELETE');
    native()?.pushDisable?.();
    native()?.socialClearCredential?.();
    credential='';state.identity=null;state.ready=false;state.friends=[];state.code='';state.preview=null;state.pending='';
    return true;
  });
}
function receive(raw){const code=parseCode(raw);if(!code)return false;state.pending=code;state.preview=null;emit();return true;}
// Share sheets / Android intents are OUTSIDE the WebView DOM translator.
// Explicitly translate these messages in the selected UI language instead
// of sending fixed Macedonian text to an English-speaking friend.
function inviteMessage(code=state.code,server=state.server){
  if(!CODE.test(code))return '';
  const translate=value=>root.TrialumI18n?.t?.(value)||value;
  const link=String(server).replace(/\/$/,'')+'/invite#'+code;
  return '🐾 '+translate('ТРИАЛУМ — покана за пријателство')+'\n'+
    translate('Отвори ја поканата:')+' '+link+
    '\n'+translate('Ако линкот не се отвори, внеси го кодот:')+'\n'+code+
    '\n'+translate('Поканата важи 15 минути.');
}
function share(){
  if(!CODE.test(state.code))return false;
  const message=inviteMessage();
  if(native()?.shareText){native().shareText(message);return true;}
  if(navigator.share){navigator.share({title:root.TrialumI18n?.t?.('ТРИАЛУМ покана')||'ТРИАЛУМ покана',text:message}).catch(()=>{});return true;}
  return false;
}
function inviteLink(){return CODE.test(state.code)?state.server+'/invite#'+state.code:'';}
function nearbyEvent(event){
  if(!event || typeof event!=='object')return;
  state.nearbyStatus=String(event.message||'').slice(0,120);
  if(event.kind==='invite' && receive(String(event.message||''))){
    preview().catch(()=>{});
  }
  emit();
}
function ageStatusText(english){
  const code=Number(state.ageErrorCode);
  const errorMessages={
    '-1':english?'Play Age Signals API unavailable. Update Google Play.':'Play Age Signals API не е достапен. Ажурирај го Google Play.',
    '-2':english?'Google Play Store is missing or disabled.':'Google Play Store недостасува или е исклучен.',
    '-3':english?'No network connection. Check your connection and retry.':'Нема мрежна врска. Провери ја врската и пробај повторно.',
    '-4':english?'Google Play Services is missing or out of date.':'Google Play Services недостасува или е застарен.',
    '-5':english?'Google Play could not connect to the Age Signals service. Retry shortly.':'Google Play не можеше да се поврзе со Age Signals. Пробај повторно.',
    '-6':english?'Update the Google Play Store app.':'Ажурирај ја апликацијата Google Play Store.',
    '-7':english?'Update Google Play Services.':'Ажурирај го Google Play Services.',
    '-8':english?'Temporary device error. Retry once.':'Привремена грешка на уредот. Пробај уште еднаш.',
    '-9':english?'This app install is not recognized as Google Play-owned. Install it from a Play test track or use a Play Console license tester account.':'Оваа инсталација не е препознаена како инсталирана преку Google Play. Инсталирај од Play тест-канал или користи Google-акаунт додаден како License Tester.',
    '-10':english?'This build uses an outdated Age Signals SDK. Update the app.':'Овој билд користи застарен Age Signals SDK. Ажурирај ја апликацијата.',
    '-11':english?'Age Signals does not support this device type.':'Age Signals не го поддржува овој вид уред.',
    '-100':english?'Google Play returned an internal Age Signals error. Retry later.':'Google Play врати внатрешна Age Signals грешка. Пробај подоцна.'
  };
  if(state.ageStatus==='adult_signal')return english?'Google Play reports an age range of 18 or older':'Google Play пријавува возрастна група 18+';
  if(state.ageStatus==='checking')return english?'Checking…':'Се проверува…';
  if(state.ageStatus==='not_shared')return english?'Google Play did not share an age signal':'Google Play не сподели возрасен сигнал';
  if(state.ageStatus==='verification_required')return english?'Complete the age step in Google Play and try again':'Заврши ја проверката за возраст во Google Play и пробај повторно';
  if(state.ageStatus==='restricted')return english?'Google Play did not confirm an eligible 18+ age range':'Google Play не потврди дозволена возрастна група 18+';
  if(state.ageStatus==='unavailable'){
    const detail=errorMessages[String(code)]||(english?'Age Signals unavailable. Check Google Play and retry.':'Age Signals не е достапен. Провери го Google Play и пробај повторно.');
    return detail;
  }
  return english?'Age signal not checked':'Возрасниот сигнал не е проверен';
}
function render(){
  const english=root.TrialumI18n?.language?.()==='en';
  const tx=(mk,en)=>english?en:mk;
  const betaBuild=betaTestBuild();
  const label=state.online?(english?'Connected to the Friends server':'Поврзано со серверот за пријатели'):(state.enabled?(state.identity?(english?'The server is currently unavailable':'Серверот моментално е недостапен'):(english?'Connect to the Friends server voluntarily':'Поврзи се доброволно со серверот за пријатели')):(english?'The online server is not configured for this version':'Онлајн серверот не е конфигуриран за оваа верзија'));
  let html='<section class="social-hub"><div class="social-header"><span class="social-icon">🤝</span><div><h2>'+(english?'Friends':'Пријатели')+'</h2><p class="small subtle">'+safe(label)+'</p></div></div>';
  html+='<p class="desc">'+(english?'Invite a friend with a link. A Google profile is not required to play offline. Your chosen nickname and selected pet details may be shown to friends you accept; never share real-world personal information. Your own world remains available offline.':'Покани пријател со еден линк. Google профил не е задолжителен за основната игра. Прекарот и избраните детали за миленичето може да им се прикажат на прифатените пријатели; не споделувај вистински лични податоци. Сопствениот свет работи и офлајн.')+'</p>';
  if(!state.socialConsented){
    html+='<article class="card social-consent" aria-labelledby="socialConsentTitle"><h3 id="socialConsentTitle">'+(english?'Before enabling Friends and social services':'Пред да ги вклучиш Пријатели и социјалните услуги')+'</h3>'+
      (english?'<p>Friends is optional. The offline game remains available if you choose “Not now”. Social features are optional and require current consent. Age Signals may be requested on this device. Social access requires a valid 18+ age-range signal. Trialum does not receive your Google email, date of birth or exact age. Only predefined player-to-player phrases are available; custom messages are disabled.</p><h4>What the service processes</h4><ul><li>Your random social profile ID, chosen nickname, friend links and invitations are sent to the Trialum social server to operate the social profile. Accepted friends may see the nickname and selected pet/profile details; shared-room members can see room activity and pet presence.</li><li>Only reviewed preset phrases are sent between players. They travel over HTTPS, are processed by the Trialum server, and are not end-to-end encrypted. The sender, recipient and service operator can access them while relayed. Message records expire within 7 days. Safety reports may be kept for up to 30 days.</li><li>Age Signals may be requested on this device. Social access requires a valid 18+ age-range signal. Trialum does not receive your Google email, date of birth or exact age.</li><li>Nearby friend discovery uses Android nearby-device permissions only when you start that action; Trialum does not collect location from it. If you separately enable push, Firebase receives a device push token for generic notifications; message text and friend names are not included in notification payloads. Android asks permission separately.</li><li>Your offline game save and local AI pet memories are not sent to the social server.</li><li>For optional account recovery, Trialum stores a one-way keyed verifier linked to your pseudonymous social ID. Your full recovery key is shown once on your device and is not stored as plaintext by the server or included in any game backup. After recovery, the old key and old device login are revoked. This does not restore the local world.</li></ul><h4>Safety and choices</h4><p>Do not share real names, email, phone, address, school, passwords, verification codes or precise location. Automated filters can miss personal information; other players may see content you send. You can block/report users, delete your social profile, or turn off social access on this device. Turning access off does not itself delete the server profile. Read the full <a href="https://dedopero.servegame.com/privacy-policy">Privacy Policy</a> and <a href="https://dedopero.servegame.com/user-agreement">User Agreement</a>.</p><p>Trialum social messages are not private from the service operator while relayed. Do not use them for sensitive or confidential information.</p>':
      '<p>Пријатели се опционални. Офлајн играта останува достапна ако избереш „Не сега“. Социјалните функции се изборни и бараат тековна согласност. Age Signals може да биде побаран на овој уред. За социјален пристап е потребен валиден сигнал за возрастна група 18+. Trialum не ја добива твојата Google е-пошта, датумот на раѓање или точната возраст. Достапни се само однапред подготвени пораки меѓу играчи; слободниот текст е исклучен.</p><h4>Кои податоци ги обработува услугата</h4><ul><li>Твојот случаен социјален ID, избраниот прекар, пријателствата и поканите се испраќаат до Trialum социјалниот сервер за да работи профилот. Прифатените пријатели може да го видат прекарот и избраните детали за миленичето/профилот; членовите на заедничката игротека може да ја видат активноста и присуството на миленичето.</li><li>Меѓу играчите се испраќаат само однапред подготвени фрази. Тие се пренесуваат преку HTTPS, ги обработува Trialum серверот и не се end-to-end шифрирани. Испраќачот, примачот и операторот на услугата може да ги видат при пренос. Записите истекуваат најдоцна за 7 дена. Безбедносните пријави може да се чуваат до 30 дена.</li><li>Age Signals може да биде побаран на овој уред. За социјален пристап е потребен валиден сигнал за возрастна група 18+. Trialum не ја добива твојата Google е-пошта, датумот на раѓање или точната возраст.</li><li>Пронаоѓањето близок пријател користи Android дозволи за блиски уреди само кога самиот ќе ја активираш функцијата; Trialum не собира локација од неа. Ако посебно ги вклучиш push известувањата, Firebase добива токен за уредот за испраќање општи известувања; текстот на пораките и имињата на пријателите не се во payload-от. Android бара дозвола посебно.</li><li>Офлајн зачувувањето и локалните AI-мемории на милениците не се испраќаат до социјалниот сервер.</li><li>За опционално враќање на профилот, Trialum чува само криптографски проверувач поврзан со твоето социјално ID. Целиот recovery-клуч се прикажува еднаш на уредот, не се чува како читлив текст на серверот и не влегува во бекапот. По враќање стариот клуч и старата најава се поништуваат. Локалниот свет се враќа од посебен бекап.</li></ul><h4>Безбедност и избор</h4><p>Не споделувај вистинско име, е-пошта, телефон, адреса, училиште, лозинка, код за потврда или точна локација. Автоматските филтри може да пропуштат лични податоци; другите играчи може да ја видат содржината што ја испраќаш. Можеш да блокираш/пријавиш корисници, да го избришеш социјалниот профил или да го исклучиш социјалниот пристап на овој уред. Исклучувањето само по себе не го брише серверскиот профил. Прочитај ги целосните <a href="https://dedopero.servegame.com/privacy-policy">Правила за приватност</a> и <a href="https://dedopero.servegame.com/user-agreement">Услови за користење</a>.</p><p>Пораките на Trialum не се приватни од операторот на услугата додека се пренесуваат. Не користи ги за чувствителни или доверливи информации.</p>')+
      '<label class="legal-check"><input id="socialConsentCheck" type="checkbox"><span>'+(english?'I understand the data and safety information and voluntarily enable Friends, shared play and messages.':'Ги разбирам податоците и безбедносните информации и доброволно ги вклучувам Пријатели, заедничката игротека и пораките.')+'</span></label><div class="btn-line"><button data-do="socialConsentLater">'+(english?'Not now':'Не сега')+'</button><button id="socialConsentEnable" class="primary" data-do="socialConsentAccept" disabled>'+(english?'I agree and enable social services':'Се согласувам и ги вклучувам социјалните услуги')+'</button></div><p class="small subtle">'+(english?'Your choice is stored only on this device and is not sent to Trialum.':'Изборот се чува само на овој уред и не се испраќа до Trialum.')+'</p></article>';
    return html+'</section>';
  }
  if(!socialAccessAllowed()){
    html+='<div class="card"><h3>🔒 '+tx('Социјалните функции се заклучени','Social features are locked')+'</h3><p class="desc">'+tx('За онлајн социјални функции Google Play мора да сподели возрастна група 18+. Изворот може да е самопријавена возраст; тоа не е независна проверка на идентитет. Не бараме датум на раѓање, Google е-пошта или документ. Детски управуван, помлад, одбиен или непознат профил останува офлајн. Ако сигналот не е достапен, основната игра продолжува офлајн.','For online social features, Google Play must share an age range of 18+. The signal may be based on self-reported age and is not an independent identity check. We do not request a date of birth, Google email or identity document. Child-managed, underage, declined or unknown profiles remain offline. If the signal is unavailable, the core game remains available offline.')+'</p>'+
      '<button class="primary" data-do="socialAgeCheck"'+(state.ageStatus==='checking'?' disabled':'')+'>🛡️ '+tx('Провери возраст со Google Play','Check age with Google Play')+'</button>'+
      '<p class="small subtle">'+tx('Статус:','Status:')+' '+safe(ageStatusText(english))+'</p>'+
      (credential?'<p class="small">'+tx('Постоен социјален профил е сочуван, но не се поврзува додека проверката не дозволи пристап.','Your existing social profile is preserved but will not connect until the check allows access.')+'</p>':'')+'</div>';
    if(state.error)html+='<div class="notice social-warning" role="status">'+safe(root.TrialumI18n?.t?.(state.error)||state.error)+'</div>';
    html+='<div class="btn-line"><button data-do="socialConsentDisable">'+tx('Исклучи социјални услуги на овој уред','Turn off social services on this device')+'</button></div>';
    return html+'</section>';
  }
  if(state.error)html+='<div class="notice social-warning" role="status">'+safe(root.TrialumI18n?.t?.(state.error)||state.error)+'</div>';
  if(!state.enabled){html+='<div class="notice">🔒 '+tx('Заедничките пријателства ќе бидат достапни кога ќе се поврзе безбедната HTTPS адреса. Дотогаш твоите миленици остануваат локално зачувани.','Shared social features will be available when the secure HTTPS server is connected. Until then, your pets remain saved locally.')+'</div>';}
  else if(!state.identity){
    html+='<div class="card social-hero"><h3>✨ '+tx('Создај приватен профил за дружба','Create a private social profile')+'</h3>'+
      '<p class="desc">'+tx('Користи измислен прекар, не вистинско име, контакт, училиште или локација. Пријателството се воспоставува само со двострана потврда. Таен клуч се чува во Android Keystore, не во светот или JSON бекап.','Use an invented nickname, not a real name, contact details, school or location. A friendship is created only after both players confirm. A secret key is stored in Android Keystore, not in your world or JSON backup.')+'</p>'+
      '<label for="socialNick">'+tx('Име во играта','In-game name')+'</label><input id="socialNick" maxlength="32" autocomplete="off" placeholder="'+tx('Чувар на искра','Spark Keeper')+'">'+
      '<div class="btn-line"><button class="primary" data-do="socialRegister"'+(state.busy||!state.recoveryEnabled?' disabled':'')+'>'+
        (english?'Create profile':'Создај профил')+'</button></div>'+
      (!state.recoveryEnabled?'<p class="notice">'+(english?
       'Safe account recovery requires the updated private server. Registration is paused until the server upgrade.':
       'За безбедно враќање е потребен новиот приватен сервер. Регистрацијата е привремено паузирана.')+'</p>':'')+
      '</div><div class="card social-recovery" data-no-translate>'+
      '<h3>🔐 '+(english?'Restore existing social profile':'Врати постоен социјален профил')+'</h3>'+
      '<p class="small">'+(english?
       'Use the unique ID and one-time recovery secret saved during your previous installation. Restoring keeps Friends, group credits, purchases and room ownership on the server. It does not restore the local world — use the separate encrypted backup for that.':
       'Внеси го единственото ID и тајниот клуч од претходната инсталација. Се враќаат серверските пријатели, заедничките кредити, справите и сопственоста. Локалниот свет се враќа од посебниот шифриран бекап.')+'</p>'+
      '<label for="socialRestoreId">'+(english?'Profile ID':'ID на профилот')+'</label>'+
      '<input id="socialRestoreId" inputmode="text" maxlength="36" autocomplete="off" spellcheck="false" autocapitalize="off">'+
      '<label for="socialRestoreSecret">'+(english?'Secret recovery key':'Таен recovery-клуч')+'</label>'+
      '<input id="socialRestoreSecret" type="password" maxlength="43" autocomplete="off" spellcheck="false" autocapitalize="off">'+
      '<button class="primary" data-do="socialRestoreStart"'+(state.busy||!state.recoveryEnabled?' disabled':'')+'>'+
       (english?'Restore server profile':'Врати серверски профил')+'</button>'+
      '<p class="small subtle">'+(english?
       'Never share this key. A new key will be shown BEFORE recovery replaces the old one.':
       'Не го споделувај клучот. Пред враќањето ќе се прикаже НОВ клуч што треба да го зачуваш.')+'</p></div>';
  }else{
    html+='<div class="social-identity"><span>👤 '+safe(state.identity.nickname)+'</span><span class="tag">'+tx('Приватен профил','Private profile')+'</span></div>'+
      '<div class="card social-account-id"><h3>🔐 '+(english?'Your unique social ID':'Твоето единствено социјално ID')+'</h3>'+
      '<p class="desc">'+(english?'Keep your ID and recovery key separately. Your ID is NOT a password.':'Чувај го ID-то одделно од recovery-клучот. ID-то НЕ е лозинка.')+'</p>'+
      '<code>'+safe(state.identity.id)+'</code><div class="btn-line"><button data-do="socialCopyId">'+(english?'Copy ID':'Копирај ID')+'</button>'+
      '<button data-do="socialRecoveryIssue"'+(!state.recoveryEnabled||state.busy?' disabled':'')+'>'+
       (english?'Generate NEW recovery kit':'Создај НОВ recovery-клуч')+'</button></div>'+
      '<p class="small subtle">'+(english?'This key is shown only when created. Saving another kit invalidates the previous one.':
       'Клучот се прикажува само при создавање. Новиот клуч го поништува стариот.')+'</p></div>'+
      '<div class="cards"><div class="card social-hero"><h3>📤 '+tx('Покани пријател','Invite a friend')+'</h3><p class="desc">'+tx('Прати покана преку Android споделување. Важи 15 минути.','Send an invitation using Android sharing. It expires in 15 minutes.')+'</p>'+
      '<button class="primary" data-do="socialInvite"'+(state.busy?' disabled':'')+'>'+tx('Создај покана','Create invitation')+'</button>'+
      (state.code?'<div class="social-code"><span>'+safe(state.code.slice(0,7))+'…</span><button data-do="socialShare">'+tx('Сподели','Share')+'</button><button data-do="socialCopy">'+tx('Копирај','Copy')+'</button><button data-do="socialRevoke">'+tx('Поништи','Revoke')+'</button></div>':'')+'</div>'+
      '<div class="card"><h3>📥 '+tx('Прифати покана','Accept an invitation')+'</h3><p class="desc">'+tx('Допрете линк или залепете го краткиот код.','Open an invitation link or paste its short code.')+'</p>'+
      '<label for="socialCode">'+tx('Код или TRIALUM линк','Code or TRIALUM link')+'</label><textarea id="socialCode" class="signal-box" rows="2" maxlength="1024" placeholder="'+tx('Внеси код','Enter code')+'">'+safe(state.pending)+'</textarea>'+
      '<button data-do="socialPreview"'+(state.busy?' disabled':'')+'>'+tx('Провери покана','Review invitation')+'</button>'+
      (state.preview?'<div class="social-confirm">👋 '+tx('Покана од','Invitation from')+' <b>'+safe(state.preview.nickname)+'</b><div class="btn-line"><button class="primary" data-do="socialAccept">✓ '+tx('Прифати','Accept')+'</button><button data-do="socialDecline">'+tx('Откажи','Decline')+'</button></div></div>':'')+'</div></div>';
    html+='<div class="card social-nearby"><h3>📡 '+tx('Пријател во близина','Nearby friend')+'</h3>'+
      '<p class="desc">'+tx('Само ако двајцата доброволно ја активирате опцијата. Android ќе побара дозволи за Bluetooth/блиски уреди. Споредете го кодот на двата телефона пред да прифатите. Не се собира локација.','Use this only when both players choose to start it. Android will request Bluetooth/nearby-device permissions. Compare the code on both phones before accepting. No location is collected.')+'</p>'+
      '<div class="btn-line"><button data-do="socialNearbyHost"'+(state.busy?' disabled':'')+'>📡 '+tx('Испрати во близина','Broadcast nearby')+'</button>'+
      '<button data-do="socialNearbyScan"'+(state.busy?' disabled':'')+'>🔎 '+tx('Пронајди близок','Find nearby')+'</button>'+
      '<button data-do="socialNearbyStop">✕ '+tx('Запри пребарување','Stop searching')+'</button></div>'+
      (state.nearbyStatus?'<p class="small" role="status">'+safe(state.nearbyStatus)+'</p>':'')+
      '</div>';
    html+='<div class="card"><div class="social-header"><h3>🐾 '+tx('Мои пријатели','My friends')+' ('+state.friends.length+')</h3><button data-do="socialRefresh">'+tx('Освежи','Refresh')+'</button></div>'+
      (state.friends.length?state.friends.map(f=>'<div class="friend-item social-friend"><b>👋 '+safe(f.nickname)+'</b><div class="btn-line">'+
       '<button data-do="socialRemove" data-id="'+safe(f.id)+'">'+tx('Отстрани','Remove')+'</button><button data-do="socialBlock" data-id="'+safe(f.id)+'">'+tx('Блокирај','Block')+'</button></div></div>').join(''):'<p class="subtle">'+tx('Сè уште немаш пријатели. Испрати ја првата покана!','You do not have any friends yet. Send the first invitation!')+'</p>')+'</div>'+
      '<p class="small subtle">'+tx('Посетите во домот, заедничката игротека и пораките се дел од 1.4 v44. Известувањата за пораки ќе се проверат по LW.','Home visits, the shared playground and messages are part of 1.4 v44. Message notifications will be reviewed after LW.')+'</p>'+
      '<p class="small subtle">'+tx('Ова ги брише серверскиот профил за Пријатели и неговите поврзани социјални податоци; локалниот свет и зачувувањата остануваат на уредот. Бришењето на апликацијата само по себе не го брише онлајн профилот. Избриши го профилот тука пред деинсталација. Надворешниот веб-тек за бришење се подготвува одделно.','This deletes your Friends server profile and its associated social data. Your local world and saves remain on this device. Uninstalling the app does not delete your online profile. Delete the profile here before uninstalling. The external account-deletion flow is being prepared separately.')+'</p>'+
      '<div class="btn-line"><button data-do="socialDelete">'+tx('Избриши профил и серверски податоци','Delete profile and server data')+'</button></div>';
  }
  if(betaBuild&&!state.ageAllowed){
    html+='<div class="card beta-age-check"><h3>🧪 '+(english?'Beta tester tools':'Бета-тестерски алатки')+'</h3><p class="small">'+(english?'Internal tester tools do not bypass Age Signals. Social features stay locked until Google Play reports an eligible 18+ range and current consent is present.':'Бета-тестерските алатки не го заобиколуваат Age Signals. Социјалните функции остануваат заклучени додека Google Play не пријави дозволена возрастна група 18+ и не постои тековна согласност.')+'</p><button data-do="socialAgeCheck"'+(state.ageStatus==='checking'?' disabled':'')+'>'+(english?'Check Age Signals':'Провери Age Signals')+'</button><p class="small subtle">'+safe(state.ageStatus==='checking'?'Checking…':state.ageStatus)+'</p></div>';
  }
  html+='<div class="card social-consent-control"><h3>'+(english?'Your consent':'Твоја согласност')+'</h3><p class="small subtle">'+(english?'Social services are enabled only on this device. Turning them off stops further network use here; the server profile remains until you delete it using the delete button.':'Социјалните услуги се вклучени само на овој уред. Исклучувањето ја запира понатамошната мрежна употреба тука; серверскиот профил останува сè додека не го избришеш преку копчето за бришење.')+'</p><button data-do="socialConsentDisable">'+(english?'Turn off social services on this device':'Исклучи социјални услуги на овој уред')+'</button></div>';
  return html+'</section>';
}
async function setSocialConsent(enabled){
  if(enabled){if(!root.TrialumLegal?.grantSocialConsent?.())return false;state.socialConsented=true;state.error='';await init();emit();return true;}
  if(root.TrialumLegal?.revokeSocialConsent?.()!==true)return false;state.socialConsented=false;state.ageAllowed=false;state.ageStatus='social_consent_required';state.online=false;state.ready=false;state.identity=null;state.friends=[];state.code='';state.preview=null;
  root.TrialumMessages?.deactivate?.();root.TrialumShared?.deactivate?.();root.TrialumPeer?.clear?.();native()?.nearbyStop?.();emit();return true;
}
root.TrialumSocial={init,refresh,register,startRecovery,acceptPreparedRecovery,issueRecoveryKit,invite,revokeInvite,preview,accept,remove,deleteAccount,receive,share,inviteLink,nearbyEvent,render,parseCode,requestAgeCheck,setAgeSignal,setSocialConsent,isAdultAllowed:()=>state.ageAllowed,isSocialAllowed:()=>socialAccessAllowed()&&state.socialConsented,isSocialProfileActive:()=>socialAccessAllowed()&&state.socialConsented&&state.ready&&!!state.identity,
 setPending(value){state.pending=parseCode(value);state.preview=null;emit();},clearPreview(){state.preview=null;state.pending='';emit();},
 onChange(fn){changed=fn},getState(){return {...state,friends:state.friends.slice()}}};
if(typeof module==='object'&&module.exports)module.exports={parseCode,inviteMessage};
})(typeof globalThis!=='undefined'?globalThis:this);
