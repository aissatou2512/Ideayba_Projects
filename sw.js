// IDEAYBA — service worker : l'application s'ouvre et fonctionne hors ligne.
// - La coquille de l'application (page, config, manifeste) est mise en cache.
// - Les bibliothèques et polices (CDN) sont mises en cache.
// - Les appels à Supabase (données, images privées, authentification) ne sont JAMAIS mis en cache.
const SHELL='ideayba-shell-v3';
const RUNTIME='ideayba-runtime-v3';
const SHELL_FILES=['./','./index.html','./manifest.webmanifest','./config.js'];
const CDN_HOSTS=['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(SHELL).then(c=>c.addAll(SHELL_FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==SHELL&&k!==RUNTIME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);

  // Même site : réseau d'abord, cache en secours (hors ligne)
  if(url.origin===location.origin){
    e.respondWith(
      fetch(req).then(res=>{
        if(res.ok){const copy=res.clone();caches.open(SHELL).then(c=>c.put(req,copy))}
        return res;
      }).catch(()=>caches.match(req).then(r=>r||caches.match('./index.html')))
    );
    return;
  }

  // Bibliothèques et polices : cache d'abord, mise à jour en arrière-plan
  if(CDN_HOSTS.includes(url.hostname)){
    e.respondWith(
      caches.open(RUNTIME).then(c=>c.match(req).then(hit=>{
        const net=fetch(req).then(res=>{c.put(req,res.clone());return res}).catch(()=>hit);
        return hit||net;
      }))
    );
  }
  // Tout le reste (dont Supabase) : pas d'interception.
});
