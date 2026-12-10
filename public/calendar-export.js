/* Export directly in the browser; no external conversion service. */
const CalendarExport=(()=>{
const D=86400000,day=s=>Date.parse(s)/D,iso=n=>new Date(n*D).toISOString().slice(0,10),fmt=s=>s.slice(8,10)+'.'+s.slice(5,7),mon=s=>s.slice(5,7)+'.'+s.slice(0,4),names=PlannerModel.names,palette=['FFFFFF','17365D','E8EDF2','FFFFFF','DCEAF7','D6EFE7','FCE8C9','F5CBC6','B9D1E5','E8EDF2','D6D9F4','E2E5E8','EFCBD0','E4D0F1','FFF0BD'],kindStyle={transfer:4,dps:5,aps:6,overlap:7,actual:8,commercial:10,repair:11,idle:12,audit:13},ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const col=n=>{let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}return s};
const M=PlannerModel,ordinal=(e,seq)=>seq?.get(e.id)?.map(v=>v.ordinal).join(',')||String(e.count),stamp=n=>M.at(n).replace('T',' '),compact=(e,seq)=>M.numberedKind(e.kind)?ordinal(e,seq)+' '+({dps:'Д',commercial:'П',aps:'А'}[e.kind]||names[e.kind]):names[e.kind];
const label=(e,seq,plan)=>(['transfer','repair','idle','audit'].includes(e.kind)?'':ordinal(e,seq)+' ')+(plan?M.eventName(plan,e):names[e.kind])+' '+(PlannerModel.precise(e)?PlannerModel.label(e):fmt(e.start)+'–'+fmt(e.end));
function actualEnd(e){const b=PlannerModel.actualBounds(e);return b?iso(Math.floor((b.end-1)/1440)):null}
function model(plan,fact){
 const seq=M.serialInfo(plan);let rows=[];for(const r of plan.routes){let re=plan.events.filter(e=>e.kind==='audit'?PlannerModel.auditRoutes(e,plan.routes).includes(r.id):e.scope==='route'&&e.ownerId===r.id),route=r.line+' · '+r.name;rows.push({route,name:'Номенклатура',target:'',events:re,group:true});for(const p of plan.products.filter(p=>p.routeId===r.id))rows.push({route,name:p.name,target:p.target?.slice(0,7)||'',events:plan.events.filter(e=>e.scope==='product'&&e.ownerId===p.id),routeEvents:re})}
 let dates=[...plan.events.flatMap(e=>[e.start,e.end,...(fact&&e.actualStart?[e.actualStart,actualEnd(e)]:[])]),...plan.products.filter(p=>p.target).map(p=>p.target)];if(!dates.length)dates=[iso(Math.floor(Date.now()/D))];dates.sort();const a=day(dates[0].slice(0,7)+'-01'),d=new Date(day(dates.at(-1))*D),b=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)/D;for(const row of rows){row.seq=seq;row.plan=plan}return {plan,rows,a,b,fact,seq}
}
function cells(row,a,b,fact=false){const map=new Map();function put(e,route){let s=fact?e.actualStart:e.start,t=fact?(s?actualEnd(e):null):e.end;if(!s||!t)return;let lo=Math.max(a,day(s)),hi=Math.min(b-1,day(t));for(let n=lo;n<=hi;n++){let v=map.get(n),l=n===lo&&!route?(fact?'Факт '+PlannerModel.actualLabel(e,'Start')+'–'+(e.actualEnd?PlannerModel.actualLabel(e,'End'):'у роботі'):label(e,row.seq,row.plan)):'';if(v){if(e.kind==='audit'||v.audit)v.style=v.regular>=2?7:14;else v.style=7;if(e.kind!=='audit')v.regular++;if(v.regular>=2)v.style=7;v.audit=v.audit||e.kind==='audit';if(l)v.label+=(v.label?'; ':'')+l}else map.set(n,{style:fact?8:kindStyle[e.kind],label:l,audit:e.kind==='audit',regular:e.kind==='audit'?0:1})}}for(const e of row.routeEvents||[])put(e,true);for(const e of row.events)put(e,false);return map}
const c=(r,i,v='',s=0)=>'<c r="'+col(i)+r+'" s="'+s+'"'+(typeof v==='number'?'><v>'+v+'</v></c>':v!==''?' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>':'/>');
function styles(){let fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>',...palette.map((x,i)=>i===11?'<fill><patternFill patternType="lightDown"><fgColor rgb="FFBFC6CC"/><bgColor rgb="FF'+x+'"/></patternFill></fill>':'<fill><patternFill patternType="solid"><fgColor rgb="FF'+x+'"/><bgColor indexed="64"/></patternFill></fill>')];return head+'<styleSheet xmlns="'+ns+'"><fonts count="3"><font><sz val="10"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font></fonts><fills count="'+fills.length+'">'+fills.join('')+'</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>'+['left','right','top','bottom'].map(k=>'<'+k+' style="hair"><color rgb="FFD4DEE5"/></'+k+'>').join('')+'<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+palette.length+'">'+palette.map((_,i)=>'<xf numFmtId="0" fontId="'+(i===1?1:i===9?2:0)+'" fillId="'+(i+2)+'" borderId="'+(i===0?0:1)+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="'+(i===1||i===2?'center':'left')+'"'+(i===3||i===9?' wrapText="1"':'')+'/></xf>').join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'}
function sheet(m,a,b,fact=false){let h=c(1,1,'Лінія / маршрут',1)+c(1,2,PlannerModel.term('Препарат'),1)+c(1,3,'Ціль старту',1),h2=c(2,1,'Технологічний',1)+c(2,2,fact?'Фактичні дати — синій':PlannerModel.term('Трансфер — блакитний; ДПС — зелений; APS — жовтий; пром. — фіолетовий; ремонт — сірий; простій — рожевий; аудит — бузковий'),1)+c(2,3,'місяць',1),merges=[];
 for(let n=a;n<b;){const d=new Date(n*D),stop=Math.min(b,Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)/D);for(let t=n;t<stop;t++)h+=c(1,t-a+4,t===n?mon(iso(n)):'',1);if(stop-n>1)merges.push(col(n-a+4)+'1:'+col(stop-a+3)+'1');n=stop}for(let n=a;n<b;n++)h2+=c(2,n-a+4,Number(iso(n).slice(8)),2);
 let rows=['<row r="1" ht="22" customHeight="1">'+h+'</row>','<row r="2" ht="24" customHeight="1">'+h2+'</row>'];m.rows.forEach((row,i)=>{let r=i+3,s=row.group?9:3,body=c(r,1,row.route,s)+c(r,2,row.name,s)+c(r,3,row.target?mon(row.target+'-01'):'',s);for(const [n,v] of [...cells(row,a,b,fact)].sort((x,y)=>x[0]-y[0]))body+=c(r,n-a+4,v.label,v.style);rows.push('<row r="'+r+'" ht="'+(row.group?25:48)+'" customHeight="1">'+body+'</row>')});return head+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="3" ySplit="2" topLeftCell="D3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="2" width="65" customWidth="1"/><col min="3" max="3" width="14" customWidth="1"/><col min="4" max="'+(b-a+3)+'" width="3.125" customWidth="1"/></cols><sheetData>'+rows.join('')+'</sheetData>'+(merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(x=>'<mergeCell ref="'+x+'"/>').join('')+'</mergeCells>':'')+'</worksheet>'}
function details(m){let rows=[['Лінія / маршрут',PlannerModel.term('Препарат'),'Часова Ціль','Тип','Плановий початок','Планове завершення','Фактичний початок','Фактичне завершення','Кількість','Примітка','Технологічні операції','Тривалість','Послідовність серій / APS']];for(const e of m.plan.events){let p=e.scope==='product'?m.plan.products.find(p=>p.id===e.ownerId):null,r=m.plan.routes.find(r=>r.id===(p?p.routeId:e.ownerId));rows.push([e.kind==='audit'?(e.auditAll?'Усі маршрути':m.plan.routes.filter(r=>PlannerModel.auditRoutes(e,m.plan.routes).includes(r.id)).map(r=>r.line+' · '+r.name).join('; ')):(r?.line||'')+' · '+(r?.name||''),p?.name||'Процес маршруту',p?.target?.slice(0,7)||'',M.eventName(m.plan,e),PlannerModel.precise(e)?e.start+' '+e.startTime:e.start,PlannerModel.precise(e)?PlannerModel.derive(e).endAt.replace('T',' '):e.end,PlannerModel.actualLabel(e,'Start'),PlannerModel.actualLabel(e,'End'),e.count,e.note||'',M.processLabels(M.steps(e.operations)).map(o=>o.displayName+' · '+M.duration(o.minutes)).join('\n'),M.duration(M.bounds(e).end-M.bounds(e).start),(m.seq.get(e.id)||[]).map(v=>v.ordinal+(v.number?' · '+v.number:'')).join('; ')])}return head+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="28" customWidth="1"/><col min="2" max="2" width="65" customWidth="1"/><col min="3" max="9" width="23" customWidth="1"/><col min="10" max="11" width="45" customWidth="1"/><col min="12" max="13" width="24" customWidth="1"/></cols><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'" ht="'+Math.min(409,Math.max(36,18*(String(r[10]||'').split('\\n').length)))+'" customHeight="1">'+r.map((v,j)=>c(i+1,j+1,v,i?3:1)).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:M'+rows.length+'"/></worksheet>'}
const ct=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function zip(files){let enc=new TextEncoder(),chunks=[],central=[],offset=0,size=0;for(const [name,value] of files){let n=enc.encode(name),a=enc.encode(value),sum=0xffffffff;for(const v of a)sum=ct[(sum^v)&255]^(sum>>>8);sum=(sum^0xffffffff)>>>0;let lh=new Uint8Array(30),l=new DataView(lh.buffer);l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint32(14,sum,true);l.setUint32(18,a.length,true);l.setUint32(22,a.length,true);l.setUint16(26,n.length,true);let ch=new Uint8Array(46),c=new DataView(ch.buffer);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint32(16,sum,true);c.setUint32(20,a.length,true);c.setUint32(24,a.length,true);c.setUint16(28,n.length,true);c.setUint32(42,offset,true);chunks.push(lh,n,a);central.push(ch,n);offset+=lh.length+n.length+a.length;size+=ch.length+n.length}let e=new Uint8Array(22),v=new DataView(e.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);return new Blob([...chunks,...central,e],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function operationSheet(m){const rows=[['Лінія / маршрут',M.term('Препарат'),'Тип','Послідовність','Операція','Плановий початок','Планове завершення','Тривалість, хв']];for(const e of m.plan.events){if(!M.advanced(e))continue;const p=e.scope==='product'?m.plan.products.find(p=>p.id===e.ownerId):null,r=m.plan.routes.find(r=>r.id===(p?p.routeId:e.ownerId)),plan=M.processPlan(e),origin=M.bounds(e).start;for(const cycle of plan.cycles)for(const op of M.cycleOperations(plan,cycle.index)){const at=origin+op.offset,end=at+op.minutes;rows.push([r?r.line+' · '+r.name:'',p?.name||'Процес маршруту',M.eventName(m.plan,e),m.seq.get(e.id)?.[cycle.index-1]?.ordinal??cycle.index,op.displayName,stamp(at),stamp(end),op.minutes]);if(rows.length>1048576)throw Error('Забагато операцій для одного аркуша Excel')}}return head+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="2" width="65" customWidth="1"/><col min="3" max="4" width="20" customWidth="1"/><col min="5" max="5" width="34" customWidth="1"/><col min="6" max="8" width="24" customWidth="1"/></cols><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'" ht="32" customHeight="1">'+r.map((v,j)=>c(i+1,j+1,v,i?3:1)).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:H'+rows.length+'"/></worksheet>'}

/* Hourly spreadsheet: keep exact minute bounds and never merge two different blocks into one cell. */
function hourLanes(row,a,b,fact=false){
 const first=a*24,last=b*24,lanes=[],byHour=new Map(),ranges=[];
 const append=(e,inherited)=>{
  const bounds=fact?M.actualBounds(e):M.bounds(e);if(!bounds||bounds.end<=bounds.start)return;
  const lo=Math.max(first,Math.floor(bounds.start/60)),hi=Math.min(last,Math.ceil(bounds.end/60));if(lo>=hi)return;
  const caption=inherited?'':(fact?'Факт ':'')+compact(e,row.seq)+' · '+M.time(bounds.start)+'–'+(fact&&!e.actualEnd?'у роботі':M.time(bounds.end));
  ranges.push({e,lo,hi,start:bounds.start,end:bounds.end,caption,style:fact?8:kindStyle[e.kind]});
 };
 for(const e of row.routeEvents||[])append(e,true);
 for(const e of row.events)append(e,false);
 ranges.sort((x,y)=>x.lo-y.lo||x.start-y.start||x.hi-y.hi);
 for(const item of ranges){
  let lane=lanes.find(x=>x.end<=item.lo);if(!lane){lane={end:first,items:[]};lanes.push(lane)}
  lane.end=item.hi;lane.items.push(item);item.styles=new Map();
  for(let h=item.lo;h<item.hi;h++){let list=byHour.get(h);if(!list)byHour.set(h,list=[]);list.push(item)}
 }
 for(const [h,items] of byHour){
  if(items.length<2)continue;
  const regular=items.filter(x=>x.e.kind!=='audit').sort((x,y)=>x.start-y.start),audits=items.filter(x=>x.e.kind==='audit');
  let maxEnd=-Infinity;
  for(let i=0;i<regular.length;i++){const x=regular[i],lo=Math.max(x.start,h*60),hi=Math.min(x.end,(h+1)*60);
   if(maxEnd>lo||(regular[i+1]&&Math.max(regular[i+1].start,h*60)<hi))x.styles.set(h,7);
   maxEnd=Math.max(maxEnd,hi);
  }
  for(const x of audits)for(const y of regular)if(Math.max(x.start,y.start,h*60)<Math.min(x.end,y.end,(h+1)*60)){x.styles.set(h,14);if(y.styles.get(h)!==7)y.styles.set(h,14)}
 }
 return lanes.length?lanes:[{end:first,items:[]}];
}
function hourlySheet(m,a,b,fact=false){
 const first=a*24,last=b*24,index=h=>h-first+4,merges=[],rows=[];
 const merge=(lo,hi,r)=>{if(hi-lo>1)merges.push(col(index(lo))+r+':'+col(index(hi-1))+r)};
 let h1=c(1,1,'Лінія / маршрут',1)+c(1,2,M.term('Препарат'),1)+c(1,3,'Часова ціль',1),
 h2=c(2,1,'Дата',1)+c(2,2,fact?'Факт · години':'План · години',1)+c(2,3,'Місяць',1),
 h3=c(3,1,'Година',1)+c(3,2,'Точні хвилини — у деталізації',1)+c(3,3,'',1);
 for(let n=a;n<b;){const d=new Date(n*D),stop=Math.min(b,Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)/D);h1+=c(1,index(n*24),mon(iso(n)),1);merge(n*24,stop*24,1);n=stop}
 for(let n=a;n<b;n++){h2+=c(2,index(n*24),iso(n).slice(8,10)+'.'+iso(n).slice(5,7)+'.'+iso(n).slice(0,4),2);merge(n*24,(n+1)*24,2);for(let hour=0;hour<24;hour++)h3+=c(3,index(n*24+hour),String(hour).padStart(2,'0'),2)}
 rows.push('<row r="1" ht="22" customHeight="1">'+h1+'</row>','<row r="2" ht="21" customHeight="1">'+h2+'</row>','<row r="3" ht="20" customHeight="1">'+h3+'</row>');
 let r=4;
 for(const row of m.rows){const lanes=hourLanes(row,a,b,fact);for(let i=0;i<lanes.length;i++){
  if(r>1048576)throw Error('Забагато рядків для Excel. Скоротіть період.');
  const style=row.group?9:3;let body=c(r,1,row.route,style)+c(r,2,row.name+(i?' · '+(i+1):''),style)+c(r,3,row.target?mon(row.target+'-01'):'',style);
  for(const item of lanes[i].items){for(let h=item.lo;h<item.hi;){const st=item.styles.get(h)??item.style;let stop=h+1;while(stop<item.hi&&(item.styles.get(stop)??item.style)===st)stop++;
    for(let t=h;t<stop;t++)body+=c(r,index(t),t===h&&h===item.lo?item.caption:'',st);
    merge(h,stop,r);h=stop;
  }}
  rows.push('<row r="'+r+'" ht="'+(row.group?25:36)+'" customHeight="1">'+body+'</row>');r++;
 }}
 return head+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="3" ySplit="3" topLeftCell="D4" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="2" width="65" customWidth="1"/><col min="3" max="3" width="14" customWidth="1"/><col min="4" max="'+(last-first+3)+'" width="5" customWidth="1"/></cols><sheetData>'+rows.join('')+'</sheetData>'+(merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(x=>'<mergeCell ref="'+x+'"/>').join('')+'</mergeCells>':'')+'</worksheet>';
}
function xlsx(plan,fact){const m=model(plan,fact),s=[];for(let a=m.a;a<m.b;){const year=new Date(a*D).getUTCFullYear(),b=Math.min(m.b,Date.UTC(year+1,0,1)/D),suffix=' '+year;s.push(['Календар'+suffix,hourlySheet(m,a,b)]);if(fact)s.push(['Факт'+suffix,hourlySheet(m,a,b,true)]);a=b}s.push(['Дати та аналіз',details(m)]);if(plan.events.some(M.advanced))s.push(['Операції',operationSheet(m)]);let files=[['[Content_Types].xml',head+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+s.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],['_rels/.rels',head+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],['xl/workbook.xml',head+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets>'+s.map(([n],i)=>'<sheet name="'+xml(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],['xl/_rels/workbook.xml.rels',head+'<Relationships xmlns="'+pkg+'">'+s.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(s.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>'],['xl/styles.xml',styles()],...s.map(([,v],i)=>['xl/worksheets/sheet'+(i+1)+'.xml',v])];return zip(files)}
const kindColors={transfer:['#b7d9f3','#15517e','#74a9d2'],dps:['#b9e5d0','#185d46','#6fb69b'],aps:['#f7dda6','#765016','#dbb56b'],commercial:['#d6d9f4','#484780','#a5a3cf'],repair:['#e2e5e8','#535f68','#aab5be'],idle:['#efcbd0','#842f3b','#ce8c96'],audit:['#e4d0f1','#633a81','#a679c4']};
const calendarColors={4:kindColors.transfer[0],5:kindColors.dps[0],6:kindColors.aps[0],7:'#f5cbc6',10:kindColors.commercial[0],11:kindColors.repair[0],12:kindColors.idle[0],13:kindColors.audit[0],14:'#fff0bd'};
const navy='#17364b',ink='#203346',muted='#64798a',lineColor='#d4dee5';
function canvasImage(canvas){return {bytes:Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.96).split(',')[1]),c=>c.charCodeAt(0)),w:canvas.width,h:canvas.height}}
function font(ctx,size,bold=false){ctx.font=(bold?'bold ':'')+size+'px Arial,sans-serif';ctx.textBaseline='top'}
function wrapText(ctx,value,width){const lines=[];for(const paragraph of String(value??'').split('\n')){let row='';for(const word of paragraph.split(/\s+/)){if(!word)continue;const q=row?row+' '+word:word;if(ctx.measureText(q).width<=width){row=q;continue}if(row){lines.push(row);row=''}if(ctx.measureText(word).width<=width){row=word;continue}let piece='';for(const ch of word){if(piece&&ctx.measureText(piece+ch).width>width){lines.push(piece);piece=''}piece+=ch}row=piece}lines.push(row)}return lines}
function textBox(ctx,value,x,y,width,size=12,bold=false,color=ink,max=Infinity){font(ctx,size,bold);ctx.fillStyle=color;const lines=wrapText(ctx,value,Math.max(1,width));ctx.save();ctx.beginPath();ctx.rect(x,y,Math.max(1,width),Math.min(lines.length,max)*(size+3));ctx.clip();lines.slice(0,max).forEach((t,i)=>ctx.fillText(t,x,y+i*(size+3)));ctx.restore();return lines.length*(size+3)}
function rect(ctx,x,y,w,h,fill,stroke=null){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.strokeRect(x,y,w,h)}}
function targetColor(row){if(!row.target)return null;const ds=row.events.filter(e=>e.kind==='dps');if(!ds.length)return null;if(ds.some(e=>e.start.slice(0,7)===row.target))return ['#d6efe0','#216b43'];return ds.reduce((a,b)=>a.start<b.start?a:b).start.slice(0,7)>row.target?['#f8d8d6','#a62e27']:['#fff0bd','#805c08']}
function pdfCalendarCaption(e,seq,plan){
 const type=plan?M.eventName(plan,e):names[e.kind],numbered=M.numberedKind(e.kind),prefix=numbered&&e.kind!=='transfer'?ordinal(e,seq)+' ':'',full=prefix+type,short=numbered?prefix+({dps:'Д',aps:'А',commercial:'П',transfer:'Т'}[e.kind]||type):type;
 const serials=(e.seriesDetails||[]).slice().sort((a,b)=>a.index-b.index).map(d=>String(d.number||'').trim()).filter(Boolean);
 return {full,short,serials};
}
function fitCalendarCaption(ctx,caption,width,height){
 font(ctx,11,true);const max=Math.max(0,Math.floor(height/14));
 if(width<=0||max<1)return [];
 const fit=value=>{const result=[];for(const paragraph of value.split('\n')){let line='';for(const word of paragraph.split(/\s+/).filter(Boolean)){if(ctx.measureText(word).width>width)return null;const next=line?line+' '+word:word;if(ctx.measureText(next).width<=width)line=next;else{result.push(line);line=word}}if(line)result.push(line)}return result.length<=max?result:null};
 const {full,short,serials=[]}=caption,serial=serials.join(', ');
 for(const name of [...new Set([full,short])]){const candidates=serial?[name+'\n'+serial,name+' · '+serial,name]:[name];for(const candidate of candidates){const lines=fit(candidate);if(lines?.length)return lines}}
 return [];
}
function pdfWeekend(n){const d=new Date(n*86400000).getUTCDay();return d===0||d===6}
function calendarRuns(row,a,b,hourly=false){const runs=[],ds=row.events.filter(e=>e.kind==='dps'),met=ds.some(e=>e.start.slice(0,7)===row.target),late=!met&&row.target&&ds.length&&ds.every(e=>e.start.slice(0,7)>row.target);for(const e of [...(row.routeEvents||[]),...row.events]){const bounds=M.bounds(e),route=(row.routeEvents||[]).includes(e),start=bounds.start/1440,end=bounds.end/1440;if(end<=a||start>=b)continue;const style=kindStyle[e.kind],base={start,end,style,late:late&&e.kind==='dps',route,label:route?'':compact(e,row.seq),full:route?'':label(e,row.seq,row.plan),caption:route||!M.numberedKind(e.kind)?null:pdfCalendarCaption(e,row.seq,row.plan)};if(hourly&&!route&&M.advanced(e)){const plan=M.processPlan(e);for(const cycle of plan.cycles)for(const op of M.cycleOperations(plan,cycle.index)){const t=bounds.start+op.offset,stop=t+op.minutes;if(stop>t&&stop/1440>a&&t/1440<b)runs.push({...base,start:t/1440,end:stop/1440,label:op.displayName,caption:null,full:op.displayName+' · '+M.duration(op.minutes)+' · '+stamp(t)+'–'+stamp(stop)})}}else runs.push(base)}return runs}
// Render bounded image tiles, positioned within ONE PDF page, not separate pages.
function pdf(plan,fact,title,options={}){const m=model(plan,fact);if(Number.isFinite(options.from)&&Number.isFinite(options.to)&&options.to>options.from){m.a=Math.floor(options.from);m.b=Math.ceil(options.to)}const hourly=options.hourly===true,measure=document.createElement('canvas').getContext('2d'),left=24,top=110,rw=180,pw=380,tw=74,x=left+rw+pw+tw,dw=hourly?Math.max(240,Math.min(960,options.px||480)):Math.max(12,Math.min(120,options.px||18)),headerH=44;let y=top+headerH;const rows=m.rows.map(row=>{font(measure,13,!!row.group);const n=Math.max(wrapText(measure,row.route,rw-12).length,wrapText(measure,row.name,pw-12).length),rh=Math.max(row.group?38:48,n*16+10);const out={...row,y,rh};y+=rh;return out});const W=x+(m.b-m.a)*dw+left,H=y+36,TILE=2048,S=1.5,tiles=[];if(Math.ceil(W/TILE)*Math.ceil(H/TILE)>800)throw Error('Графік надто великий для одного PDF у браузері. Скоротіть горизонт плану або скористайтеся Excel.');
 for(let ty=0;ty<H;ty+=TILE){const th=Math.min(TILE,H-ty),visible=rows.filter(r=>r.y<ty+th&&r.y+r.rh>ty).map(r=>({...r,runs:calendarRuns(r,m.a,m.b,hourly),facts:fact?[...r.events,...(r.routeEvents||[])].map(e=>PlannerModel.actualBounds(e)).filter(Boolean).map(b=>({start:b.start/1440,end:b.end/1440})):[]}));for(let tx=0;tx<W;tx+=TILE){const ww=Math.min(TILE,W-tx),canvas=document.createElement('canvas');canvas.width=Math.ceil(ww*S);canvas.height=Math.ceil(th*S);const ctx=canvas.getContext('2d');if(!ctx)throw Error('Не вдалося створити PDF у браузері');ctx.scale(canvas.width/ww,canvas.height/th);ctx.translate(-tx,-ty);rect(ctx,tx,ty,ww,th,'#fff');const a=Math.max(m.a,m.a+Math.floor((tx-x)/dw)),b=Math.min(m.b,m.a+Math.ceil((tx+ww-x)/dw));
 if(ty<top+headerH){if(tx<x){textBox(ctx,title,left,17,Math.min(W-left*2,1800),25,true,navy);textBox(ctx,mon(iso(m.a))+' — '+mon(iso(m.b-1)),left,49,500,14,false,muted);let lx=left;for(const [k,c] of Object.entries(kindColors)){font(ctx,12,true);const width=ctx.measureText(names[k]).width+32;rect(ctx,lx,77,13,13,c[0],c[2]);textBox(ctx,names[k],lx+18,75,width-18,12,true,c[1]);lx+=width}if(fact){rect(ctx,lx,77,13,13,'#729ec1');textBox(ctx,'Факт',lx+18,75,70,12,true)}}
 [[left,rw,'Лінія / маршрут'],[left+rw,pw,PlannerModel.term('Препарат')],[left+rw+pw,tw,'Ціль']].forEach(([xx,w,v])=>{rect(ctx,xx,top,w,headerH,navy,lineColor);textBox(ctx,v,xx+5,top+13,w-10,13,true,'#fff')});
 if(a<b){let date=new Date(a*D),n=day(iso(a).slice(0,7)+'-01');for(;n<b;){date=new Date(n*D);const stop=Math.min(m.b,Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1)/D),xx=x+(n-m.a)*dw;rect(ctx,xx,top,(stop-n)*dw,22,navy,lineColor);textBox(ctx,mon(iso(n)),xx+5,top+4,(stop-n)*dw-10,12,true,'#fff');n=stop}for(let n=a;n<b;n++){const xx=x+(n-m.a)*dw;rect(ctx,xx,top+22,dw,22,pdfWeekend(n)?'#d9dfe4':'#e8edf2',lineColor);if(hourly){font(ctx,9);for(let hr=0;hr<24;hr++){const hx=xx+hr*dw/24;rect(ctx,hx,top+34,dw/24,10,pdfWeekend(n)?'#d9dfe4':'#e8edf2',lineColor);if(dw/24>=14){ctx.fillStyle=ink;ctx.fillText(String(hr).padStart(2,'0'),hx+2,top+34)}}}font(ctx,10);ctx.fillStyle=ink;ctx.textAlign='center';ctx.fillText(iso(n).slice(8),xx+dw/2,top+28);ctx.textAlign='left'}}}
 for(const row of visible){const yy=row.y,rh=row.rh,bg=row.group?'#e8edf2':'#fff';if(tx<x){rect(ctx,left,yy,rw,rh,bg,lineColor);rect(ctx,left+rw,yy,pw,rh,bg,lineColor);rect(ctx,left+rw+pw,yy,tw,rh,bg,lineColor);textBox(ctx,row.route,left+6,yy+5,rw-12,13,!!row.group);textBox(ctx,row.name,left+rw+6,yy+5,pw-12,13,!!row.group);const c=targetColor(row);if(c)rect(ctx,left+rw+pw+4,yy+5,tw-8,22,c[0]);textBox(ctx,row.target?mon(row.target+'-01'):'',left+rw+pw+7,yy+8,tw-14,12,!!c,c?.[1]||ink)}
 if(a>=b)continue;rect(ctx,x+(a-m.a)*dw,yy,(b-a)*dw,rh,bg);for(let n=a;n<b;n++)if(pdfWeekend(n))rect(ctx,x+(n-m.a)*dw,yy,dw,rh,row.group?'#dfe4e8':'#f1f3f5');for(const r of row.runs){if(r.end<=a||r.start>=b)continue;const xx=x+(r.start-m.a)*dw,w=(r.end-r.start)*dw;rect(ctx,xx,yy,w,rh,calendarColors[r.style]||'#e8edf2');if(r.style===11){ctx.save();ctx.beginPath();ctx.rect(xx,yy,w,rh);ctx.clip();ctx.strokeStyle='#bfc6cc';ctx.lineWidth=1.6;ctx.beginPath();for(let h=-rh;h<w;h+=8){ctx.moveTo(xx+h,yy);ctx.lineTo(xx+h+rh,yy+rh)}ctx.stroke();ctx.restore()}if(r.late)rect(ctx,xx,yy+rh-4,w,4,'#bc4937');if(r.label&&w>10){const lx=x+(Math.max(r.start,m.a)-m.a)*dw,lw=(Math.min(r.end,m.b)-Math.max(r.start,m.a))*dw;if(r.caption&&lw>10){const lines=fitCalendarCaption(ctx,r.caption,lw-4,rh-10);if(lines.length)textBox(ctx,lines.join('\n'),lx+2,yy+5,lw-4,11,true,ink,lines.length)}else if(!r.caption)textBox(ctx,w>100?r.full:r.label,lx+2,yy+5,lw-4,11,true,ink,Math.max(1,Math.floor((rh-10)/14)))}}ctx.beginPath();ctx.strokeStyle=lineColor;ctx.lineWidth=.55;for(let n=a;n<=b;n++){const xx=x+(n-m.a)*dw;ctx.moveTo(xx,yy);ctx.lineTo(xx,yy+rh)}ctx.moveTo(x+(a-m.a)*dw,yy+rh);ctx.lineTo(x+(b-m.a)*dw,yy+rh);ctx.stroke();for(const r of row.facts){if(r.end<=a||r.start>=b)continue;rect(ctx,x+(r.start-m.a)*dw,yy+rh-9,(r.end-r.start)*dw,9,'#729ec1')}}
 if(ty+th>=H&&tx<x)textBox(ctx,'Production Planner',left,H-22,250,11,false,muted);tiles.push({...canvasImage(canvas),x:tx,y:ty,width:ww,height:th});canvas.width=1;canvas.height=1}}
 // Keep the media box within the conventional PDF page size limit.
 const scale=Math.min(.75,14400/Math.max(W,H));return assembleTiledPdf(tiles,W,H,scale)}
function pdfWriter(pageSpecs){const enc=new TextEncoder(),parts=[],offsets=[0];let size=0;function add(v){const b=typeof v==='string'?enc.encode(v):v;parts.push(b);size+=b.length}function obj(id,body){offsets[id]=size;add(id+' 0 obj\n');for(const v of Array.isArray(body)?body:[body])add(v);add('\nendobj\n')}const entries=pageSpecs.map((p,i)=>({...p,id:3+i}));let next=3+entries.length;add('%PDF-1.4\n%PDF\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+entries.length+' /Kids ['+entries.map(p=>p.id+' 0 R').join(' ')+'] >>');for(const p of entries){const images=p.tiles.map((tile,i)=>({...tile,id:next++,name:'Im'+i})),contentId=next++,n=v=>Number(v.toFixed(5));obj(p.id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+n(p.width)+' '+n(p.height)+'] /Resources << /XObject << '+images.map(t=>'/'+t.name+' '+t.id+' 0 R').join(' ')+' >> >> /Contents '+contentId+' 0 R >>');for(const t of images)obj(t.id,['<< /Type /XObject /Subtype /Image /Width '+t.w+' /Height '+t.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+t.bytes.length+' >>\nstream\n',t.bytes,'\nendstream']);const cmd=images.map(t=>'q '+n(t.width)+' 0 0 '+n(t.height)+' '+n(t.x)+' '+n(p.height-t.y-t.height)+' cm /'+t.name+' Do Q\n').join('');obj(contentId,'<< /Length '+enc.encode(cmd).length+' >>\nstream\n'+cmd+'endstream')}const xref=size;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'})}
function assembleTiledPdf(tiles,W,H,scale){return pdfWriter([{width:W*scale,height:H*scale,tiles:tiles.map(t=>({...t,x:t.x*scale,y:t.y*scale,width:t.width*scale,height:t.height*scale}))}])}
function assemblePdf(pages,width,height){return pdfWriter(pages.map(p=>({width,height,tiles:[{...p,x:0,y:0,width,height}]})))}
function summaryPdf(m,title,enabledKinds=PlannerModel.all){const S=PlannerSummary,W=1240,H=1754,M=64,C=W-2*M,pages=[];let canvas,ctx,y,pageNo=0;const bottom=H-92;
 function begin(){canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d');rect(ctx,0,0,W,H,'#fff');rect(ctx,0,0,W,12,navy);y=M;pageNo++;if(pageNo>1){textBox(ctx,title,M,y,C,25,true,navy);y+=44}}
 function finish(){rect(ctx,M,H-63,C,1,lineColor);textBox(ctx,'Production Planner',M,H-50,300,16,false,muted);font(ctx,16);ctx.fillStyle=muted;ctx.textAlign='right';ctx.fillText(String(pageNo),W-M,H-50);ctx.textAlign='left';pages.push(canvasImage(canvas));canvas.width=1;canvas.height=1}
 function ensure(h){if(y+h>bottom){finish();begin()}}
 function block(value,{size=22,bold=false,color=ink,fill=null,stroke=null,indent=0,pad=0,after=8}={}){const width=C-indent; font(ctx,size,bold);const lines=wrapText(ctx,value,width-2*pad),lh=size+3;let i=0;while(i<lines.length){ensure(lh+2*pad);const n=Math.min(lines.length-i,Math.max(1,Math.floor((bottom-y-2*pad)/lh))),h=n*lh+2*pad;if(fill)rect(ctx,M+indent,y,width,h,fill,stroke);font(ctx,size,bold);ctx.fillStyle=color;for(let j=0;j<n;j++)ctx.fillText(lines[i+j],M+indent+pad,y+pad+j*lh);y+=h;i+=n;if(i<lines.length){finish();begin()}}y+=after}
 function table(title,headers,widths,rows,cellColor=null){
  const size=19,lh=24,pad=8;
  function measure(values,bold){font(ctx,size,bold);return values.map((v,i)=>wrapText(ctx,v,widths[i]-2*pad))}
  function draw(lines,h,header=false,offset=0){let xx=M;for(let i=0;i<widths.length;i++){rect(ctx,xx,y,widths[i],h,header?'#e3edf4':offset%2?'#f5f8fa':'#ffffff',lineColor);font(ctx,size,header||i===widths.length-1);ctx.fillStyle=header?navy:(cellColor?.(offset,i)||ink);ctx.textAlign=i<4||header?'left':'right';for(let j=0;j<lines[i].length;j++)ctx.fillText(lines[i][j],i<4||header?xx+pad:xx+widths[i]-pad,y+pad+j*lh);ctx.textAlign='left';xx+=widths[i]}y+=h}
  const heads=measure(headers,true),headH=Math.max(...heads.map(a=>a.length))*lh+2*pad;
  function heading(continued=false){block(title+(continued?' · продовження':''),{size:25,bold:true,color:navy,after:8});draw(heads,headH,true)}
  ensure(65+headH+lh+2*pad);heading();
  for(let i=0;i<rows.length;i++){const lines=measure(rows[i],false),n=Math.max(...lines.map(a=>a.length));let j=0;while(j<n){if(y+lh+2*pad>bottom){finish();begin();heading(true)}const take=Math.min(n-j,Math.floor((bottom-y-2*pad)/lh));draw(lines.map(a=>a.slice(j,j+take)),take*lh+2*pad,false,i);j+=take}}
  y+=18;
 }
 begin();block(title,{size:36,bold:true,color:navy,after:8});block('Підсумок виробничого завантаження',{size:27,bold:true,color:navy});block(S.periodLabel(m),{size:21,color:muted});block('Маршрути: '+S.routeLabel(m),{size:20,color:muted,after:16});
 const total=enabledKinds.filter(k=>!['repair','idle','audit'].includes(k)).reduce((a,k)=>a+(m.totals[k]||0),0),cards=[{label:PlannerModel.term('Усього серій / APS'),value:total,color:['#e8edf2',navy,'#d2e1ea']},...enabledKinds.map(k=>({label:names[k],value:m.totals[k]||0,color:kindColors[k]}))],gap=12,cw=(C-gap*2)/3;
 for(let i=0;i<cards.length;i+=3){ensure(100);cards.slice(i,i+3).forEach((c,j)=>{const xx=M+j*(cw+gap);rect(ctx,xx,y,cw,86,c.color[0],c.color[2]);textBox(ctx,c.label,xx+12,y+9,cw-24,18,true,c.color[1],2);textBox(ctx,S.nformat(c.value),xx+12,y+43,cw-24,30,true,c.color[1])});y+=98}

 if(!m.lines.length)block('У вибраному періоді задач немає.',{size:22,color:muted});
 for(const l of m.lines){ensure(120);block('Лінія '+l.line,{size:29,bold:true,color:'#fff',fill:navy,pad:12,after:6});block(S.totalsLabel(l.totals),{size:20,bold:true,color:navy,after:12});for(const k of enabledKinds){const groups=l.groups.filter(g=>g.kind===k);if(!groups.length)continue;const colors=kindColors[k];ensure(125);block(names[k]+' · '+S.countLabel(l.totals[k],k),{size:23,bold:true,color:colors[1],fill:colors[0],stroke:colors[2],pad:10,after:8});for(const g of groups){ensure(120);block(g.name+(g.count===1?'':' — '+S.countLabel(g.count,k)),{size:22,bold:true,color:navy,fill:'#f1f6f9',stroke:lineColor,pad:9,indent:12,after:5});for(const p of g.packages)block(S.packageText(p),{size:20,bold:true,color:'#275f82',indent:24});if(g.missing)block('Не вказано налаштування',{size:18,bold:true,color:'#a5352c',indent:24});for(const i of g.items){ensure(95);block(i.timeLabel+(['repair','idle','audit'].includes(k)?' · '+i.duration:i.count===1?'':' · '+S.countLabel(i.count,k)),{size:20,bold:true,indent:24,after:3});if(!i.pack.notApplicable){const qty=i.pack.missing.length?'—':i.pack.packing?S.nformat(i.pack.batchPieces)+' пачок':S.nformat(i.pack.containers/i.count)+' шт.';const serials=Array.from({length:i.count},(_,j)=>{const v=i.series?.[j];return (v?.number?v.number+(v.explicit?'':' (проп.)'):'№'+(v?.ordinal||j+1)+' —')+' — '+qty});block(serials.join('  ·  '),{size:22,bold:true,indent:36,color:ink,after:4});}if(i.pack.missing.length)block(S.packLabel(i.pack),{size:18,color:'#a5352c',indent:36,after:4})}}}y+=10}
 ensure(100);block('Загальна потреба у первинному пакуванні',{size:26,bold:true,color:'#fff',fill:navy,pad:12,after:10});const primary=S.primaryDemand(m);for(const p of primary.rows)block(S.primaryDemandText(p),{size:21,bold:true,color:p.missing?'#a5352c':'#275f82',fill:'#f1f6f9',stroke:lineColor,pad:8,after:5});if(primary.missing)block('Не задано норму ПЕ-грануляту: '+primary.missing+' под. Підсумок неповний.',{size:18,color:'#a5352c'});if(!primary.rows.length)block('Немає розрахованої потреби.',{size:20,color:muted});if(m.missing)block('Не вказано налаштування: '+S.countLabel(m.missing,'repair'),{size:18,bold:true,color:'#a5352c'});const trace=S.traceSummary(m);if(trace.rows.length){block('Матеріали за виробниками',{size:26,bold:true,color:navy});for(const r of trace.rows)block(r.name+' · '+r.manufacturer+' — '+S.nformat(r.total)+' '+r.unit,{size:20,bold:true});}if(trace.rawRows.length){table('Потреба в сировині · максимальна норма',['Компонент','Виробник','Серія сировини','Аналітичний №','Од.','Норма / серію','Серій ЛЗ','Усього'],[208,180,140,140,64,150,90,140],trace.rawRows.map(r=>[r.name,r.manufacturer||'—',r.lot||'—',r.analysis||'—',r.unit||'—',r.minNorm===null?'—':S.nformat(r.minNorm)+(r.minNorm!==r.maxNorm?'–'+S.nformat(r.maxNorm):''),String(r.series),r.total===null?'—':S.nformat(r.total)+(r.missing?' (неповна)':'')]),(row,col)=>[5,7].includes(col)&&trace.rawRows[row]?.missing?'#a5352c':null)}if(trace.rawMissing.length)block('Записів без норми, не врахованих у потребі: '+trace.rawMissing.length,{size:18,color:'#a5352c'});if(trace.phRows.length){block('Потреба в pH-корегентах',{size:24,bold:true,color:navy});for(const r of trace.phRows)block(r.name+' · '+(r.concentration||'—')+' · Серій: '+r.series+' · Усього: '+(r.total===null?'—':S.nformat(r.total)+' л')+(r.total!==null&&r.missing?' (неповна)':''),{size:20,bold:true,color:r.missing?'#a5352c':ink})}finish();return assemblePdf(pages,595.28,841.89)}
function materialsPdf(m,title){
 const S=PlannerSummary,d=S.materials(m),W=1240,H=1754,M=64,C=W-2*M,bottom=H-92,pages=[],fmt=n=>n.toLocaleString('uk-UA',{maximumFractionDigits:4});let canvas,ctx,y,pageNo=0;
 function begin(){canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d');rect(ctx,0,0,W,H,'#fff');rect(ctx,0,0,W,12,navy);y=M;pageNo++;if(pageNo>1){textBox(ctx,'Потреба в матеріалах · продовження',M,y,C,24,true,navy);y+=44}}
 function finish(){rect(ctx,M,H-63,C,1,lineColor);textBox(ctx,'Production Planner',M,H-50,300,16,false,muted);font(ctx,16);ctx.fillStyle=muted;ctx.textAlign='right';ctx.fillText(String(pageNo),W-M,H-50);ctx.textAlign='left';pages.push(canvasImage(canvas));canvas.width=1;canvas.height=1}
 function ensure(h){if(y+h>bottom){finish();begin();return true}return false}
 function block(value,size=21,bold=false,color=ink){font(ctx,size,bold);const lines=wrapText(ctx,value,C),lh=size+5;for(const line of lines){ensure(lh);font(ctx,size,bold);ctx.fillStyle=color;ctx.fillText(line,M,y);y+=lh}y+=8}
 function table(title,headers,widths,rows,cellColor=null){
  const size=20,lh=25,pad=12;
  function measure(values,bold){font(ctx,size,bold);return values.map((v,i)=>wrapText(ctx,v,widths[i]-2*pad))}
  function draw(lines,h,header=false,offset=0){let xx=M;for(let i=0;i<widths.length;i++){rect(ctx,xx,y,widths[i],h,header?'#e3edf4':offset%2?'#f5f8fa':'#ffffff',lineColor);font(ctx,size,header||i===widths.length-1);ctx.fillStyle=header?navy:(cellColor?.(offset,i)||ink);ctx.textAlign=i===0||header?'left':'right';for(let j=0;j<lines[i].length;j++)ctx.fillText(lines[i][j],i===0||header?xx+pad:xx+widths[i]-pad,y+pad+j*lh);ctx.textAlign='left';xx+=widths[i]}y+=h}
  const heads=measure(headers,true),headH=Math.max(...heads.map(a=>a.length))*lh+2*pad;
  function heading(continued=false){block(title+(continued?' · продовження':''),25,true,navy);draw(heads,headH,true)}
  ensure(65+headH+lh+2*pad);heading();
  for(let i=0;i<rows.length;i++){const lines=measure(rows[i],false),n=Math.max(...lines.map(a=>a.length));let j=0;while(j<n){if(y+lh+2*pad>bottom){finish();begin();heading(true)}const take=Math.min(n-j,Math.floor((bottom-y-2*pad)/lh));draw(lines.map(a=>a.slice(j,j+take)),take*lh+2*pad,false,i);j+=take}}
  y+=18;
 }
 begin();block(title,33,true,navy);block('Потреба в матеріалах',32,true,navy);block('Період: '+S.periodLabel(m),21,false,muted);block('Маршрути: '+S.routeLabel(m),20,false,muted);block(m.mode==='overlap'?'Враховано повні процеси, що перетинають період.':'За плановою датою початку процесів.',18,false,muted);block('Поліетилен: за нормою на цілий контейнер №8 або №10, зазначеною в матеріалах серії та поділу. Запас на налаштування обладнання: 10% на кожну серію. Штучні матеріали округлено вгору на серію.',20,false,muted);
 const headers=['Матеріал','Од.','Без запасу','Запас +10%','Усього'],widths=[392,100,205,205,210],fill=d.rows.filter(r=>r.stage==='filling'),pack=d.rows.filter(r=>r.stage==='packing'),values=rows=>rows.map(r=>[r.name,r.unit,fmt(r.base),fmt(r.reserve),fmt(r.total)]);
 if(fill.length)table('Наповнення · матеріали для виробництва',headers,widths,values(fill));
 if(d.plates.length)table('Деталізація витрат поліетилену',['Контейнер','Норма, г / конт.','Пластин без запасу','Поліетилен, кг (+10%)'],[300,230,250,332],d.plates.map(p=>[p.name,fmt(p.gramsPerPlate),fmt(p.base),fmt(p.totalKg)]));
 if(pack.length){table('Пакування · готові первинні ємності',headers,widths,values(pack));block('Входи пакування обліковуються окремо; не додавати до сировини наповнення.',18,false,muted)}
 if(!d.rows.length)block('Немає матеріалів, для яких задано достатньо параметрів.',21,false,muted);
 for(const [label,items] of [['Не розраховано — відсутні дані',d.missing],['Потребують уточнення типорозміру',d.review]])if(items.length){ensure(100);block(label+' · '+items.length,24,true,'#a5352c');for(const i of items){block(i.name+' · '+i.line+' / '+i.route,20,true);block((S.names[i.kind]||i.kind)+' · '+i.timeLabel+' · '+i.count+' сер. · '+i.reason,18,false,muted)}}
 block('APS, ДПС, трансфери й промислові серії враховано. Ремонт, простій та аудит виключено.',18,false,muted);const trace=S.traceSummary(m);if(trace.rows.length){block('Матеріали за виробниками: +2% на поділ. Це окрема деталізація; не додавати до теоретичної потреби +10%.',20,false,muted);table('Потреба за виробниками',['Матеріал','Виробник','Од.','Без запасу','+2%','Усього'],[270,246,80,182,160,174],trace.rows.map(r=>[r.name,r.manufacturer,r.unit,fmt(r.base),fmt(r.reserve),fmt(r.total)]))}if(trace.details.length){block('Деталізація за серіями та поділами',24,true,navy);for(const r of trace.details){block([r.product,r.serial,r.name,r.manufacturer].join(' · '),20,true);block([r.lot?'Серія матеріалу: '+r.lot:'',r.analysis?'Аналітичний лист: '+r.analysis:'',Number.isFinite(r.maxNorm)?'Макс. норма: '+S.nformat(r.maxNorm)+' '+r.unit+' / серію':'',fmt(r.base)+' + '+fmt(r.reserve)+' = '+fmt(r.total)+' '+r.unit].filter(Boolean).join(' · '),18,false,muted)}}for(const [title,items] of [['Матеріали з відсутніми параметрами',trace.missing],['Поділи без зазначених матеріалів',trace.unassigned]])if(items.length){block(title+' · '+items.length,22,true,'#a5352c');for(const r of items)block([r.product,r.serial,r.name,r.manufacturer,r.reason,r.expected].filter(Boolean).join(' · '),18,false,muted)}if(trace.rawRows.length){block('Потреба в сировині · максимальна норма',24,true,navy);table('Сировина',['Компонент','Виробник','Серія сировини','Аналітичний №','Од.','Норма / серію','Серій ЛЗ','Усього'],[208,190,132,140,62,150,100,130],trace.rawRows.map(r=>[r.name,r.manufacturer||'—',r.lot||'—',r.analysis||'—',r.unit||'—',r.minNorm===null?'—':fmt(r.minNorm)+(r.minNorm!==r.maxNorm?'–'+fmt(r.maxNorm):''),r.series,r.total===null?'—':fmt(r.total)+(r.missing?' (неповна)':'')]),(row,col)=>[5,7].includes(col)&&trace.rawRows[row]?.missing?'#a5352c':null)}if(trace.rawMissing.length)block('Записів без норми, не врахованих у потребі: '+trace.rawMissing.length,18,false,muted);if(trace.phRows.length)table('Потреба в pH-корегентах',['Назва','Концентрація','Серій','Усього, л'],[450,242,160,260],trace.phRows.map(r=>[r.name,r.concentration||'—',r.series,r.total===null?'—':fmt(r.total)+(r.missing?' (неповна)':'')]),(row,col)=>col===3&&trace.phRows[row]?.missing?'#a5352c':null);if(trace.phMissing.length)block('pH-корегенти без концентрації або кількості: '+trace.phMissing.length,18,false,muted);finish();return assemblePdf(pages,595.28,841.89);
}

/* Print one selected batch and only the requested section of the event card. */
function blockReportData(v,record,index,meta,pack,section){
 const S=PlannerSummary,F=n=>Number.isFinite(n)?n.toLocaleString('uk-UA',{maximumFractionDigits:8}):'—',val=x=>String(x??'').trim()||'—',date=n=>M.at(n).replace('T',' '),duration=n=>Math.floor(n/60)+' год '+(n%60)+' хв';
 if(!['advanced','raw','materials'].includes(section))throw Error('Невідомий розділ PDF');
 const count=M.repetitions(v);if(!Number.isInteger(index)||index<1||index>count)throw Error('Некоректний номер серії');
 const report={title:{advanced:'Часові межі',raw:'Сировина',materials:'Матеріали'}[section],meta:[
  [meta.nameLabel||'Назва ЛЗ',val(meta.name)],['Маршрут',val(meta.route)],['Тип процесу',val(meta.kind)],['Номер серії / APS',val(meta.serial)],['Серія в процесі',index+' із '+count],['Розмір серії',val(meta.batchSize)],['Етап виробництва',v.productionStage==='packing'?'Пакування':'Приготування та наповнення']
 ],sections:[],notes:[]};
 if(section==='advanced'){
  const b=M.bounds(v);if(!Number.isSafeInteger(b.start)||!Number.isSafeInteger(b.end)||b.end<=b.start)throw Error('Перевірте часові межі процесу');
  const plan=M.processPlan(v),ops=plan.ops,cycle=plan.cycles[index-1];
  report.meta.push(['Плановий початок процесу',date(b.start)],['Планове завершення процесу',date(b.end)]);
  if(ops.length){const first=b.start+cycle.offset,at=first+cycle.duration,rows=M.cycleOperations(plan,index).map((op,i)=>{const start=b.start+op.offset;return [String(i+1),op.displayName,date(start),date(start+op.minutes),duration(op.minutes)]});
   if(count>1)report.meta.push(['Початок вибраної серії',date(first)],['Завершення вибраної серії',date(at)],['Виробничий час серії',duration(cycle.production)],['Підготовчі операції серії',duration(cycle.preparation)],['Усього на серію',duration(cycle.duration)]);report.meta.push(['Тривалість процесу без підготовчих операцій',duration(plan.production)],['Підготовчі операції процесу',duration(plan.preparation)],['Загальна тривалість процесу',duration(plan.total)]);
   report.sections.push({title:'Технологічні операції',headers:['№','Операція','Початок','Завершення','Тривалість'],widths:[65,337,240,240,230],rows});
  }else if(count===1){report.meta.push(['Тривалість серії',duration(b.end-b.start)]);report.notes.push('Технологічні операції не задано. Наведено часові межі процесу.')}
  else report.notes.push('Технологічні операції не задано. Точні часові межі окремої серії не визначені; наведено межі всього процесу.');
 }else if(section==='raw'){
  const rows=(record.raw||[]).filter(r=>r.name?.trim()).map((r,i)=>[String(i+1),val(r.name),val(r.manufacturer),val(r.lot),val(r.analysis),F(r.maxNorm),val(r.unit)]);
  report.sections.push({title:'Сировина',headers:['№','Компонент','Виробник','Серія сировини','Аналітичний №','Макс. норма / серію','Од.'],widths:[50,252,205,165,165,185,90],rows});
  if(record.phEnabled||record.ph?.length)report.sections.push({title:'pH-корегенти',headers:['№','Назва корегента','Концентрація','Кількість, л'],widths:[65,507,270,270],rows:(record.ph||[]).map((r,i)=>[String(i+1),val(r.name),val(r.concentration),F(r.quantity)])});
 }else{
  const divisions=M.fillingDivisions(v),total=Number.isFinite(pack.perSeries)?pack.perSeries:null;
  for(const div of divisions){const quantity=M.divisionQuantity(total,divisions.length,div.index),materials=record.fills?.find(f=>f.operationId===div.id)?.materials||[];
   const rows=materials.filter(r=>r.name?.trim()).map((r,i)=>{const unit=M.materialUnit(r.unit),base=r.quantity??M.materialQuantity(r,quantity),reserve=Number.isFinite(base)?M.materialReserve(base,unit):null;return [String(i+1),val(r.name),val(r.manufacturer),val(r.lot),val(r.analysis),F(r.containerNorm),F(base),val(unit),F(reserve),F(Number.isFinite(base)&&Number.isFinite(reserve)?base+reserve:null)]});
   report.sections.push({title:div.name+' · поділ '+div.index+(quantity===null?' · кількість ємностей не визначено':' · '+F(quantity)+' ємностей / пластин'),headers:['№','Матеріал','Виробник','Серія','Аналітичний №','Норма, г/конт.','Кількість','Од.','+2%','Усього'],widths:[43,180,165,120,125,118,110,65,90,96],rows});
  }
  report.notes.push('Кількість — задана вручну або розрахована за параметрами вибраної серії та поділу. Запас +2% наведено окремо. «—» означає, що значення не задано або не розраховано.');
 }
 return report;
}

function fullBlockReportData(v,records,meta,pack,serials){
 const F=n=>Number.isFinite(n)?n.toLocaleString('uk-UA',{maximumFractionDigits:8}):'—',val=x=>String(x??'').trim()||'—',date=n=>M.at(n).replace('T',' '),duration=n=>M.duration(n),count=M.repetitions(v),b=M.bounds(v),down=['repair','idle','audit'].includes(v.kind),plan=M.advanced(v)?M.processPlan(v):null;
 if(!Number.isSafeInteger(b.start)||!Number.isSafeInteger(b.end)||b.end<=b.start)throw Error('Перевірте часові межі процесу');
 const report={title:'Підсумок процесу',meta:[[meta.nameLabel||'Назва ЛЗ',val(meta.name)],['Виробництво / дільниця',val(meta.production)],['Маршрут',val(meta.route)],['Тип процесу',val(meta.kind)]],sections:[],notes:[]};
 if(!down){report.meta.push(['Етап виробництва',v.productionStage==='packing'?'Пакування':'Приготування та наповнення'],['Кількість серій / APS',count],['Розмір серії',val(meta.batchSize)]);
 if(v.productionStage==='packing')report.meta.push(['Одиниць у пачці',F(meta.piecesPerCarton)]);else report.meta.push(['Об’єм наповнення, мл / ємність',F(meta.fillMl)]);
 report.meta.push(['Форма випуску',val(meta.formName)],['Характеристика',val(meta.characteristic)]);
 if(Number.isFinite(pack.perSeries))report.meta.push(['Первинних ємностей / пластин на серію',F(pack.perSeries)],['Первинних ємностей / пластин на процес',F(pack.perSeries*count)]);
 }
 if(v.kind==='audit')report.meta.push(['Область аудиту',val(meta.auditScope)]);
 report.meta.push(['Плановий початок процесу',date(b.start)],['Планове завершення процесу',date(b.end)]);
 if(plan)report.meta.push(['Тривалість процесу без підготовчих операцій',duration(plan.production)],['Підготовчі операції процесу',duration(plan.preparation)]);
 report.meta.push(['Загальна тривалість процесу',duration(b.end-b.start)],['Фактичний початок',val(M.actualLabel(v,'Start'))],['Фактичне завершення',val(M.actualLabel(v,'End'))],['Враховувати залежності',meta.dependencies?'Так':'Ні']);
 if(v.note?.trim())report.meta.push([down?'Причина / примітка':'Примітка',v.note.trim()]);
 if(down)return report;
 const byIndex=new Map(records.map(r=>[r.index,r]));
 for(let index=1;index<=count;index++){
  const record=byIndex.get(index)||{index,raw:[],fills:[]},serial=serials[index-1]||'Не вказано',prefix='Серія '+index+' · '+serial;
  if(count===1)report.meta.push(['Номер серії / APS',serial]);
  const info=plan?M.seriesBounds(v,index,plan,b):count===1?b:null;
  const rows=[['Номер серії / APS',serial]];
  if(info)rows.push(['Плановий початок',date(info.start)],['Планове завершення',date(info.end)]);
  if(plan&&count>1){const cycle=plan.cycles[index-1];rows.push(['Виробничий час',duration(cycle.production)],['Підготовчі операції',duration(cycle.preparation)],['Усього',duration(cycle.duration)])}
  if(count>1)report.sections.push({title:prefix,headers:['Параметр','Значення'],widths:[420,692],rows});
  const ctx={...meta,serial};
  if(plan){const time=blockReportData(v,record,index,ctx,pack,'advanced');for(const t of time.sections)report.sections.push({...t,title:count>1?prefix+' · '+t.title:t.title})}
  const raw=blockReportData(v,record,index,ctx,pack,'raw');for(const t of raw.sections)report.sections.push({...t,title:count>1?prefix+' · '+t.title:t.title});
  const materials=blockReportData(v,record,index,ctx,pack,'materials');for(const t of materials.sections)report.sections.push({...t,title:(count>1?prefix+' · ':'')+'Матеріали · '+t.title});
 }
 if(!plan)report.notes.push('Технологічні операції не задано.'+(count>1?' Точні часові межі окремих серій не визначені.':''));
 report.notes.push('Кількості матеріалів задані вручну або розраховані за параметрами серії та поділу. Запас +2% наведено окремо. «—» означає, що значення не задано або не розраховано.');
 return report;
}
function blockSectionPdf(report){
 const W=1240,H=1754,X=64,C=W-2*X,bottom=H-92,pages=[];let canvas,ctx,y,page=0;
 function line(value,size=21,bold=false,color=ink){font(ctx,size,bold);const lines=wrapText(ctx,value,C),lh=size+5;for(const text of lines){if(y+lh>bottom){finish();begin()}font(ctx,size,bold);ctx.fillStyle=color;ctx.fillText(text,X,y);y+=lh}y+=5}
 function begin(){canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d');rect(ctx,0,0,W,H,'#fff');rect(ctx,0,0,W,12,navy);y=X;page++;font(ctx,30,true);ctx.fillStyle=navy;ctx.fillText(report.title+(page>1?' · продовження':''),X,y);y+=45;if(page>1){font(ctx,18,true);const name=report.meta[0]?.[1]||'',serial=report.meta.find(r=>r[0]==='Номер серії / APS')?.[1]||'';for(const t of wrapText(ctx,name+' · '+serial,C).slice(0,4)){ctx.fillStyle=muted;ctx.fillText(t,X,y);y+=24}y+=10}}
 function finish(){rect(ctx,X,H-62,C,1,lineColor);font(ctx,16);ctx.fillStyle=muted;ctx.fillText('Production Planner',X,H-49);ctx.textAlign='right';ctx.fillText(String(page),W-X,H-49);ctx.textAlign='left';pages.push(canvasImage(canvas));canvas.width=1;canvas.height=1}

 /* Compact metadata: full-width identification, two aligned information panels,
    and full-width notes. Every source field is included exactly once. */
 function compactHeader(){
  const pad=12,gap=12,cw=(C-gap)/2,size=19,lh=23,headerH=30;
  const identity=[],primary=[],timing=[],notes=[];
  const timeKey=k=>/^(?:Планов|Фактичн|Початок |Завершення |Тривалість |Виробничий час |Підготовчі операції |Загальна тривалість |Усього на )/u.test(k);
  const noteKey=k=>k==='Примітка'||k==='Причина / примітка'||k==='Область аудиту';
  for(const [i,[k,v]] of report.meta.entries()){
   const field=[String(k),String(v??'—')];
   if(i===0||k==='Виробництво / дільниця'||k==='Маршрут')identity.push(field);
   else if(noteKey(k))notes.push(field);
   else if(timeKey(k))timing.push(field);
   else primary.push(field);
  }
  const short={'Первинних ємностей / пластин на серію':'Ємностей / пластин на серію','Первинних ємностей / пластин на процес':'Ємностей / пластин на процес','Об’єм наповнення, мл / ємність':'Наповнення, мл / ємність','Враховувати залежності':'Залежності'};
  function fieldLines(entries,width){
   const output=[];
   for(const [key,value] of entries){
    const bold=key==='Номер серії / APS'||key==='Загальна тривалість процесу'||key==='Розмір серії';
    font(ctx,size,bold);const lines=wrapText(ctx,(short[key]||key)+': '+value,width);
    lines.forEach(t=>output.push({t,bold}));
   }
   return output;
  }
  function panel(x,top,w,height,title,lines){
   rect(ctx,x,top,w,height,'#f6f9fb',lineColor);
   rect(ctx,x,top,w,headerH,'#e3edf4');
   font(ctx,19,true);ctx.fillStyle=navy;ctx.fillText(title,x+pad,top+6);
   let yy=top+headerH+8;
   for(const {t,bold} of lines){font(ctx,size,bold);ctx.fillStyle=ink;ctx.fillText(t,x+pad,yy);yy+=lh}
  }
  for(const [i,[k,v]] of identity.entries())line(k+': '+v,i===0?23:19,i===0,i===0?navy:ink);
  y+=5;
  const columns=timing.length?[{title:'Основні параметри',lines:fieldLines(primary,cw-2*pad)},{title:'Часові межі',lines:fieldLines(timing,cw-2*pad)}]:[{title:'Основні параметри',lines:fieldLines(primary,C-2*pad)}];
  if(columns.length===1&&primary.length>3){const middle=Math.ceil(primary.length/2);columns.splice(0,1,{title:'Основні параметри',lines:fieldLines(primary.slice(0,middle),cw-2*pad)},{title:'Дані серії',lines:fieldLines(primary.slice(middle),cw-2*pad)})}
  let offset=0,max=Math.max(...columns.map(c=>c.lines.length));
  while(offset<max){
   const room=Math.floor((bottom-y-headerH-2*pad)/lh);
   if(room<1){finish();begin();continue}
   const take=Math.min(max-offset,room),height=headerH+2*pad+take*lh;
   for(const [i,col] of columns.entries()){
    const lines=col.lines.slice(offset,offset+take);
    if(lines.length)panel(X+i*(cw+gap),y,columns.length===1?C:cw,height,col.title+(offset?' · продовження':''),lines);
   }
   y+=height+10;offset+=take;
   if(offset<max){finish();begin()}
  }
  for(const [k,v] of notes)line(k+': '+v,19,false,ink);
  y+=8;
 }
 function table(t){
  const size=t.headers.length>8?16:19,lh=size+5,pad=8;
  function measure(values,bold){font(ctx,size,bold);return values.map((v,i)=>wrapText(ctx,v,t.widths[i]-2*pad))}
  function draw(lines,height,header,shade){let xx=X;for(let i=0;i<t.widths.length;i++){rect(ctx,xx,y,t.widths[i],height,header?'#e3edf4':shade?'#f6f9fb':'#fff',lineColor);font(ctx,size,header);ctx.fillStyle=header?navy:ink;for(let j=0;j<lines[i].length;j++)ctx.fillText(lines[i][j],xx+pad,y+pad+j*lh);xx+=t.widths[i]}y+=height}
  const heads=measure(t.headers,true),headH=Math.max(...heads.map(a=>a.length))*lh+2*pad;
  const heading=()=>{line(t.title,23,true,navy);draw(heads,headH,true,false)};
  if(y+headH+100>bottom){finish();begin()}heading();
  if(!t.rows.length){line('Записів немає.',19,false,muted);y+=8;return}
  for(let i=0;i<t.rows.length;i++){const lines=measure(t.rows[i],false),n=Math.max(...lines.map(a=>a.length));let j=0;while(j<n){if(y+lh+2*pad>bottom){finish();begin();heading()}const take=Math.min(n-j,Math.floor((bottom-y-2*pad)/lh));if(take<1)throw Error('Завеликий заголовок таблиці');draw(lines.map(a=>a.slice(j,j+take)),take*lh+2*pad,false,i%2);j+=take}}
  y+=18;
 }
 begin();compactHeader();
 for(const t of report.sections)table(t);
 for(const note of report.notes)line(note,18,false,muted);
 finish();return assemblePdf(pages,595.28,841.89);
}
return {xlsx,pdf,summaryPdf,materialsPdf,blockReportData,fullBlockReportData,blockSectionPdf,model,cells,sheet,hourLanes,hourlySheet}
})();