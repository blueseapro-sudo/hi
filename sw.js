const V="firekg-v4-20261218";
const CORE=["./","./index.html","./graph.json","./manifest.webmanifest","./icon-192.png","https://cdn.jsdelivr.net/npm/vis-network@9.1.9/standalone/umd/vis-network.min.js"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
 if(/\.(pdf|mp3|zip|hwpx|ttl)$/i.test(u.pathname))return; // 큰 파일은 캐시하지 않음
 e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(r);const net=fetch(r).then(res=>{if(res.ok&&(u.origin===location.origin||u.hostname==="cdn.jsdelivr.net"))c.put(r,res.clone());return res}).catch(()=>hit);return hit||net}))});
