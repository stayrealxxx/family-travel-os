importScripts('./plan-data-v1.js?v=43');
const PREFIX='family-travel-os-';
const CACHE=PREFIX+'v50';
const DATA='./trip-data.json?v=43';
const ASSETS=['./index.html','./styles-v1.css?v=50','./palette-v1.css?v=43',
  './manifest.webmanifest','./christmas-icon.svg','./plan-data-v1.js?v=43',
  './app-core-v3.js?v=43','./weather-v4.js?v=43','./road-paths-v1.js?v=46',
  './charge-stops-v1.js?v=50','./route-map-v1.js?v=50'];
const known=new Map(ASSETS.map(path=>[new URL(path,self.location).pathname,path]));
async function publicPlan(response){
  if(!response.ok)throw Error('Trip unavailable');
  const trip=TravelPlan.read(await response.json());
  return new Response(JSON.stringify(trip),{headers:{'Content-Type':'application/json; charset=utf-8'}});
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const response=await publicPlan(await fetch(DATA,{cache:'reload'}));
  await cache.addAll(ASSETS.map(src=>new Request(src,{cache:'reload'})));
  await cache.put(DATA,response);
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
async function fromNetwork(request,key,isData=false){
  const cache=await caches.open(CACHE);
  try{
    const response=await fetch(request,{cache:'no-store'});
    const r=isData?await publicPlan(response):response;
    if(r.ok){
      await cache.put(key,r.clone()).catch(()=>{});
      return r;
    }
  }catch{}
  const cached=await cache.match(key);
  if(!cached)return Response.error();
  if(!isData)return cached;
  return new Response(await cached.text(),{headers:{'Content-Type':'application/json','X-Travel-Offline':'1'}});
}
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
  const home=url.pathname===new URL(self.registration.scope).pathname;
  if(home||url.pathname===new URL('./index.html',self.location).pathname){
    event.respondWith(fromNetwork(req,'./index.html'));
  }else if(url.pathname===new URL(DATA,self.location).pathname){
    event.respondWith(fromNetwork(req,DATA,true));
  }else if(known.has(url.pathname)){
    const key=known.get(url.pathname);
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      if(url.search===new URL(key,self.location).search||!url.search){
        const hit=await cache.match(key);
        if(hit)return hit;
      }
      return fetch(req).catch(async()=>await cache.match(key)||Response.error());
    })());
  }
});
