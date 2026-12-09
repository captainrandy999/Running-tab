/* Date and identity rules shared by the MyDay calendar drawer and its tests. */
(function(root){
'use strict';
const valid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&key(date(s))===s;
const date=s=>new Date(s+'T12:00:00');
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const shift=(s,n)=>{const d=date(s);d.setDate(d.getDate()+n);return key(d);};
const utcKey=ms=>new Date(ms).toISOString().slice(0,10);
const mark=(id,due)=>String(id).length<=120&&typeof id==='string'&&/^[a-zA-Z0-9_.-]+$/.test(id)&&valid(due)?id+'@'+due:'';
function dueDay(task,next){
 if(task.dueType==='day')return next(task)||task.due;
 if(task.dueType==='month'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(task.due||'')) {
  const d=date(task.due+'-01');d.setMonth(d.getMonth()+1,0);return key(d);
 }
 return '';
}
function bounds(mode,selected){
 const d=date(selected);
 if(mode==='today')return [selected,shift(selected,1)];
 if(mode==='week'){const first=shift(selected,-d.getDay());return [first,shift(first,7)];}
 return [key(new Date(d.getFullYear(),d.getMonth(),1,12)),key(new Date(d.getFullYear(),d.getMonth()+1,1,12))];
}
function build(tasks,events,range,today,next=t=>t.due,following=()=>null){
 const [start,end]=range;
 const byDay=Object.create(null),overdue=[],linked=new Set(),seen=new Set();
 const add=(day,item)=>(byDay[day]??=[]).push(item);
 for(const e of events){
  if(!e||!Number.isFinite(e.start)||!Number.isFinite(e.end)||typeof e.id!=='string')continue;
  const identity=e.id+'|'+e.start;
  if(seen.has(identity))continue;
  seen.add(identity);
  const eventStart=e.allDay?utcKey(e.start):key(new Date(e.start));
  const lastMs=Math.max(e.start,e.end-1);
  const eventEnd=e.allDay?utcKey(lastMs):key(new Date(lastMs));
  if(e.link&&eventStart<end&&eventEnd>=start)linked.add(e.link);
  for(let day=eventStart<start?start:eventStart;day<=eventEnd&&day<end;day=shift(day,1)){
   add(day,{type:'event',id:e.id,title:e.title||'Untitled event',allDay:!!e.allDay,time:day===eventStart&&!e.allDay?e.start:null});
  }
 }
 for(const t of tasks){
  if(!t||t.done||t.kind==='note'||typeof t.id!=='string')continue;
  let day=dueDay(t,next);
  for(let i=0;valid(day)&&i<3700;i++){
   if(!linked.has(mark(t.id,day))){
    const item={type:'task',id:t.id,title:t.title||'Untitled task',day,monthOnly:t.dueType==='month'};
    if(day<today)overdue.push(item);
    else if(day>=start&&day<end)add(day,item);
   }
   if(day>=end||!t.repeat||t.repeat.type==='minutes'||t.repeatPaused||t.repeatStopped)break;
   const n=following(t,day);
   if(!n||n<=day||n>=end)break;
   day=n;
  }
 }
 overdue.sort((a,b)=>a.day.localeCompare(b.day));
 for(const rows of Object.values(byDay))rows.sort((a,b)=>rank(a)-rank(b)||(a.time??0)-(b.time??0));
 return {byDay,overdue};
}
const rank=i=>i.type==='task'?2:i.allDay?0:1;
const api={key,date,shift,mark,bounds,build};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.MyDayAgendaModel=api;
})(globalThis);
