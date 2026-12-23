(() => {
'use strict';
const VERSION='5.6.0';
const {read,labels}=window.TravelPlan;
const $=id=>document.getElementById(id);
const $$=selector=>[...document.querySelectorAll(selector)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const set=(id,v)=>{const el=$(id);if(el&&el.textContent!==String(v))el.textContent=v};
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
const saved=get('travel.language');
const state={data:null,lang:Object.hasOwn(labels,saved)?saved:'zh-CN',theme:document.documentElement.dataset.theme||'light',
  filter:'all',next:null,loading:false,checked:new Set(),persistent:true,errors:[]};
const t=()=>labels[state.lang];
const loc=o=>typeof o==='object'&&o?o[state.lang]??o.en??o['zh-CN']??'':o??'';
const pad=n=>String(n).padStart(2,'0');
const date=s=>s?.match(/^\d{4}-\d\d-\d\d/) ? s.slice(5,10).replace('-','/') : s||'';
const stamp=event=>['-05:00','-06:00','-08:00'].includes(event.iso.slice(-6))?({'-05:00':'ET','-06:00':'CT','-08:00':'PT'})[event.iso.slice(-6)]:'';
const zone=airport=>({LNS:'ET',ORD:'CT',LAX:'PT'})[airport]||'';
const count=(n,unit)=>n+' '+unit;
const mins=text=>state.lang==='en'?text:String(text).replace(/(\d+)h\s*0?(\d+)m/,(_,h,m)=>h+(state.lang==='zh-TW'?' 小時 ':' 小时 ')+m+' 分');
const icons={
  plane:'M21 10.5c2 0 2 3 0 3h-7l-5 8H6l3-8H4L2 17H1l1-5-1-5h1l2 3.5h5l-3-8h3l5 8Z',
  home:'m3 10 9-8 9 8M5 9v12h5v-7h4v7h5V9',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  calendar:'M5 5h14q2 0 2 2v13H3V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4M8 15h2m4 0h2',
  ticket:'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2',
  map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  check:'M20 11v8q0 2-2 2H5q-2 0-2-2V6q0-2 2-2h10M8 11l4 4L22 4',
  done:'m5 12 5 5L20 6',
  hotel:'M2 19V5m0 10h20v4M2 13h20v-2q0-3-3-3h-8v5M8 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  car:'m3 11 2-6h14l2 6m-18 0h18v7H3ZM5 18v2m14-2v2M6 14h2m8 0h2',
  dark:'M21 14a9 9 0 0 1-11-11A9.5 9.5 0 1 0 21 14Z',
  light:'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  down:'m6 9 6 6 6-6',refresh:'M20 10A8 8 0 1 0 19 17m1-12v5h-5',
  grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'
};
const icon=k=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]||icons.ticket}"/></svg>`;
const booked=b=>['BOOKED','PAID'].includes(b.status);
const lookup=id=>state.data.bookings.find(b=>b.id===id);
const cat=b=>b.type==='stay'?'hotel':['flight','hotel','car'].includes(b.type)?b.type:'more';
const nav=(address,label,compact=false)=>!address||/^(待确认|待確認|TBD)$/.test(address)?'':`<a class="action directions" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(address)}" target="_blank" rel="noreferrer" aria-label="${esc(t().drive+' · '+label)}">${icon('pin')}${compact?'':t().drive}</a>`;
const button=(id,key,text)=>$(id).innerHTML=icon(key)+esc(text);
function theme(){
  const other=state.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=state.theme;
  $('themeButton').innerHTML=icon(other);
  $('themeButton').ariaLabel=t()[other];
  document.querySelector('meta[name=theme-color]').content=state.theme==='dark'?'#071521':'#edf4f9';
}
function network(){
  set('networkBadge',navigator.onLine?t().online:t().offline);
  $('networkPill').classList.toggle('offline',!navigator.onLine);
}
function languageMenu(show){
  $('languageMenu').hidden=!show;
  $('languageButton').setAttribute('aria-expanded',show);
}
function setLanguage(lang){
  languageMenu(false);
  if(!Object.hasOwn(labels,lang)||lang===state.lang)return;
  state.lang=lang; save('travel.language',lang);
  renderAll();
  window.dispatchEvent(new CustomEvent('travel:language',{detail:{lang}}));
}
function shell(){
  const w=t(),d=state.data?.trip?.display;
  if(!d&&!$('retry'))set('loadState',w.loading);
  document.documentElement.lang=state.lang;
  $('mainNav').ariaLabel=w.nav;
  $('languageButton').ariaLabel=w.choose;
  set('languageButton',w.lang);
  $$('[data-language]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.language===state.lang));
  theme();network();
  const strings={brandTitle:loc(d?.title)||'West Coast Christmas',brandSub:loc(d?.subtitle),heroTitle:loc(d?.heroTitle),
    heroSub:loc(d?.heroSubtitle),nextLabel:w.next,upNextTitle:w.overview,routeLabel:w.route,
    navToday:w.today,navBookings:w.bookings,navPlan:w.plan,navJourney:w.map,navChecklist:w.list,
    bookingsTitle:w.bookingsTitle,bookingsHint:w.localTime,planTitle:w.allDays,journeyTitle:w.mapTitle,
    journeyHint:w.mapSub,checklistTitle:w.todo,refreshStatus:''};
  for(const [id,v] of Object.entries(strings))set(id,v);
  $('bookingFilters').ariaLabel=w.filters;
  const reviewed=state.data?.sync?.lastManualReviewDate;
  set('syncTime',reviewed?w.reviewed+' · '+reviewed:'');
  button('refreshDataButton','refresh',w.refresh);
}
function future(now){
  return state.data.itinerary.flatMap(d=>d.events.map(e=>({...e,day:d}))).find(e=>Date.parse(e.iso)>now);
}
function countdown(){
  if(!state.data)return;
  const w=t(),{trip}=state.data,now=Date.now(),start=Date.parse(trip.start),end=Date.parse(trip.end);
  const before=now<start,over=now>=end,ms=Math.max(0,(before?start:end)-now),secs=Math.floor(ms/1000),days=Math.floor(secs/86400);
  const pct=before?Math.max(0,100-ms/86400000/1.2):Math.min(100,(now-start)*100/(end-start));
  const first=state.data.bookings.find(b=>b.type==='flight'&&booked(b));
  set('journeyValue',over?'✓':before?days:Math.floor(pct));
  set('journeyUnit',over?w.done:before?days===1?w.day:w.days:'%');
  set('journeyKicker',over?loc(trip.display.heroSubtitle):before?w.until:w.progress);
  set('journeyHms',over?w.end:(before?'':count(days,days===1?w.day:w.days)+' ')+[Math.floor(secs/3600)%24,Math.floor(secs/60)%60,secs%60].map(pad).join(' : '));
  set('journeyDescription',before&&first?`${date(first.date)} · ${first.depart} ${zone(first.from)} · ${first.from}`:over?'':date(trip.end)+' · '+trip.end.slice(11,16)+' ET');
  $('journeyProgress').style.strokeDashoffset=100-pct;
  $('journeyBar').hidden=before||over;
  $('progressFill').style.width=pct+'%';
  tripBrief();
  const n=future(now);
  $('nextEvent').hidden=!n;
  if(n){
    set('nextTitle',loc(n.title));
    const txt=loc(n.time);
    set('nextMeta',[date(n.iso),txt+(/\d/.test(txt)?' '+stamp(n):'')].join(' · '));
    $('nextEvent').dataset.day=n.day.startDate;
  }
  return n?.iso||null;
}
function groups(){
  const byDate=new Map();
  for(const b of state.data.bookings.filter(x=>x.type==='flight')){
    if(!byDate.has(b.date))byDate.set(b.date,[]);
    byDate.get(b.date).push(b);
  }
  return [...byDate.values()];
}
function tripBrief(){
  const language=state.lang;
  const pick=(cn,tw,en)=>language==='en'?en:language==='zh-TW'?tw:cn;
  const now=Date.now(), el=$('tripBrief');
  const phase=now<Date.parse(state.data.trip.start)?0:now<Date.parse('2026-12-24T15:27:00-08:00')?1:now<Date.parse('2027-01-03T00:00:00-08:00')?2:3;
  el.hidden=now>=Date.parse(state.data.trip.end);
  const key=phase+language;
  if(el.hidden||el.dataset.phase===key)return;
  el.dataset.phase=key;
  const [head,body]=[
    [pick('12/24 · 去程已值机','12/24 · 去程已報到','Dec 24 · Checked in'),
     pick('建议 06:30 ET 出门，目标 07:45 到 LNS。12/23 预报显示早晨有雨，机场附近可能有雷暴。停车无需登记。','建議 06:30 ET 出門，目標 07:45 到 LNS。12/23 預報顯示早晨有雨，機場附近可能有雷暴。停車無需登記。','Leave around 06:30 ET and aim for LNS by 07:45. The Dec 23 forecast calls for morning rain and possible thunderstorms near the airport. No parking registration needed.')],
    ['ORD · 11:10 – 12:55 CT',pick('转机 1 小时 45 分。查看 UA1363 登机口和最新座位，按行李标签领取小箱。','轉機 1 小時 45 分。查看 UA1363 登機口和最新座位，依行李標籤領取小箱。','Allow 1 h 45 min at ORD. Check the UA1363 gate, seat changes and any gate-check tags.')],
    [pick('加州自驾 · US-101','加州自駕 · US-101','California · US-101'),pick('12/28 北上，12/30 南下。先查沿途路况，再根据车机电量预估选择充电站。','12/28 北上，12/30 南下。先查沿途路況，再依車機電量預估選擇充電站。','North on Dec 28, south on Dec 30. Check traffic and predicted charge before choosing a stop.')],
    [pick('1/4 · 返程','1/4 · 回程','Jan 4 · Return'),'UA1946 · LAX 08:20 PT → ORD 14:44 CT · UA6060 · ORD 16:50 CT → LNS 19:56 ET']
  ][phase];
  const links=[['United','https://www.united.com/en/us/flightstatus'],['511PA','https://www.511pa.com/'],['Caltrans','https://quickmap.dot.ca.gov/'],[pick('超充地图','超充地圖','Charging map'),'?view=charging#journey']];
  const shown=[[0,1],[0],[3,2],[0,2,1]][phase];
  el.innerHTML='<div><b>'+esc(head)+'</b><p>'+esc(body)+'</p></div><div class="brief-links">'+shown.map(i=>'<a class="action" '+(i===3?'':'target="_blank" rel="noreferrer" ')+'href="'+links[i][1]+'">'+links[i][0]+'</a>').join('')+'</div>';
}
function overview(){
  const flights=groups(),stays=state.data.bookings.filter(b=>cat(b)==='hotel');
  const items=[...flights.map(group=>({type:'plane',ref:group[0],info:group[0].depart+' '+zone(group[0].from),
    title:[group[0].from,...group.map(x=>x.to)].join(' → '),when:group[0].date})),
    ...stays.map(b=>({type:'hotel',ref:b,info:count(b.nights,t().nights),title:(b.shortName||b.name)+' · '+loc(b.display?.label||b.label),when:b.checkIn}))];
  $('quickLook').innerHTML=items.sort((a,b)=>a.when.localeCompare(b.when)).map(x=>`<button type="button" class="quick" data-jump="${esc(x.ref.id)}"><span class="stop-icon">${icon(x.type)}</span><span class="stop-date">${esc(date(x.when))}</span><b>${esc(x.title)}</b><span class="stop-info">${esc(booked(x.ref)?x.info:t().pending)}</span></button>`).join('');
}
function badge(b){
  const ok=booked(b);
  return `<span class="badge ${ok?'ok':'pending'}">${ok?icon('done'):''}${ok?(b.type==='flight'&&b.checkedIn?t().checkedIn:b.type==='flight'&&b.status==='PAID'?t().ticketed:t().confirmed):t().pending}</span>`;
}
function flightsCard(group){
  const first=group[0],w=t(),status=group.find(x=>!booked(x))||first;
  const head=loc(first.display?.label)||w.flight;
  return `<article class="card booking flight-card" id="booking-${esc(first.id)}">
    <div class="card-head"><b>${icon('plane')}${esc(head)} · ${esc(date(first.date))}</b>${badge(status)}</div>
    ${group.map((b,i)=>`<div class="flight-row">
      <div><b>${esc(b.from)}</b><div>${esc(b.depart)} <small>${zone(b.from)}</small></div></div>
      <div class="flight-line"><b>${esc(b.flightNumber)}</b><span>${icon('plane')}</span><small>${esc(mins(b.duration||''))}</small></div>
      <div><b>${esc(b.to)}</b><div>${esc(b.arrive)} <small>${zone(b.to)}</small></div></div>
    </div>${b.connectionAfter&&i<group.length-1?`<div class="connection">${icon('clock')}${esc(b.to)} · ${w.connection} ${esc(mins(b.connectionAfter.split(' at ')[0]))}</div>`:''}`).join('')}
    <details class="flight-meta"><summary>${w.flightMore}${icon('down')}</summary>
      ${group.map(b=>`<p><strong>${esc(b.flightNumber)}</strong> · ${esc([b.aircraft,b.operator].filter(Boolean).join(' · '))}<br>${esc(loc(b.display?.detail))}</p>`).join('')}
    </details>
  </article>`;
}
function stayCard(b){
  const w=t();
  return `<article class="card booking hotel-card" id="booking-${esc(b.id)}">
    <div class="card-head"><b>${icon('hotel')}${esc(loc(b.display?.label||b.label))}</b>${badge(b)}</div>
    <h3>${esc(b.name)}</h3>
    <div class="dates">
      <div><small>${w.checkin}</small><b>${esc(date(b.checkIn))}</b><span>${esc(b.checkInTime)}</span></div>
      <span>${esc(count(b.nights,w.nights))}</span>
      <div><small>${w.checkout}</small><b>${esc(date(b.checkOut))}</b><span>${esc(b.checkOutTime)}</span></div>
    </div>
    <p>${esc(loc(b.display?.detail)||b.roomType)}${b.parking==='on-site'?` <span class="park">${w.parking}</span>`:''}</p>
    <div class="address"><span>${esc(b.address)}</span>${booked(b)?nav(b.address,b.name):''}</div>
  </article>`;
}
function carCard(b){
  const w=t(),place=b.dropoffAddress||b.pickupAddress;
  return `<article class="card booking car-card" id="booking-${esc(b.id)}">
    <div class="card-head"><b>${icon('car')}${esc(b.provider||w.car)} · ${esc(count(b.seats,w.seats))}</b>${badge(b)}</div>
    <div class="car-layout"><div><h3>${esc([b.year,b.name].filter(Boolean).join(' '))}</h3>
      <div class="car-dates">
        <div><small>${w.pickup} · ${esc(b.pickup)}</small><b>${esc(date(b.pickupDate))} · ${esc(b.pickupTime)} PT</b></div>
        <div><small>${w.dropoff} · ${esc(b.dropoff)}</small><b>${esc(date(b.dropoffDate))} · ${esc(b.dropoffTime)} PT</b></div>
      </div>
    </div><div class="handoff"><p>${esc(loc(b.display?.detail))}</p>
      <div class="address"><span>${esc(place)}</span>${booked(b)?nav(place,b.pickup||b.name):''}</div>
    </div></div>
  </article>`;
}
function applyFilter(filter){
  state.filter=filter;
  $$('#bookingFilters button').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.filter===filter));
  $$('[data-category]').forEach(group=>group.hidden=filter!=='all'&&filter!==group.dataset.category);
}
function bookings(){
  const list=state.data.bookings,w=t(),done=list.filter(booked).length;
  $('tripOpsDashboard').innerHTML=`<span class="badge ${done===list.length?'ok':'pending'}">${done===list.length?icon('done'):''}${done} / ${list.length} ${w.status}</span>`;
  const categories=['flight','hotel','car','more'].filter(k=>list.some(b=>cat(b)===k));
  $('bookingFilters').innerHTML=['all',...categories].map(k=>`<button type="button" data-filter="${k}">${icon(({flight:'plane',all:'grid'})[k]||k)}${w[k]}</button>`).join('');
  const open=new Set($$('.flight-meta[open]').map(el=>el.parentElement.id));
  $('bookingGrid').innerHTML=categories.map(k=>{
    const items=list.filter(x=>cat(x)===k);
    const html=k==='flight'?groups().map(flightsCard):items.map(b=>k==='hotel'?stayCard(b):k==='car'?carCard(b):
      `<article class="card booking"><div class="card-head"><b>${esc(b.name||loc(b.display?.label)||b.label)}</b>${badge(b)}</div></article>`);
    return `<div data-category="${k}">${html.join('')}</div>`;
  }).join('');
  $$('.flight-meta').forEach(el=>{el.open=open.has(el.parentElement.id)});
  applyFilter(categories.includes(state.filter)?state.filter:'all');
}
function dayAt(now){
  const key=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles'}).format(now);
  return state.data.itinerary.find(d=>d.endDate>=key)?.startDate||state.data.itinerary.at(-1)?.startDate;
}
function expander(){
  const open=$$('.day:not([open])').length===0;
  set('toggleDays',open?t().collapse:t().expand);
}
function timeline(first=false){
  const host=$('timeline'),now=Date.now(),w=t();
  const old=new Set($$('.day[open]').map(d=>d.dataset.date));
  const active=dayAt(now);
  host.innerHTML=state.data.itinerary.map(d=>{
    const expanded=first?d.startDate===active:old.has(d.startDate);
    const stay=lookup(d.stayId);
    const events=d.events.map(e=>{
      const time=loc(e.time),zoneText=/\d/.test(time)?stamp(e):'';
      const b=lookup(e.bookingId);
      const title=loc(e.title);
      return `<div class="event ${e.iso===state.next?'is-next':''}">
        <div class="event-time">${esc(time)} <small>${zoneText}</small></div>
        <div><b>${esc(title)}</b><div class="event-detail">${esc(b&&!booked(b)?w.pending:loc(e.detail))}</div></div>
        ${!b||booked(b)?nav(e.place,title,true):''}
      </div>`;
    }).join('');
    const overnight=stay&&booked(stay)?`<button type="button" class="overnight" data-jump="${esc(stay.id)}">${icon('hotel')}${w.stay} · ${esc(stay.shortName||stay.name)} ${esc(stay.label)}</button>`:'';
    return `<details id="day-${esc(d.startDate)}" class="day" data-date="${esc(d.startDate)}" ${expanded?'open':''}>
      <summary><span class="day-date">${esc(d.date)}</span><span><b>${esc(loc(d.title))}</b><span class="day-sub">${esc(loc(d.sub))}</span></span>${icon('down')}</summary>
      <div class="day-body">${events}${overnight}</div></details>`;
  }).join('');
  expander();
}
function checklistStats(){
  const done=state.data.checklist.filter(x=>state.checked.has(x.id)).length;
  set('checklistHint',done+' / '+state.data.checklist.length+' '+t().done);
  set('localNote',state.persistent?t().saved:t().temporary);
}
function checklist(){
  $('todoList').innerHTML=state.data.checklist.map(x=>`<label class="todo"><input type="checkbox" data-item="${esc(x.id)}" ${state.checked.has(x.id)?'checked':''}><span>${esc(loc(x.title))}</span></label>`).join('');
  checklistStats();
}
function renderAll(first=false){
  shell();
  if(!state.data)return;
  $('today').hidden=false;
  $('loadState').hidden=true;
  state.next=countdown();
  overview(); bookings(); timeline(first); checklist();
}
function tick(){
  if(!state.data)return;
  const next=countdown();
  if(next!==state.next){state.next=next;timeline()}
}
function recordError(error){
  state.errors.push(String(error?.name||'LoadError'));
  if(state.errors.length>10)state.errors.shift();
}
async function refreshData(user=false){
  if(state.loading)return;
  state.loading=true;
  const refresh=$('refreshDataButton');
  refresh.disabled=true;
  if(user)set('refreshStatus',t().loading);
  const controller=new AbortController(),stop=setTimeout(()=>controller.abort(),10000);
  try{
    const r=await fetch('./trip-data.json?v=51',{cache:'no-store',signal:controller.signal});
    if(!r.ok)throw Error('load failed');
    const data=read(await r.json()),first=!state.data;
    if(first||JSON.stringify(data)!==JSON.stringify(state.data)){
      state.data=data;
      if(first){
        try{state.checked=new Set(JSON.parse(get('travel.check.'+data.trip.id)||'[]'))}catch{}
      }
      renderAll(first);
      window.dispatchEvent(new CustomEvent('travel:data',{detail:{data}}));
    }
    if(user)set('refreshStatus',r.headers.get('X-Travel-Offline')?t().offline:t().updated);
  }catch(error){
    recordError(error);
    if(!state.data){
      $('loadState').innerHTML=`${t().failed} <button class="action" id="retry" type="button">${t().retry}</button>`;
      $('retry').onclick=()=>{refreshData(true);window.TravelWeather?.refresh()};
    }
    if(user)set('refreshStatus',t().failed);
  }finally{clearTimeout(stop);refresh.disabled=false;state.loading=false}
}
function spy(){
  const links=$$('.bottom-nav a'),sections=links.map(a=>$(a.dataset.target));
  let active=sections[0];
  for(const section of sections)if(section.getBoundingClientRect().top<innerHeight*.35)active=section;
  if(innerHeight+scrollY>=document.documentElement.scrollHeight-8)active=sections.at(-1);
  for(const link of links){
    const current=link.dataset.target===active.id;
    link.classList.toggle('active',current);
    if(current)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
  }
}
function visit(el){
  if(!el)return;
  el.tabIndex=-1;
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'start'});
}
function wire(){
  $$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
  $('languageButton').onclick=()=>languageMenu($('languageMenu').hidden);
  $$('[data-language]').forEach(b=>b.onclick=()=>{setLanguage(b.dataset.language);$('languageButton').focus()});
  $('themeButton').onclick=()=>{state.theme=state.theme==='light'?'dark':'light';save('travel.theme',state.theme);theme()};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('languageMenu').hidden){languageMenu(false);$('languageButton').focus()}});
  document.addEventListener('click',e=>{
    if(!e.target.closest('.actions'))languageMenu(false);
    const btn=e.target.closest('[data-jump]');
    if(btn){applyFilter('all');visit($('booking-'+btn.dataset.jump))}
  });
  $('nextEvent').onclick=()=>{
    const day=$('day-'+$('nextEvent').dataset.day);
    if(day){day.open=true;visit(day)}
  };
  $('bookingFilters').onclick=e=>{
    const btn=e.target.closest('[data-filter]');
    if(btn)applyFilter(btn.dataset.filter);
  };
  $('timeline').addEventListener('toggle',expander,true);
  $('toggleDays').onclick=()=>{
    const open=$$('.day:not([open])').length>0;
    $$('.day').forEach(d=>d.open=open);
    expander();
  };
  $('todoList').onchange=e=>{
    const id=e.target.dataset.item;
    if(!id)return;
    if(e.target.checked)state.checked.add(id);else state.checked.delete(id);
    state.persistent=save('travel.check.'+state.data.trip.id,JSON.stringify([...state.checked]));
    checklistStats();
  };
  $('refreshDataButton').onclick=()=>{refreshData(true);window.TravelWeather?.refresh()};
  addEventListener('scroll',spy,{passive:true});
  addEventListener('online',()=>{network();refreshData()});
  addEventListener('offline',network);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();if(navigator.onLine)refreshData()}});
  addEventListener('error',e=>recordError(e.error));
  addEventListener('unhandledrejection',e=>recordError(e.reason));
}
function runDiagnostics(){
  const ids=$$('[id]').map(x=>x.id),issues=[];
  if(new Set(ids).size!==ids.length)issues.push('Duplicate id');
  if(state.lang==='en'&&/[\u3400-\u9fff]/.test(document.body.innerText.replace(/简体中文|繁體中文/g,'')))issues.push('Mixed languages');
  return {version:VERSION,language:state.lang,theme:state.theme,dataLoaded:!!state.data,online:navigator.onLine,serviceWorker:!!navigator.serviceWorker?.controller,errors:state.errors,issues};
}
window.TravelOS={version:VERSION,getData:()=>state.data,getLang:()=>state.lang,setLanguage,refreshData,runDiagnostics,localize:loc,ui:t,icon};
wire();shell();
refreshData().then(()=>{
  const section=document.getElementById(location.hash.slice(1));
  if(section&&section.matches('main section, .day, .booking')){
    if(section.classList.contains('day'))section.open=true;
    section.scrollIntoView({behavior:'instant'});
  }
  spy();
});
setInterval(tick,1000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(recordError);
})();
