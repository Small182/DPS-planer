
/* Responsive agenda using the existing shared plan and editor. */
const ResponsivePlanner=(()=>{
 const phone=matchMedia('(max-width: 700px), (pointer: coarse) and (max-width: 950px) and (max-height: 500px)');
 const coarse=matchMedia('(pointer: coarse)');
 let compact=true,lastPointer='',month='',routeFilter='',query='',section='work',currentPlan=null,touchDeps=false,filtersOpen=false;
 const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Kyiv'});
 const monthName=v=>new Date(v+'-01T12:00:00Z').toLocaleDateString('uk-UA',{month:'long',year:'numeric',timeZone:'UTC'});
 const monthEnd=v=>{const d=new Date(v+'-01T00:00:00Z');return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10)};
 const changeMonth=(v,n)=>{const d=new Date(v+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7)};
 const short=s=>s?new Date(s+'T12:00:00Z').toLocaleDateString('uk-UA',{day:'2-digit',month:'short',timeZone:'UTC'}):'—';
 const overlaps=(a,b,from,to)=>a&&b&&a<=to&&b>=from;
 const busy=()=>!currentUser||pending||loading;
 const btn=(action,label,attrs='')=>'<button type="button" data-mobile-action="'+action+'" '+attrs+'>'+label+'</button>';
 const data=(key,id)=>'data-'+key+'="'+esc(id)+'"';
 function entries(plan,monthValue,actual,routeId='',search='',now=today(),periodFrom='',periodTo=''){
  const from=[monthValue+'-01',periodFrom].sort().pop(),to=periodTo&&periodTo<monthEnd(monthValue)?periodTo:monthEnd(monthValue),products=new Map(plan.products.map(p=>[p.id,p])),routes=new Map(plan.routes.map(r=>[r.id,r])),q=search.trim().toLocaleLowerCase('uk'),out=[];if(from>to)return out;
  for(const e of plan.events.flatMap(e=>e.kind==='audit'?PlannerModel.auditRoutes(e,plan.routes).map(ownerId=>({...e,ownerId})): [e])){const p=e.scope==='product'?products.get(e.ownerId):null,r=routes.get(e.scope==='route'?e.ownerId:p?.routeId);if(!r||(routeId&&r.id!==routeId)||(q&&![p?.name,r.name,r.line,e.note,PlannerModel.names[e.kind]].some(v=>String(v||'').toLocaleLowerCase('uk').includes(q))))continue;
   if(overlaps(e.start,e.end,from,to))out.push({event:e,p,r,start:e.start,end:e.end,fact:false});
   if(actual&&e.actualStart){const b=PlannerModel.actualBounds(e,now===today()?PlannerModel.kyivMinute():PlannerModel.day(now)*1440+1440),end=PlannerModel.iso(Math.floor((b.end-1)/1440));if(overlaps(e.actualStart,end,from,to))out.push({event:e,p,r,start:e.actualStart,end,fact:true,ongoing:!e.actualEnd})}
  }
  const startMinute=v=>v.fact?PlannerModel.actualBounds(v.event,now===today()?PlannerModel.kyivMinute():PlannerModel.day(now)*1440+1440).start:PlannerModel.bounds(v.event).start;return out.sort((a,b)=>startMinute(a)-startMinute(b)||Number(a.fact)-Number(b.fact)||a.event.id.localeCompare(b.event.id))
 }
 function isCompact(){return phone.matches&&compact}
 function syncView(){
  document.body.classList.toggle('phone-layout',phone.matches);
  document.body.classList.toggle('mobile-compact',isCompact());
  document.body.classList.toggle('touch-input',coarse.matches||lastPointer==='touch'||lastPointer==='pen');
  const cal=activeTab==='calendar';$('mobileMainMenu').hidden=!phone.matches;document.body.classList.toggle('mobile-filters-open',isCompact()&&filtersOpen);
  $('mobileViewToggle').hidden=!phone.matches||!cal;
  $('mobileViewToggle').textContent=isCompact()?'Графік':'Список';
  $('mobileViewToggle').setAttribute('aria-pressed',String(isCompact()));
  $('mobileAgenda').hidden=!cal||!isCompact();
  $('touchTools').hidden=!cal||isCompact()||!(coarse.matches||lastPointer==='touch'||lastPointer==='pen');
  const touchEffective=(state.dependencies===true)!==touchDeps;
  $('touchDeps').setAttribute('aria-pressed',String(touchEffective));
  $('touchDeps').title=touchEffective?'Залежності при перетягуванні: увімкнено':'Залежності при перетягуванні: вимкнено';
  $('touchDeps').setAttribute('aria-label',$('touchDeps').title);
  $('touchEdit').disabled=!selectedBlock||busy();
 }
 function render(){
  syncView();if(currentPlan!==planId){currentPlan=planId;routeFilter='';query='';$('mobileSearch').value='';section='work';month=''}
  if(!month){const t=today();month=state.events.some(e=>overlaps(e.start,e.end,t.slice(0,7)+'-01',monthEnd(t.slice(0,7))))?t.slice(0,7):Number.isFinite(base)?iso(base).slice(0,7):t.slice(0,7)}
  if(!isCompact()||activeTab!=='calendar')return;
  const range=typeof calendarPeriod==='function'?calendarPeriod():{from:'',to:''},minMonth=range.from?.slice(0,7)||'2020-01',maxMonth=range.to?.slice(0,7)||'2099-12';if(month<minMonth)month=minMonth;if(month>maxMonth)month=maxMonth;
  if(routeFilter&&!state.routes.some(r=>r.id===routeFilter))routeFilter='';
  $('mobileMonth').value=month;$('mobileMonthLabel').textContent=monthName(month);$('mobileMonth').min=minMonth;$('mobileMonth').max=maxMonth;$('mobilePrev').disabled=month<=minMonth;$('mobileNext').disabled=month>=maxMonth;
  const opts='<option value="">Усі маршрути</option>'+state.routes.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.line+' · '+r.name)+'</option>').join('');
  if($('mobileRoutes').innerHTML!==opts)$('mobileRoutes').innerHTML=opts;$('mobileRoutes').value=routeFilter;
  $('mobileFact').setAttribute('aria-pressed',String(showFact));$('mobileEmphasis').disabled=!showFact;$('mobileEmphasis').textContent=planEmphasis?'Акцент: план':'Акцент: факт';
  $('mobileWorkTab').setAttribute('aria-pressed',String(section==='work'));$('mobileItemsTab').setAttribute('aria-pressed',String(section==='items'));$('mobileItemsTab').textContent='Маршрути';$('mobileWorkTab').textContent='Задачі';$('mobileFilterToggle').setAttribute('aria-expanded',String(filtersOpen));$('mobileFilterToggle').setAttribute('aria-pressed',String(!!(routeFilter||query||filtersOpen)));$('mobileFilterToggle').closest('.mobile-monthbar').nextElementSibling.hidden=!filtersOpen;
  const list=$('mobileCards'),disabled=busy()?'disabled':'';
  if(section==='work'){
   const all=entries(state,month,showFact,routeFilter,query,today(),range.from,range.to).filter(v=>!routeIsHidden(v.r.id));
   $('mobileCount').textContent='Роботи: '+all.length;
   const first=[month+'-01',range.from||''].sort().pop(),groups=new Map();for(const v of all){const key=v.start<first?first:v.start;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(v)}
   const dateTitle=d=>new Date(d+'T12:00:00Z').toLocaleDateString('uk-UA',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
   const boundsText=v=>{const e=v.event;if(v.fact)return short(v.start)+(e.actualStartTime?' '+e.actualStartTime:'')+' — '+(v.ongoing?'у роботі':short(e.actualEnd)+(e.actualEndTime?' '+e.actualEndTime:''));if(M.precise(e)){const b=M.bounds(e),end=M.at(b.end);return short(e.start)+' '+e.startTime+' — '+short(end.slice(0,10))+' '+end.slice(11)}return short(v.start)+(v.end!==v.start?' — '+short(v.end):' · весь день')};
   list.innerHTML=[...groups].map(([date,items])=>'<section class="mobile-day"><div class="mobile-day-head"><h3>'+esc(dateTitle(date))+'</h3>'+(date===today()?'<span>Сьогодні</span>':'')+(canEditPlan()?btn('day-add','+',data('date',date)+' aria-label="Додати задачу на '+esc(date)+'" '+disabled):'')+'</div>'+items.map(v=>{const e=v.event,dim=showFact&&(v.fact?planEmphasis:!planEmphasis),label=blockLabel(e)+(v.fact?' · Факт':'');return '<button type="button" class="mobile-event mobile-task '+e.kind+(dim?' subdued':'')+'" '+data('mobile-event',e.id)+' '+disabled+'><span class="mobile-task-meta"><b>'+esc(label)+'</b><span>'+esc(boundsText(v))+'</span></span><span class="mobile-event-name">'+esc(v.p?.name||M.eventName(state,e))+'</span><span class="mobile-task-route">'+esc(v.r.line+' · '+v.r.name)+'</span>'+(v.start<date?'<small>Розпочато раніше</small>':'')+(e.note?'<small>'+esc(e.note)+'</small>':'')+'</button>'}).join('')+'</section>').join('')||'<div class="mobile-empty">Немає задач за цей місяць.</div>';
  }else{
   const q=query.trim().toLocaleLowerCase('uk'),rs=state.routes.filter(r=>!routeFilter||r.id===routeFilter);let count=0;
   list.innerHTML=rs.map(r=>{const ps=state.products.filter(p=>p.routeId===r.id&&(!q||(p.name+' '+r.name+' '+r.line).toLocaleLowerCase('uk').includes(q)));if(q&&!ps.length&&!(r.name+' '+r.line).toLocaleLowerCase('uk').includes(q))return '';count+=ps.length;return '<section class="mobile-route-card'+(routeIsHidden(r.id)?' route-muted':'')+'"><div class="mobile-card-head"><h3>'+esc(r.line+' · '+r.name)+'</h3>'+btn('route-visibility',routeIsHidden(r.id)?'Показати':'Приховати',data('id',r.id)+' '+disabled)+btn('route-edit','Редагувати',data('id',r.id)+' '+disabled)+'</div><div class="mobile-row-actions">'+btn('product-add','+ '+M.term('Препарат'),data('id',r.id)+' '+disabled)+btn('route-block','+ Блок',data('id',r.id)+' '+disabled)+(productClipboard?btn('paste-product','Вставити',data('id',r.id)+' '+disabled):'')+'</div>'+ps.map(p=>'<div class="mobile-product"><strong>'+esc(p.name)+'</strong>'+(p.target?'<small>Ціль: '+esc(monthLabel(p.target))+'</small>':'')+'<div class="mobile-row-actions">'+btn('product-edit','Редагувати',data('id',p.id)+' '+disabled)+btn('product-block','+ Блок',data('id',p.id)+' '+disabled)+btn('copy-product','Копіювати',data('id',p.id)+' '+disabled)+'</div></div>').join('')+'</section>'}).join('')||'<div class="mobile-empty">Немає маршрутів.</div>';
   $('mobileCount').textContent=M.term('Препарати')+': '+count;
  }
  $('mobileUndo').disabled=!canEditPlan()||!history.length||busy();$('mobileRedo').disabled=!canEditPlan()||!redoHistory.length||busy();
 }
 function setMonth(v){if(!/^\d{4}-\d{2}$/.test(v)||v<'2020-01'||v>'2099-12'||!validDate(v+'-01'))return;month=v;render();$('mobileCards').scrollTop=0}
 function addTask(d){if(busy()||!canEditPlan())return;if(!state.routes.length){openModal('route');return}const r=state.routes.find(r=>r.id===routeFilter)||state.routes[0],p=state.products.find(p=>p.routeId===r.id),kind=p&&state.enabledKinds.find(k=>M.scopeAllowed(k,'product'));openModal('event',{scope:kind?'product':'route',ownerId:kind?p.id:r.id,kind:kind||state.enabledKinds.find(k=>M.scopeAllowed(k,'route')),start:d,end:d})}
 function openMenu(){const cal=activeTab==='calendar',groups=[['Календар',[['calendarTab','Задачі / календар'],['summaryTab','Підсумок'],['mobileViewToggle',isCompact()?'Відкрити графік':'Відкрити список задач'],['mobileItemsTab','Маршрути та номенклатура'],['mobileWorkTab','Список задач'],['newPlan','Новий календар'],['copyPlan','Копіювати календар'],['planSettings','Налаштування календаря']]],['Дії',[['addR','Додати маршрут'],['addP','Додати номенклатуру'],['mobileAddBlock','Додати задачу'],['undo','Скасувати дію'],['redo','Повторити дію'],['factToggle','Факт: '+(showFact?'увімкнено':'вимкнено')],['planToggle',planEmphasis?'Акцент: план':'Акцент: факт'],['dependenciesToggle','Залежності: '+(state.dependencies?'увімкнено':'вимкнено')],['apsValidityToggle','Межі валідності APS'],['check',$('conflictCount').textContent],['warningsToggle','Показувати попередження']]],['Експорт та обліковий запис',[['import','Імпорт номенклатури'],['exportExcel','Експорт Excel'],['exportPdf','Експорт PDF'],['historyBtn','Історія змін'],['usersBtn','Користувачі'],['helpBtn','Довідка'],['logoutBtn','Вийти']]]];$('mobileMenuItems').innerHTML=groups.map(([title,items])=>'<section><h3>'+esc(title)+'</h3>'+items.filter(([id])=>$(id)&&(!['mobileViewToggle','mobileItemsTab','mobileWorkTab','mobileAddBlock'].includes(id)||cal)).map(([id,label])=>'<button type="button" data-menu-action="'+id+'" '+($(id).disabled?'disabled':'')+'>'+esc(label)+'<span aria-hidden="true">›</span></button>').join('')+'</section>').join('');$('mobileMenuDialog').showModal()}
 function bind(){
  document.addEventListener('pointerdown',e=>{if(e.pointerType&&e.pointerType!==lastPointer){lastPointer=e.pointerType;syncView()}},true);
  for(const m of [phone,coarse]){const fn=()=>{syncView();if(typeof render==='function')render();if(currentUser)window.requestAnimationFrame(()=>{if(!isCompact()&&activeTab==='calendar')$('board').scrollLeft=Math.max(0,$('board').scrollLeft)})};if(m.addEventListener)m.addEventListener('change',fn);else m.addListener(fn)}
  $('mobileViewToggle').onclick=()=>{compact=!compact;syncView();render()};$('mobileMainMenu').onclick=openMenu;$('mobileMenuClose').onclick=()=>$('mobileMenuDialog').close();$('mobileMenuItems').onclick=e=>{const b=e.target.closest('[data-menu-action]');if(!b||b.disabled)return;const id=b.dataset.menuAction;$('mobileMenuDialog').close();if(['mobileItemsTab','mobileWorkTab','mobileAddBlock'].includes(id)){compact=true;syncView()}$(id)?.click()};$('mobileFilterToggle').onclick=()=>{filtersOpen=!filtersOpen;render()};
  $('mobilePrev').onclick=()=>setMonth(changeMonth(month,-1));$('mobileNext').onclick=()=>setMonth(changeMonth(month,1));$('mobileToday').onclick=()=>setMonth(today().slice(0,7));
  $('mobileMonth').onchange=e=>setMonth(e.target.value);$('mobileRoutes').onchange=e=>{routeFilter=e.target.value;render()};$('mobileSearch').oninput=e=>{query=e.target.value;render()};
  $('mobileWorkTab').onclick=()=>{section='work';render()};$('mobileItemsTab').onclick=()=>{section='items';render()};$('mobileFact').onclick=()=>$('factToggle').click();$('mobileEmphasis').onclick=()=>$('planToggle').click();$('mobileUndo').onclick=()=>$('undo').click();$('mobileRedo').onclick=()=>$('redo').click();
  $('mobileAddRoute').onclick=()=>$('addR').click();$('mobileAddBlock').onclick=()=>addTask(month===today().slice(0,7)?today():month+'-01');
  $('mobileCards').onclick=e=>{if(busy())return;const card=e.target.closest('[data-mobile-event]');if(card){const v=event(card.dataset.mobileEvent);if(v)openModal('event',v,true);return}const b=e.target.closest('[data-mobile-action]');if(!b)return;if(b.dataset.mobileAction==='day-add'){addTask(b.dataset.date);return}const id=b.dataset.id,p=product(id),r=route(id),a=b.dataset.mobileAction,d=month+'-01';if(a==='route-visibility'&&r){toggleRouteVisibility(id);return}if(a==='route-edit'&&r)openModal('route',r,true);if(a==='product-edit'&&p)openModal('product',p,true);if(a==='product-add'&&r)openModal('product',{routeId:id});if(a==='route-block'&&r)openModal('event',{scope:'route',ownerId:id,kind:state.enabledKinds.find(k=>M.scopeAllowed(k,'route'))||state.enabledKinds.find(k=>newProductKinds.includes(k)),start:d,end:d});if(a==='product-block'&&p)openModal('event',{scope:'product',ownerId:id,kind:state.enabledKinds.find(k=>M.scopeAllowed(k,'product')),start:d,end:d});if(a==='copy-product'&&p){chooseProduct(id);copyBlock();render()}if(a==='paste-product'&&r){chooseRoute(id);pasteBlock();render()}};
  $('touchEdit').onclick=()=>{const v=event(selectedBlock);if(v&&!busy())openModal('event',v,true)};$('touchDeps').onclick=()=>{touchDeps=!touchDeps;syncView()};
  $('touchZoomIn').onclick=()=>setCalendarZoom(calendarZoom*1.35);$('touchZoomOut').onclick=()=>setCalendarZoom(calendarZoom/1.35);
  syncView();
 }
 return {bind,render,syncView,entries,monthEnd,changeMonth,isCompact,touchCascade:()=>touchDeps,focusDate:s=>{if(isCompact()){section='work';setMonth(s.slice(0,7))}}}
})();
