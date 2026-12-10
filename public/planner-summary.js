/* Period counts and theoretical primary packaging; all calculations stay in the browser. */
const PlannerSummary=(()=>{
 const names=PlannerModel.names,kinds=PlannerModel.all,emptyTotals=()=>Object.fromEntries(kinds.map(k=>[k,0])),nonProduction=k=>k==='repair'||k==='idle'||k==='audit',day=s=>Date.parse(s)/86400000;
 const num=v=>typeof v==='number'&&Number.isFinite(v)&&v>0?v:null;
 const str=v=>String(v??''),nformat=n=>n.toLocaleString('uk-UA',{maximumFractionDigits:3}),date=s=>s?s.slice(8,10)+'.'+s.slice(5,7)+'.'+s.slice(0,4):'—';
 const parse=v=>{const n=Number(str(v).replace(',','.'));return num(n)};
 function existingBatch(p){const m=str(p?.batch).trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:л(?:ітр(?:ів|и)?)?|l|L)$/iu);return m?parse(m[1]):null}
 function existingFill(p){const m=str(p?.name).match(/(?:^|\s)по\s+(\d+(?:[.,]\d+)?)\s*мл\b/iu)||str(p?.name).match(/(?:^|\s)по\s+(\d+(?:[.,]\d+)?)\s*мл(?=\s|[,.;]|$)/iu);return m?parse(m[1]):null}
 function isNebule(p,r){return /(?:^|\D)2(?:\D|$)/.test(str(r?.line))||/небул|однодозов\w*\s+полімер/i.test(str(p?.name)+' '+str(p?.pack))}
 function inferredUnits(p,r){if(!p)return null;if(!isNebule(p,r))return 1;const m=(str(p.pack)+' '+str(p.name)).match(/№\s*(8|10)(?!\d)/);return m?Number(m[1]):null}
 function productDefaults(p,r){const form=p?.releaseForm||PlannerModel.inferForm(p,r);return {batchPieces:num(p?.batchPieces),piecesPerCarton:num(p?.piecesPerCarton),batchLiters:num(p?.batchLiters)||existingBatch(p),fillMl:num(p?.fillMl)||existingFill(p),releaseForm:form,customForm:p?.customForm||'',packCharacteristic:p?.packCharacteristic||PlannerModel.inferCharacteristic(p,form),unitsPerPack:PlannerModel.formUnits(form)||p?.unitsPerPack||inferredUnits(p,r)}}
 function packaging(e,p,r,productionMode='filling'){if(nonProduction(e.kind))return {notApplicable:true,missing:[]};const def=productDefaults(p,r),liters=num(e.batchLiters)||def.batchLiters,fill=num(e.fillMl)||def.fillMl,form=e.releaseForm||(!e.unitsPerPack?def.releaseForm:e.unitsPerPack===10?'container10':e.unitsPerPack===8?'container8':def.releaseForm),custom=e.releaseForm?e.customForm:def.customForm,characteristic=e.packCharacteristic??(e.releaseForm&&e.releaseForm!==def.releaseForm?'':def.packCharacteristic),units=PlannerModel.formUnits(form)||e.unitsPerPack||def.unitsPerPack;const formName=form==='custom'?custom:PlannerModel.forms[form]||'Форму не визначено',packName=[formName,characteristic].filter(Boolean).join(' · ');const missing=[];if(productionMode==='packing'){const batchPieces=num(e.batchPieces)||def.batchPieces,piecesPerCarton=num(e.piecesPerCarton)||def.piecesPerCarton;if(!batchPieces)missing.push(PlannerModel.term('розмір серії, шт. пачок'));if(!piecesPerCarton)missing.push('одиниць у пачці');if(!units)missing.push('формат первинного пакування');if(!missing.length&&piecesPerCarton%units!==0)missing.push('кількість одиниць у пачці має бути кратною місткості контейнера');if(missing.length)return {missing,packName,units,form,characteristic,packing:true};const perCarton=piecesPerCarton/units,perSeries=batchPieces*perCarton,total=perSeries*e.count;return {packing:true,batchPieces,piecesPerCarton,perCarton,cartons:batchPieces*e.count,units,form,characteristic,formName,packName,perSeries,total,containers:batchPieces*piecesPerCarton*e.count,missing:[],unit:units===1?'шт.':'пластин'}}if(!liters)missing.push(PlannerModel.term('розмір серії, л'));if(!fill)missing.push('об’єм наповнення, мл');if(!units)missing.push('формат первинного пакування');if(missing.length)return {missing,liters,fill,units,form,characteristic,packName};
  const raw=liters*1000/fill,perSeries=Math.ceil(raw/units-1e-9),total=perSeries*e.count;return {liters,fill,units,form,characteristic,formName,packName,perSeries,total,containers:Math.floor(raw+1e-9)*e.count,missing:[],unit:units===1?'шт.':'пластин'} }
 function calculate(plan,from='',to='',mode='start',routeIds=null){const selected=routeIds===null?null:new Set(routeIds),selectedRoutes=plan.routes.filter(r=>!selected||selected.has(r.id));const byLine=new Map(),totals=emptyTotals(),packTotals={single:0,plate8:0,plate10:0},byId=new Map(plan.products.map(p=>[p.id,p])),routes=new Map(plan.routes.map(r=>[r.id,r]));let missing=0,blocks=0;const packageGroups=new Map(),sequence=PlannerModel.serialInfo(plan);
 for(const e of plan.events){if(mode==='overlap'?((from&&e.end<from)||(to&&e.start>to)):((from&&e.start<from)||(to&&e.start>to)))continue;const p=e.scope==='product'?byId.get(e.ownerId):null,r=e.kind==='audit'?plan.routes.find(r=>PlannerModel.auditRoutes(e,plan.routes).includes(r.id)&&(!selected||selected.has(r.id))):routes.get(p?p.routeId:e.ownerId);if(!r||selected&&!selected.has(r.id))continue;let group=byLine.get(r.line);if(!group){group={line:r.line,totals:emptyTotals(),packTotals:{single:0,plate8:0,plate10:0},missing:0,items:[]};byLine.set(r.line,group)}const stage=e.productionStage||(plan.productionMode==='packing'?'packing':'filling'),pack=packaging(e,p,r,stage);if(plan.productionMode==='both'&&!pack.notApplicable){pack.packName=(stage==='packing'?'Пакування · ':'Наповнення · ')+pack.packName;pack.stage=stage}if(pack.notApplicable){}else if(pack.missing.length){group.missing++;missing++}else{const key=pack.units===1?'single':pack.units===8?'plate8':'plate10';packTotals[key]+=pack.total;group.packTotals[key]+=pack.total;addPackage(packageGroups,pack)}const count=nonProduction(e.kind)?1:e.count;group.totals[e.kind]+=count;totals[e.kind]+=count;blocks++;group.items.push({id:e.id,kind:e.kind,kindName:PlannerModel.eventName(plan,e),nomenclatureType:p?PlannerModel.typeFor(plan,p):null,count,ownerKey:e.scope+':'+e.ownerId+(plan.productionMode==='both'&&!nonProduction(e.kind)?':'+stage:''),name:(e.kind==='audit'?names[e.kind]+' · '+(e.auditAll?'Усі маршрути':plan.routes.filter(r=>PlannerModel.auditRoutes(e,plan.routes).includes(r.id)).map(r=>r.name).join(', ')):p?.name||(names[e.kind]+' · '+r.name))+(plan.productionMode==='both'&&!nonProduction(e.kind)?' · '+(stage==='packing'?'Пакування':'Наповнення'):''),route:r.name,start:e.start,end:e.end,timeLabel:PlannerModel.label(e),duration:PlannerModel.duration(PlannerModel.bounds(e).end-PlannerModel.bounds(e).start),pack,series:sequence.get(e.id)||[],seriesDetails:e.seriesDetails||[],divisions:nonProduction(e.kind)?[]:PlannerModel.fillingDivisions(e)})}
 const lines=[...byLine.values()].sort((a,b)=>String(a.line).localeCompare(String(b.line),'uk',{numeric:true}));for(const l of lines)l.items.sort((a,b)=>a.start.localeCompare(b.start)||a.name.localeCompare(b.name,'uk'));for(const l of lines)l.groups=groupItems(l.items);return {from,to,mode,routeSelection:selectedRoutes.map(r=>({id:r.id,line:r.line,name:r.name})),allRoutes:selectedRoutes.length===plan.routes.length,totals,packTotals,packageGroups:sortedPackages(packageGroups),missing,blocks,lines}}
 function traceSummary(summary){
  const M=PlannerModel,groups=new Map(),rawGroups=new Map(),phGroups=new Map(),phMissing=[],details=[],raw=[],rawMissing=[],missing=[],unassigned=[];
  for(const line of summary.lines)for(const i of line.items){
   if(nonProduction(i.kind))continue;const records=new Map(i.seriesDetails.map(d=>[d.index,d]));
   for(let n=1;n<=i.count;n++){
    const d=records.get(n),seq=i.series[n-1],serial=seq?.number||d?.number||M.term('Серія')+' '+(seq?.ordinal||n),common={id:i.id,product:i.name,line:line.line,route:i.route,kind:i.kind,serial,explicit:!!(seq?.explicit||d?.number),index:n};
    for(const r of d?.raw||[])if(r.name?.trim()){const row={...common,...r};raw.push(row);const valid=Number.isFinite(r.maxNorm)&&!!r.unit;if(!valid)rawMissing.push(row);const unit=r.unit?M.materialUnit(r.unit):'',lot=String(r.lot||'').trim(),analysis=String(r.analysis||'').trim(),key=JSON.stringify([r.name,r.manufacturer||'',lot,analysis,unit].map(x=>x.trim().normalize('NFC').toLocaleLowerCase('uk-UA')));let g=rawGroups.get(key);if(!g){g={name:r.name,manufacturer:r.manufacturer||'',lot,analysis,unit,total:0,series:0,minNorm:Infinity,maxNorm:-Infinity,known:0,missing:0,seriesKeys:new Set(),usage:[]};rawGroups.set(key,g)}g.usage.push(row);g.seriesKeys.add(i.id+'|'+n);g.series=g.seriesKeys.size;if(valid){g.total+=r.maxNorm;g.minNorm=Math.min(g.minNorm,r.maxNorm);g.maxNorm=Math.max(g.maxNorm,r.maxNorm);g.known++}else g.missing++;}
    for(const r of d?.ph||[])if(r.name?.trim()){const concentration=String(r.concentration||'').trim(),hasQty=Number.isFinite(r.quantity)&&r.quantity>=0;if(!hasQty||!concentration)phMissing.push({...common,...r});const key=JSON.stringify([r.name.trim().normalize('NFC').toLocaleLowerCase('uk-UA'),concentration.normalize('NFC').toLocaleLowerCase('uk-UA').replace(/\s+/g,'').replace(/,/g,'.').replace(/м/g,'m')]);let g=phGroups.get(key);if(!g){g={name:r.name,concentration,total:0,known:0,missing:0,seriesKeys:new Set()};phGroups.set(key,g)}if(hasQty){g.total+=r.quantity;g.known++}else g.missing++;g.seriesKeys.add(i.id+'|'+n)}
    if(i.pack.notApplicable)continue;
    for(const div of i.divisions){const quantity=M.divisionQuantity(i.pack.perSeries??null,i.divisions.length,div.index),items=d?.fills?.find(f=>f.operationId===div.id)?.materials||[],ctx={...common,division:div.index,divisionName:div.name,serial:serial+'/'+div.index};if(!items.length){unassigned.push({...ctx,quantity,expected:M.defaultMaterials(i.pack).map(r=>r.name).join(', ')});continue}
     for(const r of items){const unit=M.materialUnit(r.unit),base=r.quantity??M.materialQuantity({...r,unit},quantity);if(!r.name||!r.manufacturer||!Number.isFinite(base)||base<0){missing.push({...ctx,...r,reason:!r.name?'Не вказано матеріал':!r.manufacturer?'Не вказано виробника':'Не вказано кількість'});continue}const reserve=M.materialReserve(base,unit),total=base+reserve,row={...ctx,...r,unit,base,reserve,total};details.push(row);const key=[r.name,r.manufacturer,unit].map(x=>String(x).trim().toLocaleLowerCase('uk-UA')).join('|');let g=groups.get(key);if(!g){g={name:r.name,manufacturer:r.manufacturer,unit,base:0,reserve:0,total:0,divisions:0,usage:[]};groups.set(key,g)}g.base+=base;g.reserve+=reserve;g.total+=total;g.divisions++;g.usage.push(row)}
    }
   }
  }
  return {rows:[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'uk',{numeric:true})||a.manufacturer.localeCompare(b.manufacturer,'uk')),details,raw,rawRows:[...rawGroups.values()].map(({seriesKeys,...g})=>({...g,total:g.known?Number(g.total.toPrecision(15)):null,minNorm:g.known?g.minNorm:null,maxNorm:g.known?g.maxNorm:null})).sort((a,b)=>a.name.localeCompare(b.name,'uk')||a.manufacturer.localeCompare(b.manufacturer,'uk')||a.lot.localeCompare(b.lot,'uk',{numeric:true})||a.analysis.localeCompare(b.analysis,'uk',{numeric:true})||a.unit.localeCompare(b.unit,'uk')),rawMissing,phRows:[...phGroups.values()].map(({seriesKeys,...g})=>({...g,series:seriesKeys.size,total:g.known?Number(g.total.toPrecision(15)):null})).sort((a,b)=>a.name.localeCompare(b.name,'uk')||a.concentration.localeCompare(b.concentration,'uk')),phMissing,missing,unassigned,setupPercent:2}
 }
 const materialRules=Object.freeze({setupPercent:10});
 function materials(summary){
  const groups=new Map(),plateGroups=new Map(),missing=[],review=[],rules=materialRules;
  const add=(map,key,meta,base,reserve,series)=>{let row=map.get(key);if(!row){row={...meta,base:0,reserve:0,total:0,series:0};map.set(key,row)}row.base+=base;row.reserve+=reserve;row.total=row.base+row.reserve;row.series+=series};
  for(const line of summary.lines)for(const i of line.items){
   const p=i.pack;if(p.notApplicable)continue;
   const context={id:i.id,name:i.name,line:line.line,route:i.route,kind:i.kind,count:i.count,timeLabel:i.timeLabel};
   if(p.missing.length||!p.form||!Number.isFinite(p.perSeries)||p.perSeries<=0||!Number.isSafeInteger(i.count)||i.count<=0){missing.push({...context,reason:p.missing.length?p.missing.join(', '):'Не визначено форму випуску або кількість'});continue}
   const stage=p.packing?'packing':'filling',base=p.perSeries*i.count,plate=p.form==='container8'||p.form==='container10',characteristic=String(p.characteristic||'').trim(),formName=p.formName||PlannerModel.forms[p.form]||p.packName;
   if(stage==='filling'&&plate){
    const M=PlannerModel,records=new Map((i.seriesDetails||[]).map(d=>[d.index,d])),divisions=i.divisions||[],missingParts=[];
    for(let n=1;n<=i.count;n++)for(const div of divisions){
     const qty=M.divisionQuantity(p.perSeries,divisions.length,div.index),rows=records.get(n)?.fills?.find(f=>f.operationId===div.id)?.materials||[],poly=rows.filter(r=>M.isPolyethylene(r.name));
     if(qty===0)continue;
     if(poly.length!==1||M.polyethyleneGrams(poly[0],qty)===null){missingParts.push(n+'/'+div.index);continue}
     const norm=poly[0].containerNorm,grams=M.polyethyleneGrams(poly[0],qty),extra=grams*rules.setupPercent/100;
     add(groups,'filling|polyethylene',{name:'Поліетилен',unit:'кг',stage,raw:true},grams/1000,extra/1000,0);
     const key=p.form+'|'+norm;let plateRow=plateGroups.get(key);if(!plateRow){plateRow={name:formName,unit:'пластин',gramsPerPlate:norm,base:0,totalKg:0};plateGroups.set(key,plateRow)}plateRow.base+=qty;plateRow.totalKg+=(grams+extra)/1000;
    }
    if(!divisions.length||missingParts.length)missing.push({...context,reason:'Не задано однозначну норму поліетилену на контейнер'+(missingParts.length?' · серія/поділ: '+missingParts.slice(0,12).join(', ')+(missingParts.length>12?' та ще '+(missingParts.length-12):''):'')});
    continue
   }
   let size=characteristic;if(!size&&!plate&&p.form!=='custom'){size=p.fill?'наповнення '+nformat(p.fill)+' мл (типорозмір не вказано)':'типорозмір не вказано';review.push({...context,reason:'Уточнити типорозмір: '+formName})}
   const name=[formName,size].filter(Boolean).join(' · '),key=[stage,p.form,formName,size].map(x=>String(x).toLocaleLowerCase('uk-UA')).join('|');
   const reserve=(Math.ceil(p.perSeries*rules.setupPercent/100-1e-9))*i.count;
   add(groups,key,{name,unit:plate?'пластин':'шт.',stage,raw:false},base,reserve,i.count)
  }
  const rows=[...groups.values()].sort((a,b)=>a.stage.localeCompare(b.stage)||a.name.localeCompare(b.name,'uk',{numeric:true}));
  return {rules,rows,plates:[...plateGroups.values()].sort((a,b)=>a.name.localeCompare(b.name,'uk',{numeric:true})),missing,review};
 }
 function primaryDemand(summary){
  const M=PlannerModel,groups=new Map();let missing=0;
  for(const line of summary.lines)for(const i of line.items){
   const p=i.pack;if(p.notApplicable||p.missing.length)continue;
   const plate=p.form==='container8'||p.form==='container10',granulate=plate&&!p.packing;
   const name=p.packName+(granulate?' · ПЕ-гранулят':''),unit=granulate?'кг':p.unit,key=JSON.stringify([name,unit]),g=groups.get(key)||{name,unit,total:0,granulate,missing:0,known:0};
   groups.set(key,g);
   if(!granulate){g.total+=p.total;g.known++;continue}
   const records=new Map((i.seriesDetails||[]).map(d=>[d.index,d])),divisions=i.divisions||[];
   for(let n=1;n<=i.count;n++){
    if(!divisions.length){g.missing++;missing++;continue}
    for(const div of divisions){
     const qty=M.divisionQuantity(p.perSeries,divisions.length,div.index);
     if(qty===0)continue;
     const poly=(records.get(n)?.fills?.find(f=>f.operationId===div.id)?.materials||[]).filter(r=>M.isPolyethylene(r.name));
     const grams=poly.length===1?M.polyethyleneGrams(poly[0],qty):null;
     if(grams===null){g.missing++;missing++;continue}
     g.total+=grams/1000;g.known++;
    }
   }
  }
  return {rows:sortedPackages(groups).map(g=>({...g,total:g.known?Number(g.total.toPrecision(15)):null})),missing};
 }
 function primaryDemandText(p){return p.name+' — '+(p.total===null?'не розраховано':nformat(p.total)+' '+p.unit)+(p.missing?' · '+(p.known?'часткова потреба; ':'')+'без норми: '+p.missing+' под.':'')}
 function addPackage(map,p){if(p.notApplicable||p.missing.length)return;const key=p.packName+'|'+p.units;const prior=map.get(key)||{name:p.packName,unit:p.unit,total:0};prior.total+=p.total;map.set(key,prior)}
 function sortedPackages(map){return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'uk',{numeric:true}))}
 function groupItems(items){const map=new Map();for(const i of items){const key=i.kind+'|'+i.ownerKey;if(!map.has(key))map.set(key,{kind:i.kind,name:i.name,route:i.route,count:0,items:[],packages:new Map(),missing:0});const g=map.get(key);g.count+=i.count;g.items.push(i);if(i.pack.missing.length)g.missing++;addPackage(g.packages,i.pack)}return [...map.values()].map(g=>({...g,packages:sortedPackages(g.packages)}))}
 function packageText(p){return p.name+' — '+nformat(p.total)+' '+p.unit}
 function periodLabel(m){return (m.from?date(m.from):'від початку')+' — '+(m.to?date(m.to):'до кінця')}
 function routeLabel(m){return m.allRoutes?'Усі маршрути':m.routeSelection?.length?m.routeSelection.map(r=>r.line+' · '+r.name).join('; '):'Маршрути не вибрано'}
 function packLabel(p){if(p.notApplicable)return 'Первинне пакування не застосовується';if(p.packing&&!p.missing.length)return p.packName+' — '+nformat(p.total)+' '+p.unit+' · '+nformat(p.cartons)+' пачок × '+nformat(p.perCarton)+' '+p.unit+'/пачку ('+nformat(p.piecesPerCarton)+' од./пачку)';return p.missing.length?'Не вказано: '+p.missing.join(', '):p.packName+' — '+nformat(p.total)+' '+p.unit+' ('+nformat(p.perSeries)+' '+p.unit+PlannerModel.term('/серію; ')+nformat(p.liters)+' л / '+nformat(p.fill)+' мл'+(p.units>1?' / '+p.units:'')+')'}
 function countWord(n,forms){const a=Math.abs(n)%100,b=a%10;return forms[a>=11&&a<=14?2:b===1?0:b>=2&&b<=4?1:2]}
 function seriesWord(n){return PlannerModel.term(countWord(n,['серія','серії','серій']))}
 function blockWord(n){return countWord(n,['процес','процеси','процесів'])}
 function countLabel(n,k){return nformat(n)+' '+(nonProduction(k)?blockWord(n):seriesWord(n))}
 function totalsLabel(t){return kinds.filter(k=>t[k]>0).map(k=>names[k]+': '+nformat(t[k])).join(' · ')||'Немає процесів'}
 function packagesLabel(p){return 'Окремі ємності: '+nformat(p.single)+' шт. · Пластини №8: '+nformat(p.plate8)+' · №10: '+nformat(p.plate10)}
 function reportLines(m,title){const out=[{text:title,kind:'title'},{text:'Підсумок: '+periodLabel(m),kind:'heading'},{text:'Маршрути: '+routeLabel(m)},{text:totalsLabel(m.totals),kind:'heading'},{text:m.mode==='overlap'?PlannerModel.term('Усі процеси, що перетинають період; повна кількість серій.'):'За плановою датою початку; кожний процес враховано один раз.'}];for(const l of m.lines){out.push({text:'Лінія '+l.line,kind:'heading'},{text:totalsLabel(l.totals)});for(const k of kinds){const groups=l.groups.filter(g=>g.kind===k);if(!groups.length)continue;out.push({text:names[k]+' — '+countLabel(l.totals[k],k),kind:'subheading'});for(const g of groups){out.push({text:g.name+' — '+countLabel(g.count,k),kind:'subheading'});for(const p of g.packages)out.push({text:packageText(p)});for(const i of g.items)out.push({text:i.timeLabel+' · '+(nonProduction(k)?i.duration:countLabel(i.count,k))+' · '+i.route},{text:packLabel(i.pack),kind:'detail'})}}}out.push({text:'Загальна потреба у первинному пакуванні',kind:'heading'});const demand=primaryDemand(m);for(const p of demand.rows)out.push({text:primaryDemandText(p)});if(!demand.rows.length)out.push({text:'Немає розрахованої потреби.'});if(m.missing)out.push({text:'Не вказано налаштування: '+m.missing+' '+blockWord(m.missing)});if(demand.missing)out.push({text:'Не задано норму ПЕ-грануляту: '+demand.missing+' под. Підсумок неповний.'});out.push({text:PlannerModel.term('Без втрат і запасу; округлення вгору на серію.')});return out}
 return {countWord,seriesWord,blockWord,countLabel,calculate,materials,primaryDemand,primaryDemandText,traceSummary,groupItems,packageText,productDefaults,packaging,periodLabel,routeLabel,packLabel,totalsLabel,packagesLabel,reportLines,names,kinds,nformat}
})();