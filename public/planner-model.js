/* Shared civil-time calculations. Dates are calendar days; time values are Kyiv wall-clock minutes (no DST conversion). */
globalThis.PlannerModel=(()=>{
 const names={aps:'APS',dps:'ДПС',transfer:'Трансфер',commercial:'Пром. серія',repair:'Ремонтні роботи',idle:'Простій'}, defaults=['aps','dps','transfer'], all=Object.keys(names), routeKinds=['aps','repair','idle'];
 const processNames=['Підготовчі операції','Приготування','Витримка','Контроль','Фільтрація','Наповнення','Ліофілізація','Закатування','Перевірка герметичності'];
 const day=s=>Date.parse(s+'T00:00:00Z')/86400000, iso=n=>new Date(n*86400000).toISOString().slice(0,10);
 function kinds(v){if(v===undefined)return defaults.slice();if(!Array.isArray(v)||!v.length||v.some(k=>!all.includes(k))||new Set(v).size!==v.length)throw Error('Оберіть хоча б один допустимий тип блоку');return all.filter(k=>v.includes(k))}
 function steps(v){if(v===undefined||v===null)return [];if(!Array.isArray(v)||v.length>100)throw Error('Максимум 100 операцій');return v.map(s=>{if(!s||typeof s.name!=='string'||!s.name.trim()||s.name.trim().length>160||!Number.isSafeInteger(s.minutes)||s.minutes<1||s.minutes>525600)throw Error('Кожна операція повинна мати назву та додатну тривалість');return {name:s.name.trim(),minutes:s.minutes}})}
 function clock(t){if(typeof t!=='string'||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Вкажіть час початку');return Number(t.slice(0,2))*60+Number(t.slice(3))}
 function time(m){const n=((m%1440)+1440)%1440;return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
 function total(s){return steps(s).reduce((a,b)=>a+b.minutes,0)}
 function at(m){return iso(Math.floor(m/1440))+'T'+time(m)}
 function advanced(e){return Array.isArray(e.operations)&&e.operations.length>0}
 function bounds(e){const start=day(e.start)*1440+(advanced(e)?clock(e.startTime):0),end=advanced(e)?start+total(e.operations):(day(e.end)+1)*1440;return {start,end}}
 function derive(e){const operations=steps(e.operations);if(!operations.length)return {};const start=day(e.start)*1440+clock(e.startTime),end=start+total(operations);if(!Number.isFinite(start)||end<=start||Math.floor((end-1)/1440)>day('2099-12-31'))throw Error('Тривалість виходить за межі календаря');return {operations,startTime:time(start),end:iso(Math.floor((end-1)/1440)),endAt:at(end)}}
 function shift(e,startMinute){const start=iso(Math.floor(startMinute/1440));return advanced(e)?{start,...derive({...e,start,startTime:time(startMinute)})}:{start,end:iso(Math.floor(startMinute/1440)+(day(e.end)-day(e.start)))}}
 const duration=m=>Math.floor(m/60)+' год '+String(m%60).padStart(2,'0')+' хв';
 const label=e=>advanced(e)?e.start+' '+e.startTime+' — '+derive(e).endAt.replace('T',' ')+' · '+duration(total(e.operations)):e.start+' — '+e.end;
 return {names,defaults,all,routeKinds,processNames,kinds,steps,clock,time,total,at,advanced,bounds,derive,shift,duration,label,day,iso};
})();