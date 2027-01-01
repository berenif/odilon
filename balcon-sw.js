// La page prépare une copie de ses seules ressources statiques. Essayer
// toujours le site d'abord, y compris si un fichier publié a été retiré.
// Le service météo et les liens externes ne passent pas par ce mécanisme.
const root=self.registration.scope;
const name='odilon-balcon-v1 · '+root;
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(root))return;
  const route=request.url.slice(root.length).split('?')[0];
  const path=route==='new-york/'?'new-york/index.html':route||'index.html';
  if(!/^(?:(?:new-york\/)?index\.html|presence\.(?:css|js|html)|mark\.svg|vendor\/[\w.-]+\.(?:js|woff2)|odilon(?:-[a-z]+)?\.(?:webp|js|mp3)|shared\/(?:[\w-]+\/)*[\w-]+\.js|(?:new-york\/)?lumiere\/(?:horizon\.js|[\w-]+\.webp))$/.test(path))return;
  event.respondWith(fetch(request).catch(async()=>{
    const cache=await caches.open(name);
    return await cache.match(root+path)??Response.error();
  }));
});
