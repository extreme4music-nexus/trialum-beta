/* Trialum Living World 1.5.6 v47 offline cache: active scripts, v47 guide and legal documents, and locale catalogs. */
const CACHE='trialum-living-world-1.5.6-v47-legal-guide-20261230';
const FILES=["./","index.html","assets/style.css","assets/icon.svg","manifest.webmanifest","locales/mk.json","locales/en.json","locales/es.json","locales/fr.json","locales/de.json","locales/it.json","locales/pt.json","locales/tr.json","locales/sq.json","locales/ar.json","locales/zh.json","locales/ja.json","locales/ko.json","locales/ru.json","locales/hi.json","locales/id.json","locales/pl.json","vendor/zzfx.min.js","js/theme.js","js/i18n.js","js/privacy-guard.js","js/legal-consent.js","js/onboarding.js","js/cognitive-memory.js","js/cognitive-context.js","js/engine.js","js/evolution.js","js/progression.js","js/longplay.js","js/plant-lifecycle.js","js/plant-lifecycle-ui.js","js/fauna-lab.js","js/pet-ai-capabilities.js","js/debug-tools.js","js/memory-integrity.js","js/private-restore.js","js/storage.js","js/presence.js","js/playground.js","js/game-knowledge.js","js/peer.js","js/social.js","js/local-conversations.js","js/encrypted-archive.js","js/shared-playground.js","js/messages.js","js/shared-scene.js","js/audio.js","js/creature-art.js","js/world.js","js/share.js","js/gif-encoder.js","js/media.js","js/expansion-ui.js","js/play-games.js","js/ai-context.js","js/mnemos-context.js","js/advanced-intelligence.js","js/playground-memory.js","js/playground-dialogue-session.js","js/playground-ai.js","js/pet-chat-ui.js","js/longplay-ui.js","js/warehouse-inventory.js","js/food-supply-chain.js","js/food-home-ui.js","js/lumi-economy.js","js/app.js","js/action-economy.js","js/action-topup-ui.js","js/day-passes.js","js/day-passes-ui.js","js/resource-hud-ui.js","js/player-guide.js","js/player-guide-ui.js","js/locked-billing.js","js/shared-playground-art.js","js/shared-store-ui.js","js/shared-shop.js","js/commerce-ui.js","assets/lumi-products.png","assets/privacy-policy-v47.html","assets/privacy-policy-v47-mk.html","assets/user-agreement-v47.html","assets/user-agreement-v47-mk.html","assets/player-guide-v47-en.html","assets/player-guide-v47-mk.html"];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(key=>key!==CACHE&&key.startsWith('trialum-')).map(key=>caches.delete(key))
 )).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
