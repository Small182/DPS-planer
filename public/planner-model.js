/* Shared civil-time calculations. Dates are calendar days; time values are Kyiv wall-clock minutes (no DST conversion). */
globalThis.PlannerModel=(()=>{
 const names={aps:'APS',dps:'ДПС',transfer:'Трансфер',commercial:'Пром. серія',repair:'Ремонт/Монтажні роботи',idle:'Простій',audit:'Аудит'}, defaults=['aps','dps','transfer'], all=Object.keys(names), routeKinds=['aps','repair','idle','audit'];
 const processNames=['Підготовчі операції','Приготування','Витримка','Контроль','Фільтрація','Наповнення','Ліофілізація','Закатування','Перевірка герметичності'];
 const day=s=>Date.parse(s+'T00:00:00Z')/86400000, iso=n=>new Date(n*86400000).toISOString().slice(0,10);
 let vocabulary='lz';
 function setVocabulary(mode){vocabulary=mode==='mv'?'mv':'lz';names.dps=vocabulary==='mv'?'ДПП':'ДПС';names.commercial=vocabulary==='mv'?'Пром. партія':'Пром. серія';return vocabulary}
 function term(text,mode=vocabulary){const abbr=mode==='mv'?'МВ':'ЛЗ';return String(text).replace(/(?<![а-яіїєґА-ЯІЇЄҐ])ДП[СП](?![а-яіїєґА-ЯІЇЄҐ])/gu,mode==='mv'?'ДПП':'ДПС').replace(/(?<![а-яіїєґА-ЯІЇЄҐ])препарат(?:ами|ів|ові|ом|ах|ам|и|у|і|а)?(?![а-яіїєґА-ЯІЇЄҐ])/giu,abbr).replace(/(?<![а-яіїєґА-ЯІЇЄҐ])сері(?:єю|ями|ях|ям|й|я|ї|ю|є|і)(?![а-яіїєґА-ЯІЇЄҐ])/giu,w=>{if(mode!=='mv')return w;const endings={'серія':'партія','серії':'партії','серій':'партій','серію':'партію','серією':'партією','серіями':'партіями','серіях':'партіях','серіям':'партіям'};const v=endings[w.toLowerCase()]||w;return w[0]===w[0].toUpperCase()?v[0].toUpperCase()+v.slice(1):v})}
 function routeOnly(k){return k==='repair'||k==='idle'||k==='audit'}
 function scopeAllowed(k,scope){return scope==='route'?routeKinds.includes(k):scope==='product'&&!routeOnly(k)&&all.includes(k)}
 function routeDowntime(e,products){if(e?.scope!=='product'||!routeOnly(e.kind))return e;const p=products instanceof Map?products.get(e.ownerId):products.find(p=>p.id===e.ownerId);return p?{...e,scope:'route',ownerId:p.routeId}:e}
 function auditRoutes(e,routes){if(e.kind!=='audit')return [];const valid=new Set(routes.map(r=>r.id));return e.auditAll===true?[...valid]:[...new Set(e.auditRouteIds??[e.ownerId])].filter(id=>valid.has(id))}
 function auditFields(e,routes){if(e.kind!=='audit')return {};if(e.auditAll!==undefined&&typeof e.auditAll!=='boolean')throw Error('Некоректна область аудиту');if(e.auditRouteIds!==undefined&&(!Array.isArray(e.auditRouteIds)||e.auditRouteIds.some(id=>typeof id!=='string')))throw Error('Некоректні маршрути аудиту');const ids=auditRoutes(e,routes);if(!ids.length)throw Error('Оберіть хоча б один маршрут аудиту');return {scope:'route',ownerId:ids.includes(e.ownerId)?e.ownerId:ids[0],auditAll:e.auditAll===true,auditRouteIds:e.auditAll===true?[]:ids}}
 function kinds(v){if(v===undefined)return defaults.slice();if(!Array.isArray(v)||!v.length||v.some(k=>!all.includes(k))||new Set(v).size!==v.length)throw Error('Оберіть хоча б один допустимий тип блоку');return all.filter(k=>v.includes(k))}
 function steps(v){if(v===undefined||v===null)return [];if(!Array.isArray(v)||v.length>100)throw Error('Максимум 100 операцій');return v.map(s=>{if(!s||typeof s.name!=='string'||!s.name.trim()||s.name.trim().length>160||!Number.isSafeInteger(s.minutes)||s.minutes<1||s.minutes>525600)throw Error('Кожна операція повинна мати назву та додатну тривалість');return {name:s.name.trim(),minutes:s.minutes,...(typeof s.id==='string'&&/^[\w-]{1,100}$/.test(s.id)?{id:s.id}:{})}})}
 function processLabels(ops){const counts=new Map(),seen=new Map();for(const op of ops){const key=String(op.name).trim().toLocaleLowerCase('uk');counts.set(key,(counts.get(key)||0)+1)}let fill=0;return ops.map((op,i)=>{const key=String(op.name).trim().toLocaleLowerCase('uk'),n=(seen.get(key)||0)+1;seen.set(key,n);const isFill=/^наповнення(?:\s+\d+)?$/iu.test(op.name.trim());return {...op,id:op.id||'op-'+(i+1),displayName:op.name+(counts.get(key)>1?' №'+n:''),division:isFill?++fill:0}})}
 function fillingDivisions(e){const found=processLabels(steps(e.operations)).filter(op=>op.division);return found.length?found.map(op=>({id:op.id,index:op.division,name:op.displayName})): [{id:'default',index:1,name:'Наповнення'}]}
 function traceFields(e){
  if(e.seriesDetails===undefined||e.seriesDetails===null)return {};
  if(!Array.isArray(e.seriesDetails)||e.seriesDetails.length>999)throw Error('Некоректні дані серій');
  const trim=(v,max=200)=>{if(v===undefined||v===null)return '';if(typeof v!=='string'||v.length>max)throw Error('Некоректне текстове поле матеріалу');return v.trim()};
  const list=(v,max)=>{if(v===undefined)return [];if(!Array.isArray(v)||v.length>max)throw Error('Забагато записів матеріалів або сировини');return v};
  const row=(r,quantity)=>{if(!r||typeof r!=='object')throw Error('Некоректний компонент');const out={name:trim(r.name),manufacturer:trim(r.manufacturer),lot:trim(r.lot),analysis:trim(r.analysis)};if(quantity){out.unit=materialUnit(r.unit);if(r.quantity!==undefined&&r.quantity!==null&&r.quantity!==''){if(typeof r.quantity!=='number'||!Number.isFinite(r.quantity)||r.quantity<0||r.quantity>1000000000||out.unit==='шт.'&&!Number.isSafeInteger(r.quantity))throw Error('Некоректна кількість матеріалу');out.quantity=r.quantity}}return out};
  const ids=new Set(),validFills=new Set(fillingDivisions(e).map(x=>x.id)),details=list(e.seriesDetails,999).map(d=>{if(!d||!Number.isSafeInteger(d.index)||d.index<1||d.index>repetitions(e)||ids.has(d.index))throw Error('Некоректний порядковий номер серії');ids.add(d.index);const number=trim(d.number,100),raw=list(d.raw,100).map(r=>row(r,false)),fillIds=new Set(),fills=list(d.fills,100).map(f=>{if(!f||typeof f.operationId!=='string'||!validFills.has(f.operationId)||fillIds.has(f.operationId))throw Error('Некоректний поділ матеріалів');fillIds.add(f.operationId);return {operationId:f.operationId,materials:list(f.materials,100).map(r=>row(r,true))}});return {index:d.index,...(number?{number}:{}),raw,fills}}).filter(d=>d.number||d.raw.length||d.fills.some(f=>f.materials.length)).sort((a,b)=>a.index-b.index);
  return details.length?{seriesDetails:details}:{};
 }
 function defaultMaterials(pack){
  if(!pack||pack.notApplicable)return [];
  const form=pack.form,characteristic=String(pack.characteristic||'').trim(),named=n=>[n,characteristic].filter(Boolean).join(' · ');
  let names=pack.packing?(pack.formName?[named(pack.formName)]:[]):form==='container8'||form==='container10'?['Поліетилен']:form==='vial'?[named('Флакон'),'Пробка','Ковпачок']:form==='bag'?[named('Пакет'),'Закупорювальний пристрій']:form==='syringe'||form==='cartridge'?[named('Циліндр'),'Закупорювальний пристрій']:form==='ampoule'?[named('Ампула')]:form==='custom'&&pack.formName?[named(pack.formName)]:[];
  return names.map(name=>({name,manufacturer:'',lot:'',analysis:'',unit:name==='Поліетилен'&&!pack.packing?'кг':'шт.'}));
 }
 function materialUnit(value){if(value===undefined||value===null||value==='')return 'шт.';if(typeof value!=='string'||value.length>40)throw Error('Одиниця виміру: до 40 символів');const unit=value.trim().normalize('NFC'),key=unit.toLocaleLowerCase('uk-UA');return !unit||key==='шт'||key==='шт.'?'шт.':key==='кг'||key==='кг.'?'кг':unit}
 function materialQuantity(row,quantity){if(!Number.isFinite(quantity))return null;const unit=materialUnit(row.unit);if(unit==='шт.')return quantity;if(unit==='кг'&&/^полі[еє]тилен$/iu.test(String(row.name).trim()))return Math.round(quantity*55)/1000;return null}
 function materialReserve(base,unit){return materialUnit(unit)==='шт.'?Math.ceil(base*2/100-1e-9):Math.ceil(base*20-1e-8)/1000}
 function divisionQuantity(total,n,i){if(!Number.isSafeInteger(total)||total<0||!Number.isInteger(n)||n<1||i<1||i>n)return null;return Math.floor(total/n)+(i<=total%n?1:0)}
 function addMonthsMinute(minute,months){const d=new Date(Math.floor(minute/1440)*86400000),t=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+months,1)),last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();return Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),Math.min(last,d.getUTCDate()))/86400000*1440+((minute%1440)+1440)%1440}
 function numberedKind(k){return ['transfer','dps','commercial','aps'].includes(k)}
 function serialInfo(plan){
  const list=plan.events.filter(e=>numberedKind(e.kind)).sort((a,b)=>bounds(a).start-bounds(b).start||String(a.id).localeCompare(String(b.id))),out=new Map(),ord=new Map(),annual=new Map(),ownerPrefixes=new Map(),aps=new Map(),reserved=new Map();
  const key=(e,year)=>[e.scope,e.ownerId,e.kind==='aps'?'aps':'production',year].join('|');
  for(const e of list){const b=bounds(e),n=repetitions(e);for(const d of e.seriesDetails||[]){if(!d.number)continue;const year=iso(Math.floor((b.start+Math.floor((b.end-b.start)*(d.index-1)/n))/1440)).slice(0,4),k=key(e,year);if(!reserved.has(k))reserved.set(k,new Set());reserved.get(k).add(d.number.toLocaleUpperCase('uk'))}}
  for(const e of list){const b=bounds(e),n=repetitions(e),items=[],owner=e.scope+'|'+e.ownerId,ordKey=owner+'|'+e.kind,manual=new Map((e.seriesDetails||[]).map(d=>[d.index,d.number]));for(let i=1;i<=n;i++){
    const start=b.start+Math.floor((b.end-b.start)*(i-1)/n),stop=b.start+Math.ceil((b.end-b.start)*i/n),year=iso(Math.floor(start/1440)).slice(0,4),k=key(e,year);let ordinal;
    if(e.kind==='aps'){const actual=e.actualEnd&&e.actualStart?actualBounds(e):null,completed=actual?(n===1?actualCompletion(e):e.actualStartTime&&e.actualEndTime?actual.start+Math.ceil((actual.end-actual.start)*i/n):Math.floor((actual.start+Math.ceil((actual.end-actual.start)*i/n)-1)/1440)*1440):precise(e)?stop:Math.floor((stop-1)/1440)*1440;let cycle=aps.get(owner);if(!cycle||start>=cycle.expires){cycle={count:0,expires:addMonthsMinute(completed,6)};aps.set(owner,cycle)}ordinal=++cycle.count}
    else{const okey=ordKey;ordinal=(ord.get(okey)||0)+1;ord.set(okey,ordinal)}
    const prefixKey=owner+'|'+(e.kind==='aps'?'aps':'production');let seq=annual.get(k);if(!seq){seq={next:1,...(ownerPrefixes.get(prefixKey)||{prefix:'',numeric:false})};annual.set(k,seq)}
    const explicit=manual.get(i)||'',match=explicit.match(/^(\p{L}{2})(\d+)(\d)$/u);let number=explicit;
    if(explicit){if(match&&match[3]===year.at(-1)&&Number.isSafeInteger(+match[2])){seq.prefix=match[1];seq.numeric=false;seq.next=Math.max(seq.next,+match[2]+1);ownerPrefixes.set(prefixKey,{prefix:seq.prefix,numeric:false})}else if(/^\d+$/.test(explicit)&&Number.isSafeInteger(+explicit)){seq.numeric=true;seq.prefix='';seq.next=Math.max(seq.next,+explicit+1);ownerPrefixes.set(prefixKey,{prefix:'',numeric:true})}else seq.next++}
    else{if(seq.prefix||seq.numeric){do{number=seq.numeric?String(seq.next):seq.prefix+seq.next+year.at(-1);seq.next++}while(reserved.get(k)?.has(number.toLocaleUpperCase('uk')))}else seq.next++}
    items.push({index:i,ordinal,number,explicit:!!explicit,year})
   }out.set(e.id,items)
  }return out;
 }
 function actualFields(e){
  const out={};for(const side of ['Start','End']){const date=e['actual'+side]??'',time=e['actual'+side+'Time']??'';
   if(date){if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'2020-01-01'||date>'2099-12-31'||!Number.isFinite(day(date))||iso(day(date))!==date)throw Error('Некоректна фактична дата');out['actual'+side]=date}
   if(time!==''){if(!date)throw Error('Для фактичного часу вкажіть дату');clock(time);out['actual'+side+'Time']=time}
  }
  if(out.actualEnd){if(!out.actualStart)throw Error('Фактичне завершення потребує початку');const b=actualBounds(out);if(b.end<=b.start)throw Error('Фактичне завершення має бути пізніше початку')}
  return out
 }
 function kyivMinute(now=new Date()){const date=now.toLocaleDateString('sv-SE',{timeZone:'Europe/Kyiv'}),t=now.toLocaleTimeString('en-GB',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});return day(date)*1440+clock(t)}
 function actualBounds(e,now=kyivMinute()){
  if(!e.actualStart)return null;const start=day(e.actualStart)*1440+(e.actualStartTime?clock(e.actualStartTime):0),end=e.actualEnd?day(e.actualEnd)*1440+(e.actualEndTime?clock(e.actualEndTime):1440):Math.max(start+1,now);
  return {start,end,ongoing:!e.actualEnd}
 }
 function actualLabel(e,side){const d=e['actual'+side],t=e['actual'+side+'Time'];return d?d+(t?' '+t:''):''}
 function actualCompletion(e){return e.actualEnd?day(e.actualEnd)*1440+(e.actualEndTime?clock(e.actualEndTime):0):null}
 function copyTrace(e){const out=JSON.parse(JSON.stringify(e));delete out.actualStart;delete out.actualEnd;delete out.actualStartTime;delete out.actualEndTime;if(out.seriesDetails)out.seriesDetails=out.seriesDetails.map(d=>({index:d.index,raw:(d.raw||[]).map(r=>({...r,lot:'',analysis:''})),fills:(d.fills||[]).map(f=>({...f,materials:f.materials.map(r=>({...r,lot:'',analysis:''}))}))}));return out}
 function clock(t){if(typeof t!=='string'||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Вкажіть час початку');return Number(t.slice(0,2))*60+Number(t.slice(3))}
 function time(m){const n=((m%1440)+1440)%1440;return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
 function total(s){return steps(s).reduce((a,b)=>a+b.minutes,0)}
 function at(m){return iso(Math.floor(m/1440))+'T'+time(m)}
 function advanced(e){return Array.isArray(e.operations)&&e.operations.length>0}
 function precise(e){return advanced(e)||e.timed===true}
 function repetitions(e){if(routeOnly(e.kind))return 1;const n=e.count??1;if(!Number.isSafeInteger(n)||n<1||n>999)throw Error(term('Кількість серій / APS: від 1 до 999'));return n}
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
 function eventRoutes(e,plan,productRoutes=new Map(plan.products.map(p=>[p.id,p.routeId]))){return e.kind==='audit'?auditRoutes(e,plan.routes):[e.scope==='route'?e.ownerId:productRoutes.get(e.ownerId)].filter(Boolean)}
 function cascade(before,after){
  const routeMap=p=>new Map(p.products.map(x=>[x.id,x.routeId])),aRoutes=routeMap(before),bRoutes=routeMap(after),old=new Map(before.events.map(e=>[e.id,e])),next=new Map(after.events.map(e=>[e.id,e])),edits=new Set(),rules=new Map(),remainingRoutes=new Set(after.routes.map(r=>r.id));
  const add=(r,threshold,delta)=>{if(!r||!delta||!remainingRoutes.has(r))return;if(!rules.has(r))rules.set(r,[]);rules.get(r).push({threshold,delta})};
  for(const [id,a] of old){const b=next.get(id),ra=new Set(eventRoutes(a,before,aRoutes)),aa=bounds(a);if(!b){edits.add(id);for(const r of ra)add(r,aa.end,aa.start-aa.end);continue}const rb=new Set(eventRoutes(b,after,bRoutes)),bb=bounds(b);if(ra.size===rb.size&&[...ra].every(r=>rb.has(r))&&aa.start===bb.start&&aa.end===bb.end)continue;edits.add(id);for(const r of ra){if(rb.has(r))add(r,aa.end,bb.end-aa.end);else add(r,aa.end,aa.start-aa.end)}for(const r of rb)if(!ra.has(r))add(r,bb.start,bb.end-bb.start)}
  for(const [id,b] of next)if(!old.has(id)){edits.add(id);const bb=bounds(b);for(const r of eventRoutes(b,after,bRoutes))add(r,bb.start,bb.end-bb.start)}
  for(const list of rules.values()){list.sort((a,b)=>a.threshold-b.threshold);let sum=0;for(const r of list){sum+=r.delta;r.sum=sum}}
  let shifted=0;for(const b of after.events){if(edits.has(b.id)||b.kind==='audit')continue;const a=old.get(b.id),list=rules.get(eventRoutes(b,after,bRoutes)[0]);if(!a||!list?.length)continue;const start=bounds(a).start;let lo=0,hi=list.length;while(lo<hi){const mid=(lo+hi)>>1;if(list[mid].threshold<=start)lo=mid+1;else hi=mid}const delta=lo?list[lo-1].sum:0;if(delta){Object.assign(b,shift(b,start+delta));shifted++}}
  return shifted;
 }
 function shiftGroup(plan,ids,delta,cascadeEnabled){const selected=new Set(ids),thresholds=new Map(),productRoutes=new Map(plan.products.map(p=>[p.id,p.routeId]));if(cascadeEnabled)for(const e of plan.events){if(!selected.has(e.id))continue;const at=bounds(e).end;for(const r of eventRoutes(e,plan,productRoutes))thresholds.set(r,Math.min(thresholds.get(r)??Infinity,at))}let shifted=0;for(const e of plan.events){const start=bounds(e).start,r=eventRoutes(e,plan,productRoutes)[0];if(selected.has(e.id)||(cascadeEnabled&&e.kind!=='audit'&&thresholds.has(r)&&start>=thresholds.get(r))){Object.assign(e,shift(e,start+delta));shifted++}}return shifted;
 }
 return {setVocabulary,term,processLabels,fillingDivisions,traceFields,defaultMaterials,materialUnit,materialQuantity,materialReserve,divisionQuantity,numberedKind,serialInfo,actualFields,actualBounds,actualCompletion,actualLabel,kyivMinute,copyTrace,auditRoutes,auditFields,eventRoutes,shiftGroup,routeOnly,scopeAllowed,routeDowntime,cascade,repetitions,processDuration,precise,timedFields,forms,formFields,formUnits,inferForm,inferCharacteristic,names,defaults,all,routeKinds,processNames,kinds,steps,clock,time,total,at,advanced,bounds,derive,shift,duration,label,day,iso};
})();