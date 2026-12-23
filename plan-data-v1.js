(() => {
  'use strict';
  // Fail closed on legacy responses and keep amounts out of localized text, links and diagnostics.
  const financial = /(?:amount|cost|price|currency|fee|fare|payment|prepay|budget|parkingper|roomtotal|taxes|totalpaid|totalusd|charges?|refund|listingurl|cancellation|^total$|^rate$|^planning$|^reservations$)/i;
  const monetaryText = /[$€£¥￥₩₹]|\b(?:USD|CAD|EUR|GBP|RMB|CNY|JPY|AUD|dollars?)\b|美元|美金|\d\s*元|价格|價格|含税|含稅|預扣|预扣|\d[\d,]*\.\d{2}(?!\d)(?!\.\d)/i;
  function publicValue(value,key='') {
    if (value == null || typeof value === 'boolean') return value;
    if (typeof value === 'number') return ['lat','lng','nights','travelers','seats','rooms','year','schemaVersion','pollIntervalMinutes'].includes(key) ? value : undefined;
    if (typeof value === 'string') {
      if (['iso','start','end','syncedAt','lastWriteAt','lastChecked'].includes(key) && /^\d{4}-\d\d-\d\d[T \d:+.Z-]+$/.test(value)) return value;
      return monetaryText.test(value) ? '' : value;
    }
    if (Array.isArray(value)) return value.map(x=>publicValue(x)).filter(x=>x!==undefined);
    const result={};
    for (const [k,v] of Object.entries(value)) {
      if (financial.test(k) || ['__proto__','prototype','constructor'].includes(k)) continue;
      const safe=publicValue(v,k);
      if (safe!==undefined) result[k]=safe;
    }
    return result;
  }
  function read(input) {
    if (input?.publicView!=='itinerary-v1') throw Error('Unexpected data version');
    const data=publicValue(input);
    if (!Number.isFinite(Date.parse(data.trip?.start)) || !Number.isFinite(Date.parse(data.trip?.end)) ||
        !Array.isArray(data.bookings) || !Array.isArray(data.itinerary) || !data.itinerary.length ||
        data.itinerary.some(day=>!Array.isArray(day.events)||day.events.some(e=>!Number.isFinite(Date.parse(e.iso)))) ||
        new Set(data.bookings.map(b=>b.id)).size!==data.bookings.length) throw Error('Invalid itinerary');
    // The mailbox parser can mistake a receipt date for the flight date.
    // Restore a verified leg only when its imported schedule is incomplete.
    for (const b of data.bookings) {
      const r=b.reviewedSchedule;
      if (b.type!=='flight'||!r||!['BOOKED','PAID'].includes(b.status)) continue;
      if (b.flightNumber!==r.flightNumber || b.from!==r.from || b.to!==r.to) continue;
      if (![b.depart,b.arrive].every(v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) {
        for(const k of ['date','depart','arrive','status']) b[k]=r[k];
      }
    }
    return data;
  }

  // All UI strings use the same language order.
  const words={
    today:['概览','總覽','Overview'],bookings:['预订','預訂','Bookings'],plan:['日程','行程','Itinerary'],map:['路线','路線','Route'],list:['清单','清單','Checklist'],
    nav:['行程导航','行程導覽','Trip navigation'],lang:['简','繁','EN'],choose:['选择语言','選擇語言','Language'],
    online:['在线','連線中','Online'],offline:['离线','離線','Offline'],light:['切换为浅色','切換為淺色','Light mode'],dark:['切换为深色','切換為深色','Dark mode'],
    next:['下一步','下一步','Up next'],overview:['行程速览','行程速覽','Trip at a glance'],route:['查看地图','檢視地圖','Map'],
    until:['距离首班飞机起飞','距離首班飛機起飛','Until takeoff'],days:['天','天','days'],day:['天','天','day'],
    progress:['旅程还剩','旅程還剩','Time remaining'],done:['完成','完成','Done'],end:['旅程结束','旅程結束','Trip complete'],
    outbound:['去程','去程','Outbound'],inbound:['返程','回程','Return'],via:['经','經','via'],connection:['转机','轉機','Connection'],
    flight:['航班','航班','Flights'],hotel:['住宿','住宿','Stays'],car:['用车','用車','Car'],all:['全部','全部','All'],
    bookingsTitle:['出行预订','旅行預訂','Reservations'],localTime:['时间均为当地时间','時間均為當地時間','All times are local'],
    status:['项已确认','項已確認','confirmed'],pending:['待确认','待確認','To confirm'],confirmed:['已预订','已預訂','Booked'],checkedIn:['已值机','已報到','Checked in'],ticketed:['已出票','已出票','Ticketed'],
    filters:['按类别查看预订','按類別檢視預訂','Filter bookings'],flightMore:['承运方与乘机提醒','承運方與搭機提醒','Operator & travel notes'],
    nights:['晚','晚','nights'],checkin:['入住','入住','Check-in'],checkout:['退房','退房','Check-out'],drive:['导航','導航','Directions'],
    pickup:['取车','取車','Pick up'],dropoff:['还车','還車','Return'],seats:['座','座','seats'],parking:['酒店内停车','飯店內停車','On-site parking'],
    transfer:['机场接送','機場接送','Airport rides'],handoff:['取还车地点','取還車地點','Rental location'],
    allDays:['每日行程','每日行程','Daily itinerary'],expand:['展开全部','展開全部','Expand all'],collapse:['收起全部','收合全部','Collapse all'],
    stay:['当晚住宿','當晚住宿','Stay'],mapTitle:['行程路线','行程路線','Trip map'],mapSub:['航班与自驾','航班與自駕','Flights and drives'],
    todo:['出行清单','旅行清單','Travel checklist'],saved:['勾选结果只保存在本设备上。','勾選結果只儲存在這台裝置上。','Checkmarks are saved on this device only.'],
    temporary:['浏览器未启用存储，勾选结果仅本次有效。','瀏覽器未啟用儲存，勾選結果只在本次有效。','Checkmarks are available for this session only.'],
    refresh:['刷新行程','更新行程','Refresh trip'],loading:['加载中…','載入中…','Loading…'],updated:['已刷新','已更新','Refreshed'],reviewed:['行程核对','行程核對','Reviewed'],
    failed:['暂时无法更新，请联网后重试。','暫時無法更新，請連線後重試。','Could not update. Reconnect and try again.'],
    retry:['重试','重試','Retry'],details:['查看日程','檢視行程','View day'],more:['其他预订','其他預訂','Other bookings']
  };
  const labels=Object.fromEntries(['zh-CN','zh-TW','en'].map((lang,i)=>[lang,Object.fromEntries(Object.entries(words).map(([k,v])=>[k,v[i]]))]));
  globalThis.TravelPlan={read,labels};
})();
