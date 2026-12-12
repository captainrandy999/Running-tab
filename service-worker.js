// Offline application shell. Personal records remain in localStorage.
const CACHE='myday-widget-v139';
const SHELL=['./','./index.html','./todo.html','./privacy.html','./manifest.webmanifest?v=47','./icon.svg?v=47','./icon-192.png?v=47','./icon-512.png?v=47','./app.css?v=136','./web-auth-config.js','./web-auth.js','./web-drive-sync.js?v=129','./install.js','./backup.js','./repeat.js?v=54','./todo-cleanup.js?v=65','./reliability.js?v=89','./long-note.js?v=91','./calendar-todo.js?v=130','./bills.js?v=99','./note-editor.js?v=5','./todo-panel.js?v=129','./view.js?v=105','./stores.js?v=103','./tag-picker.js?v=73','./shopping-panel.js?v=129','./calendar.js?v=95','./reminders.js?v=95'];
const allowed=new Set(SHELL.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(SHELL.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();
 await Promise.all(names.filter(name=>name.startsWith('myday-')&&name!==CACHE).map(name=>caches.delete(name)));
 await self.clients.claim();
})()));
async function serve(request){
 const cache=await caches.open(CACHE),navigation=request.mode==='navigate';
 const shell=allowed.has(request.url);
 // Only cache app resources, not arbitrary requests on the same origin.
 if(!navigation&&!shell)return fetch(request);
 // Versioned static assets are immutable within this shell.
 if(!navigation&&new URL(request.url).search){
  const cached=await cache.match(request);if(cached)return cached;
 }
 try{
  const response=await fetch(request,{cache:'reload'});
  const type=response.headers.get('content-type')||'';
  // Never cache a login page or HTML error response as a script or stylesheet.
  if(response.ok&&(navigation||!type.includes('text/html')||new URL(request.url).pathname.endsWith('.html')||request.url===self.registration.scope)){
   if(shell)try{await cache.put(request,response.clone());}catch(e){/* cache quota is not an online request failure */}
   return response;
  }
  const cached=await cache.match(request);
  if(cached)return cached;
  if(navigation&&response.status>=500){const page=await cache.match('./index.html');if(page)return page;}
  return response;
 }catch(e){
  const cached=await cache.match(request);
  if(cached)return cached;
  if(navigation)return (await cache.match('./index.html'))||Response.error();
  // A missing script must fail as a script, never return index.html.
  return Response.error();
 }
}
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin||!request.url.startsWith(self.registration.scope))return;
 event.respondWith(serve(request));
});
