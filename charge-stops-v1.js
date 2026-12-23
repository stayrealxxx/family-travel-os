// US-101 family stops, ordered from Thousand Oaks toward Cupertino.
// Tesla Find Us IDs, stall counts and maximum site power checked 2026-12-23.
// Coordinates identify the charging bays, not the shopping center's street entrance.
// These suggestions are independent of the booked itinerary and the routing request.
(()=>{
'use strict';
const sites=[
  {
    id:'sb',city:'Santa Barbara',name:'Five Points Shopping Center',address:'3943 State St, Santa Barbara, CA 93105',
    at:[34.439989,-119.753686],stalls:16,kw:250,tesla:'santabarbaracaliforniasupercharger',
    note:['商场有 Starbucks 和 Smart & Final，适合买水和补给。','商場有 Starbucks 和 Smart & Final，適合買水和補給。','Grab coffee at Starbucks or stock up at Smart & Final.']
  },
  {
    id:'ag',city:'Arroyo Grande',name:'5 Cities Shopping Center',address:'1158 W Branch St, Arroyo Grande, CA 93420',
    at:[35.127089,-120.595719],stalls:48,kw:325,tesla:'ArroyoGrandeCAsupercharger',primary:true,
    note:['附近有 Walmart 和 In-N-Out，适合午餐、补给和下车走走。','附近有 Walmart 和 In-N-Out，適合午餐、補給和下車走走。','Take a longer break for lunch at In-N-Out or supplies at Walmart nearby.']
  },
  {
    id:'at',city:'Atascadero',name:'Del Rio Marketplace',address:'1905 El Camino Real, Atascadero, CA 93422',
    at:[35.51476,-120.69720],stalls:16,kw:325,tesla:'56539',
    note:['附近的 Valley Fresh Market 有熟食、三明治和咖啡。','附近的 Valley Fresh Market 有熟食、三明治和咖啡。','Valley Fresh Market nearby has a deli, sandwiches and coffee.']
  },
  {
    id:'kc',city:'King City',name:'Burger King',address:'600 Canal St, King City, CA 93930',
    at:[36.202284,-121.129851],stalls:16,kw:250,tesla:'28415',primary:true,
    note:['就在 Burger King 旁，适合带孩子上洗手间、吃点东西。','就在 Burger King 旁，適合帶孩子上洗手間、吃點東西。','Stop by Burger King for a quick restroom and snack break.']
  },
  {
    id:'sa',city:'Salinas',name:'Northridge Mall',address:'796 Northridge Dr, Salinas, CA 93906',
    at:[36.715892,-121.655430],stalls:20,kw:325,tesla:'13326',
    note:['可进商场用洗手间、带孩子散步，附近有 Panera Bread。','可進商場用洗手間、帶孩子散步，附近有 Panera Bread。','Walk inside the mall for restrooms and a stretch. Panera Bread is nearby.']
  }
];
const words={
  toggle:['Tesla 超充','Tesla 超充','Superchargers'],
  title:['Tesla 超级充电站','Tesla 超級充電站','Tesla Superchargers'],
  rated:['标称续航 371 mi','標稱續航 371 mi','371 mi rated range'],
  north:['北上','北上','North'],south:['南下','南下','South'],
  primary:['推荐','推薦','Suggested'],backup:['备用','備用','Backup'],
  alt:['备用站','備用站','Backup stops'],
  see:['在地图上查看','在地圖上檢視','Show on map'],
  back:['回到路线','回到路線','Route overview'],
  nav:['导航','導航','Directions'],
  source:['Tesla 站点','Tesla 站點','Tesla details'],
  stalls:['个充电位','個充電位','stalls'],max:['最高','最高','up to'],
  from:['从出发酒店到各站附近的估算里程','從出發飯店到各站附近的估算里程','Approximate distance along the route from the starting hotel'],
  trip:['按车机预计到站电量决定是否充电。用车机导航到超充站可提前预热电池。','依車機預估到站電量決定是否充電。用車機導航到超充站可提前預熱電池。','Check predicted arrival charge in the car. Navigate to a Supercharger in the car to precondition the battery.'],
  hours:['商店和洗手间按各自营业时间开放。','商店與洗手間依各自營業時間開放。','Store and restroom hours vary.'],
  approx:['约','約','~']
};
const bolt='<svg class="charge-bolt" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M11.7 1.3c.45-.64 1.4-.2 1.2.54l-1.5 6h4.66c.6 0 .93.72.54 1.17l-8.34 9.65c-.51.56-1.39.09-1.17-.65l1.62-6.13H4c-.56 0-.89-.67-.56-1.13z"/></svg>';
const longLeg=id=>id==='to-sj'||id==='sj-to';
const byDirection=id=>id==='sj-to'?sites.slice().reverse():sites;
const gmaps=s=>'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination:s.at.join(','),travelmode:'driving'});
const tesla=s=>'https://www.tesla.com/findus/location/supercharger/'+s.tesla;

// Interpolate on the nearest road segment. Never subtract a straight-line
// distance from rated range or claim a detour is a verified driving distance.
const mileageCache=new WeakMap();
function milestones(points,total){
  if(!total||!points?.length)return {};
  if(mileageCache.has(points))return mileageCache.get(points);
  const near=sites.map(()=>({gap:Infinity}));
  const mile=69.1,cos=y=>Math.cos(y*Math.PI/180);
  let distance=0;
  for(let i=1;i<points.length;i++){
    const [ay,ax]=points[i-1],[by,bx]=points[i],c=cos((ay+by)/2);
    const x=(bx-ax)*c,y=by-ay,sq=x*x+y*y;
    if(!sq)continue;
    const len=mile*Math.sqrt(sq);
    for(let j=0;j<sites.length;j++){
      const [py,px]=sites[j].at,dx=(px-ax)*c,dy=py-ay;
      const f=Math.max(0,Math.min(1,(x*dx+y*dy)/sq));
      const gap=mile*Math.hypot(dx-f*x,dy-f*y);
      if(gap<near[j].gap)near[j]={gap,along:distance+len*f};
    }
    distance+=len;
  }
  const out={};
  near.forEach(({gap,along},i)=>{
    if(gap<3&&distance>0)out[sites[i].id]=Math.round(along/distance*total);
  });
  mileageCache.set(points,out);
  return out;
}

function create({roads,lang,esc,icon,fit,legDate,allLegs,getMap}){
  const toggle=document.getElementById('chargeToggle'),panel=document.getElementById('chargePanel');
  const current=()=>({'zh-CN':0,'zh-TW':1,en:2})[lang()]??0;
  const t=k=>words[k][current()];
  const note=s=>esc(s.note[current()]);
  const specs=s=>`${s.stalls} ${t('stalls')} · ${t('max')} ${s.kw} kW`;
  const kind=s=>t(s.primary?'primary':'backup');
  const dot=s=>`<span class="charge-dot${s.primary?' primary':''}">${bolt}</span>`;
  const external=(url,text,label)=>`<a target="_blank" rel="noreferrer" href="${esc(url)}" aria-label="${esc(label)}">${text}</a>`;
  let mode='full',selected=null,enabled=true,wide=true,canShow=false,id='to-sj',mileages={};
  const miles=s=>mileages[s.id]?`${t('approx')}${lang()==='en'?'':' '}${mileages[s.id]} mi`:'';
  const nearbyName=s=>[kind(s),t('title'),s.city,s.name].join(' · ');
  function row(s){
    const distance=miles(s);
    return `<div class="charge-row">
      <button type="button" data-site="${s.id}" aria-controls="routeMap" title="${t('see')}" class="charge-spot">
        <span class="charge-name">${dot(s)}<b>${s.city}</b>${distance?`<strong>${distance}</strong>`:''}</span>
        <span class="charge-reason">${note(s)}</span>
      </button>
      ${external(gmaps(s),icon('map')+t('nav'),t('nav')+' · '+s.city+' Supercharger')}
    </div>`;
  }
  function render(view,legId){
    mode=view;selected=legId;
    wide=mode==='full'&&!selected;
    canShow=wide||longLeg(selected)||(mode==='california'&&!selected);
    toggle.hidden=!canShow;
    panel.hidden=!canShow||wide||!enabled;
    toggle.innerHTML=`${bolt}${t('toggle')} <b>${sites.length}</b>`;
    toggle.setAttribute('aria-label',t('title')+' · '+sites.length);
    if(wide)toggle.removeAttribute('aria-pressed');
    else toggle.setAttribute('aria-pressed',String(enabled));
    if(panel.hidden)return;
    id=longLeg(selected)?selected:'to-sj';
    const stops=byDirection(id),main=stops.filter(s=>s.primary),backups=stops.filter(s=>!s.primary);
    mileages=milestones(roads.path(id),roads.miles(id));
    const opened=panel.querySelector('details')?.open;
    const active=panel.contains(document.activeElement)?document.activeElement?.dataset?.dir:null;
    const tabs=['to-sj','sj-to'].map(dir=>{
      const leg=allLegs().find(l=>l.id===dir);
      if(!leg)return '';
      return `<button type="button" data-dir="${dir}" aria-pressed="${dir===id}">${esc(legDate(leg))} ${t(dir==='to-sj'?'north':'south')}</button>`;
    }).join('');
    panel.innerHTML=`<div class="charge-head">
      <div><h3>${bolt}${t('title')}</h3><small>Model X · ${t('rated')}</small></div>
      <div class="charge-days" role="group" aria-label="${t('title')}">${tabs}</div>
    </div>
    <div class="charge-status"><b>${t('primary')} · ${main.length}</b>${Object.keys(mileages).length?`<small>${t('from')}</small>`:''}</div>
    <div class="charge-cards">${main.map(row).join('')}</div>
    <details class="charge-extra"${opened?' open':''}>
      <summary><span>${dot(backups[0])}${t('alt')} · ${backups.length}</span>${icon('down')}</summary>
      <div class="charge-cards">${backups.map(row).join('')}</div>
    </details>
    <p class="charge-note">${t('trip')} ${t('hours')}</p>`;
    if(active)panel.querySelector('[data-dir="'+active+'"]')?.focus({preventScroll:true});
  }
  let openBubble=null;
  function locate(s,zoom){
    const map=getMap();
    if(!map)return;
    map.closePopup();
    if(zoom){
      map.setView(s.at,15,{animate:false});
      document.getElementById('routeMap').scrollIntoView({block:'center'});
    }
    const el=document.createElement('div');
    el.className='charge-popup';
    const distance=wide?'':miles(s);
    el.innerHTML=`<div class="charge-pophead">${dot(s)}${kind(s)}${distance?' · '+distance:''}</div>
      <b>${esc(s.name)}</b><small>${esc(s.address)}</small>
      <strong>${specs(s)}</strong>
      <p>${note(s)}</p>
      <div class="charge-actions">${external(gmaps(s),icon('map')+t('nav'),t('nav')+' · '+s.city+' Supercharger')}
        ${external(tesla(s),t('source'),s.city+' · '+t('source'))}</div>
      ${zoom?`<button type="button">${t('back')}</button>`:''}`;
    if(zoom)el.querySelector('button').onclick=()=>fit(mode,selected);
    openBubble=L.popup({autoPan:false,offset:[0,-8],className:'charge-bubble'})
      .setLatLng(s.at).setContent(el).once('remove',()=>{openBubble=null}).openOn(map);
    fitPopup();
  }
  // Recheck wrapped text after rotation or a mobile browser toolbar change.
  function fitPopup(){
    const map=getMap(),bubble=openBubble;
    if(!bubble||!map?.hasLayer(bubble))return false;
    const limit=Math.min(map.getSize().x-64,250);
    Object.assign(bubble.options,{minWidth:Math.min(200,limit),maxWidth:limit,
      maxHeight:Math.max(120,map.getSize().y-76)});
    bubble.update();
    const container=map.getContainer().getBoundingClientRect();
    const box=bubble.getElement().getBoundingClientRect();
    const dx=Math.min(0,box.left-container.left-10)+Math.max(0,box.right-container.right+10);
    const dy=Math.min(0,box.top-container.top-12)+Math.max(0,box.bottom-container.bottom+36);
    if(dx||dy)map.panBy([Math.round(dx),Math.round(dy)],{animate:false});
    return true;
  }
  function showCalifornia(){
    enabled=true;
    fit('california');
  }
  function addPins(map,layer){
    if(!canShow||(!wide&&!enabled))return;
    const z=map.getZoom();
    if(z<5.5){
      const label=t('title')+' · '+sites.length;
      const icon=L.divIcon({className:'charge-group',html:bolt+sites.length,iconSize:[41,26],iconAnchor:[29,30]});
      const dot=L.marker(sites[2].at,{icon,title:label,zIndexOffset:350}).addTo(layer);
      dot.getElement()?.setAttribute('aria-label',label);
      dot.on('click',()=>{if(wide)showCalifornia();else fit(mode,selected)});
      return;
    }
    for(const s of sites){
      const side=s.id==='ag'||s.id==='at'?'left':'right';
      const name=s.primary||z>=7.6?`<span class="charge-label ${side}">${s.city}</span>`:'';
      const label=nearbyName(s);
      const icon=L.divIcon({className:'charge-marker'+(s.primary?' main':''),html:dot(s)+name,iconSize:[28,28]});
      const marker=L.marker(s.at,{icon,title:label,alt:label,zIndexOffset:s.primary?310:260,riseOnHover:true,autoPanOnFocus:false}).addTo(layer);
      marker.getElement()?.setAttribute('aria-label',label);
      marker.on('click',()=>locate(s,false));
    }
  }
  toggle.onclick=()=>{
    if(wide){showCalifornia();return}
    enabled=!enabled;
    fit(mode,selected);
  };
  panel.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(longLeg(button.dataset.dir)){
      fit('california',button.dataset.dir);
      return;
    }
    const stop=sites.find(s=>s.id===button.dataset.site);
    if(stop)locate(stop,true);
  });
  return {render,addPins,fitPopup};
}
window.TravelCharging={create};
})();
