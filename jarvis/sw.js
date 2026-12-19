self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let d={};try{d=e.data.json()}catch{}
 const kind=d.tag==='jarvis-reflection'?'reflection':'reading';
 const url=new URL('./index.html#'+kind,self.registration.scope).href;
 e.waitUntil(self.registration.showNotification(d.title||'JARVIS',{body:d.body||'今日提醒',tag:d.tag||'jarvis',icon:'./icon-192.png',data:{url}}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();const raw=e.notification.data?.url;
 const target=new URL('./index.html',self.registration.scope);if(typeof raw==='string'&&raw===target.href+'#reflection')target.hash='reflection';else target.hash='reading';
 e.waitUntil((async()=>{const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const c of clients){if(c.url.startsWith(self.registration.scope)){await c.navigate(target.href);return c.focus();}}return self.clients.openWindow(target.href);})());
});
