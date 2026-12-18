const V="firekg-v6-20261218";
const CORE=["./","./index.html","./graph.json","./manifest.webmanifest","./icon-192.png","./vendor/vis-network-10.1.7.min.js","./tech.json"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
 if(/\.(pdf|mp3|zip|hwpx|ttl)$/i.test(u.pathname))return; // 큰 파일은 캐시하지 않음
 e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(r);const net=fetch(r).then(res=>{if(res.ok&&u.origin===location.origin)c.put(r,res.clone());return res}).catch(()=>hit);return hit||net}))});
