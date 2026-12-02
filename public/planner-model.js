/* Shared civil-time calculations. Dates are calendar days; time values are Kyiv wall-clock minutes (no DST conversion). */
globalThis.PlannerModel=(()=>{
 const names={aps:'APS',dps:'ДПС',transfer:'Трансфер',commercial:'Пром. серія',repair:'Ремонт/Монтажні роботи',idle:'Простій'}, defaults=['aps','dps','transfer'], all=Object.keys(names), routeKinds=['aps','repair','idle'];
 const processNames=['Підготовчі операції','Приготування','Витримка','Контроль','Фільтрація','Наповнення','Ліофілізація','Закатування','Перевірка герметичності'];
 const day=s=>Date.parse(s+'T00:00:00Z')/86400000, iso=n=>new Date(n*86400000).toISOString().slice(0,10);
 function routeOnly(k){return k==='repair'||k==='idle'}
 function scopeAllowed(k,scope){return scope==='route'?routeKinds.includes(k):scope==='product'&&!routeOnly(k)&&all.includes(k)}
 function routeDowntime(e,products){if(e?.scope!=='product'||!routeOnly(e.kind))return e;const p=products instanceof Map?products.get(e.ownerId):products.find(p=>p.id===e.ownerId);return p?{...e,scope:'route',ownerId:p.routeId}:e}
 function kinds(v){if(v===undefined)return defaults.slice();if(!Array.isArray(v)||!v.length||v.some(k=>!all.includes(k))||new Set(v).size!==v.length)throw Error('Оберіть хоча б один допустимий тип блоку');return all.filter(k=>v.includes(k))}
 function steps(v){if(v===undefined||v===null)return [];if(!Array.isArray(v)||v.length>100)throw Error('Максимум 100 операцій');return v.map(s=>{if(!s||typeof s.name!=='string'||!s.name.trim()||s.name.trim().length>160||!Number.isSafeInteger(s.minutes)||s.minutes<1||s.minutes>525600)throw Error('Кожна операція повинна мати назву та додатну тривалість');return {name:s.name.trim(),minutes:s.minutes}})}
 function clock(t){if(typeof t!=='string'||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Вкажіть час початку');return Number(t.slice(0,2))*60+Number(t.slice(3))}
 function time(m){const n=((m%1440)+1440)%1440;return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
 function total(s){return steps(s).reduce((a,b)=>a+b.minutes,0)}
 function at(m){return iso(Math.floor(m/1440))+'T'+time(m)}
 function advanced(e){return Array.isArray(e.operations)&&e.operations.length>0}
 function precise(e){return advanced(e)||e.timed===true}
 function repetitions(e){if(e.kind==='repair'||e.kind==='idle')return 1;const n=e.count??1;if(!Number.isSafeInteger(n)||n<1||n>999)throw Error('Кількість серій / APS: від 1 до 999');return n}
 function processDuration(e){return total(e.operations)*repetitions(e)}
 function bounds(e){const start=day(e.start)*1440+(precise(e)?clock(e.startTime):0),end=advanced(e)?start+processDuration(e):e.timed===true?start+e.durationMinutes:(day(e.end)+1)*1440;return {start,end}}
 function derive(e){const operations=steps(e.operations);if(!operations.length&&e.timed!==true)return {};const minutes=operations.length?total(operations)*repetitions(e):e.durationMinutes,start=day(e.start)*1440+clock(e.startTime),end=start+minutes;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(minutes)||minutes<1||start<day('2020-01-01')*1440||end>(day('2099-12-31')+1)*1440)throw Error('Тривалість виходить за межі календаря');return {...(operations.length?{operations}:{timed:true,durationMinutes:minutes}),startTime:time(start),end:iso(Math.floor((end-1)/1440)),endAt:at(end)}}
 function timedFields(e,startMinute,endMinute){if(!Number.isSafeInteger(startMinute)||!Number.isSafeInteger(endMinute)||endMinute<=startMinute||startMinute<day('2020-01-01')*1440||endMinute>(day('2099-12-31')+1)*1440)throw Error('Залежності виходять за межі календаря або тривалість некоректна');const start=iso(Math.floor(startMinute/1440));if(advanced(e))return {start,...derive({...e,start,startTime:time(startMinute)})};if(startMinute%1440===0&&endMinute%1440===0&&!e.timed)return {start,end:iso(endMinute/1440-1)};return {start,...derive({start,startTime:time(startMinute),timed:true,durationMinutes:endMinute-startMinute})}}
 function shift(e,startMinute){const b=bounds(e);return timedFields(e,startMinute,startMinute+b.end-b.start)}
 const duration=m=>Math.floor(m/60)+' год '+String(m%60).padStart(2,'0')+' хв';
 const label=e=>precise(e)?e.start+' '+e.startTime+' — '+derive(e).endAt.replace('T',' ')+' · '+duration(bounds(e).end-bounds(e).start):e.start+' — '+e.end;
 const forms={container10:'Контейнер №10',container8:'Контейнер №8',vial:'Флакон',ampoule:'Ампула',bag:'Пакет',syringe:'Шприц',cartridge:'Картридж',custom:'Власна форма'};
 function formFields(p){const form=p.releaseForm||'',custom=p.customForm||'',characteristic=p.packCharacteristic||'';if(typeof form!=='string'||typeof custom!=='string'||typeof characteristic!=='string'||custom.length>160||characteristic.length>200||form&&!Object.hasOwn(forms,form)||form==='custom'&&!custom.trim())throw Error('Вкажіть коректну форму випуску та характеристику');return {...(form?{releaseForm:form}:{}),...(form==='custom'?{customForm:custom.trim()}:{}),...(characteristic.trim()?{packCharacteristic:characteristic.trim()}:{})}}
 function formUnits(form){return form==='container10'?10:form==='container8'?8:form?1:null}
 function inferForm(p,r){if(!p)return '';const src=String(p.pack||'')+' '+String(p.name||''),line=String(r?.line||'');const neb=/(?:^|\D)2(?:\D|$)/.test(line)||/небул|однодозов.*полімер/i.test(src);if(neb){if(p.unitsPerPack===10||/№\s*10(?!\d)/.test(src))return 'container10';if(p.unitsPerPack===8||/№\s*8(?!\d)/.test(src))return 'container8';return ''}if(/картридж/i.test(src))return 'cartridge';if(/шприц/i.test(src))return 'syringe';if(/ампул/i.test(src))return 'ampoule';if(/флакон|\b\d+\s*R\b/i.test(src))return 'vial';if(/пакет/i.test(src))return 'bag';return ''}
 function inferCharacteristic(p,form){if(form!=='vial')return '';const m=String(p?.pack||'').match(/(?:^|\s)(\d+\s*R)(?:\s|$)/i);return m?m[1].replace(/\s/g,'').toUpperCase():''}
 function cascade(before,after){
  const routeMap=p=>new Map(p.products.map(x=>[x.id,x.routeId])),aRoutes=routeMap(before),bRoutes=routeMap(after),routeOf=(e,rs)=>e.scope==='route'?e.ownerId:rs.get(e.ownerId),old=new Map(before.events.map(e=>[e.id,e])),next=new Map(after.events.map(e=>[e.id,e])),edits=new Set(),rules=new Map(),remainingRoutes=new Set(after.routes.map(r=>r.id));
  const add=(r,threshold,delta)=>{if(!r||!delta||!remainingRoutes.has(r))return;if(!rules.has(r))rules.set(r,[]);rules.get(r).push({threshold,delta})};
  for(const [id,a] of old){const b=next.get(id),ra=routeOf(a,aRoutes),aa=bounds(a);if(!b){edits.add(id);add(ra,aa.end,aa.start-aa.end);continue}const rb=routeOf(b,bRoutes),bb=bounds(b);if(ra===rb&&aa.start===bb.start&&aa.end===bb.end)continue;edits.add(id);if(ra===rb)add(ra,aa.end,bb.end-aa.end);else{add(ra,aa.end,aa.start-aa.end);add(rb,bb.start,bb.end-bb.start)}}
  for(const [id,b] of next)if(!old.has(id)){edits.add(id);const bb=bounds(b);add(routeOf(b,bRoutes),bb.start,bb.end-bb.start)}
  for(const list of rules.values()){list.sort((a,b)=>a.threshold-b.threshold);let sum=0;for(const r of list){sum+=r.delta;r.sum=sum}}
  let shifted=0;for(const b of after.events){if(edits.has(b.id))continue;const a=old.get(b.id),list=rules.get(routeOf(b,bRoutes));if(!a||!list?.length)continue;const start=bounds(a).start;let lo=0,hi=list.length;while(lo<hi){const mid=(lo+hi)>>1;if(list[mid].threshold<=start)lo=mid+1;else hi=mid}const delta=lo?list[lo-1].sum:0;if(delta){Object.assign(b,shift(b,start+delta));shifted++}}
  return shifted;
 }
 return {routeOnly,scopeAllowed,routeDowntime,cascade,repetitions,processDuration,precise,timedFields,forms,formFields,formUnits,inferForm,inferCharacteristic,names,defaults,all,routeKinds,processNames,kinds,steps,clock,time,total,at,advanced,bounds,derive,shift,duration,label,day,iso};
})();