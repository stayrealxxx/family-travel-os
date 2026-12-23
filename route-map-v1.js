(()=>{
'use strict';
const VERSION='2.1.0';
const $=id=>document.getElementById(id);
const roads=window.TravelRoads;
const icon=k=>window.TravelOS.icon(k);
let mode=new URLSearchParams(location.search).get('view')==='charging'?'california':'full';
let selected=null,map=null,layer=null,pins=null,resizeTimer;
let loadStarted=false,visible=false,failed=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const lang=()=>window.TravelOS?.getLang?.()||'zh-CN';
const data=()=>window.TravelOS?.getData?.()||null;
const words={
  full:['全程','全程','All'],california:['加州自驾','加州自駕','CA drive'],
  outbound:['去程航班','去程航班','Outbound'],inbound:['返程航班','回程航班','Return'],
  openFull:['加州全程','加州全程','California drive'],
  drive:['自驾','自駕','Drive'],flight:['航班','航班','Flight'],
  nav:['导航','導航','Directions'],reset:['查看全部路段','檢視所有路段','Show all legs'],
  air:['虚线按机场间的大圆航线绘制，实际航迹以当天飞行为准。','虛線依機場間的大圓航線繪製，實際航跡以當天飛行為準。','Dashed arcs follow great circles between airports. The actual flight path may vary.'],
  ready:['加州路线按道路规划，出发时以实时导航为准。','加州路線依道路規劃，出發時以即時導航為準。','California routes follow roads. Check live directions before driving.'],
  overview:['加州段沿 I-405、US-101 和 CA-85 示意，转弯请看导航。','加州段沿 I-405、US-101 和 CA-85 示意，轉彎請看導航。','California overview via I-405, US-101 and CA-85. Use directions for turns.'],
  loading:['正在加载加州道路详情…','正在載入加州道路詳情…','Loading detailed California routes…'],
  pa:['宾州段从 Downingtown 市中心起算，仅示意主要道路。','賓州段從 Downingtown 市中心起算，僅示意主要道路。','The Pennsylvania overview uses central Downingtown and major roads.'],
  unavailable:['互动地图未能加载，仍可查看下方路段和导航。','互動地圖未能載入，仍可檢視下方路段和導航。','The map is unavailable. You can still use the trip details and directions below.'],
  loadingMap:['正在加载地图…','正在載入地圖…','Loading map…'],
  show:['在地图上查看','在地圖上檢視','Show on map'],
  'lax-to':['接机','接機','Pickup'],'to-lax':['送机','送機','Drop-off'],
  'to-sj':['北上','北上','Northbound'],'sj-to':['南下','南下','Southbound'],
  'home-lns':['LNS 停车免登记','LNS 停車免登記','No parking registration'],'lns-home':['取车回家','取車回家','Drive home']
};
const t=key=>words[key][{'zh-CN':0,'zh-TW':1,en:2}[lang()]??0];
const date=s=>s?.slice(5,10).replace('-','/')||'';
const zone=id=>({LNS:'ET',ORD:'CT',LAX:'PT'})[id]||'';
const isTbd=v=>!v||['待确认','待確認','TBD','待定'].includes(String(v).trim());
function pointById(id){
  return data()?.trip?.map?.points?.find(p=>p.id===id)||null;
}
function bookingById(id){
  return data()?.bookings?.find(b=>b.id===id)||null;
}
function queryFor(id,bookingId){
  if(bookingId){
    const b=bookingById(bookingId);
    if(b?.address&&!isTbd(b.address)) return b.address;
  }
  const p=pointById(id);
  if(!p) return '';
  for(const bid of p.bookingIds||[]){
    const b=bookingById(bid);
    if(b?.address&&!isTbd(b.address)) return b.address;
  }
  return p.query||p.name||'';
}
function dirUrl(from,to,fromBookingId,toBookingId){
  const origin=queryFor(from,fromBookingId);
  const destination=queryFor(to,toBookingId);
  const q=new URLSearchParams({api:'1',origin,destination,travelmode:'driving'});
  return 'https://www.google.com/maps/dir/?'+q.toString();
}
function fullCaliforniaUrl(){
  const lax=queryFor('lax');
  const to1=queryFor('to','hotel-thousand-oaks-1');
  const sj=queryFor('sj','hotel-san-jose');
  const to2=queryFor('to','hotel-thousand-oaks-2');
  const q=new URLSearchParams({api:'1',origin:lax,destination:lax,waypoints:[to1,sj,to2].join('|'),travelmode:'driving'});
  return 'https://www.google.com/maps/dir/?'+q.toString();
}

const isFlight=leg=>leg.mode==='flight';
const isPA=leg=>leg.from==='home'||leg.to==='home';
const bookFlight=leg=>data().bookings.find(b=>b.type==='flight'&&b.flightNumber===leg.flightNumber);
const flightView=()=>mode==='outbound'||mode==='inbound';
function legsForView(){
  const legs=data().trip.map.legs;
  if(mode==='full')return legs;
  if(mode==='california')return legs.filter(x=>!isFlight(x)&&!isPA(x));
  const pivot=legs.findIndex(x=>x.to==='lax'&&isFlight(x));
  return legs.filter((x,i)=>isFlight(x)&&(mode==='outbound'?i<=pivot:i>pivot));
}
function title(leg){
  return [leg.from,leg.to].map(id=>pointById(id).short).join(' → ');
}
function legDate(leg){
  if(isFlight(leg))return date(bookFlight(leg)?.date);
  const stay=bookingById(leg.toBookingId);
  if(stay)return date(stay.checkIn);
  return date(bookingById(leg.fromBookingId)?.checkOut||(leg.from==='home'?data().trip.start:data().trip.end));
}
const charging=window.TravelCharging?.create({
  roads,lang,esc,icon,fit,legDate,allLegs:()=>data().trip.map.legs,getMap:()=>map
});
function legDetails(leg){
  if(isFlight(leg)){
    const b=bookFlight(leg);
    if(!b)return leg.flightNumber;
    return `${b.flightNumber} · ${b.depart} ${zone(b.from)} → ${b.arrive} ${zone(b.to)}`;
  }
  const start=bookingById(leg.fromBookingId)?.shortName,end=bookingById(leg.toBookingId)?.shortName;
  const label=start&&end?start+' → '+end:[start||end, t(leg.id)].filter(Boolean).join(' · ');
  const mi=roads.miles(leg.id);
  return label+(mi?' · '+mi+' mi':'');
}
function card(leg){
  const flight=isFlight(leg),text=title(leg),active=leg.id===selected;
  const url=flight?'':dirUrl(leg.from,leg.to,leg.fromBookingId,leg.toBookingId);
  return `<div class="route-leg ${flight?'air':'road'}${active?' active':''}">
    <button class="route-focus" type="button" data-leg="${esc(leg.id)}" aria-pressed="${active}" aria-controls="routeMap" title="${t('show')}">
      <span class="route-when">${icon(flight?'plane':'car')}${esc(legDate(leg))}</span>
      <span class="route-desc"><b>${esc(text)}</b><small>${esc(legDetails(leg))}</small></span>
    </button>
    ${flight?'':`<a class="route-directions" href="${esc(url)}" target="_blank" rel="noreferrer" aria-label="${esc(t('nav')+' · '+text)}">${icon('map')}${t('nav')}</a>`}
  </div>`;
}
function updateText(){
  const legs=legsForView(),flight=flightView();
  const active=legs.find(x=>x.id===selected);
  for(const button of document.querySelectorAll('.route-map-view [data-view]')){
    button.textContent=t(button.dataset.view);
    button.setAttribute('aria-pressed',mode===button.dataset.view);
    button.setAttribute('aria-controls','routeMap');
  }
  const g=$('routeMapGoogle');
  g.hidden=flight||!!(active&&isFlight(active));
  g.href=active&&!isFlight(active)?dirUrl(active.from,active.to,active.fromBookingId,active.toBookingId):fullCaliforniaUrl();
  g.innerHTML=icon('map')+'Google Maps<span> · '+t(active?'nav':'openFull')+'</span>';
  g.setAttribute('aria-label','Google Maps · '+t(active?'nav':'openFull'));
  charging?.render(mode,selected);
  const drive=$('routeLegendDrive'),air=$('routeLegendFlight');
  drive.textContent=t('drive');
  air.textContent=t('flight');
  drive.parentElement.hidden=flight||!!(active&&isFlight(active));
  air.parentElement.hidden=mode==='california'||!!(active&&!isFlight(active));
  if(active){
    const mi=roads.miles(active.id);
    const prefix=legDate(active)+' · ';
    if(isFlight(active))air.textContent=prefix+title(active);
    else drive.textContent=prefix+t(active.id)+(mi?' · '+mi+' mi':'');
  }else if(flight&&legs.length){
    air.textContent=legDate(legs[0])+' · '+[legs[0].from,...legs.map(x=>x.to)].join(' → ').toUpperCase();
  }
  const reset=$('routeMapReset');
  reset.hidden=!selected;
  reset.textContent=t('reset');
  const notes=[];
  if(!drive.parentElement.hidden)notes.push(t(active&&isPA(active)?'pa':roads.status));
  if(!air.parentElement.hidden)notes.push(t('air'));
  $('routeMapHint').textContent=notes.join(' ');
  const host=$('routeDriveLinks');
  const focused=host.contains(document.activeElement)?document.activeElement.dataset.leg:null;
  host.innerHTML=legs.map(card).join('');
  if(focused)host.querySelector('[data-leg="'+focused+'"]')?.focus({preventScroll:true});
}
function popupHtml(point,bookingId){
  const stays=(bookingId?[bookingId]:point.bookingIds||[]).map(bookingById).filter(b=>b?.address&&b.status!=='STILL NEEDED');
  const places=stays.length?stays.map(b=>[date(b.checkIn)+' · '+b.shortName,b.address]):[[t('nav'),queryFor(point.id)]];
  return `<div class="route-popup"><strong>${esc(point.name)}</strong>${places.map(([name,address])=>{
    const url='https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination:address,travelmode:'driving'});
    return `<a target="_blank" rel="noreferrer" href="${esc(url)}">${esc(name)}</a>`;
  }).join('')}</div>`;
}

// Interpolate each booked leg independently on the unit sphere. The joint is
// exactly ORD in both directions. These are not tracks from a live aircraft.
function arc(a,b){
  const rad=Math.PI/180;
  function unit({lat,lng}){
    const p=lat*rad,l=lng*rad;
    return [Math.cos(p)*Math.cos(l),Math.cos(p)*Math.sin(l),Math.sin(p)];
  }
  const u=unit(a),v=unit(b);
  const delta=Math.acos(Math.max(-1,Math.min(1,u.reduce((s,x,i)=>s+x*v[i],0))));
  if(delta<1e-8)return [[a.lat,a.lng],[b.lat,b.lng]];
  const n=Math.max(64,Math.ceil(delta*400));
  return Array.from({length:n+1},(_,i)=>{
    if(!i)return [a.lat,a.lng];
    if(i===n)return [b.lat,b.lng];
    const left=Math.sin((1-i/n)*delta),right=Math.sin(i*delta/n);
    const [x,y,z]=u.map((s,j)=>s*left+v[j]*right);
    return [Math.atan2(z,Math.hypot(x,y))/rad,Math.atan2(y,x)/rad];
  });
}
function paths(){
  const seen=new Set(),result=[];
  for(const leg of legsForView()){
    if(selected&&selected!==leg.id)continue;
    // An outbound and a return flight share a great circle. Paint it once
    // in the overview, and show the appropriate direction in each detail tab.
    if(!selected&&mode==='full'&&(isFlight(leg)||isPA(leg))){
      const key=[leg.from,leg.to].sort().join('/');
      if(seen.has(key))continue;
      seen.add(key);
    }
    const points=isFlight(leg)?arc(pointById(leg.from),pointById(leg.to)):roads.path(leg.id);
    if(points.length>1)result.push({leg,points});
  }
  return result;
}
function plane(points){
  const i=Math.floor(points.length/2);
  const a=map.project(points[i-1],8),b=map.project(points[i+1],8);
  const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
  const html=`<span style="transform:rotate(${angle}deg)">${icon('plane')}</span>`;
  L.marker(points[i],{interactive:false,keyboard:false,zIndexOffset:60,
    icon:L.divIcon({className:'route-plane',iconSize:[26,26],html})}).addTo(layer);
}
// Use distance along the road instead of the middle vertex. Interchanges
// often contain many more vertices than the long highway stretches.
function direction(points){
  const lengths=[0];
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j];
    lengths.push(lengths[j-1]+Math.hypot((b[1]-a[1])*.81,b[0]-a[0]));
  }
  const total=lengths.at(-1);
  const at=f=>lengths.findIndex(d=>d>=total*f);
  const f=selected==='to-sj' ? .275 : selected==='sj-to' ? .425 : .5;
  const i=at(f),a=map.project(points[at(f-.04)],8),b=map.project(points[at(f+.04)],8);
  const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
  const html=`<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${angle}deg)"><path d="M3,4 L22,12 L3,20 L7,12 Z" stroke="white" stroke-linejoin="round" stroke-width="2" fill="#007c89"/></svg>`;
  L.marker(points[i],{interactive:false,keyboard:false,zIndexOffset:60,
    icon:L.divIcon({className:'route-pointer',iconSize:[27,27],html})}).addTo(layer);
}
function markStops(routes){
  pins.clearLayers();
  const leg=selected?routes[0]?.leg:null;
  const flown=flightView()||!!(leg&&isFlight(leg));
  const wide=mode==='full'&&!selected;
  const stops=new Map();
  for(const {leg:x,points} of routes){
    for(const end of ['from','to']){
      const id=x[end],p=pointById(id);
      if(stops.has(id)&&!isFlight(x))continue;
      const pos=isFlight(x)?[p.lat,p.lng]:points[end==='from'?0:points.length-1];
      stops.set(id,{p,pos,booking:leg?.[end+'BookingId']});
    }
  }
  for(const [id,{p,pos,booking}] of stops){
    const airport=p.kind==='airport'&&(flown||wide);
    if(wide&&!airport&&map.getZoom()<7)continue;
    const ride=leg&&!isFlight(leg)&&(leg.from==='lax'||leg.to==='lax');
    let side='above';
    if(id==='lax'||id==='lns'&&airport)side='below';
    if(id==='to'&&!ride)side='bay-end';
    const html=`<span class="route-dot ${airport?'air':''}"></span><span class="route-caption ${side}">${esc(p.short)}</span>`;
    const marker=L.marker(pos,{icon:L.divIcon({className:'route-stop',iconSize:[22,22],html}),
      title:p.name,alt:p.short,riseOnHover:true,zIndexOffset:100}).addTo(pins);
    marker.getElement()?.setAttribute('aria-label',p.name);
    marker.bindPopup(popupHtml(p,booking),{offset:[0,-8],maxWidth:230});
  }
  charging?.addPins(map,pins);
}
let drawn=[];
function frame(){
  if(!map||!drawn.length)return;
  const bounds=L.latLngBounds([]);
  for(const {points} of drawn)for(const p of points)bounds.extend(p);
  const drive=mode==='california'||selected&&!isFlight(drawn[0].leg);
  const width=map.getSize().x;
  const left=drive?Math.min(width*.24,72):36;
  const right=drive?Math.min(width*.23,65):36;
  map.fitBounds(bounds,{animate:false,maxZoom:11,paddingTopLeft:[left,48],paddingBottomRight:[right,64]});
}
function draw(reframe=true){
  if(!map)return;
  if(reframe)map.closePopup();
  layer.clearLayers();
  drawn=paths();
  if(reframe)frame();
  // Stroke all casings first so shared roads do not erase each other.
  for(const {leg,points} of drawn){
    L.polyline(points,{color:'#fff',opacity:.92,weight:isFlight(leg)?6:8,
      interactive:false,lineJoin:'round',smoothFactor:.45}).addTo(layer);
  }
  for(const {leg,points} of drawn){
    const fly=isFlight(leg);
    const line=L.polyline(points,{color:fly?'#5651bb':'#007c89',weight:fly?3.4:4.6,
      opacity:.97,dashArray:fly?'8 7':null,lineCap:'round',lineJoin:'round',
      smoothFactor:fly ? .08 : .45}).addTo(layer);
    const label=mode==='full'&&fly?title(leg):legDate(leg)+' · '+title(leg)+(fly?' · '+leg.flightNumber:'');
    line.bindTooltip(esc(label),{sticky:true});
    line.on('click',()=>focusLeg(leg.id));
    if(fly)plane(points);
    else if(selected)direction(points);
  }
  markStops(drawn);
}
function fit(view='full',id=null){
  if(!data()?.trip?.map)return;
  mode=['full','california','outbound','inbound'].includes(view)?view:'full';
  selected=legsForView().some(x=>x.id===id)?id:null;
  updateText();
  draw();
  if(visible&&!flightView())loadRoads();
}
function focusLeg(id){
  fit(mode,id===selected?null:id);
  const box=$('routeMap').getBoundingClientRect();
  if(map&&(box.top<105||box.bottom>innerHeight-72)){
    $('journey').scrollIntoView({block:'start'});
  }
}
function loadRoads(){
  roads.request(()=>{
    if(!data()?.trip?.map||flightView())return;
    updateText();
    if(roads.status==='ready'&&!drawn.every(x=>isFlight(x.leg)||isPA(x.leg)))draw(false);
  });
}
function loadMap(){
  visible=true;
  if(roads&&!flightView())loadRoads();
  if(window.L){render();return}
  if(loadStarted)return;
  loadStarted=true;
  failed=false;
  const css=document.createElement('link'),js=document.createElement('script');
  css.rel='stylesheet';
  css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  js.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
  js.async=true;
  js.onload=render;
  js.onerror=()=>{failed=true;loadStarted=false;render()};
  document.head.append(css,js);
}
function render(){
  const host=$('routeMap');
  if(!host||!data()?.trip?.map)return;
  if(!legsForView().some(x=>x.id===selected))selected=null;
  updateText();
  host.classList.toggle('fallback',failed&&!window.L);
  if(!window.L){
    host.innerHTML=`<div class="route-map-fallback">${t(failed?'unavailable':'loadingMap')}</div>`;
    return;
  }
  if(!map){
    host.replaceChildren();
    map=L.map(host,{scrollWheelZoom:true,zoomControl:false,zoomSnap:.1,zoomDelta:1,
      minZoom:2,maxZoom:19,zoomAnimation:false,fadeAnimation:false});
    L.control.zoom({position:'bottomleft'}).addTo(map);
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://project-osrm.org/">OSRM</a> / <a href="https://routing.openstreetmap.de/about.html">FOSSGIS</a> · <a href="https://travelmapping.net/">Travel Mapping</a>'
    }).addTo(map);
    layer=L.layerGroup().addTo(map);
    pins=L.layerGroup().addTo(map);
    map.on('zoomend',()=>{if(drawn.length)markStops(drawn)});
  }
  draw();
}
function boot(){
  document.querySelector('.route-map-view').onclick=e=>{
    const button=e.target.closest('[data-view]');
    if(button)fit(button.dataset.view);
  };
  $('routeMapReset').onclick=()=>fit(mode);
  $('routeDriveLinks').onclick=e=>{
    const button=e.target.closest('button[data-leg]');
    if(button)focusLeg(button.dataset.leg);
  };
  render();
  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(entries=>{
      if(entries.some(x=>x.isIntersecting)){io.disconnect();loadMap()}
    },{rootMargin:'500px'});
    io.observe($('journey'));
  }else loadMap();
  window.addEventListener('online',()=>{if(visible)loadMap()});
  window.addEventListener('travel:data',render);
  window.addEventListener('travel:language',render);
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>{
      if(!map)return;
      map.invalidateSize({pan:false});
      if(!charging?.fitPopup())frame();
    },160);
  });
}
window.TravelRouteMap={version:VERSION,render,fit,fullCaliforniaUrl};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
